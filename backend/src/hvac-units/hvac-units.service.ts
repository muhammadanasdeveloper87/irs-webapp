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

type UnitStatus = 'active' | 'archived' | 'all';
type MaintenancePlan = 'Monthly' | 'Quarterly' | 'Semiannual' | 'Annual';

interface HvacUnitListQuery {
  search?: string;
  status?: string;
  buildingId?: string;
  maintenancePlan?: string;
  page?: string;
  limit?: string;
}

const hvacUnitInclude = {
  building: {
    select: {
      id: true,
      name: true,
      address: true,
      clientId: true,
      archivedAt: true,
    },
  },
} satisfies Prisma.HvacUnitInclude;

type HvacUnitWithBuilding = Prisma.HvacUnitGetPayload<{
  include: typeof hvacUnitInclude;
}>;

@Injectable()
export class HvacUnitsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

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
      throw new BadRequestException(`${field} must be ${maxLength} characters or fewer.`);
    }
    return normalized || null;
  }

  private requiredText(value: unknown, field: string, maxLength: number): string {
    const normalized = this.optionalText(value, field, maxLength);
    if (!normalized) throw new BadRequestException(`${field} is required.`);
    return normalized;
  }

  private validateFurnaceType(value: unknown): string | null {
    const furnaceType = this.optionalText(value, 'Furnace type', 40);
    if (furnaceType === undefined || furnaceType === null) return null;
    if (!['80', '90', '95'].includes(furnaceType)) {
      throw new BadRequestException('Furnace type must be 80, 90, or 95 percent efficiency.');
    }
    return furnaceType;
  }

  private validateMaintenancePlan(value: unknown): MaintenancePlan | null {
    const plan = this.optionalText(value, 'Maintenance plan', 30);
    if (plan === undefined || plan === null) return null;
    const allowed: MaintenancePlan[] = ['Monthly', 'Quarterly', 'Semiannual', 'Annual'];
    if (!allowed.includes(plan as MaintenancePlan)) {
      throw new BadRequestException('Maintenance plan must be Monthly, Quarterly, Semiannual, or Annual.');
    }
    return plan as MaintenancePlan;
  }

  private parsePositiveInteger(value: string | undefined, fallback: number, field: string): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer.`);
    }
    return parsed;
  }

  private async assertActiveHvacBuilding(buildingId: unknown) {
    if (typeof buildingId !== 'string' || !buildingId.trim() || buildingId.length > 64) {
      throw new BadRequestException('Select a valid building.');
    }

    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId.trim(),
        archivedAt: null,
        type: { in: [BuildingType.HVAC, BuildingType.BOTH] },
      },
      select: { id: true, name: true, clientId: true },
    });
    if (!building) {
      throw new BadRequestException('Select an active building configured for HVAC.');
    }

    if (building.clientId) {
      const client = await this.prisma.client.findFirst({
        where: { id: building.clientId, archivedAt: null },
        select: { id: true },
      });
      if (!client) {
        throw new BadRequestException('Restore the linked client before managing its HVAC units.');
      }
    }

    return building;
  }

  private async ensureUniqueName(buildingId: string, name: string, excludeId?: string) {
    const duplicate = await this.prisma.hvacUnit.findFirst({
      where: {
        buildingId,
        name: { equals: name, mode: 'insensitive' },
        archivedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException('An active HVAC unit with this name already exists for the selected building.');
    }
  }

  private serializeUnit(unit: HvacUnitWithBuilding) {
    const { building, ...rest } = unit;
    return {
      ...rest,
      building: { id: building.id, name: building.name, address: building.address },
    };
  }

  private buildListWhere(user: AuthenticatedUser, query: HvacUnitListQuery): Prisma.HvacUnitWhereInput {
    const where: Prisma.HvacUnitWhereInput = {};
    const buildingWhere: Prisma.BuildingWhereInput = { archivedAt: null };

    if (user.role === Role.MANAGER || user.role === Role.CLIENT) {
      if (!user.clientId) {
        throw new ForbiddenException('This account is not linked to a client profile.');
      }
      buildingWhere.clientId = user.clientId;
    }

    if (query.buildingId) buildingWhere.id = query.buildingId;
    where.building = { is: buildingWhere };

    const requestedStatus = (query.status || 'active').toLowerCase() as UnitStatus;
    if (!['active', 'archived', 'all'].includes(requestedStatus)) {
      throw new BadRequestException('status must be active, archived, or all.');
    }
    if (user.role !== Role.ADMIN || requestedStatus === 'active') {
      where.archivedAt = null;
    } else if (requestedStatus === 'archived') {
      where.archivedAt = { not: null };
    }

    if (query.maintenancePlan) {
      where.maintenancePlan = this.validateMaintenancePlan(query.maintenancePlan);
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
        { equipmentType: { contains: search, mode: 'insensitive' } },
        { furnaceType: { contains: search, mode: 'insensitive' } },
        { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    return where;
  }

  async list(user: AuthenticatedUser, query: HvacUnitListQuery) {
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');
    if (limit > 100) throw new BadRequestException('limit cannot exceed 100.');

    const where = this.buildListWhere(user, query);
    const [total, units] = await this.prisma.$transaction([
      this.prisma.hvacUnit.count({ where }),
      this.prisma.hvacUnit.findMany({
        where,
        include: hvacUnitInclude,
        orderBy: [{ building: { name: 'asc' } }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: units.map((unit) => this.serializeUnit(unit)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const where: Prisma.HvacUnitWhereInput = {
      id,
      building: { is: { archivedAt: null } },
    };
    if (user.role === Role.MANAGER || user.role === Role.CLIENT) {
      if (!user.clientId) throw new NotFoundException('HVAC unit not found.');
      where.archivedAt = null;
      where.building = { is: { archivedAt: null, clientId: user.clientId } };
    }

    const unit = await this.prisma.hvacUnit.findFirst({ where, include: hvacUnitInclude });
    if (!unit) throw new NotFoundException('HVAC unit not found.');
    return this.serializeUnit(unit);
  }

  async create(body: Record<string, unknown>) {
    const building = await this.assertActiveHvacBuilding(body.buildingId);
    const name = this.requiredText(body.name ?? body.unitName, 'Unit name', 120);
    const equipmentType = this.requiredText(body.equipmentType, 'Equipment type', 120);
    const location = this.optionalText(body.location, 'Unit location', 160);
    const notes = this.optionalText(body.notes, 'Notes', 2000);
    const furnaceType = this.validateFurnaceType(body.furnaceType);
    const maintenancePlan = this.validateMaintenancePlan(body.maintenancePlan);

    await this.ensureUniqueName(building.id, name);
    const unit = await this.prisma.hvacUnit.create({
      data: {
        buildingId: building.id,
        name,
        location,
        equipmentType,
        furnaceType,
        maintenancePlan,
        notes,
      },
      include: hvacUnitInclude,
    });
    return this.serializeUnit(unit);
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.hvacUnit.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('HVAC unit not found.');
    if (existing.archivedAt) {
      throw new BadRequestException('Restore this HVAC unit before editing it.');
    }

    const nextBuilding = 'buildingId' in body
      ? await this.assertActiveHvacBuilding(body.buildingId)
      : await this.assertActiveHvacBuilding(existing.buildingId);

    const data: Prisma.HvacUnitUncheckedUpdateInput = {};
    if ('buildingId' in body) data.buildingId = nextBuilding.id;
    if ('name' in body || 'unitName' in body) {
      data.name = this.requiredText(body.name ?? body.unitName, 'Unit name', 120);
    }
    if ('equipmentType' in body) {
      data.equipmentType = this.requiredText(body.equipmentType, 'Equipment type', 120);
    }
    if ('location' in body) data.location = this.optionalText(body.location, 'Unit location', 160);
    if ('notes' in body) data.notes = this.optionalText(body.notes, 'Notes', 2000);
    if ('furnaceType' in body) data.furnaceType = this.validateFurnaceType(body.furnaceType);
    if ('maintenancePlan' in body) data.maintenancePlan = this.validateMaintenancePlan(body.maintenancePlan);

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one supported HVAC unit field to update.');
    }

    const nextName = typeof data.name === 'string' ? data.name : existing.name;
    await this.ensureUniqueName(nextBuilding.id, nextName, id);

    const unit = await this.prisma.hvacUnit.update({
      where: { id },
      data,
      include: hvacUnitInclude,
    });
    return this.serializeUnit(unit);
  }

  async archive(id: string) {
    const existing = await this.prisma.hvacUnit.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('HVAC unit not found.');
    if (existing.archivedAt) return { success: true, archivedAt: existing.archivedAt };
    const archivedAt = new Date();
    await this.prisma.hvacUnit.update({ where: { id }, data: { archivedAt } });
    return { success: true, archivedAt };
  }

  async restore(id: string) {
    const existing = await this.prisma.hvacUnit.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('HVAC unit not found.');
    if (!existing.archivedAt) return { success: true, archivedAt: null };

    const building = await this.assertActiveHvacBuilding(existing.buildingId);
    await this.ensureUniqueName(building.id, existing.name, id);
    await this.prisma.hvacUnit.update({ where: { id }, data: { archivedAt: null } });
    return { success: true, archivedAt: null };
  }
}
