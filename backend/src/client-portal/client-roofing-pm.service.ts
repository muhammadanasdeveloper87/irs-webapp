import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  JobPhotoCategory,
  JobStatus,
  JobType,
  Prisma,
  Role,
} from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { S3StorageService } from '../storage/s3-storage.service';

interface ClientRoofingPmListQuery {
  search?: string;
  status?: string;
  buildingId?: string;
  page?: string;
  limit?: string;
}

const CLIENT_PM_STATUS_LABEL: Record<JobStatus, string> = {
  NEW: 'Reported',
  IN_PROGRESS: 'In Progress',
  NEEDS_APPROVAL: 'Reported',
  COMPLETED: 'Completed',
  CANCELLED_BY_WORKER: 'Reported',
};

// Deliberately selects only the Client-facing Roofing PM fields. Staff diary,
// notes, assignments, private contacts, work photos and attachments are omitted.
const clientRoofingPmSelect = {
  id: true,
  reference: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  building: {
    select: {
      id: true,
      name: true,
      address: true,
    },
  },
  roofingPmDetails: {
    select: {
      inspectionDate: true,
      inspectorName: true,
      weather: true,
      roofConditions: true,
      flashingConditions: true,
      wallConditions: true,
      copingConditions: true,
      drainConditions: true,
      comments: true,
      repairsMade: true,
      repairsCount: true,
      roofSection: {
        select: {
          id: true,
          label: true,
        },
      },
    },
  },
  photos: {
    where: {
      category: JobPhotoCategory.REPORT,
    },
    orderBy: {
      createdAt: 'asc' as const,
    },
    select: {
      id: true,
      filename: true,
      mimeType: true,
      size: true,
      createdAt: true,
    },
  },
} satisfies Prisma.JobSelect;

type ClientRoofingPmJob = Prisma.JobGetPayload<{
  select: typeof clientRoofingPmSelect;
}>;

@Injectable()
export class ClientRoofingPmService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(S3StorageService)
    private readonly storage: S3StorageService,
  ) {}

  private async requireActiveClient(actor: AuthenticatedUser): Promise<string> {
    if (actor.role !== Role.CLIENT || !actor.clientId) {
      throw new ForbiddenException(
        'This account is not linked to a Client profile.',
      );
    }

    const client = await this.prisma.client.findFirst({
      where: {
        id: actor.clientId,
        archivedAt: null,
      },
      select: { id: true },
    });

    if (!client) {
      throw new NotFoundException('Client profile not found.');
    }

    return client.id;
  }

  /**
   * Supports old jobs with a null clientId only when the linked building is
   * owned by this Client. A job linked to another Client's building is excluded.
   */
  private clientJobsWhere(clientId: string): Prisma.JobWhereInput {
    return {
      archivedAt: null,
      AND: [
        {
          OR: [
            { clientId },
            { clientId: null, building: { is: { clientId } } },
          ],
        },
        {
          OR: [
            { buildingId: null },
            {
              building: {
                is: {
                  OR: [{ clientId }, { clientId: null }],
                },
              },
            },
          ],
        },
      ],
    };
  }

  private parsePositiveInteger(
    value: string | undefined,
    fallback: number,
    field: string,
  ): number {
    if (value === undefined || value === '') return fallback;

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer.`);
    }

    return parsed;
  }

  private parseStatus(value: string): JobStatus {
    const normalized = value.trim().toLowerCase();
    const values: Record<string, JobStatus> = {
      new: JobStatus.NEW,
      reported: JobStatus.NEW,
      in_progress: JobStatus.IN_PROGRESS,
      'in progress': JobStatus.IN_PROGRESS,
      needs_approval: JobStatus.NEEDS_APPROVAL,
      'needs approval': JobStatus.NEEDS_APPROVAL,
      cancelled_by_worker: JobStatus.NEW,
      'cancelled by worker': JobStatus.NEW,
      completed: JobStatus.COMPLETED,
    };

    const status = values[normalized];
    if (!status) {
      throw new BadRequestException(
        'status must be Reported, In Progress, or Completed.',
      );
    }

    return status;
  }

  private serialize(job: ClientRoofingPmJob) {
    const details = job.roofingPmDetails;

    return {
      id: job.id,
      reference: job.reference,
      status: CLIENT_PM_STATUS_LABEL[job.status],
      building: job.building
        ? {
            id: job.building.id,
            name: job.building.name,
            address: job.building.address,
          }
        : null,
      section: details?.roofSection
        ? {
            id: details.roofSection.id,
            name: details.roofSection.label,
          }
        : null,
      inspectionDate: details?.inspectionDate?.toISOString() ?? null,
      inspectorName: details?.inspectorName ?? '',
      weather: details?.weather ?? null,
      roofConditions: details?.roofConditions ?? null,
      flashingConditions: details?.flashingConditions ?? null,
      wallConditions: details?.wallConditions ?? null,
      copingConditions: details?.copingConditions ?? null,
      drainConditions: details?.drainConditions ?? null,
      comments: details?.comments ?? null,
      repairsMade: details?.repairsMade ?? null,
      repairsCount: details?.repairsCount ?? 0,
      photos: job.photos.map((photo) => ({
        id: photo.id,
        filename: photo.filename,
        mimeType: photo.mimeType,
        size: photo.size,
        uploadedAt: photo.createdAt.toISOString(),
      })),
      reportedAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
      completedAt: job.completedAt?.toISOString() ?? null,
    };
  }

  async list(
    actor: AuthenticatedUser,
    query: ClientRoofingPmListQuery,
  ) {
    const clientId = await this.requireActiveClient(actor);
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');

    if (limit > 100) {
      throw new BadRequestException('limit cannot exceed 100.');
    }

    const conditions: Prisma.JobWhereInput[] = [
      this.clientJobsWhere(clientId),
      { type: JobType.ROOFING_PM },
    ];

    if (query.status) {
      const parsedStatus = this.parseStatus(query.status);
      conditions.push(parsedStatus === JobStatus.NEW
        ? { status: { in: [JobStatus.NEW, JobStatus.NEEDS_APPROVAL, JobStatus.CANCELLED_BY_WORKER] } }
        : { status: parsedStatus });
    }

    if (query.buildingId) {
      if (query.buildingId.length > 64) {
        throw new BadRequestException('buildingId is invalid.');
      }
      conditions.push({ buildingId: query.buildingId });
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) {
        throw new BadRequestException('Search must be 120 characters or fewer.');
      }

      conditions.push({
        OR: [
          { reference: { contains: search, mode: 'insensitive' } },
          { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
          {
            roofingPmDetails: {
              is: {
                inspectorName: { contains: search, mode: 'insensitive' },
              },
            },
          },
          {
            roofingPmDetails: {
              is: {
                roofSection: {
                  is: { label: { contains: search, mode: 'insensitive' } },
                },
              },
            },
          },
        ],
      });
    }

    const where: Prisma.JobWhereInput = { AND: conditions };
    const [total, records] = await this.prisma.$transaction([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        select: clientRoofingPmSelect,
        orderBy: [{ createdAt: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: records.map((job) => this.serialize(job)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async get(actor: AuthenticatedUser, referenceInput: string) {
    const clientId = await this.requireActiveClient(actor);
    const reference = referenceInput.trim();

    if (!reference || reference.length > 40) {
      throw new BadRequestException('A valid Roofing PM reference is required.');
    }

    const job = await this.prisma.job.findFirst({
      where: {
        AND: [
          this.clientJobsWhere(clientId),
          { type: JobType.ROOFING_PM },
          { reference: { equals: reference, mode: 'insensitive' } },
        ],
      },
      select: clientRoofingPmSelect,
    });

    if (!job) throw new NotFoundException('Roofing PM inspection not found.');
    return this.serialize(job);
  }

  async getPhotoContent(
    actor: AuthenticatedUser,
    referenceInput: string,
    photoId: string,
  ) {
    const clientId = await this.requireActiveClient(actor);
    const reference = referenceInput.trim();

    if (!reference || reference.length > 40 || !photoId || photoId.length > 64) {
      throw new BadRequestException(
        'A valid Roofing PM reference and photo are required.',
      );
    }

    const job = await this.prisma.job.findFirst({
      where: {
        AND: [
          this.clientJobsWhere(clientId),
          { type: JobType.ROOFING_PM },
          { reference: { equals: reference, mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    });

    if (!job) throw new NotFoundException('Roofing PM inspection not found.');

    // Only report/inspection photos are visible to Clients. Work photos and
    // attachments remain staff-only until an explicit visibility policy exists.
    const photo = await this.prisma.jobPhoto.findFirst({
      where: {
        id: photoId,
        jobId: job.id,
        category: JobPhotoCategory.REPORT,
      },
      select: {
        filename: true,
        mimeType: true,
        size: true,
        storageKey: true,
        data: true,
      },
    });

    if (!photo) throw new NotFoundException('Roofing PM photo not found.');
    const data = photo.storageKey ? await this.storage.getObject(photo.storageKey) : photo.data ? Buffer.from(photo.data) : null;
    if (!data) throw new NotFoundException('Roofing PM photo content is unavailable.');
    return { filename: photo.filename, mimeType: photo.mimeType, size: photo.size, data };
  }
}
