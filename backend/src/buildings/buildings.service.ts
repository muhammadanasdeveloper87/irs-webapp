import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BuildingType, Prisma, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { S3StorageService } from '../storage/s3-storage.service';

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
  images: {
    orderBy: { createdAt: 'asc' },
    select: { id: true, filename: true, mimeType: true, size: true, createdAt: true },
  },
} satisfies Prisma.BuildingInclude;

const buildingListRelations = {
  ...buildingRelations,
  roofSections: {
    where: { archivedAt: null },
    select: { id: true, label: true, squareFeet: true, warranty: true },
  },
  images: {
    orderBy: { createdAt: 'asc' as const },
    take: 1,
    select: { id: true, filename: true, mimeType: true, size: true, createdAt: true },
  },
} satisfies Prisma.BuildingInclude;

@Injectable()
export class BuildingsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(S3StorageService) private readonly storage: S3StorageService,
  ) {}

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
        include: buildingListRelations,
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

  private validateBuildingImage(file: { mimetype: string; size: number; buffer: Buffer }) {
    if (!file?.buffer?.length) throw new BadRequestException('The selected image is empty.');
    if (file.size > 500 * 1024 || file.buffer.length > 500 * 1024) throw new BadRequestException('Each building image must be 500 KB or smaller.');
    const b = file.buffer;
    const isJpeg = file.mimetype === 'image/jpeg' && b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const isPng = file.mimetype === 'image/png' && b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const isWebp = file.mimetype === 'image/webp' && b.length >= 12 && b.subarray(0,4).toString('ascii') === 'RIFF' && b.subarray(8,12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) throw new BadRequestException('Use a valid JPG, PNG or WEBP image.');
  }

  async uploadImages(buildingId: string, files: Array<{ originalname: string; mimetype: string; size: number; buffer: Buffer }>) {
    if (!files?.length) throw new BadRequestException('Choose at least one building image.');
    if (files.length > 10) throw new BadRequestException('Upload no more than 10 building images at a time.');
    files.forEach((file) => this.validateBuildingImage(file));
    const building = await this.prisma.building.findFirst({ where: { id: buildingId, archivedAt: null }, select: { id: true } });
    if (!building) throw new NotFoundException('Building not found or archived.');

    const uploadedKeys: string[] = [];
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${buildingId}))::text AS locked`;
        const count = await tx.buildingImage.count({ where: { buildingId } });
        if (count + files.length > 10) throw new BadRequestException(`A building can have at most 10 images. There are already ${count}.`);

        const records: Prisma.BuildingImageCreateManyInput[] = [];
        for (const file of files) {
          const filename = file.originalname.replace(/[\\/\r\n"\x00]/g, '_').slice(0, 180) || 'building-image';
          const storageKey = `buildings/${buildingId}/images/${randomUUID()}-${filename}`;
          await this.storage.putObject(storageKey, file.buffer, file.mimetype);
          uploadedKeys.push(storageKey);
          records.push({ buildingId, filename, mimeType: file.mimetype, size: file.size, storageKey, data: null });
        }
        await tx.buildingImage.createMany({ data: records });
      });
    } catch (error) {
      await Promise.all(uploadedKeys.map((key) => this.storage.deleteObjectBestEffort(key)));
      throw error;
    }

    return this.prisma.buildingImage.findMany({ where: { buildingId }, orderBy: { createdAt: 'asc' }, select: { id: true, filename: true, mimeType: true, size: true, createdAt: true } });
  }

  async getImageContent(buildingId: string, imageId: string, user: AuthenticatedUser) {
    const buildingWhere: Prisma.BuildingWhereInput = { id: buildingId, archivedAt: null };
    if (user.role === Role.CLIENT || user.role === Role.CUSTODIAN) {
      if (!user.clientId) throw new NotFoundException('Building not found.');
      buildingWhere.clientId = user.clientId;
    }
    const building = await this.prisma.building.findFirst({ where: buildingWhere, select: { id: true } });
    if (!building) throw new NotFoundException('Building not found.');
    const image = await this.prisma.buildingImage.findFirst({ where: { id: imageId, buildingId }, select: { filename: true, mimeType: true, size: true, storageKey: true, data: true } });
    if (!image) throw new NotFoundException('Building image not found.');
    const data = image.storageKey ? await this.storage.getObject(image.storageKey) : image.data ? Buffer.from(image.data) : null;
    if (!data) throw new NotFoundException('Building image content is unavailable.');
    return { filename: image.filename, mimeType: image.mimeType, size: image.size, data };
  }

  async deleteImage(buildingId: string, imageId: string) {
    const image = await this.prisma.buildingImage.findFirst({ where: { id: imageId, buildingId }, select: { id: true, storageKey: true } });
    if (!image) throw new NotFoundException('Building image not found.');
    await this.prisma.buildingImage.delete({ where: { id: image.id } });
    await this.storage.deleteObjectBestEffort(image.storageKey);
    return { success: true };
  }


}
