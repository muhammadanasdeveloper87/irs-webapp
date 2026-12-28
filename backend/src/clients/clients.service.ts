
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  ClientPortalStatus,
  ClientServices,
  Prisma,
  Role,
} from '@prisma/client';

import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import {
  createRefreshToken,
  hashPassword,
  hashRefreshToken,
} from '../auth/auth.crypto';
import { SmtpMailerService } from '../email/smtp-mailer.service';

type ClientListStatus = 'active' | 'archived' | 'all';

interface ClientListQuery {
  search?: string;
  status?: string;
  services?: string;
  portalStatus?: string;
  page?: string;
  limit?: string;
}

@Injectable()
export class ClientsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(SmtpMailerService)
    private readonly mailer: SmtpMailerService,
  ) { }

  private optionalText(
    value: unknown,
    field: string,
    maxLength: number,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;

    if (typeof value !== 'string') {
      throw new BadRequestException(`${field} must be a string.`);
    }

    const normalized = value.trim();

    if (normalized.length > maxLength) {
      throw new BadRequestException(
        `${field} must be ${maxLength} characters or fewer.`,
      );
    }

    return normalized || null;
  }

  private validateEmail(email: string | null | undefined): void {
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Enter a valid email address.');
    }
  }

  private validateServices(value: unknown): ClientServices {
    if (
      typeof value !== 'string' ||
      !Object.values(ClientServices).includes(value as ClientServices)
    ) {
      throw new BadRequestException(
        'Services must be ROOFING, HVAC, or BOTH.',
      );
    }

    return value as ClientServices;
  }

  private validatePortalStatus(value: unknown): ClientPortalStatus {
    if (
      typeof value !== 'string' ||
      !Object.values(ClientPortalStatus).includes(
        value as ClientPortalStatus,
      )
    ) {
      throw new BadRequestException(
        'Portal status must be ACTIVE, INVITED, or NOT_SETUP.',
      );
    }

    return value as ClientPortalStatus;
  }

  private buildCreateData(
    body: Record<string, unknown>,
  ): Prisma.ClientCreateInput {
    const name = this.optionalText(
      body.name,
      'Organization name',
      160,
    );

    if (!name) {
      throw new BadRequestException(
        'Organization name is required.',
      );
    }

    const contactName = this.optionalText(
      body.contactName,
      'Primary contact',
      160,
    );

    const address = this.optionalText(
      body.address,
      'Address',
      500,
    );

    const phone = this.optionalText(
      body.phone,
      'Phone',
      40,
    );

    const email = this.optionalText(
      body.email,
      'Email',
      254,
    );

    this.validateEmail(email);

    // New clients are invited by default.
    const portalStatus =
      body.portalStatus === undefined
        ? ClientPortalStatus.INVITED
        : this.validatePortalStatus(body.portalStatus);

    // An administrator cannot manually activate a portal.
    // The client becomes ACTIVE after successfully setting a password.
    if (portalStatus === ClientPortalStatus.ACTIVE) {
      throw new BadRequestException(
        'A client portal becomes active only after the client creates a password.',
      );
    }

    if (portalStatus === ClientPortalStatus.INVITED && !email) {
      throw new BadRequestException(
        'Email is required when Client portal status is Invited.',
      );
    }

    return {
      name,
      contactName,
      address,
      phone,
      email: email?.toLowerCase() ?? null,
      services:
        body.services === undefined
          ? ClientServices.ROOFING
          : this.validateServices(body.services),
      portalStatus,
    };
  }

  private buildUpdateData(
    body: Record<string, unknown>,
  ): Prisma.ClientUpdateInput {
    const data: Prisma.ClientUpdateInput = {};

    if ('name' in body) {
      const name = this.optionalText(
        body.name,
        'Organization name',
        160,
      );

      if (!name) {
        throw new BadRequestException(
          'Organization name cannot be empty.',
        );
      }

      data.name = name;
    }

    if ('contactName' in body) {
      data.contactName = this.optionalText(
        body.contactName,
        'Primary contact',
        160,
      );
    }

    if ('address' in body) {
      data.address = this.optionalText(
        body.address,
        'Address',
        500,
      );
    }

    if ('phone' in body) {
      data.phone = this.optionalText(
        body.phone,
        'Phone',
        40,
      );
    }

    if ('email' in body) {
      const email = this.optionalText(
        body.email,
        'Email',
        254,
      );

      this.validateEmail(email);
      data.email = email?.toLowerCase() ?? null;
    }

    if ('services' in body) {
      data.services = this.validateServices(body.services);
    }

    if ('portalStatus' in body) {
      data.portalStatus = this.validatePortalStatus(
        body.portalStatus,
      );
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        'Provide at least one supported client field to update.',
      );
    }

    return data;
  }

  private parsePositiveInteger(
    value: string | undefined,
    fallback: number,
    field: string,
  ): number {
    if (value === undefined || value === '') return fallback;

    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(
        `${field} must be a positive integer.`,
      );
    }

    return parsed;
  }

  // =========================================================
  // LIST CLIENTS
  // =========================================================

  async list(
    user: AuthenticatedUser,
    query: ClientListQuery,
  ) {
    const page = this.parsePositiveInteger(
      query.page,
      1,
      'page',
    );

    const limit = this.parsePositiveInteger(
      query.limit,
      25,
      'limit',
    );

    if (limit > 100) {
      throw new BadRequestException(
        'limit cannot exceed 100.',
      );
    }

    const requestedStatus = (
      query.status || 'active'
    ).toLowerCase() as ClientListStatus;

    if (
      !['active', 'archived', 'all'].includes(
        requestedStatus,
      )
    ) {
      throw new BadRequestException(
        'status must be active, archived, or all.',
      );
    }

    const where: Prisma.ClientWhereInput = {};

    if (
      user.role === Role.CLIENT ||
      user.role === Role.MANAGER
    ) {
      if (!user.clientId) {
        throw new ForbiddenException(
          'This account is not linked to a client profile.',
        );
      }

      where.id = user.clientId;
      where.archivedAt = null;
    } else if (requestedStatus === 'active') {
      where.archivedAt = null;
    } else if (requestedStatus === 'archived') {
      where.archivedAt = { not: null };
    }

    const search = query.search?.trim();

    if (search) {
      if (search.length > 120) {
        throw new BadRequestException(
          'Search must be 120 characters or fewer.',
        );
      }

      where.OR = [
        {
          name: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          contactName: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          email: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          phone: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          address: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    if (query.services) {
      where.services = this.validateServices(
        query.services,
      );
    }

    if (query.portalStatus) {
      where.portalStatus = this.validatePortalStatus(
        query.portalStatus,
      );
    }

    const [total, clients] = await this.prisma.$transaction([
      this.prisma.client.count({ where }),

      this.prisma.client.findMany({
        where,
        orderBy: [
          { name: 'asc' },
          { createdAt: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: {
              buildings: true,
            },
          },
          users: { where: { role: Role.CUSTODIAN }, select: { username: true }, take: 1 },
        },
      }),
    ]);

    return {
      data: clients.map(({ _count, users, ...client }) => ({
        ...client,
        custodianUsername: user.role === Role.ADMIN ? (users[0]?.username ?? null) : null,
        buildingCount: _count.buildings,
      })),

      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // =========================================================
  // GET SINGLE CLIENT
  // =========================================================

  async findOne(
    id: string,
    user: AuthenticatedUser,
  ) {
    const where: Prisma.ClientWhereInput = { id };

    if (
      user.role === Role.CLIENT ||
      user.role === Role.MANAGER
    ) {
      if (!user.clientId || user.clientId !== id) {
        throw new NotFoundException('Client not found.');
      }

      where.archivedAt = null;
    }

    const client = await this.prisma.client.findFirst({
      where,
      include: {
        buildings: {
          where: {
            archivedAt: null,
          },
          orderBy: {
            name: 'asc',
          },
          select: {
            id: true,
            name: true,
            address: true,
            type: true,
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundException('Client not found.');
    }

    return {
      ...client,
      custodianUsername: user.role === Role.ADMIN ? await this.custodianUsername(id) : null,
      buildingCount: client.buildings.length,
    };
  }


  private async syncCustodianAccount(clientId: string, body: Record<string, unknown>, creating: boolean) {
    const usernameInput = body.custodianUsername;
    const passwordInput = body.custodianPassword;
    const existing = await this.prisma.user.findFirst({ where: { clientId, role: Role.CUSTODIAN }, select: { id: true, username: true } });
    if (usernameInput === undefined && passwordInput === undefined) {
      if (creating) throw new BadRequestException('Custodian username and password are required.');
      return existing?.username ?? null;
    }
    const username = this.optionalText(usernameInput, 'Custodian username', 120)?.toLowerCase();
    if (!username) throw new BadRequestException('Custodian username is required.');
    if (passwordInput !== undefined && passwordInput !== null && typeof passwordInput !== 'string') throw new BadRequestException('Custodian password must be text.');
    const password = typeof passwordInput === 'string' ? passwordInput : '';
    if (creating && password.length < 12) throw new BadRequestException('Custodian password must be at least 12 characters.');
    if (password && (password.length < 12 || password.length > 128)) throw new BadRequestException('Custodian password must be between 12 and 128 characters.');
    const duplicate = await this.prisma.user.findFirst({ where: { ...(existing ? { id: { not: existing.id } } : {}), username: { equals: username, mode: 'insensitive' } }, select: { id: true } });
    if (duplicate) throw new ConflictException('That custodian username is already in use.');
    const passwordHash = password ? await hashPassword(password) : undefined;
    if (existing) {
      await this.prisma.user.update({ where: { id: existing.id }, data: { username, ...(passwordHash ? { passwordHash } : {}) } });
      if (passwordHash) await this.prisma.session.updateMany({ where: { userId: existing.id, revokedAt: null }, data: { revokedAt: new Date() } });
    } else {
      if (!passwordHash) throw new BadRequestException('Custodian password is required when creating the custodian account.');
      await this.prisma.user.create({ data: { username, passwordHash, role: Role.CUSTODIAN, name: `${username} Custodian`, clientId, skills: 'All' } });
    }
    return username;
  }

  private async custodianUsername(clientId: string) {
    const custodian = await this.prisma.user.findFirst({ where: { clientId, role: Role.CUSTODIAN }, select: { username: true } });
    return custodian?.username ?? null;
  }

  // =========================================================
  // CREATE CLIENT
  // =========================================================

  async create(body: Record<string, unknown>) {
    const data = this.buildCreateData(body);

    const duplicate = await this.prisma.client.findFirst({
      where: {
        name: {
          equals: data.name,
          mode: 'insensitive',
        },
        archivedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (duplicate) {
      throw new ConflictException(
        'An active client with this organization name already exists.',
      );
    }

    const custodianUsername = this.optionalText(body.custodianUsername, 'Custodian username', 120)?.toLowerCase();
    if (!custodianUsername) throw new BadRequestException('Custodian username is required.');
    if (typeof body.custodianPassword !== 'string' || body.custodianPassword.length < 12 || body.custodianPassword.length > 128) throw new BadRequestException('Custodian password must be between 12 and 128 characters.');
    const custodianPasswordHash = await hashPassword(body.custodianPassword);
    const duplicateCustodian = await this.prisma.user.findFirst({ where: { username: { equals: custodianUsername, mode: 'insensitive' } }, select: { id: true } });
    if (duplicateCustodian) throw new ConflictException('That custodian username is already in use.');
    const client = await this.prisma.$transaction(async (tx) => {
      const created = await tx.client.create({ data });
      await tx.user.create({ data: { username: custodianUsername, passwordHash: custodianPasswordHash, role: Role.CUSTODIAN, name: `${custodianUsername} Custodian`, clientId: created.id, skills: 'All' } });
      return created;
    });

    let invitationDelivery:
      | { sent: boolean; message: string }
      | undefined;

    if (
      client.portalStatus === ClientPortalStatus.INVITED
    ) {
      try {
        invitationDelivery =
          await this.sendPortalPasswordSetup(client.id);
      } catch (error) {
        invitationDelivery = {
          sent: false,
          message:
            error instanceof Error
              ? error.message
              : 'The password setup invitation could not be created.',
        };
      }
    }

    return {
      ...client,
      custodianUsername,
      buildingCount: 0,
      ...(invitationDelivery
        ? { invitationDelivery }
        : {}),
    };
  }

  // =========================================================
  // UPDATE CLIENT
  // =========================================================

  async update(
    id: string,
    body: Record<string, unknown>,
  ) {
    const existing = await this.prisma.client.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Client not found.');
    }

    if (existing.archivedAt) {
      throw new BadRequestException(
        'Restore this client before editing its profile.',
      );
    }

    const data = this.buildUpdateData(body);

    // Portal activation must happen through password setup.
    if (
      data.portalStatus === ClientPortalStatus.ACTIVE &&
      existing.portalStatus !== ClientPortalStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'A client portal becomes active only after the client creates a password.',
      );
    }

    if (typeof data.name === 'string') {
      const duplicate = await this.prisma.client.findFirst({
        where: {
          id: { not: id },
          name: {
            equals: data.name,
            mode: 'insensitive',
          },
          archivedAt: null,
        },
        select: {
          id: true,
        },
      });

      if (duplicate) {
        throw new ConflictException(
          'Another active client already uses this organization name.',
        );
      }
    }

    const client = await this.prisma.client.update({
      where: { id },
      data,
    });
    const custodianUsername = await this.syncCustodianAccount(id, body, false);

    const buildingCount =
      await this.prisma.building.count({
        where: { clientId: id },
      });

    return {
      ...client,
      custodianUsername,
      buildingCount,
    };
  }

  // =========================================================
  // SEND / RESEND CLIENT PASSWORD SETUP EMAIL
  // =========================================================

  async sendPortalPasswordSetup(
    clientId: string,
  ): Promise<{ sent: boolean; message: string }> {
    const client = await this.prisma.client.findFirst({
      where: {
        id: clientId,
        archivedAt: null,
      },
    });

    if (!client) {
      throw new NotFoundException(
        'Client not found or archived.',
      );
    }

    if (!client.email) {
      throw new BadRequestException(
        'Add a client email address before sending a password setup link.',
      );
    }

    const email = client.email.trim().toLowerCase();

    // A client email must not be shared by another active client.
    const otherClient = await this.prisma.client.findFirst({
      where: {
        id: { not: client.id },
        email: {
          equals: email,
          mode: 'insensitive',
        },
        archivedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (otherClient) {
      throw new ConflictException(
        'Another active client already uses this email address. Each client portal needs a unique login email.',
      );
    }

    // Find an existing Client login linked to this organization.
    const linkedUser = await this.prisma.user.findFirst({
      where: {
        clientId: client.id,
        role: Role.CLIENT,
      },
      select: {
        id: true,
      },
    });

    // Prevent using an email address that belongs to a different account.
    const emailConflict = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username: email },
        ],
        ...(linkedUser
          ? { id: { not: linkedUser.id } }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (emailConflict) {
      throw new ConflictException(
        'This email address is already used by another account. Use a different client email address.',
      );
    }

    // Generate a secure one-time token.
    const token = createRefreshToken();

    const now = new Date();

    // Invitation expires after seven days.
    const expiresAt = new Date(
      now.getTime() + 7 * 24 * 60 * 60 * 1000,
    );

    // Invalidate older unused invitations and create a new one.
    await this.prisma.$transaction(async (tx) => {
      await tx.clientPortalInvitation.updateMany({
        where: {
          clientId: client.id,
          acceptedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          expiresAt: now,
        },
      });

      await tx.clientPortalInvitation.create({
        data: {
          clientId: client.id,
          email,
          tokenHash: hashRefreshToken(token),
          expiresAt,
        },
      });
    });

    const frontendUrl = (
      process.env.FRONTEND_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    const setupUrl =
      `${frontendUrl}/client-set-password?token=${encodeURIComponent(token)}`;

    // Send the password setup email through Brevo SMTP.
    try {
      await this.mailer.sendClientPasswordSetupEmail({
        to: email,
        recipientName:
          client.contactName || client.name,
        organizationName: client.name,
        setupUrl,
        expiresAt,
      });

      return {
        sent: true,
        message: `Password setup email sent to ${email}.`,
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error);

      console.error(
        '[CLIENT PORTAL EMAIL ERROR]',
        errorMessage,
      );

      return {
        sent: false,
        message: `Email could not be sent: ${errorMessage}`,
      };
    }
  }

  // =========================================================
  // VALIDATE CLIENT PASSWORD SETUP INVITATION
  // =========================================================

  async validatePortalInvitation(tokenInput: string) {
    const token = this.optionalText(
      tokenInput,
      'Invitation token',
      256,
    );

    if (!token) {
      throw new BadRequestException(
        'Invitation token is required.',
      );
    }

    const invitation =
      await this.prisma.clientPortalInvitation.findFirst({
        where: {
          tokenHash: hashRefreshToken(token),
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        include: {
          client: true,
        },
      });

    if (
      !invitation ||
      invitation.client.archivedAt ||
      invitation.client.email?.trim().toLowerCase() !==
      invitation.email
    ) {
      throw new NotFoundException(
        'This password setup link is invalid, expired, or no longer current.',
      );
    }

    return {
      name:
        invitation.client.contactName ||
        invitation.client.name,

      email: invitation.email,

      organizationName: invitation.client.name,

      expiresAt: invitation.expiresAt,
    };
  }

  // =========================================================
  // ACCEPT CLIENT INVITATION / CREATE OR RESET PASSWORD
  // =========================================================

  async acceptPortalInvitation(
    body: Record<string, unknown>,
  ) {
    const token = this.optionalText(
      body.token,
      'Invitation token',
      256,
    );

    if (!token) {
      throw new BadRequestException(
        'Invitation token is required.',
      );
    }

    const password = body.password;

    if (
      typeof password !== 'string' ||
      password.length < 12 ||
      password.length > 128
    ) {
      throw new BadRequestException(
        'Password must be between 12 and 128 characters.',
      );
    }

    const tokenHash = hashRefreshToken(token);
    const now = new Date();

    const invitation =
      await this.prisma.clientPortalInvitation.findFirst({
        where: {
          tokenHash,
          acceptedAt: null,
          expiresAt: { gt: now },
        },
        include: {
          client: true,
        },
      });

    if (
      !invitation ||
      invitation.client.archivedAt ||
      invitation.client.email?.trim().toLowerCase() !==
      invitation.email
    ) {
      throw new NotFoundException(
        'This password setup link is invalid, expired, or no longer current.',
      );
    }

    // Password is hashed using the same authentication method as other users.
    const passwordHash = await hashPassword(password);

    await this.prisma.$transaction(async (tx) => {
      // Atomically claim the invitation to prevent reuse.
      const claimed =
        await tx.clientPortalInvitation.updateMany({
          where: {
            id: invitation.id,
            tokenHash,
            acceptedAt: null,
            expiresAt: { gt: now },
          },
          data: {
            acceptedAt: now,
          },
        });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          'This password setup link has already been used.',
        );
      }

      // Check whether this client already has a portal user.
      const linkedUser = await tx.user.findFirst({
        where: {
          clientId: invitation.clientId,
          role: Role.CLIENT,
        },
        select: {
          id: true,
        },
      });

      // Prevent conflicting email or username accounts.
      const emailConflict = await tx.user.findFirst({
        where: {
          OR: [
            { email: invitation.email },
            { username: invitation.email },
          ],
          ...(linkedUser
            ? { id: { not: linkedUser.id } }
            : {}),
        },
        select: {
          id: true,
        },
      });

      if (emailConflict) {
        throw new ConflictException(
          'This email address is already used by another account. Contact your administrator.',
        );
      }

      const fullName =
        invitation.client.contactName ||
        invitation.client.name;

      const nameParts = fullName
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      const firstName =
        nameParts[0] || fullName;

      const lastName =
        nameParts.slice(1).join(' ') || null;

      if (linkedUser) {
        // Existing Client account: update its password and profile.
        await tx.user.update({
          where: {
            id: linkedUser.id,
          },
          data: {
            username: invitation.email,
            email: invitation.email,
            passwordHash,
            name: fullName,
            firstName,
            lastName,
            disabledAt: null,
          },
        });

        // Revoke all previous sessions after a password reset.
        await tx.session.updateMany({
          where: {
            userId: linkedUser.id,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });
      } else {
        // First password setup: create the Client login account.
        await tx.user.create({
          data: {
            username: invitation.email,
            email: invitation.email,
            passwordHash,
            role: Role.CLIENT,
            name: fullName,
            firstName,
            lastName,
            clientId: invitation.clientId,
          },
        });
      }

      // Activate the Client Portal only after password setup succeeds.
      await tx.client.update({
        where: {
          id: invitation.clientId,
        },
        data: {
          portalStatus: ClientPortalStatus.ACTIVE,
        },
      });

      // Expire any other outstanding setup links for this client.
      await tx.clientPortalInvitation.updateMany({
        where: {
          clientId: invitation.clientId,
          id: { not: invitation.id },
          acceptedAt: null,
        },
        data: {
          expiresAt: now,
        },
      });
    });

    return {
      success: true,
      message:
        'Your client portal password has been created. You can now sign in.',
    };
  }

  // =========================================================
  // ARCHIVE CLIENT
  // =========================================================

  async archive(id: string) {
    const existing = await this.prisma.client.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Client not found.');
    }

    if (existing.archivedAt) {
      return {
        success: true,
        archivedAt: existing.archivedAt,
      };
    }

    const archivedAt = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.client.update({ where: { id }, data: { archivedAt } });
      const custodians = await tx.user.findMany({ where: { clientId: id, role: Role.CUSTODIAN }, select: { id: true } });
      const ids = custodians.map((item) => item.id);
      if (ids.length) {
        await tx.user.updateMany({ where: { id: { in: ids } }, data: { disabledAt: archivedAt } });
        await tx.session.updateMany({ where: { userId: { in: ids }, revokedAt: null }, data: { revokedAt: archivedAt } });
      }
    });

    return {
      success: true,
      archivedAt,
    };
  }

  // =========================================================
  // RESTORE CLIENT
  // =========================================================

  async restore(id: string) {
    const existing = await this.prisma.client.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Client not found.');
    }

    if (!existing.archivedAt) {
      return {
        success: true,
        archivedAt: null,
      };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.client.update({ where: { id }, data: { archivedAt: null } });
      await tx.user.updateMany({ where: { clientId: id, role: Role.CUSTODIAN }, data: { disabledAt: null } });
    });

    return {
      success: true,
      archivedAt: null,
    };
  }
}
