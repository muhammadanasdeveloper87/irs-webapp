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

type SectionStatus = 'active' | 'archived' | 'all';
interface RoofSectionListQuery {
  search?: string;
  status?: string;
  buildingId?: string;
  condition?: string;
  page?: string;
  limit?: string;
}

const roofSectionInclude = {
  building: {
    select: { id: true, name: true, clientId: true, archivedAt: true },
  },
} satisfies Prisma.RoofSectionInclude;

type RoofSectionWithBuilding = Prisma.RoofSectionGetPayload<{
  include: typeof roofSectionInclude;
}>;

@Injectable()
export class RoofSectionsService {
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

  private validateLabel(value: unknown): string {
    const label = this.optionalText(value, 'Section name', 120);
    if (!label) throw new BadRequestException('Section name is required.');
    return label;
  }

  private validateMembrane(value: unknown): string {
    const membrane = this.optionalText(value, 'Roof system', 50);
    if (!membrane || !['EPDM', 'Shingle', 'BUR', 'TPO'].includes(membrane)) {
      throw new BadRequestException('Roof system must be EPDM, Shingle, BUR, or TPO.');
    }
    return membrane;
  }

  private validateCondition(value: unknown): string | null {
    const condition = this.optionalText(value, 'Condition', 30);
    if (condition === undefined || condition === null) return null;
    if (!['Good', 'Fair', 'Poor'].includes(condition)) {
      throw new BadRequestException('Condition must be Good, Fair, or Poor.');
    }
    return condition;
  }

  private validateSquareFeet(value: unknown): Prisma.Decimal {
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new BadRequestException('Square feet must be a positive number.');
    }
    const raw = String(value).trim();
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(raw)) {
      throw new BadRequestException('Square feet must be a positive number with up to 2 decimal places.');
    }
    const amount = new Prisma.Decimal(raw);
    if (!amount.isFinite() || !amount.gt(0)) {
      throw new BadRequestException('Square feet must be greater than zero.');
    }
    return amount;
  }

  private validateInstallYear(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const year = typeof value === 'number' ? value : Number(value);
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(year) || year < 1800 || year > currentYear + 1) {
      throw new BadRequestException(`Install year must be between 1800 and ${currentYear + 1}.`);
    }
    return year;
  }

  private parsePositiveInteger(value: string | undefined, fallback: number, field: string): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer.`);
    }
    return parsed;
  }

  private async assertActiveRoofingBuilding(buildingId: unknown) {
    if (typeof buildingId !== 'string' || !buildingId.trim() || buildingId.length > 64) {
      throw new BadRequestException('Select a valid building.');
    }

    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId.trim(),
        archivedAt: null,
        type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
      },
      select: { id: true, name: true, clientId: true },
    });
    if (!building) {
      throw new BadRequestException('Select an active building configured for Roofing.');
    }

    if (building.clientId) {
      const client = await this.prisma.client.findFirst({
        where: { id: building.clientId, archivedAt: null },
        select: { id: true },
      });
      if (!client) {
        throw new BadRequestException('Restore the linked client before managing its roof sections.');
      }
    }

    return building;
  }

  private async ensureUniqueLabel(buildingId: string, label: string, excludeId?: string) {
    const duplicate = await this.prisma.roofSection.findFirst({
      where: {
        buildingId,
        label: { equals: label, mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException('A roof section with this name already exists for the selected building.');
    }
  }

  private serializeSection(section: RoofSectionWithBuilding) {
    const { building, squareFeet, ...rest } = section;
    return {
      ...rest,
      squareFeet: squareFeet?.toNumber() ?? null,
      building: { id: building.id, name: building.name },
    };
  }

  private buildListWhere(user: AuthenticatedUser, query: RoofSectionListQuery): Prisma.RoofSectionWhereInput {
    const where: Prisma.RoofSectionWhereInput = {};
    const buildingWhere: Prisma.BuildingWhereInput = { archivedAt: null };

    if (user.role === Role.MANAGER || user.role === Role.CLIENT) {
      if (!user.clientId) {
        throw new ForbiddenException('This account is not linked to a client profile.');
      }
      buildingWhere.clientId = user.clientId;
    }

    if (query.buildingId) buildingWhere.id = query.buildingId;
    where.building = { is: buildingWhere };

    const requestedStatus = (query.status || 'active').toLowerCase() as SectionStatus;
    if (!['active', 'archived', 'all'].includes(requestedStatus)) {
      throw new BadRequestException('status must be active, archived, or all.');
    }
    if (user.role !== Role.ADMIN || requestedStatus === 'active') {
      where.archivedAt = null;
    } else if (requestedStatus === 'archived') {
      where.archivedAt = { not: null };
    }

    if (query.condition) {
      where.condition = this.validateCondition(query.condition);
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      where.OR = [
        { label: { contains: search, mode: 'insensitive' } },
        { membrane: { contains: search, mode: 'insensitive' } },
        { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    return where;
  }

  async list(user: AuthenticatedUser, query: RoofSectionListQuery) {
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');
    if (limit > 100) throw new BadRequestException('limit cannot exceed 100.');

    const where = this.buildListWhere(user, query);
    const [total, sections] = await this.prisma.$transaction([
      this.prisma.roofSection.count({ where }),
      this.prisma.roofSection.findMany({
        where,
        include: roofSectionInclude,
        orderBy: [{ building: { name: 'asc' } }, { label: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: sections.map((section) => this.serializeSection(section)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const where: Prisma.RoofSectionWhereInput = {
      id,
      building: { is: { archivedAt: null } },
    };
    if (user.role === Role.MANAGER || user.role === Role.CLIENT) {
      if (!user.clientId) throw new NotFoundException('Roof section not found.');
      where.archivedAt = null;
      where.building = { is: { archivedAt: null, clientId: user.clientId } };
    }

    const section = await this.prisma.roofSection.findFirst({ where, include: roofSectionInclude });
    if (!section) throw new NotFoundException('Roof section not found.');
    return this.serializeSection(section);
  }

  async create(body: Record<string, unknown>) {
    const building = await this.assertActiveRoofingBuilding(body.buildingId);
    const label = this.validateLabel(body.sectionName ?? body.label);
    const membrane = this.validateMembrane(body.roofSystem ?? body.membrane ?? 'EPDM');
    if (body.squareFeet === undefined || body.squareFeet === null || body.squareFeet === '') {
      throw new BadRequestException('Square feet is required.');
    }
    const squareFeet = this.validateSquareFeet(body.squareFeet);
    const installYear = this.validateInstallYear(body.installYear);
    const condition = this.validateCondition(body.condition);

    await this.ensureUniqueLabel(building.id, label);
    const section = await this.prisma.roofSection.create({
      data: {
        buildingId: building.id,
        label,
        membrane,
        squareFeet,
        installYear,
        condition,
      },
      include: roofSectionInclude,
    });
    return this.serializeSection(section);
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.roofSection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Roof section not found.');
    if (existing.archivedAt) {
      throw new BadRequestException('Restore this roof section before editing it.');
    }

    const data: Prisma.RoofSectionUncheckedUpdateInput = {};
    const nextBuilding = 'buildingId' in body
      ? await this.assertActiveRoofingBuilding(body.buildingId)
      : await this.assertActiveRoofingBuilding(existing.buildingId);
    if ('buildingId' in body) data.buildingId = nextBuilding.id;

    if ('sectionName' in body || 'label' in body) {
      data.label = this.validateLabel(body.sectionName ?? body.label);
    }
    if ('roofSystem' in body || 'membrane' in body) {
      data.membrane = this.validateMembrane(body.roofSystem ?? body.membrane);
    }
    if ('squareFeet' in body) data.squareFeet = this.validateSquareFeet(body.squareFeet);
    if ('installYear' in body) data.installYear = this.validateInstallYear(body.installYear);
    if ('condition' in body) data.condition = this.validateCondition(body.condition);

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one supported roof section field to update.');
    }

    const nextLabel = typeof data.label === 'string' ? data.label : existing.label;
    await this.ensureUniqueLabel(nextBuilding.id, nextLabel, id);

    const section = await this.prisma.roofSection.update({
      where: { id },
      data,
      include: roofSectionInclude,
    });
    return this.serializeSection(section);
  }

  async archive(id: string) {
    const existing = await this.prisma.roofSection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Roof section not found.');
    if (existing.archivedAt) return { success: true, archivedAt: existing.archivedAt };
    const archivedAt = new Date();
    await this.prisma.roofSection.update({ where: { id }, data: { archivedAt } });
    return { success: true, archivedAt };
  }

  async restore(id: string) {
    const existing = await this.prisma.roofSection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Roof section not found.');
    if (!existing.archivedAt) return { success: true, archivedAt: null };

    await this.assertActiveRoofingBuilding(existing.buildingId);
    await this.prisma.roofSection.update({ where: { id }, data: { archivedAt: null } });
    return { success: true, archivedAt: null };
  }
}
