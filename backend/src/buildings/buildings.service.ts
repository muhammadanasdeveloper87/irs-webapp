import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BuildingType, Prisma, Role } from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';

type BuildingStatus = 'active' | 'archived' | 'all';
interface BuildingListQuery {
  search?: string;
  status?: string;
  type?: string;
  clientId?: string;
  page?: string;
  limit?: string;
}

const buildingRelations = {
  client: { select: { id: true, name: true } },
  roofSections: {
    where: { archivedAt: null },
    select: {
      id: true,
      label: true,
      squareFeet: true,
      warranty: true,
      membrane: true,
      profile: true,
      deck: true,
      insulation: true,
      coping: true,
      wallType: true,
      installYear: true,
      lifeExpectancy: true,
      condition: true,
      notes: true,
    },
  },
  hvacUnits: {
    where: { archivedAt: null },
    select: { id: true },
  },
} satisfies Prisma.BuildingInclude;

@Injectable()
export class BuildingsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private optionalText(value: unknown, field: string, maxLength: number): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string.`);
    const normalized = value.trim();
    if (normalized.length > maxLength) {
      throw new BadRequestException(`${field} must be ${maxLength} characters or fewer.`);
    }
    return normalized || null;
  }

  private validateType(value: unknown): BuildingType {
    if (typeof value !== 'string' || !Object.values(BuildingType).includes(value as BuildingType)) {
      throw new BadRequestException('Building type must be ROOFING, HVAC, or BOTH.');
    }
    return value as BuildingType;
  }

  private parsePositiveInteger(value: string | undefined, fallback: number, field: string): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer.`);
    }
    return parsed;
  }

  private async normalizeClientId(value: unknown): Promise<string | null> {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') throw new BadRequestException('Client must be a valid client ID.');
    const clientId = value.trim();
    if (!clientId || clientId.length > 64) throw new BadRequestException('Client must be a valid client ID.');

    const client = await this.prisma.client.findFirst({
      where: { id: clientId, archivedAt: null },
      select: { id: true },
    });
    if (!client) throw new BadRequestException('Select an active client.');
    return client.id;
  }

  private async buildCreateData(body: Record<string, unknown>): Promise<Prisma.BuildingUncheckedCreateInput> {
    const name = this.optionalText(body.name, 'Building name', 160);
    if (!name) throw new BadRequestException('Building name is required.');
    const address = this.optionalText(body.address, 'Address', 500);
    const clientId = await this.normalizeClientId(body.clientId);

    return {
      name,
      address,
      clientId,
      type: body.type === undefined ? BuildingType.ROOFING : this.validateType(body.type),
    };
  }

  private async buildUpdateData(body: Record<string, unknown>): Promise<Prisma.BuildingUncheckedUpdateInput> {
    const data: Prisma.BuildingUncheckedUpdateInput = {};
    if ('name' in body) {
      const name = this.optionalText(body.name, 'Building name', 160);
      if (!name) throw new BadRequestException('Building name cannot be empty.');
      data.name = name;
    }
    if ('address' in body) data.address = this.optionalText(body.address, 'Address', 500);
    if ('type' in body) data.type = this.validateType(body.type);
    if ('clientId' in body) data.clientId = await this.normalizeClientId(body.clientId);
    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one supported building field to update.');
    }
    return data;
  }

  private serializeBuilding<T extends {
    roofSections: Array<{ id: string; label: string; squareFeet: Prisma.Decimal | null; warranty: boolean | null }>;
    hvacUnits: Array<{ id: string }>;
  }>(building: T) {
    const { roofSections, hvacUnits, ...rest } = building;
    const totalRoofAreaSqFt = roofSections.reduce(
      (total, section) => total + (section.squareFeet?.toNumber() ?? 0),
      0,
    );
    const coveredSections = roofSections.filter((section) => section.warranty).length;
    const warrantySummary = roofSections.length === 0
      ? 'NONE'
      : coveredSections === roofSections.length
        ? 'ALL'
        : coveredSections > 0
          ? 'SOME'
          : 'NONE';

    return {
      ...rest,
      roofSections: roofSections.map((section) => ({
        ...section,
        squareFeet: section.squareFeet?.toNumber() ?? null,
      })),
      roofSectionCount: roofSections.length,
      hvacUnitCount: hvacUnits.length,
      totalRoofAreaSqFt,
      warrantySummary,
    };
  }

  async list(user: AuthenticatedUser, query: BuildingListQuery) {
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');
    if (limit > 100) throw new BadRequestException('limit cannot exceed 100.');

    const requestedStatus = (query.status || 'active').toLowerCase() as BuildingStatus;
    if (!['active', 'archived', 'all'].includes(requestedStatus)) {
      throw new BadRequestException('status must be active, archived, or all.');
    }

    const where: Prisma.BuildingWhereInput = {};
    if (user.role === Role.MANAGER || user.role === Role.CLIENT) {
      if (!user.clientId) throw new ForbiddenException('This account is not linked to a client profile.');
      where.clientId = user.clientId;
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
        { address: { contains: search, mode: 'insensitive' } },
        { client: { is: { name: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    if (query.type) where.type = this.validateType(query.type);
    if (query.clientId && user.role === Role.ADMIN) where.clientId = query.clientId;

    const [total, buildings] = await this.prisma.$transaction([
      this.prisma.building.count({ where }),
      this.prisma.building.findMany({
        where,
        include: buildingRelations,
        orderBy: [{ name: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: buildings.map((building) => this.serializeBuilding(building)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const where: Prisma.BuildingWhereInput = { id };
    if (user.role === Role.MANAGER || user.role === Role.CLIENT) {
      if (!user.clientId) throw new NotFoundException('Building not found.');
      where.clientId = user.clientId;
      where.archivedAt = null;
    }

    const building = await this.prisma.building.findFirst({ where, include: buildingRelations });
    if (!building) throw new NotFoundException('Building not found.');
    return this.serializeBuilding(building);
  }

  async create(body: Record<string, unknown>) {
    const data = await this.buildCreateData(body);
    const duplicate = await this.prisma.building.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' }, clientId: data.clientId ?? null, archivedAt: null },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('An active building with this name already exists for this client.');

    const building = await this.prisma.building.create({ data, include: buildingRelations });
    return this.serializeBuilding(building);
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.building.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Building not found.');
    if (existing.archivedAt) throw new BadRequestException('Restore this building before editing it.');

    const data = await this.buildUpdateData(body);
    if (typeof data.name === 'string' || 'clientId' in data) {
      const nextName = typeof data.name === 'string' ? data.name : existing.name;
      const nextClientId: string | null = 'clientId' in data
        ? (typeof data.clientId === 'string' ? data.clientId : null)
        : existing.clientId;
      const duplicate = await this.prisma.building.findFirst({
        where: {
          id: { not: id },
          name: { equals: nextName, mode: 'insensitive' },
          clientId: nextClientId ?? null,
          archivedAt: null,
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('Another active building already uses this name for this client.');
    }

    const building = await this.prisma.building.update({ where: { id }, data, include: buildingRelations });
    return this.serializeBuilding(building);
  }

  async archive(id: string) {
    const existing = await this.prisma.building.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Building not found.');
    if (existing.archivedAt) return { success: true, archivedAt: existing.archivedAt };
    const archivedAt = new Date();
    await this.prisma.building.update({ where: { id }, data: { archivedAt } });
    return { success: true, archivedAt };
  }

  async restore(id: string) {
    const existing = await this.prisma.building.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Building not found.');
    if (!existing.archivedAt) return { success: true, archivedAt: null };

    if (existing.clientId) {
      const client = await this.prisma.client.findFirst({
        where: { id: existing.clientId, archivedAt: null },
        select: { id: true },
      });
      if (!client) throw new BadRequestException('Restore the linked client before restoring this building.');
    }

    await this.prisma.building.update({ where: { id }, data: { archivedAt: null } });
    return { success: true, archivedAt: null };
  }
}
