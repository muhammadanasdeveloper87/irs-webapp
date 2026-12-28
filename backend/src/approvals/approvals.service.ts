import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalDecision, JobStatus, Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';

const approvalJobInclude = {
  building: { select: { id: true, name: true, address: true } },
  client: { select: { id: true, name: true } },
  assignments: {
    orderBy: { assignedAt: 'asc' as const },
    include: { user: { select: { id: true, name: true } } },
  },
  diary: { orderBy: { createdAt: 'desc' as const }, take: 100 },
  photos: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      filename: true,
      mimeType: true,
      category: true,
      size: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  customDetails: true,
} satisfies Prisma.JobInclude;

type ApprovalJob = Prisma.JobGetPayload<{ include: typeof approvalJobInclude }>;
type DecisionInput = 'APPROVED' | 'COMPLETED' | 'DECLINED';

const TYPE_LABEL: Record<string, string> = {
  LEAK: 'Leak',
  ROOFING_PM: 'Roofing PM',
  HVAC_PM: 'HVAC PM',
  CUSTOM: 'Custom',
};

const STATUS_LABEL: Record<JobStatus, string> = {
  NEW: 'New',
  IN_PROGRESS: 'In Progress',
  NEEDS_APPROVAL: 'Needs Approval',
  COMPLETED: 'Completed',
  CANCELLED_BY_WORKER: 'Cancelled by worker',
};

const DECISION_LABEL: Record<DecisionInput, string> = {
  APPROVED: 'Client approved · In Progress',
  COMPLETED: 'Completed',
  DECLINED: 'Declined · back to original scope',
};

@Injectable()
export class ApprovalsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private formatWaitingDuration(from: Date, now = new Date()): string {
    const elapsed = Math.max(0, now.getTime() - from.getTime());
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 60) return `${Math.max(1, minutes)} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr`;
    const days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }

  private approvalRequestedAt(job: ApprovalJob): Date {
    // The Jobs API adds this diary event when a job enters Needs Approval.
    // Prefer its timestamp so later work-note edits do not reset the waiting age.
    const requestEntry = job.diary.find((entry) => /to needs approval\.?$/i.test(entry.text));
    return requestEntry?.createdAt || job.updatedAt;
  }

  private serialize(job: ApprovalJob, now: Date) {
    const requestedAt = this.approvalRequestedAt(job);
    const waitingHours = Math.max(0, now.getTime() - requestedAt.getTime()) / 3_600_000;
    const colors = ['brand', 'violet', 'amber', 'emerald', 'rose'];
    const location = job.building
  ? (job.building.address
      ? `${job.building.name} · ${job.building.address}`
      : job.building.name)
  : (job.customDetails?.title || job.projectName);

    return {
      id: job.id,
      reference: job.reference,
      type: TYPE_LABEL[job.type] || job.type,
      location: location,
      client: job.client?.name ?? '',
      status: STATUS_LABEL[job.status],
      timeBadge: this.formatWaitingDuration(requestedAt, now),
      timeBadgeVariant: waitingHours >= 24 ? 'rose' : 'amber',
      flaggedText: job.workNote || job.description || 'This job is waiting for client approval.',
      tag: 'Needs approval',
      details: job.description,
      workNote: job.workNote,
      notePlaceholder: 'Outcome of the call, what was agreed',
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
      assigned: job.assignments.map((assignment, index) => ({
        id: assignment.user.id,
        name: assignment.user.name,
        initials: assignment.user.name
          .split(/\s+/)
          .filter(Boolean)
          .map((part) => part[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        color: colors[index % colors.length],
      })),
      diary: job.diary.map((entry) => ({
        id: entry.id,
        author: entry.author,
        text: entry.text,
        color: entry.color,
        time: entry.createdAt.toISOString(),
      })),
      photos: job.photos.map((photo) => ({
        id: photo.id,
        filename: photo.filename,
        mimeType: photo.mimeType,
        category: photo.category,
        size: photo.size,
        uploadedAt: photo.createdAt.toISOString(),
        updatedAt: photo.updatedAt.toISOString(),
      })),
    };
  }

  async list() {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [jobs, waitingCount, declinedCount, declinedThisMonth] = await Promise.all([
      this.prisma.job.findMany({
        where: { status: JobStatus.NEEDS_APPROVAL, archivedAt: null },
        include: approvalJobInclude,
        orderBy: [{ updatedAt: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.job.count({ where: { status: JobStatus.NEEDS_APPROVAL, archivedAt: null } }),
      this.prisma.jobApproval.count({ where: { decision: ApprovalDecision.DECLINED } }),
      this.prisma.jobApproval.count({
        where: {
          decision: ApprovalDecision.DECLINED,
          createdAt: { gte: monthStart },
        },
      }),
    ]);

    const oldestRequest = jobs.reduce<Date | null>((oldest, job) => {
      const requestedAt = this.approvalRequestedAt(job);
      return !oldest || requestedAt.getTime() < oldest.getTime() ? requestedAt : oldest;
    }, null);

    return {
      data: jobs.map((job) => this.serialize(job, now)),
      metrics: {
        waiting: { count: waitingCount, label: 'Waiting' },
        oldest: {
          value: oldestRequest ? this.formatWaitingDuration(oldestRequest, now) : '—',
          label: 'Oldest waiting',
        },
        declined: {
          count: declinedCount,
          label: 'Declined',
          badge: `${declinedThisMonth} this month`,
        },
      },
    };
  }

  private parseDecision(value: unknown): DecisionInput {
    if (value === 'APPROVED' || value === 'COMPLETED' || value === 'DECLINED') return value;
    throw new BadRequestException('Decision must be APPROVED, COMPLETED, or DECLINED.');
  }

  private parseNote(value: unknown): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') throw new BadRequestException('Approval note must be a string.');
    const note = value.trim();
    if (note.length > 4000) throw new BadRequestException('Approval note must be 4000 characters or fewer.');
    return note || null;
  }

  async decide(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const decision = this.parseDecision(body.decision);
    const note = this.parseNote(body.note);
    const job = await this.prisma.job.findFirst({
      where: {
        reference: { equals: reference, mode: 'insensitive' },
        archivedAt: null,
      },
      select: { id: true, reference: true, status: true },
    });

    if (!job) throw new NotFoundException('Job not found.');
    if (job.status !== JobStatus.NEEDS_APPROVAL) {
      throw new ConflictException('This job is no longer waiting for approval. Refresh the approvals queue.');
    }

    // Approved and declined jobs return to the original in-progress work flow.
    // A completed decision closes the job. The decision itself remains auditable.
    const nextStatus = decision === 'COMPLETED' ? JobStatus.COMPLETED : JobStatus.IN_PROGRESS;
    const diaryColor = decision === 'COMPLETED' ? 'emerald' : decision === 'DECLINED' ? 'rose' : 'brand';
    const diaryText = note
      ? `${actor.name}: ${DECISION_LABEL[decision]}. Note: ${note}`
      : `${actor.name}: ${DECISION_LABEL[decision]}.`;

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.job.updateMany({
        where: { id: job.id, status: JobStatus.NEEDS_APPROVAL, archivedAt: null },
        data: { status: nextStatus },
      });
      if (updated.count !== 1) {
        throw new ConflictException('This job was already actioned. Refresh the approvals queue.');
      }

      await tx.jobApproval.create({
        data: {
          jobId: job.id,
          decision: decision as ApprovalDecision,
          note,
          decidedById: actor.id,
          decidedByName: actor.name,
        },
      });

      await tx.jobDiary.create({
        data: {
          jobId: job.id,
          author: actor.name,
          text: diaryText,
          color: diaryColor,
        },
      });
    });

    return {
      success: true,
      reference: job.reference,
      decision,
      status: STATUS_LABEL[nextStatus],
      message: DECISION_LABEL[decision],
    };
  }
}
