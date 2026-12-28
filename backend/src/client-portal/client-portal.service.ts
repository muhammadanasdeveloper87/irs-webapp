import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BuildingType,
  JobPhotoCategory,
  JobStatus,
  JobType,
  Prisma,
  Role,
} from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { S3StorageService } from '../storage/s3-storage.service';

interface ClientLeakListQuery {
  search?: string;
  status?: string;
  buildingId?: string;
  page?: string;
  limit?: string;
}

const CLIENT_LEAK_STATUS_LABEL: Record<JobStatus, string> = {
  NEW: 'Reported',
  IN_PROGRESS: 'In Progress',
  NEEDS_APPROVAL: 'Reported',
  COMPLETED: 'Completed',
  CANCELLED_BY_WORKER: 'Reported',
};

const clientLeakSelect = {
  id: true,
  reference: true,
  status: true,
  reporterName: true,
  reporterRole: true,
  description: true,
  isAllTeam: true,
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
  leakDetails: {
    select: {
      severity: true,
      roofSection: {
        select: {
          id: true,
          label: true,
        },
      },
    },
  },
  assignments: {
    select: {
      userId: true,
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

type ClientLeakJob = Prisma.JobGetPayload<{
  select: typeof clientLeakSelect;
}>;

@Injectable()
export class ClientPortalService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(S3StorageService) private readonly storage: S3StorageService,
  ) {}

  /**
   * Resolve the Client from the authenticated account only. Never accept a
   * client ID from a request body or query string as the ownership authority.
   */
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
   * Scope records to this Client. Supports legacy jobs with a null clientId
   * only when their building is explicitly linked to this Client, and rejects
   * jobs whose building belongs to a different Client.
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

  private parseLeakStatus(value: string): JobStatus {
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

  private serializeLeak(job: ClientLeakJob) {
    return {
      id: job.id,
      reference: job.reference,
      status: CLIENT_LEAK_STATUS_LABEL[job.status],
      building: job.building
        ? {
            id: job.building.id,
            name: job.building.name,
            address: job.building.address,
          }
        : null,
      section: job.leakDetails?.roofSection
        ? {
            id: job.leakDetails.roofSection.id,
            name: job.leakDetails.roofSection.label,
          }
        : null,
      reporter: {
        name: job.reporterName,
        role: job.reporterRole.split(' · ')[0] || 'Reporter',
      },
      crewLabel: job.isAllTeam
        ? 'IRS team queue'
        : 'Assigned IRS team',
      description: job.description,
      severity: job.leakDetails?.severity ?? null,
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

  async getOverview(actor: AuthenticatedUser) {
    const clientId = await this.requireActiveClient(actor);

    const client = await this.prisma.client.findFirst({
      where: { id: clientId, archivedAt: null },
      select: {
        id: true,
        name: true,
        address: true,
        services: true,
        createdAt: true,
      },
    });

    if (!client) throw new NotFoundException('Client profile not found.');

    const clientJobs = this.clientJobsWhere(client.id);
    const [
      buildingCount,
      roofingBuildingCount,
      openLeakCount,
      inProgressLeakCount,
      roofingPmCount,
      inProgressRoofingPmCount,
      lastUpdate,
    ] = await Promise.all([
      this.prisma.building.count({
        where: { clientId: client.id, archivedAt: null },
      }),
      this.prisma.building.count({
        where: {
          clientId: client.id,
          archivedAt: null,
          type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
        },
      }),
      this.prisma.job.count({
        where: {
          AND: [clientJobs, { type: JobType.LEAK }, { status: { not: JobStatus.COMPLETED } }],
        },
      }),
      this.prisma.job.count({
        where: {
          AND: [clientJobs, { type: JobType.LEAK }, { status: JobStatus.IN_PROGRESS }],
        },
      }),
      this.prisma.job.count({
        where: { AND: [clientJobs, { type: JobType.ROOFING_PM }] },
      }),
      this.prisma.job.count({
        where: {
          AND: [clientJobs, { type: JobType.ROOFING_PM }, { status: JobStatus.IN_PROGRESS }],
        },
      }),
      this.prisma.job.findFirst({
        where: {
          AND: [clientJobs, { type: { in: [JobType.LEAK, JobType.ROOFING_PM] } }],
        },
        select: {
          reference: true,
          type: true,
          updatedAt: true,
        },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    return {
      client,
      statistics: {
        buildingCount,
        roofingBuildingCount,
        openLeakCount,
        inProgressLeakCount,
        roofingPmCount,
        inProgressRoofingPmCount,
      },
      lastUpdate: lastUpdate
        ? {
            reference: lastUpdate.reference,
            type: lastUpdate.type === JobType.LEAK ? 'Leak' : 'Roofing PM',
            updatedAt: lastUpdate.updatedAt.toISOString(),
          }
        : null,
    };
  }

  async listLeaks(
    actor: AuthenticatedUser,
    query: ClientLeakListQuery,
  ) {
    const clientId = await this.requireActiveClient(actor);
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');

    if (limit > 100) {
      throw new BadRequestException('limit cannot exceed 100.');
    }

    const conditions: Prisma.JobWhereInput[] = [
      this.clientJobsWhere(clientId),
      { type: JobType.LEAK },
    ];

    if (query.status) {
      const parsedStatus = this.parseLeakStatus(query.status);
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
          { description: { contains: search, mode: 'insensitive' } },
          { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
        ],
      });
    }

    const where: Prisma.JobWhereInput = { AND: conditions };
    const [total, records] = await this.prisma.$transaction([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        select: clientLeakSelect,
        orderBy: [{ createdAt: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: records.map((job) => this.serializeLeak(job)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getLeak(actor: AuthenticatedUser, referenceInput: string) {
    const clientId = await this.requireActiveClient(actor);
    const reference = referenceInput.trim();

    if (!reference || reference.length > 40) {
      throw new BadRequestException('A valid leak reference is required.');
    }

    const job = await this.prisma.job.findFirst({
      where: {
        AND: [
          this.clientJobsWhere(clientId),
          { type: JobType.LEAK },
          { reference: { equals: reference, mode: 'insensitive' } },
        ],
      },
      select: clientLeakSelect,
    });

    if (!job) throw new NotFoundException('Leak report not found.');
    return this.serializeLeak(job);
  }

  async getLeakPhotoContent(
    actor: AuthenticatedUser,
    referenceInput: string,
    photoId: string,
  ) {
    const clientId = await this.requireActiveClient(actor);
    const reference = referenceInput.trim();

    if (!reference || reference.length > 40 || !photoId || photoId.length > 64) {
      throw new BadRequestException('A valid leak reference and photo are required.');
    }

    const job = await this.prisma.job.findFirst({
      where: {
        AND: [
          this.clientJobsWhere(clientId),
          { type: JobType.LEAK },
          { reference: { equals: reference, mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    });

    if (!job) throw new NotFoundException('Leak report not found.');

    // Only original report photos are exposed. Internal work photos and
    // attachments remain staff-only until an explicit Client visibility rule exists.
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

    if (!photo) throw new NotFoundException('Leak photo not found.');
    const data = photo.storageKey ? await this.storage.getObject(photo.storageKey) : photo.data ? Buffer.from(photo.data) : null;
    if (!data) throw new NotFoundException('Leak photo content is unavailable.');
    return { filename: photo.filename, mimeType: photo.mimeType, size: photo.size, data };
  }
}
