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
  JobSource,
  JobStatus,
  JobType,
  Prisma,
  Role,
} from '@prisma/client';
import { basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';
import { S3StorageService } from '../storage/s3-storage.service';
import { NotificationsService } from '../notifications/notifications.service';

type UploadedPhoto = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

interface HistoryQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  sectionId?: string;
  from?: string;
  to?: string;
}

const STATUS_LABEL: Record<JobStatus, string> = {
  NEW: 'Reported',
  IN_PROGRESS: 'In progress',
  NEEDS_APPROVAL: 'Awaiting approval',
  COMPLETED: 'Completed',
  CANCELLED_BY_WORKER: 'Reported',
};

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const MAX_REPORT_PHOTOS = 10;
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeFilename(value: string): string {
  const valueWithoutPath = basename(value || 'photo');
  const cleaned = valueWithoutPath.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
  return cleaned || 'photo';
}

function detectPhotoMime(file: UploadedPhoto): string {
  const bytes = file.buffer;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (bytes.length >= 12 && bytes.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = bytes.subarray(8, 12).toString('ascii');
    const compatibleBrands = bytes.subarray(16, Math.min(bytes.length, 64)).toString('ascii');
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heif'].includes(brand)
      || /heic|heix|hevc|hevx|mif1|msf1|heif/.test(compatibleBrands)) {
      return file.mimetype === 'image/heif' || file.originalname.toLowerCase().endsWith('.heif')
        ? 'image/heif'
        : 'image/heic';
    }
  }
  throw new BadRequestException('Photo content must be a valid JPG, PNG or HEIC image.');
}

@Injectable()
export class CustodianPortalService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(S3StorageService) private readonly storage: S3StorageService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  private async requireCustodian(actor: AuthenticatedUser): Promise<string> {
    if (actor.role !== Role.CUSTODIAN || !actor.clientId) {
      throw new ForbiddenException('This account is not linked to a Custodian client profile.');
    }

    // AccessTokenGuard has already verified the active user, role, client link and session.
    // Recheck only whether the linked Client is still active.
    const client = await this.prisma.client.findFirst({
      where: { id: actor.clientId, archivedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException('Custodian portal account is not available.');
    return client.id;
  }

  private positiveInteger(value: string | undefined, fallback: number, name: string): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${name} must be a positive whole number.`);
    }
    return parsed;
  }

  private dateFilter(value: string | undefined, name: string): Date | undefined {
    if (!value) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`${name} must use YYYY-MM-DD format.`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException(`${name} must be a valid calendar date.`);
    }
    return date;
  }

  private statusFilter(value: string | undefined): JobStatus | undefined {
    if (!value) return undefined;
    const normalized = value.trim().toLowerCase();
    const map: Record<string, JobStatus> = {
      reported: JobStatus.NEW,
      new: JobStatus.NEW,
      'in progress': JobStatus.IN_PROGRESS,
      in_progress: JobStatus.IN_PROGRESS,
      'awaiting approval': JobStatus.NEEDS_APPROVAL,
      needs_approval: JobStatus.NEEDS_APPROVAL,
      completed: JobStatus.COMPLETED,
    };
    const status = map[normalized];
    if (!status) throw new BadRequestException('Status must be Reported, In progress, Awaiting approval or Completed.');
    return status;
  }

  async overview(actor: AuthenticatedUser) {
    const clientId = await this.requireCustodian(actor);
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true, address: true },
    });
    if (!client) throw new NotFoundException('Custodian client profile not found.');
    return { client };
  }

  async listBuildings(actor: AuthenticatedUser) {
    const clientId = await this.requireCustodian(actor);
    const buildings = await this.prisma.building.findMany({
      where: {
        clientId,
        archivedAt: null,
        type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
      },
      select: {
        id: true,
        name: true,
        address: true,
        type: true,
        roofSections: {
          where: { archivedAt: null },
          orderBy: { label: 'asc' },
          select: { id: true, label: true, squareFeet: true },
        },
        roofDiagram: { select: { id: true, filename: true } },
      },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
    });

    return {
      data: buildings
        .map((building) => ({
          id: building.id,
          name: building.name,
          address: building.address,
          type: building.type,
          roofSectionCount: building.roofSections.length,
          hasRoofDiagram: Boolean(building.roofDiagram),
          sections: building.roofSections.map((section) => ({
            id: section.id,
            label: section.label,
            squareFeet: section.squareFeet?.toNumber() ?? null,
          })),
        })),
    };
  }

  async listRoofSections(actor: AuthenticatedUser, buildingId: string) {
    const clientId = await this.requireCustodian(actor);
    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId,
        clientId,
        archivedAt: null,
        type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
      },
      select: {
        id: true,
        roofSections: {
          where: { archivedAt: null },
          orderBy: { label: 'asc' },
          select: { id: true, label: true, squareFeet: true },
        },
      },
    });
    if (!building) throw new NotFoundException('Building not found.');
    return {
      data: building.roofSections.map((section) => ({
        id: section.id,
        label: section.label,
        squareFeet: section.squareFeet?.toNumber() ?? null,
      })),
    };
  }

  async createLeak(actor: AuthenticatedUser, body: Record<string, unknown>) {
    const clientId = await this.requireCustodian(actor);
    const submissionId = this.text(body.submissionId, 'Submission ID', 80, true);
    if (!/^[a-zA-Z0-9-]{12,80}$/.test(submissionId)) {
      throw new BadRequestException('Submission ID is invalid. Please retry the form.');
    }

    // The browser reuses this key when a create request times out, so a retry
    // returns the original L-reference instead of creating a second leak.
    const existingSubmission = await this.prisma.job.findFirst({
      where: {
        clientId,
        createdById: actor.id,
        source: JobSource.CUSTODIAN,
        type: JobType.LEAK,
        custodianSubmissionKey: submissionId,
      },
      select: {
        id: true,
        reference: true,
        status: true,
        createdAt: true,
        reporterName: true,
        building: { select: { id: true, name: true, address: true } },
        leakDetails: { select: { roofSection: { select: { id: true, label: true } } } },
      },
    });
    if (existingSubmission) {
      return {
        id: existingSubmission.id,
        reference: existingSubmission.reference,
        status: STATUS_LABEL[existingSubmission.status],
        building: existingSubmission.building
          ? { id: existingSubmission.building.id, name: existingSubmission.building.name, address: existingSubmission.building.address }
          : { id: '', name: 'Building not recorded', address: null },
        section: existingSubmission.leakDetails?.roofSection
          ? { id: existingSubmission.leakDetails.roofSection.id, name: existingSubmission.leakDetails.roofSection.label }
          : { id: '', name: 'Section not recorded' },
        reporterName: existingSubmission.reporterName,
        createdAt: existingSubmission.createdAt.toISOString(),
      };
    }

    const firstName = this.text(body.firstName, 'First name', 80, true);
    const lastName = this.text(body.lastName, 'Last name', 80, true);
    const phone = this.text(body.phone, 'Phone', 40, true);
    const email = this.text(body.email, 'Email', 254, true).toLowerCase();
    const buildingId = this.text(body.buildingId, 'Building', 64, true);
    const roofSectionId = this.text(body.roofSectionId, 'Roof section', 64, true);
    const description = this.text(body.description, 'Description', 2000, true);
    const severity = this.text(body.severity, 'Severity', 40);

    if (!PHONE_PATTERN.test(phone) || phone.replace(/\D/g, '').length < 10 || phone.replace(/\D/g, '').length > 15) {
      throw new BadRequestException('Enter a valid phone number with 10 to 15 digits.');
    }
    if (!EMAIL_PATTERN.test(email)) throw new BadRequestException('Enter a valid email address.');
    if (description.length < 10) throw new BadRequestException('Description must be at least 10 characters.');
    if (severity && !['Dripping', 'Active leak', 'Standing water', 'Not sure'].includes(severity)) {
      throw new BadRequestException('Choose a valid leak severity.');
    }

    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId,
        clientId,
        archivedAt: null,
        type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
      },
      select: { id: true, name: true, address: true },
    });
    if (!building) {
      throw new BadRequestException('Choose an active Roofing or Both building assigned to your organization.');
    }

    const section = await this.prisma.roofSection.findFirst({
      where: { id: roofSectionId, buildingId, archivedAt: null },
      select: { id: true, label: true },
    });
    if (!section) throw new BadRequestException('Choose an active roof section from the selected building.');

    const reporterName = `${firstName} ${lastName}`.trim();
    const initials = reporterName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
    const now = new Date();
    const reporterRole = `Custodian · ${now.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;

    let job: { id: string; reference: string; status: JobStatus; createdAt: Date };
    try {
      job = await this.prisma.$transaction(async (tx) => {
      const sequence = await tx.jobSequence.upsert({
        where: { type: JobType.LEAK },
        create: { type: JobType.LEAK, nextNumber: 2 },
        update: { nextNumber: { increment: 1 } },
        select: { nextNumber: true },
      });
      const reference = `L-${String(sequence.nextNumber - 1).padStart(5, '0')}`;

      return tx.job.create({
        data: {
          reference,
          custodianSubmissionKey: submissionId,
          type: JobType.LEAK,
          projectName: 'Leak',
          buildingId,
          clientId,
          status: JobStatus.NEW,
          source: JobSource.CUSTODIAN,
          isAllTeam: true,
          reporterName,
          reporterRole,
          reporterInitials: initials,
          description,
          workNote: '',
          createdById: actor.id,
          createdByName: actor.name,
          diary: {
            create: [
              {
                author: reporterName,
                text: `${reporterName} submitted ${reference}.`,
                color: 'slate',
                eventType: 'JOB_CREATED',
                metadata: { source: JobSource.CUSTODIAN, type: 'Leak' },
              },
              {
                author: 'System',
                text: 'Leak report placed in All Team.',
                color: 'brand',
                eventType: 'ASSIGNMENT_SET',
                metadata: { isAllTeam: true, workerIds: [] },
              },
            ],
          },
          leakDetails: {
            create: {
              roofSectionId,
              reporterFirstName: firstName,
              reporterLastName: lastName,
              reporterPhone: phone,
              reporterEmail: email,
              severity: severity || null,
              originalLocked: true,
            },
          },
        },
        select: { id: true, reference: true, status: true, createdAt: true },
      });
      });
    } catch (error) {
      // A parallel request with the same idempotency key may win the insert.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const duplicate = await this.prisma.job.findFirst({
          where: {
            clientId,
            createdById: actor.id,
            source: JobSource.CUSTODIAN,
            type: JobType.LEAK,
            custodianSubmissionKey: submissionId,
          },
          select: {
            id: true,
            reference: true,
            status: true,
            createdAt: true,
            reporterName: true,
            building: { select: { id: true, name: true, address: true } },
            leakDetails: { select: { roofSection: { select: { id: true, label: true } } } },
          },
        });
        if (duplicate) {
          return {
            id: duplicate.id,
            reference: duplicate.reference,
            status: STATUS_LABEL[duplicate.status],
            building: duplicate.building
              ? { id: duplicate.building.id, name: duplicate.building.name, address: duplicate.building.address }
              : { id: '', name: 'Building not recorded', address: null },
            section: duplicate.leakDetails?.roofSection
              ? { id: duplicate.leakDetails.roofSection.id, name: duplicate.leakDetails.roofSection.label }
              : { id: '', name: 'Section not recorded' },
            reporterName: duplicate.reporterName,
            createdAt: duplicate.createdAt.toISOString(),
          };
        }
      }
      throw error;
    }
    await this.notifications.notifyLeakReported({
      actorId: actor.id,
      actorName: actor.name,
      reference: job.reference,
      clientId,
      buildingName: building.name,
    });
    return {
      id: job.id,
      reference: job.reference,
      status: STATUS_LABEL[job.status],
      building: { id: building.id, name: building.name, address: building.address },
      section: { id: section.id, name: section.label },
      reporterName,
      createdAt: job.createdAt.toISOString(),
    };
  }

  async uploadOriginalPhoto(
    actor: AuthenticatedUser,
    referenceInput: string,
    file: UploadedPhoto | undefined,
    uploadIdInput: unknown,
  ) {
    const clientId = await this.requireCustodian(actor);
    const reference = referenceInput.trim();
    const uploadId = this.text(uploadIdInput, 'Photo upload ID', 80, true);
    if (!/^[a-zA-Z0-9-]{12,80}$/.test(uploadId)) {
      throw new BadRequestException('Photo upload ID is invalid. Please retry the upload.');
    }
    if (!reference || reference.length > 40) throw new BadRequestException('A valid leak reference is required.');
    if (!file?.buffer?.length) throw new BadRequestException('Choose one photo to upload.');
    if (file.size > MAX_PHOTO_BYTES || file.buffer.length > MAX_PHOTO_BYTES) {
      throw new BadRequestException('Each photo must be 15 MB or smaller.');
    }
    const mimeType = detectPhotoMime(file);

    const job = await this.prisma.job.findFirst({
      where: {
        reference: { equals: reference, mode: 'insensitive' },
        clientId,
        source: JobSource.CUSTODIAN,
        type: JobType.LEAK,
        archivedAt: null,
        createdById: actor.id,
      },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Leak report not found.');

    const photoSelect = { id: true, filename: true, mimeType: true, size: true, createdAt: true } as const;
    const existingUpload = await this.prisma.jobPhoto.findFirst({
      where: { jobId: job.id, custodianUploadKey: uploadId },
      select: photoSelect,
    });
    if (existingUpload) {
      return {
        id: existingUpload.id,
        filename: existingUpload.filename,
        mimeType: existingUpload.mimeType,
        size: existingUpload.size,
        uploadedAt: existingUpload.createdAt.toISOString(),
      };
    }

    const filename = safeFilename(file.originalname);
    const storageKey = `jobs/${job.id}/custodian-reports/${randomUUID()}-${filename}`;
    await this.storage.putObject(storageKey, file.buffer, mimeType);
    let photo: { id: string; filename: string; mimeType: string; size: number; createdAt: Date };
    try {
      photo = await this.prisma.$transaction(async (tx) => {
        const photoCount = await tx.jobPhoto.count({
          where: { jobId: job.id, category: JobPhotoCategory.REPORT },
        });
        if (photoCount >= MAX_REPORT_PHOTOS) {
          throw new BadRequestException(`A leak report can have at most ${MAX_REPORT_PHOTOS} original photos.`);
        }
        const saved = await tx.jobPhoto.create({
          data: {
            jobId: job.id,
            custodianUploadKey: uploadId,
            filename,
            mimeType,
            category: JobPhotoCategory.REPORT,
            size: file.size,
            storageKey,
            data: null,
          },
          select: photoSelect,
        });
        await tx.jobDiary.create({
          data: {
            jobId: job.id,
            author: actor.name,
            text: `${actor.name} uploaded an original Custodian report photo.`,
            color: 'brand',
            eventType: 'PHOTO_UPLOADED',
            metadata: { category: JobPhotoCategory.REPORT, filename: saved.filename },
          },
        });
        return saved;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      // If the server stored the image but the response was lost, a retry with
      // the same uploadId returns the original photo rather than storing twice.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const duplicate = await this.prisma.jobPhoto.findFirst({
          where: { jobId: job.id, custodianUploadKey: uploadId },
          select: photoSelect,
        });
        if (duplicate) {
          photo = duplicate;
          await this.storage.deleteObjectBestEffort(storageKey);
        } else {
          await this.storage.deleteObjectBestEffort(storageKey);
          throw error;
        }
      } else {
        await this.storage.deleteObjectBestEffort(storageKey);
        throw error;
      }
    }

    return {
      id: photo.id,
      filename: photo.filename,
      mimeType: photo.mimeType,
      size: photo.size,
      uploadedAt: photo.createdAt.toISOString(),
    };
  }

  async listReports(actor: AuthenticatedUser, query: HistoryQuery) {
    const clientId = await this.requireCustodian(actor);
    const page = this.positiveInteger(query.page, 1, 'page');
    const limit = this.positiveInteger(query.limit, 6, 'limit');
    if (limit > 100) throw new BadRequestException('limit cannot exceed 100.');

    const from = this.dateFilter(query.from, 'from');
    const to = this.dateFilter(query.to, 'to');
    if (from && to && from > to) throw new BadRequestException('from must be before or equal to to.');

    const baseWhere: Prisma.JobWhereInput = {
      clientId,
      source: JobSource.CUSTODIAN,
      type: JobType.LEAK,
      archivedAt: null,
    };
    const commonConditions: Prisma.JobWhereInput[] = [baseWhere];
    if (query.sectionId) {
      if (query.sectionId.length > 64) throw new BadRequestException('sectionId is invalid.');
      commonConditions.push({ leakDetails: { is: { roofSectionId: query.sectionId } } });
    }
    if (from || to) {
      commonConditions.push({
        createdAt: {
          ...(from ? { gte: from } : {}),
          ...(to ? { lt: new Date(to.getTime() + 24 * 60 * 60 * 1000) } : {}),
        },
      });
    }
    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      commonConditions.push({
        OR: [
          { reference: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
          { leakDetails: { is: { roofSection: { is: { label: { contains: search, mode: 'insensitive' } } } } } },
        ],
      });
    }
    const conditions: Prisma.JobWhereInput[] = [...commonConditions];
    const status = this.statusFilter(query.status);
    if (status) conditions.push({ status });
    const where: Prisma.JobWhereInput = { AND: conditions };

    const summaryWhere: Prisma.JobWhereInput = { AND: commonConditions };
    // Use explicit count queries rather than groupBy so this remains compatible
    // with Prisma Client versions that require orderBy for grouped pagination.
    const [total, summaryTotal, rows, reported, inProgress, awaitingApproval, completed] =
      await this.prisma.$transaction([
        this.prisma.job.count({ where }),
        this.prisma.job.count({ where: summaryWhere }),
        this.prisma.job.findMany({
          where,
          select: {
            id: true,
            reference: true,
            description: true,
            status: true,
            createdAt: true,
            completedAt: true,
            building: { select: { id: true, name: true } },
            leakDetails: { select: { roofSection: { select: { id: true, label: true } } } },
          },
          orderBy: [{ createdAt: 'desc' }, { updatedAt: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.job.count({ where: { AND: [...commonConditions, { status: JobStatus.NEW }] } }),
        this.prisma.job.count({ where: { AND: [...commonConditions, { status: JobStatus.IN_PROGRESS }] } }),
        this.prisma.job.count({ where: { AND: [...commonConditions, { status: JobStatus.NEEDS_APPROVAL }] } }),
        this.prisma.job.count({ where: { AND: [...commonConditions, { status: JobStatus.COMPLETED }] } }),
      ]);

    const summary = {
      total: summaryTotal,
      reported,
      inProgress,
      awaitingApproval,
      completed,
    };

    return {
      data: rows.map((job) => ({
        id: job.id,
        reference: job.reference,
        type: 'Leak' as const,
        description: job.description,
        building: job.building ? { id: job.building.id, name: job.building.name } : null,
        section: job.leakDetails?.roofSection
          ? { id: job.leakDetails.roofSection.id, name: job.leakDetails.roofSection.label }
          : null,
        submittedAt: job.createdAt.toISOString(),
        status: STATUS_LABEL[job.status],
        completedAt: job.completedAt?.toISOString() ?? null,
      })),
      summary,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getRoofDiagram(actor: AuthenticatedUser, buildingId: string) {
    const clientId = await this.requireCustodian(actor);
    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId,
        clientId,
        archivedAt: null,
        type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
      },
      select: { id: true },
    });
    if (!building) throw new NotFoundException('Building not found.');
    const diagram = await this.prisma.buildingRoofDiagram.findUnique({
      where: { buildingId },
      select: { filename: true, mimeType: true, size: true, storageKey: true, data: true },
    });
    if (!diagram) throw new NotFoundException('A roof diagram has not been uploaded for this building yet.');
    const data = diagram.storageKey ? await this.storage.getObject(diagram.storageKey) : diagram.data ? Buffer.from(diagram.data) : null;
    if (!data) throw new NotFoundException('Roof diagram content is unavailable.');
    return { filename: diagram.filename, mimeType: diagram.mimeType, size: diagram.size, data };
  }

  private text(value: unknown, field: string, max: number, required = false): string {
    if (value === undefined || value === null) {
      if (!required) return '';
      throw new BadRequestException(`${field} is required.`);
    }
    if (typeof value !== 'string') throw new BadRequestException(`${field} must be text.`);
    const result = value.trim();
    if (required && !result) throw new BadRequestException(`${field} is required.`);
    if (result.length > max) throw new BadRequestException(`${field} must be ${max} characters or fewer.`);
    return result;
  }
}
