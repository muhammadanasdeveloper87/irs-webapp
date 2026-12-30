import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { SmtpMailerService } from '../email/smtp-mailer.service';
import { createRefreshToken, hashPassword, hashRefreshToken } from '../auth/auth.crypto';

type TeamRole = 'Admin' | 'Manager' | 'Technician';
type AvailabilityStatus = 'On duty' | 'Off today';

const teamUserSelect = {
  id: true,
  username: true,
  email: true,
  name: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  skills: true,
  availabilityStatus: true,
  disabledAt: true,
  createdAt: true,
  updatedAt: true,
  jobAssignments: {
    where: { job: { archivedAt: null } },
    orderBy: { assignedAt: 'desc' },
    include: { job: { select: { reference: true, type: true, status: true } } },
  },
  managerJobs: {
    where: { archivedAt: null },
    orderBy: { updatedAt: 'desc' },
    select: { reference: true, type: true, status: true },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class TeamService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SmtpMailerService) private readonly mailer: SmtpMailerService,
  ) {}

  private optionalText(value: unknown, field: string, maxLength: number): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string.`);
    const normalized = value.trim();
    if (normalized.length > maxLength) throw new BadRequestException(`${field} must be ${maxLength} characters or fewer.`);
    return normalized || null;
  }

  private requiredText(value: unknown, field: string, maxLength: number): string {
    const normalized = this.optionalText(value, field, maxLength);
    if (!normalized) throw new BadRequestException(`${field} is required.`);
    return normalized;
  }

  private normalizeEmail(value: unknown): string {
    const email = this.requiredText(value, 'Email', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Enter a valid email address.');
    return email;
  }

  private parseRole(value: unknown): Role {
    if (value === 'Admin' || value === Role.ADMIN) return Role.ADMIN;
    if (value === 'Manager' || value === Role.MANAGER) return Role.MANAGER;
    if (value === 'Technician' || value === Role.WORKER) return Role.WORKER;
    throw new BadRequestException('Role must be Admin, Manager, or Technician.');
  }

  private roleLabel(role: Role): TeamRole {
    if (role === Role.ADMIN) return 'Admin';
    if (role === Role.MANAGER) return 'Manager';
    return 'Technician';
  }

  private isLeadership(role: Role): boolean {
    return role === Role.ADMIN || role === Role.MANAGER;
  }

  private serializeMember(user: Prisma.UserGetPayload<{ select: typeof teamUserSelect }>) {
    const isAdmin = user.role === Role.ADMIN;
    const isManager = user.role === Role.MANAGER;
    const inactive = Boolean(user.disabledAt);
    const memberJobs = [...user.jobAssignments.map(({ job }) => job), ...user.managerJobs];
    const openJobCount = memberJobs.filter((job) => job.status !== 'COMPLETED').length;
    const capacityPercent = Math.min(100, Math.round((openJobCount / 8) * 100));
    const availability = inactive ? 'Inactive' : isAdmin ? 'Admin' : isManager ? 'Manager' : user.availabilityStatus;
    const workload = this.isLeadership(user.role)
      ? {
          text: 'Full Oversight',
          capacityText: 'Administrative Lead',
          percentage: 100,
          note: 'Managers and Admins can oversee every job.',
        }
      : {
          text: `${openJobCount} of 8 jobs`,
          capacityText: `${capacityPercent}% of weekly capacity`,
          percentage: capacityPercent,
          note: 'Based on active jobs directly assigned to this technician.',
        };

    return {
      id: user.id,
      name: user.name,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      phone: user.phone ?? '',
      email: user.email ?? '',
      role: this.roleLabel(user.role),
      jobs: this.isLeadership(user.role) ? '—' : openJobCount,
      capacity: this.isLeadership(user.role) ? '—' : `${capacityPercent}%`,
      skills: this.isLeadership(user.role) ? 'All' : user.skills || 'Roofing',
      status: availability,
      activeStatus: inactive ? 'Inactive' : 'Active',
      subtitle: `${this.roleLabel(user.role)} · ${user.email ?? user.username}`,
      workload,
      assignedJobs: memberJobs.map((job) => ({
        job: job.reference,
        due: '—',
        status: job.status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
        priority: '—',
      })),
      recentJobs: memberJobs.slice(0, 5).map((job) => ({
        reference: job.reference,
        type: job.type === 'ROOFING_PM' ? 'Roofing PM' : job.type === 'HVAC_PM' ? 'HVAC PM' : job.type === 'CUSTOM' ? 'Custom Assignment' : 'Leak',
        status: job.status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
      })),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async list(query: Record<string, string | undefined>) {
    const where: Prisma.UserWhereInput = {
      role: { in: [Role.ADMIN, Role.MANAGER, Role.WORKER] },
    };

    const status = (query.status || 'all').toLowerCase();
    if (!['all', 'active', 'inactive'].includes(status)) {
      throw new BadRequestException('status must be all, active, or inactive.');
    }
    if (status === 'active') where.disabledAt = null;
    if (status === 'inactive') where.disabledAt = { not: null };

    if (query.role) where.role = this.parseRole(query.role);
    if (query.availabilityStatus) {
      if (!['On duty', 'Off today', 'Admin', 'Manager'].includes(query.availabilityStatus)) {
        throw new BadRequestException('Availability status must be On duty, Off today, Admin, or Manager.');
      }
      if (query.availabilityStatus === 'Admin') where.role = Role.ADMIN;
      else if (query.availabilityStatus === 'Manager') where.role = Role.MANAGER;
      else where.availabilityStatus = query.availabilityStatus;
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { username: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await this.prisma.user.findMany({
      where,
      select: teamUserSelect,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      take: 100,
    });

    return { data: users.map((user) => this.serializeMember(user)) };
  }

  async createInvitation(body: Record<string, unknown>, creator: AuthenticatedUser) {
    const name = this.requiredText(body.name, 'Full name', 160);
    const email = this.normalizeEmail(body.email);
    const role = this.parseRole(body.role ?? 'Technician');
    if (role === Role.ADMIN) throw new BadRequestException('Only Manager or Technician accounts can be created from Team Management.');

    const existingUser = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username: email }] },
      select: { id: true },
    });
    if (existingUser) throw new ConflictException('A team account already exists for this email address.');

    const token = createRefreshToken();
    const tokenHash = hashRefreshToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    // Re-inviting the same email replaces the earlier link, so a lost or failed email can be sent again.
    const previous = await this.prisma.teamInvitation.findFirst({
      where: { email, acceptedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    if (previous) {
      await this.prisma.teamInvitation.update({
        where: { id: previous.id },
        data: { name, role, tokenHash, expiresAt, createdById: creator.id, createdAt: new Date() },
      });
    } else {
      await this.prisma.teamInvitation.create({
        data: { name, email, role, tokenHash, expiresAt, createdById: creator.id },
      });
    }

    const frontendUrl = (process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    // The link is only ever sent to the invited email address, never returned to the admin UI.
    try {
      await this.mailer.sendTeamInvitationEmail({
        to: email,
        recipientName: name,
        roleLabel: this.roleLabel(role),
        setupUrl: `${frontendUrl}/accept-invite?token=${encodeURIComponent(token)}`,
        expiresAt,
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('[TEAM INVITATION EMAIL ERROR]', errorMessage);
      throw new ServiceUnavailableException(`Invitation email could not be sent: ${errorMessage}`);
    }

    return { success: true, email, expiresAt, message: `Invitation email sent to ${email}.` };
  }

  async validateInvitation(tokenInput: string) {
    const token = this.requiredText(tokenInput, 'Invitation token', 256);
    const invitation = await this.prisma.teamInvitation.findFirst({
      where: { tokenHash: hashRefreshToken(token), acceptedAt: null, expiresAt: { gt: new Date() } },
      select: { name: true, email: true, role: true, expiresAt: true },
    });
    if (!invitation) throw new NotFoundException('This invitation is invalid, expired, or already accepted.');
    return {
      name: invitation.name,
      email: invitation.email,
      role: this.roleLabel(invitation.role),
      expiresAt: invitation.expiresAt,
    };
  }

  async acceptInvitation(body: Record<string, unknown>) {
    const token = this.requiredText(body.token, 'Invitation token', 256);
    if (typeof body.password !== 'string' || body.password.length > 128) throw new BadRequestException('Enter a valid password.');
    const password = body.password;
    if (password.length < 12) throw new BadRequestException('Password must be at least 12 characters long.');

    const tokenHash = hashRefreshToken(token);
    const invitation = await this.prisma.teamInvitation.findFirst({
      where: { tokenHash, acceptedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!invitation) throw new NotFoundException('This invitation is invalid, expired, or already accepted.');

    const passwordHash = await hashPassword(password);
    const invitationNameParts = invitation.name.trim().split(/\s+/).filter(Boolean);
    const firstName = invitationNameParts[0] || invitation.name;
    const lastName = invitationNameParts.slice(1).join(' ') || null;
    await this.prisma.$transaction(async (tx) => {
      const duplicate = await tx.user.findFirst({
        where: { OR: [{ email: invitation.email }, { username: invitation.email }] },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('A team account already exists for this email address.');

      const claimed = await tx.teamInvitation.updateMany({
        where: { id: invitation.id, tokenHash, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw new BadRequestException('This invitation has already been accepted.');

      await tx.user.create({
        data: {
          username: invitation.email,
          email: invitation.email,
          passwordHash,
          name: invitation.name,
          firstName,
          lastName,
          role: invitation.role,
          skills: this.isLeadership(invitation.role) ? 'All' : 'Roofing',
          availabilityStatus: 'On duty',
        },
      });
    });

    return { success: true, message: 'Invitation accepted. You can now sign in using your email and password.' };
  }

  async update(id: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: { in: [Role.MANAGER, Role.WORKER] } },
      select: teamUserSelect,
    });
    if (!existing) throw new NotFoundException('Team member not found.');

    const data: Prisma.UserUncheckedUpdateInput = {};
    if ('firstName' in body || 'lastName' in body) {
      const fallbackParts = existing.name.trim().split(/\s+/).filter(Boolean);
      const existingFirstName = existing.firstName || fallbackParts[0] || '';
      const existingLastName = existing.lastName || fallbackParts.slice(1).join(' ');
      const firstName = 'firstName' in body
        ? this.requiredText(body.firstName, 'First name', 80)
        : this.requiredText(existingFirstName, 'First name', 80);
      const lastName = 'lastName' in body
        ? this.requiredText(body.lastName, 'Last name', 80)
        : this.requiredText(existingLastName, 'Last name', 80);
      data.firstName = firstName;
      data.lastName = lastName;
      data.name = `${firstName} ${lastName}`.trim();
    } else if ('name' in body) {
      const fullName = this.requiredText(body.name, 'Full name', 160);
      const parts = fullName.split(/\s+/).filter(Boolean);
      data.name = fullName;
      data.firstName = parts[0] || null;
      data.lastName = parts.slice(1).join(' ') || null;
    }
    if ('phone' in body) {
      const phone = this.optionalText(body.phone, 'Phone', 40);
      if (phone) {
        const digits = phone.replace(/\D/g, '').length;
        if (digits < 10 || digits > 15) throw new BadRequestException('Enter a valid phone number.');
      }
      data.phone = phone;
    }
    if ('email' in body) {
      const email = this.normalizeEmail(body.email);
      const duplicate = await this.prisma.user.findFirst({
        where: { id: { not: id }, OR: [{ email }, { username: email }] },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('Another team member already uses this email address.');
      data.email = email;
      if (existing.email && existing.username.toLowerCase() === existing.email.toLowerCase()) data.username = email;
    }
    if ('role' in body) {
      const role = this.parseRole(body.role);
      if (role === Role.ADMIN) throw new BadRequestException('Team Management supports only Manager and Technician roles.');
      data.role = role;
      data.skills = this.isLeadership(role) ? 'All' : 'Roofing';
    }
    if (Object.keys(data).length === 0) throw new BadRequestException('Provide at least one supported team member field to update.');

    const nextRole = data.role as Role | undefined;
    if (existing.role === Role.MANAGER && nextRole && nextRole !== Role.MANAGER) {
      await this.prisma.$transaction(async (tx) => {
        const jobs = await tx.job.findMany({ where: { managerId: id, archivedAt: null }, select: { id: true, reference: true } });
        for (const job of jobs) {
          await tx.job.update({ where: { id: job.id }, data: { managerId: null } });
          await tx.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} removed ${existing.name} as Manager; ${job.reference} is available to Managers again.`, color: 'amber', eventType: 'MANAGER_ASSIGNMENT_CHANGED' } });
        }
        await tx.user.update({ where: { id }, data });
      });
      return this.serializeMember(await this.prisma.user.findUniqueOrThrow({ where: { id }, select: teamUserSelect }));
    }
    if (existing.role === Role.WORKER && nextRole && nextRole !== Role.WORKER) {
      const updated = await this.prisma.$transaction(async (tx) => {
        const assignments = await tx.jobAssignment.findMany({
          where: { userId: id, job: { archivedAt: null } },
          include: { job: { include: { assignments: { include: { user: { select: { name: true } } } } } } },
        });
        for (const assignment of assignments) {
          const oldAssignments = assignment.job.assignments;
          const remaining = oldAssignments.filter((item) => item.userId !== id);
          const allTeam = remaining.length === 0;
          await tx.jobAssignment.delete({ where: { jobId_userId: { jobId: assignment.jobId, userId: id } } });
          if (allTeam) await tx.job.update({ where: { id: assignment.jobId }, data: { isAllTeam: true } });
          await tx.jobDiary.create({
            data: {
              jobId: assignment.jobId,
              author: actor.name,
              text: `${actor.name} changed ${existing.name}'s role; their assignment was removed${allTeam ? ' and the job returned to All Team' : ''}.`,
              color: 'amber',
              eventType: 'ASSIGNMENT_CHANGED',
              metadata: {
                reason: 'TEAM_ROLE_CHANGED',
                removedUserId: id,
                removedUserName: existing.name,
                oldUserIds: oldAssignments.map((item) => item.userId),
                oldNames: oldAssignments.map((item) => item.user.name),
                newUserIds: remaining.map((item) => item.userId),
                newNames: remaining.map((item) => item.user.name),
                isAllTeam: allTeam,
              },
            },
          });
        }
        return tx.user.update({ where: { id }, data, select: teamUserSelect });
      });
      return this.serializeMember(updated);
    }

    const updated = await this.prisma.user.update({ where: { id }, data, select: teamUserSelect });
    return this.serializeMember(updated);
  }

  async deactivate(id: string, actor: AuthenticatedUser) {
    if (id === actor.id) throw new BadRequestException('You cannot deactivate your own account.');
    const existing = await this.prisma.user.findFirst({
      where: { id, role: { in: [Role.MANAGER, Role.WORKER] } },
      select: { id: true, name: true, disabledAt: true },
    });
    if (!existing) throw new NotFoundException('Manager or Technician not found.');
    if (!existing.disabledAt) {
      const now = new Date();
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({ where: { id }, data: { disabledAt: now } });
        await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        const managerJobs = await tx.job.findMany({ where: { managerId: id, archivedAt: null }, select: { id: true, reference: true } });
        for (const job of managerJobs) {
          await tx.job.update({ where: { id: job.id }, data: { managerId: null } });
          await tx.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} deactivated ${existing.name}; ${job.reference} is available to Managers again.`, color: 'amber', eventType: 'MANAGER_ASSIGNMENT_CHANGED' } });
        }
        const assignments = await tx.jobAssignment.findMany({
          where: { userId: id, job: { archivedAt: null } },
          include: { job: { include: { assignments: { include: { user: { select: { name: true } } } } } } },
        });
        for (const assignment of assignments) {
          const oldAssignments = assignment.job.assignments;
          const remaining = oldAssignments.filter((item) => item.userId !== id);
          const allTeam = remaining.length === 0;
          await tx.jobAssignment.delete({ where: { jobId_userId: { jobId: assignment.jobId, userId: id } } });
          if (allTeam) {
            await tx.job.update({ where: { id: assignment.jobId }, data: { isAllTeam: true } });
          }
          await tx.jobDiary.create({
            data: {
              jobId: assignment.jobId,
              author: actor.name,
              text: allTeam
                ? `${actor.name} deactivated ${existing.name}; ${assignment.job.reference} returned to All Team.`
                : `${actor.name} deactivated ${existing.name}; their assignment was removed from ${assignment.job.reference}.`,
              color: 'amber',
              eventType: 'ASSIGNMENT_CHANGED',
              metadata: {
                reason: 'TEAM_MEMBER_DEACTIVATED',
                removedUserId: id,
                removedUserName: existing.name,
                oldUserIds: oldAssignments.map((item) => item.userId),
                oldNames: oldAssignments.map((item) => item.user.name),
                newUserIds: remaining.map((item) => item.userId),
                newNames: remaining.map((item) => item.user.name),
                isAllTeam: allTeam,
              },
            },
          });
        }
      });
    }
    return { success: true, activeStatus: 'Inactive' };
  }

  async activate(id: string) {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: { in: [Role.MANAGER, Role.WORKER] } },
      select: { id: true, disabledAt: true },
    });
    if (!existing) throw new NotFoundException('Manager or Technician not found.');
    if (existing.disabledAt) await this.prisma.user.update({ where: { id }, data: { disabledAt: null } });
    return { success: true, activeStatus: 'Active' };
  }
}
