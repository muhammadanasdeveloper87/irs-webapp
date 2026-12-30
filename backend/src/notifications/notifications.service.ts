import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { NotificationsGateway } from './notifications.gateway';

type NotificationEvent = 'JOB_CREATED' | 'LEAK_REPORTED' | 'JOB_COMPLETED' | 'JOB_CLAIMED';
interface NotificationContext {
  actorId: string;
  actorName: string;
  reference: string;
  clientId?: string | null;
  buildingName?: string | null;
  roleLabel?: 'Manager' | 'Technician';
  jobType?: 'LEAK' | 'ROOFING_PM' | 'HVAC_PM' | 'CUSTOM';
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsGateway) private readonly gateway: NotificationsGateway,
  ) {}

  async notifyJobCreated(context: NotificationContext): Promise<void> {
    const building = context.buildingName ? ` for ${context.buildingName}` : '';
    await this.createForEvent('JOB_CREATED', context, {
      title: `New job · ${context.reference}`,
      message: `${context.actorName} created ${context.reference}${building}.`,
      linkForRole: (role) => role === Role.CLIENT
        ? context.jobType === 'LEAK' ? `/client/leaks/${encodeURIComponent(context.reference)}`
          : context.jobType === 'ROOFING_PM' ? `/client/roofing-pms/${encodeURIComponent(context.reference)}` : '/client/clients'
        : `/jobs/${encodeURIComponent(context.reference)}`,
    });
  }

  async notifyLeakReported(context: NotificationContext): Promise<void> {
    const building = context.buildingName ? ` for ${context.buildingName}` : '';
    await this.createForEvent('LEAK_REPORTED', context, {
      title: `New leak report · ${context.reference}`,
      message: `${context.actorName} submitted a leak report${building}.`,
      linkForRole: (role) => role === Role.CLIENT
        ? `/client/leaks/${encodeURIComponent(context.reference)}`
        : role === Role.CUSTODIAN ? '/custodian/history' : `/jobs/${encodeURIComponent(context.reference)}`,
    });
  }

  async notifyJobCompleted(context: NotificationContext): Promise<void> {
    await this.createForEvent('JOB_COMPLETED', context, {
      title: `Job completed · ${context.reference}`,
      message: `${context.actorName} marked ${context.reference} as completed.`,
      linkForRole: (role) => role === Role.CLIENT
        ? context.jobType === 'LEAK' ? `/client/leaks/${encodeURIComponent(context.reference)}`
          : context.jobType === 'ROOFING_PM' ? `/client/roofing-pms/${encodeURIComponent(context.reference)}` : '/client/clients'
        : role === Role.CUSTODIAN ? '/custodian/history' : `/jobs/${encodeURIComponent(context.reference)}`,
    });
  }

  async notifyJobClaimed(context: NotificationContext): Promise<void> {
    const roleLabel = context.roleLabel || 'Team member';
    await this.createForEvent('JOB_CLAIMED', context, {
      title: `Job claimed · ${context.reference}`,
      message: `${context.actorName} claimed the ${roleLabel} slot for ${context.reference}.`,
      linkForRole: (role) => role === Role.CLIENT
        ? context.jobType === 'LEAK' ? `/client/leaks/${encodeURIComponent(context.reference)}`
          : context.jobType === 'ROOFING_PM' ? `/client/roofing-pms/${encodeURIComponent(context.reference)}` : '/client/clients'
        : role === Role.CUSTODIAN ? '/custodian/history' : `/jobs/${encodeURIComponent(context.reference)}`,
    });
  }

  private async createForEvent(
    type: NotificationEvent,
    context: NotificationContext,
    copy: { title: string; message: string; linkForRole: (role: Role) => string },
  ): Promise<void> {
    try {
      const clientId = context.clientId || null;
      const recipients = await this.prisma.user.findMany({
        where: {
          disabledAt: null,
          id: { not: context.actorId },
          OR: [
            { role: { in: [Role.ADMIN, Role.MANAGER, Role.WORKER] } },
            ...(clientId ? [{ clientId, role: Role.CLIENT }] : []),
          ],
        },
        select: { id: true, role: true },
      });
      if (!recipients.length) return;

      const rows = await this.prisma.notification.createManyAndReturn({
        data: recipients.map((recipient) => ({
          userId: recipient.id,
          type,
          title: copy.title,
          message: copy.message,
          link: copy.linkForRole(recipient.role),
          entityType: 'Job',
          entityId: context.reference,
          metadata: {
            reference: context.reference,
            actorName: context.actorName,
            buildingName: context.buildingName || null,
            roleLabel: context.roleLabel || null,
          },
        })),
      });

      for (const row of rows) {
        this.gateway.emitToUser(row.userId, 'notification:new', row);
      }
    } catch (error) {
      // A notification outage must never roll back or fail the job/report action.
      this.logger.error(
        `Could not persist/broadcast ${type} notification for ${context.reference}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async list(userId: string, requestedLimit?: string) {
    const parsed = requestedLimit === undefined ? 10 : Number(requestedLimit);
    const limit = Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 30) : 10;
    const [data, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { data, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, readAt: true },
    });
    if (!notification) throw new NotFoundException('Notification not found.');
    if (!notification.readAt) {
      await this.prisma.notification.updateMany({
        where: { id: notificationId, userId, readAt: null },
        data: { readAt: new Date() },
      });
    }
    return { success: true };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { success: true, updated: result.count };
  }
}
