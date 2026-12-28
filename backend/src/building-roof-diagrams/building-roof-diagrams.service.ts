import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BuildingType, Role } from '@prisma/client';
import { basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { S3StorageService } from '../storage/s3-storage.service';

type DiagramFile = { originalname: string; mimetype: string; size: number; buffer: Buffer };
const MAX_BYTES = 25 * 1024 * 1024;

function safeName(value: string) {
  return basename(value || 'roof-diagram').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180) || 'roof-diagram';
}

function validateImage(file?: DiagramFile): string {
  if (!file?.buffer?.length) throw new BadRequestException('Choose a roof diagram image.');
  if (file.size > MAX_BYTES || file.buffer.length > MAX_BYTES) throw new BadRequestException('Roof diagram must be 25 MB or smaller.');
  const jpeg = file.mimetype === 'image/jpeg' && file.buffer[0] === 0xff && file.buffer[1] === 0xd8 && file.buffer[2] === 0xff;
  const png = file.mimetype === 'image/png' && file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!jpeg && !png) throw new BadRequestException('Roof diagram content must be a valid JPG or PNG image.');
  return jpeg ? 'image/jpeg' : 'image/png';
}

@Injectable()
export class BuildingRoofDiagramsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(S3StorageService) private readonly storage: S3StorageService,
  ) {}

  async upload(buildingId: string, file?: DiagramFile) {
    const mimeType = validateImage(file);
    const building = await this.prisma.building.findFirst({
      where: { id: buildingId, archivedAt: null, type: { in: [BuildingType.ROOFING, BuildingType.BOTH] } },
      select: { id: true },
    });
    if (!building) throw new NotFoundException('Active Roofing or Both building not found.');

    const filename = safeName(file!.originalname);
    const storageKey = `buildings/${buildingId}/roof-diagrams/${randomUUID()}-${filename}`;
    await this.storage.putObject(storageKey, file!.buffer, mimeType);
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.buildingRoofDiagram.findUnique({ where: { buildingId } });
        if (existing) {
          await tx.buildingRoofDiagramVersion.create({
            data: {
              buildingId,
              filename: existing.filename,
              mimeType: existing.mimeType,
              size: existing.size,
              storageKey: existing.storageKey,
              data: existing.data,
            },
          });
        }
        return tx.buildingRoofDiagram.upsert({
          where: { buildingId },
          create: { buildingId, filename, mimeType, size: file!.size, storageKey, data: null },
          update: { filename, mimeType, size: file!.size, storageKey, data: null },
          select: { filename: true, mimeType: true, size: true, updatedAt: true },
        });
      });
      return { ...result, updatedAt: result.updatedAt.toISOString() };
    } catch (error) {
      await this.storage.deleteObjectBestEffort(storageKey);
      throw error;
    }
  }

  async read(buildingId: string, actor: AuthenticatedUser) {
    if (actor.role !== Role.ADMIN) {
      if (!actor.clientId) throw new NotFoundException('Building not found.');
      const client = await this.prisma.client.findFirst({ where: { id: actor.clientId, archivedAt: null }, select: { id: true } });
      if (!client) throw new NotFoundException('Building not found.');
    }
    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId,
        archivedAt: null,
        ...(actor.role !== Role.ADMIN ? { clientId: actor.clientId ?? '__no_client__' } : {}),
        ...((actor.role === Role.CUSTODIAN || actor.role === Role.CLIENT) ? { type: { in: [BuildingType.ROOFING, BuildingType.BOTH] } } : {}),
      },
      select: { id: true, type: true },
    });
    if (!building) throw new NotFoundException('Building not found.');
    if (actor.role !== Role.ADMIN && actor.role !== Role.MANAGER && actor.role !== Role.CUSTODIAN && actor.role !== Role.CLIENT) {
      throw new ForbiddenException('This account cannot read building diagrams.');
    }
    if (actor.role === Role.CUSTODIAN && (!actor.clientId || (building.type !== BuildingType.ROOFING && building.type !== BuildingType.BOTH))) {
      throw new NotFoundException('Building not found.');
    }
    const diagram = await this.prisma.buildingRoofDiagram.findUnique({
      where: { buildingId },
      select: { filename: true, mimeType: true, size: true, storageKey: true, data: true },
    });
    if (!diagram) throw new NotFoundException('A roof diagram has not been uploaded for this building yet.');
    const data = diagram.storageKey ? await this.storage.getObject(diagram.storageKey) : diagram.data ? Buffer.from(diagram.data) : null;
    if (!data) throw new NotFoundException('Roof diagram content is unavailable.');
    return { filename: diagram.filename, mimeType: diagram.mimeType, size: diagram.size, data };
  }


}
