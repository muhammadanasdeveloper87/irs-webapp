import { Inject, Injectable } from '@nestjs/common';
import { JobStatus, JobType, Prisma, Role } from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';

const TYPE_LABEL: Record<JobType, string> = {
  LEAK: 'Leak',
  ROOFING_PM: 'Roofing PM',
  HVAC_PM: 'HVAC PM',
  CUSTOM: 'Custom Assignment',
};

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class DashboardService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private utcWeekStart(now: Date): Date {
    const day = now.getUTCDay();
    const daysSinceMonday = (day + 6) % 7;
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday));
  }

  private formatWaitingDuration(from: Date, now: Date): string {
    const minutes = Math.max(0, Math.floor((now.getTime() - from.getTime()) / 60_000));
    if (minutes < 1) return 'Less than a minute';
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr`;
    const days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }

  async getSummary(actor: AuthenticatedUser) {
    // This endpoint is Admin-only at the controller. Keep the actor parameter
    // explicit so the authenticated identity is available for future auditing.
    void actor;

    const now = new Date();
    const weekStart = this.utcWeekStart(now);
    const weekEnd = new Date(weekStart.getTime() + 7 * DAY_MS);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const pendingApprovalWhere: Prisma.JobWhereInput = {
      status: JobStatus.NEEDS_APPROVAL,
      archivedAt: null,
    };

    const [
      activeClientCount,
      newClientsThisMonth,
      openJobCount,
      createdJobsThisWeek,
      completedJobsThisWeek,
      pendingApprovals,
      recentDiaryEntries,
      activeTechnicians,
    ] = await Promise.all([
      this.prisma.client.count({ where: { archivedAt: null } }),
      this.prisma.client.count({
        where: { archivedAt: null, createdAt: { gte: monthStart, lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)) } },
      }),
      this.prisma.job.count({
        where: { archivedAt: null, status: { not: JobStatus.COMPLETED } },
      }),
      this.prisma.job.findMany({
        where: { archivedAt: null, createdAt: { gte: weekStart, lt: weekEnd } },
        select: { createdAt: true },
      }),
      this.prisma.job.findMany({
        where: {
          archivedAt: null,
          status: JobStatus.COMPLETED,
          completedAt: { gte: weekStart, lt: weekEnd },
        },
        select: { completedAt: true },
      }),
      this.prisma.job.findMany({
        where: pendingApprovalWhere,
        select: {
          id: true,
          reference: true,
          type: true,
          projectName: true,
          description: true,
          workNote: true,
          updatedAt: true,
          diary: {
            where: {
              eventType: 'STATUS_CHANGED',
              text: { contains: 'to Needs Approval', mode: 'insensitive' },
            },
            select: { createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.jobDiary.findMany({
        where: { job: { archivedAt: null } },
        select: {
          id: true,
          author: true,
          text: true,
          eventType: true,
          createdAt: true,
          job: { select: { reference: true, type: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.user.findMany({
        where: { role: Role.WORKER, disabledAt: null },
        select: {
          id: true,
          name: true,
          jobAssignments: {
            where: {
              job: {
                archivedAt: null,
                status: { not: JobStatus.COMPLETED },
                isAllTeam: false,
              },
            },
            select: { jobId: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const createdByDay = new Map<string, number>();
    for (const job of createdJobsThisWeek) {
      const key = job.createdAt.toISOString().slice(0, 10);
      createdByDay.set(key, (createdByDay.get(key) ?? 0) + 1);
    }

    const completedByDay = new Map<string, number>();
    for (const job of completedJobsThisWeek) {
      if (!job.completedAt) continue;
      const key = job.completedAt.toISOString().slice(0, 10);
      completedByDay.set(key, (completedByDay.get(key) ?? 0) + 1);
    }

    const weeklyJobs = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart.getTime() + index * DAY_MS);
      const key = date.toISOString().slice(0, 10);
      return {
        date: key,
        label: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date),
        created: createdByDay.get(key) ?? 0,
        completed: completedByDay.get(key) ?? 0,
      };
    });

    const approvalItems = pendingApprovals
      .map((job) => {
        const waitingSince = job.diary[0]?.createdAt ?? job.updatedAt;
        return {
          reference: job.reference,
          type: TYPE_LABEL[job.type],
          description: job.workNote || job.description || job.projectName,
          waitingSince: waitingSince.toISOString(),
          waitingLabel: this.formatWaitingDuration(waitingSince, now),
          waitingSinceMs: waitingSince.getTime(),
        };
      })
      .sort((a, b) => a.waitingSinceMs - b.waitingSinceMs);

    const oldestApproval = approvalItems[0] ?? null;

    return {
      generatedAt: now.toISOString(),
      user: { name: actor.name },
      clients: {
        activeCount: activeClientCount,
        newThisMonth: newClientsThisMonth,
      },
      jobs: {
        openCount: openJobCount,
        completedThisWeek: completedJobsThisWeek.length,
      },
      weeklyJobs,
      approvals: {
        count: pendingApprovals.length,
        oldestWaiting: oldestApproval
          ? {
              since: oldestApproval.waitingSince,
              label: oldestApproval.waitingLabel,
            }
          : null,
        items: approvalItems.slice(0, 5).map((item) => ({
          reference: item.reference,
          type: item.type,
          description: item.description,
          waitingSince: item.waitingSince,
          waitingLabel: item.waitingLabel,
        })),
      },
      recentActivity: recentDiaryEntries.map((entry) => ({
        id: entry.id,
        reference: entry.job.reference,
        type: TYPE_LABEL[entry.job.type],
        author: entry.author,
        description: entry.text,
        eventType: entry.eventType,
        timestamp: entry.createdAt.toISOString(),
      })),
      technicians: activeTechnicians.map((technician) => ({
        id: technician.id,
        name: technician.name,
        activeJobCount: technician.jobAssignments.length,
      })),
    };
  }
}
