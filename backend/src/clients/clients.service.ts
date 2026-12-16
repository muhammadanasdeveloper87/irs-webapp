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
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private optionalText(value: unknown, field: string, maxLength: number): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string.`);
    const normalized = value.trim();
    if (normalized.length > maxLength) throw new BadRequestException(`${field} must be ${maxLength} characters or fewer.`);
    return normalized || null;
  }

  private validateEmail(email: string | null | undefined): void {
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Enter a valid email address.');
    }
  }

  private validateServices(value: unknown): ClientServices {
    if (typeof value !== 'string' || !Object.values(ClientServices).includes(value as ClientServices)) {
      throw new BadRequestException('Services must be ROOFING, HVAC, or BOTH.');
    }
    return value as ClientServices;
  }

  private validatePortalStatus(value: unknown): ClientPortalStatus {
    if (typeof value !== 'string' || !Object.values(ClientPortalStatus).includes(value as ClientPortalStatus)) {
      throw new BadRequestException('Portal status must be ACTIVE, INVITED, or NOT_SETUP.');
    }
    return value as ClientPortalStatus;
  }

  private buildCreateData(body: Record<string, unknown>): Prisma.ClientCreateInput {
    const name = this.optionalText(body.name, 'Organization name', 160);
    if (!name) throw new BadRequestException('Organization name is required.');
    const contactName = this.optionalText(body.contactName, 'Primary contact', 160);
    const address = this.optionalText(body.address, 'Address', 500);
    const phone = this.optionalText(body.phone, 'Phone', 40);
    const email = this.optionalText(body.email, 'Email', 254);
    this.validateEmail(email);

    return {
      name,
      contactName,
      address,
      phone,
      email: email?.toLowerCase() ?? null,
      services: body.services === undefined ? ClientServices.ROOFING : this.validateServices(body.services),
      portalStatus: body.portalStatus === undefined ? ClientPortalStatus.NOT_SETUP : this.validatePortalStatus(body.portalStatus),
    };
  }

  private buildUpdateData(body: Record<string, unknown>): Prisma.ClientUpdateInput {
    const data: Prisma.ClientUpdateInput = {};
    if ('name' in body) {
      const name = this.optionalText(body.name, 'Organization name', 160);
      if (!name) throw new BadRequestException('Organization name cannot be empty.');
      data.name = name;
    }
    if ('contactName' in body) data.contactName = this.optionalText(body.contactName, 'Primary contact', 160);
    if ('address' in body) data.address = this.optionalText(body.address, 'Address', 500);
    if ('phone' in body) data.phone = this.optionalText(body.phone, 'Phone', 40);
    if ('email' in body) {
      const email = this.optionalText(body.email, 'Email', 254);
      this.validateEmail(email);
      data.email = email?.toLowerCase() ?? null;
    }
    if ('services' in body) data.services = this.validateServices(body.services);
    if ('portalStatus' in body) data.portalStatus = this.validatePortalStatus(body.portalStatus);
    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one supported client field to update.');
    }
    return data;
  }

  private parsePositiveInteger(value: string | undefined, fallback: number, field: string): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) throw new BadRequestException(`${field} must be a positive integer.`);
    return parsed;
  }

  async list(user: AuthenticatedUser, query: ClientListQuery) {
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');
    if (limit > 100) throw new BadRequestException('limit cannot exceed 100.');

    const requestedStatus = (query.status || 'active').toLowerCase() as ClientListStatus;
    if (!['active', 'archived', 'all'].includes(requestedStatus)) {
      throw new BadRequestException('status must be active, archived, or all.');
    }

    const where: Prisma.ClientWhereInput = {};
    if (user.role === Role.CLIENT || user.role === Role.MANAGER) {
      if (!user.clientId) throw new ForbiddenException('This account is not linked to a client profile.');
      where.id = user.clientId;
      where.archivedAt = null;
    } else if (requestedStatus === 'active') {
      where.archivedAt = null;
    } else if (requestedStatus === 'archived') {
      where.archivedAt = { not: null };
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { contactName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (query.services) where.services = this.validateServices(query.services);
    if (query.portalStatus) where.portalStatus = this.validatePortalStatus(query.portalStatus);

    const [total, clients] = await this.prisma.$transaction([
      this.prisma.client.count({ where }),
      this.prisma.client.findMany({
        where,
        orderBy: [{ name: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: { _count: { select: { buildings: true } } },
      }),
    ]);

    return {
      data: clients.map(({ _count, ...client }) => ({ ...client, buildingCount: _count.buildings })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const where: Prisma.ClientWhereInput = { id };
    if (user.role === Role.CLIENT || user.role === Role.MANAGER) {
      if (!user.clientId || user.clientId !== id) throw new NotFoundException('Client not found.');
      where.archivedAt = null;
    }

    const client = await this.prisma.client.findFirst({
      where,
      include: {
        buildings: {
          where: { archivedAt: null },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, address: true, type: true },
        },
      },
    });
    if (!client) throw new NotFoundException('Client not found.');
    return { ...client, buildingCount: client.buildings.length };
  }

  async create(body: Record<string, unknown>) {
    const data = this.buildCreateData(body);
    const duplicate = await this.prisma.client.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' }, archivedAt: null },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('An active client with this organization name already exists.');
    return { ...(await this.prisma.client.create({ data })), buildingCount: 0 };
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.client.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Client not found.');
    if (existing.archivedAt) throw new BadRequestException('Restore this client before editing its profile.');

    const data = this.buildUpdateData(body);
    if (typeof data.name === 'string') {
      const duplicate = await this.prisma.client.findFirst({
        where: { id: { not: id }, name: { equals: data.name, mode: 'insensitive' }, archivedAt: null },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('Another active client already uses this organization name.');
    }

    const client = await this.prisma.client.update({ where: { id }, data });
    const buildingCount = await this.prisma.building.count({ where: { clientId: id } });
    return { ...client, buildingCount };
  }

  async archive(id: string) {
    const existing = await this.prisma.client.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Client not found.');
    if (existing.archivedAt) return { success: true, archivedAt: existing.archivedAt };
    const archivedAt = new Date();
    await this.prisma.client.update({ where: { id }, data: { archivedAt } });
    return { success: true, archivedAt };
  }

  async restore(id: string) {
    const existing = await this.prisma.client.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Client not found.');
    if (!existing.archivedAt) return { success: true, archivedAt: null };
    await this.prisma.client.update({ where: { id }, data: { archivedAt: null } });
    return { success: true, archivedAt: null };
  }
}
