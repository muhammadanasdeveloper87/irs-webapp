import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { createRefreshToken, hashPassword, hashRefreshToken } from '../auth/auth.crypto';

type TeamRole = 'Admin' | 'Technician';
type AvailabilityStatus = 'On duty' | 'Off today';

const teamUserSelect = {
  id: true,
  username: true,
  email: true,
  name: true,
  role: true,
  skills: true,
  availabilityStatus: true,
  disabledAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class TeamService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Enter a valid email address.');
    }
    return email;
  }

  private parseRole(value: unknown): Role {
    if (value === 'Admin' || value === Role.ADMIN) return Role.ADMIN;
    if (value === 'Technician' || value === Role.WORKER) return Role.WORKER;
    throw new BadRequestException('Role must be Admin or Technician.');
  }

  private roleLabel(role: Role): TeamRole {
    return role === Role.ADMIN ? 'Admin' : 'Technician';
  }

  private serializeMember(user: Prisma.UserGetPayload<{ select: typeof teamUserSelect }>) {
    const isAdmin = user.role === Role.ADMIN;
    const inactive = Boolean(user.disabledAt);
    const availability = inactive ? 'Inactive' : isAdmin ? 'Admin' : user.availabilityStatus;
    const workload = isAdmin
      ? {
          text: 'Full Oversight',
          capacityText: 'Administrative Lead',
          percentage: 100,
          note: 'Workload details will be available with Jobs integration.',
        }
      : {
          text: '0 of 8 jobs',
          capacityText: '0% of weekly capacity',
          percentage: 0,
          note: 'Job assignment details will be available with Jobs integration.',
        };

    return {
      id: user.id,
      name: user.name,
      email: user.email ?? '',
      role: this.roleLabel(user.role),
      jobs: isAdmin ? '—' : 0,
      capacity: isAdmin ? '—' : '0%',
      skills: isAdmin ? 'All' : user.skills || 'Roofing',
      status: availability,
      activeStatus: inactive ? 'Inactive' : 'Active',
      subtitle: `${this.roleLabel(user.role)} · ${user.email ?? user.username}`,
      workload,
      // Jobs are still a mock-data module; keep these collections empty until Jobs is database-backed.
      assignedJobs: [],
      recentJobs: [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async list(query: Record<string, string | undefined>) {
    const where: Prisma.UserWhereInput = {
      role: { in: [Role.ADMIN, Role.WORKER] },
    };

    const status = (query.status || 'all').toLowerCase();
    if (!['all', 'active', 'inactive'].includes(status)) {
      throw new BadRequestException('status must be all, active, or inactive.');
    }
    if (status === 'active') where.disabledAt = null;
    if (status === 'inactive') where.disabledAt = { not: null };

    if (query.role) where.role = this.parseRole(query.role);
    if (query.availabilityStatus) {
      if (!['On duty', 'Off today', 'Admin'].includes(query.availabilityStatus)) {
        throw new BadRequestException('Availability status must be On duty or Off today.');
      }
      if (query.availabilityStatus === 'Admin') where.role = Role.ADMIN;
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

    const existingUser = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username: email }] },
      select: { id: true },
    });
    if (existingUser) throw new ConflictException('A team account already exists for this email address.');

    const pending = await this.prisma.teamInvitation.findFirst({
      where: { email, acceptedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (pending) throw new ConflictException('An active invitation already exists for this email address.');

    const token = createRefreshToken();
    const tokenHash = hashRefreshToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const expired = await this.prisma.teamInvitation.findFirst({
      where: { email, acceptedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    if (expired) {
      await this.prisma.teamInvitation.update({
        where: { id: expired.id },
        data: { name, role, tokenHash, expiresAt, createdById: creator.id, createdAt: new Date() },
      });
    } else {
      await this.prisma.teamInvitation.create({
        data: { name, email, role, tokenHash, expiresAt, createdById: creator.id },
      });
    }

    const frontendUrl = (process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    return {
      success: true,
      email,
      expiresAt,
      inviteUrl: `${frontendUrl}/accept-invite?token=${encodeURIComponent(token)}`,
      delivery: 'manual-link',
    };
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
    if (typeof body.password !== 'string' || body.password.length > 128) {
      throw new BadRequestException('Enter a valid password.');
    }
    const password = body.password;
    if (password.length < 12) throw new BadRequestException('Password must be at least 12 characters long.');

    const tokenHash = hashRefreshToken(token);
    const invitation = await this.prisma.teamInvitation.findFirst({
      where: { tokenHash, acceptedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!invitation) throw new NotFoundException('This invitation is invalid, expired, or already accepted.');

    const passwordHash = await hashPassword(password);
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
          role: invitation.role,
          skills: invitation.role === Role.ADMIN ? 'All' : 'Roofing',
          availabilityStatus: 'On duty',
        },
      });
    });

    return { success: true, message: 'Invitation accepted. You can now sign in using your email and password.' };
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: { in: [Role.ADMIN, Role.WORKER] } },
      select: teamUserSelect,
    });
    if (!existing) throw new NotFoundException('Team member not found.');

    const data: Prisma.UserUncheckedUpdateInput = {};
    if ('name' in body) {
      const name = this.requiredText(body.name, 'Full name', 160);
      data.name = name;
    }
    if ('email' in body) {
      const email = this.normalizeEmail(body.email);
      const duplicate = await this.prisma.user.findFirst({
        where: { id: { not: id }, OR: [{ email }, { username: email }] },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('Another team member already uses this email address.');
      data.email = email;
      // Newly invited accounts use their email as username. Preserve legacy usernames for existing accounts.
      if (existing.email && existing.username.toLowerCase() === existing.email.toLowerCase()) {
        data.username = email;
      }
    }
    if ('role' in body) {
      const role = this.parseRole(body.role);
      data.role = role;
      if (role === Role.ADMIN) data.skills = 'All';
      else if (existing.role === Role.ADMIN) data.skills = 'Roofing';
    }
    if (Object.keys(data).length === 0) throw new BadRequestException('Provide at least one supported team member field to update.');

    const updated = await this.prisma.user.update({ where: { id }, data, select: teamUserSelect });
    return this.serializeMember(updated);
  }

  async deactivate(id: string, actor: AuthenticatedUser) {
    if (id === actor.id) throw new BadRequestException('You cannot deactivate your own account.');
    const existing = await this.prisma.user.findFirst({
      where: { id, role: { in: [Role.ADMIN, Role.WORKER] } },
      select: { id: true, disabledAt: true },
    });
    if (!existing) throw new NotFoundException('Team member not found.');
    if (!existing.disabledAt) {
      const now = new Date();
      await this.prisma.$transaction([
        this.prisma.user.update({ where: { id }, data: { disabledAt: now } }),
        this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } }),
      ]);
    }
    return { success: true, activeStatus: 'Inactive' };
  }

  async activate(id: string) {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: { in: [Role.ADMIN, Role.WORKER] } },
      select: { id: true, disabledAt: true },
    });
    if (!existing) throw new NotFoundException('Team member not found.');
    if (existing.disabledAt) await this.prisma.user.update({ where: { id }, data: { disabledAt: null } });
    return { success: true, activeStatus: 'Active' };
  }
}
