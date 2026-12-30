import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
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

const coreJobInclude = {
  building: { select: { id: true, name: true, address: true, type: true, clientId: true } },
  client: { select: { id: true, name: true } },
  assignments: {
    orderBy: { assignedAt: 'asc' as const },
    include: { user: { select: { id: true, name: true, role: true } } },
  },
  diary: { orderBy: { createdAt: 'desc' as const } },
  notes: { orderBy: { createdAt: 'desc' as const } },
  photos: {
    orderBy: { createdAt: 'asc' as const },
    select: { id: true, filename: true, mimeType: true, category: true, size: true, createdAt: true, updatedAt: true },
  },
  attachments: {
    orderBy: { createdAt: 'asc' as const },
    select: { id: true, filename: true, mimeType: true, category: true, size: true, uploadedByName: true, createdAt: true },
  },
  leakDetails: { include: { roofSection: { select: { id: true, label: true } } } },
  roofingPmDetails: { include: { roofSection: { select: { id: true, label: true } } } },
  hvacPmVisit: { include: { hvacUnit: { select: { id: true, name: true } } } },
  customDetails: true,
  manager: { select: { id: true, name: true } },
} satisfies Prisma.JobInclude;

// Job tables only need summary data. Load history/photos only on the detail route.
const { diary: _diary, notes: _notes, photos: _photos, attachments: _attachments, ...coreJobListInclude } = coreJobInclude;

type CoreJob = Prisma.JobGetPayload<{ include: typeof coreJobInclude }>;
type Upload = { originalname: string; mimetype: string; size: number; buffer: Buffer };
type JobTypeInput = 'Leak' | 'Roofing PM' | 'HVAC PM' | 'Custom Assignment';

const TYPE_MAP: Record<string, JobType> = {
  Leak: JobType.LEAK,
  LEAK: JobType.LEAK,
  'Roofing PM': JobType.ROOFING_PM,
  ROOFING_PM: JobType.ROOFING_PM,
  'HVAC PM': JobType.HVAC_PM,
  HVAC_PM: JobType.HVAC_PM,
  Custom: JobType.CUSTOM,
  CUSTOM: JobType.CUSTOM,
  'Custom Assignment': JobType.CUSTOM,
};
const TYPE_LABEL: Record<JobType, JobTypeInput> = {
  LEAK: 'Leak',
  ROOFING_PM: 'Roofing PM',
  HVAC_PM: 'HVAC PM',
  CUSTOM: 'Custom Assignment',
};
const TYPE_PREFIX: Record<JobType, string> = {
  LEAK: 'L',
  ROOFING_PM: 'RPM',
  HVAC_PM: 'HPM',
  CUSTOM: 'CA',
};
const STATUS_MAP: Record<string, JobStatus> = {
  New: JobStatus.NEW,
  'In Progress': JobStatus.IN_PROGRESS,
  'Needs Approval': JobStatus.NEEDS_APPROVAL,
  Completed: JobStatus.COMPLETED,
  'Cancelled By Worker': JobStatus.CANCELLED_BY_WORKER,
  NEW: JobStatus.NEW,
  IN_PROGRESS: JobStatus.IN_PROGRESS,
  NEEDS_APPROVAL: JobStatus.NEEDS_APPROVAL,
  COMPLETED: JobStatus.COMPLETED,
  CANCELLED_BY_WORKER: JobStatus.CANCELLED_BY_WORKER,
};
const STATUS_LABEL: Record<JobStatus, string> = {
  NEW: 'New',
  IN_PROGRESS: 'In Progress',
  NEEDS_APPROVAL: 'Needs Approval',
  COMPLETED: 'Completed',
  CANCELLED_BY_WORKER: 'Cancelled By Worker',
};
const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const DOCUMENT_MIME = new Set(['application/pdf', ...IMAGE_MIME]);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
const MAX_PHOTO_UPLOAD_BATCH = 5;

@Injectable()
export class CoreJobsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(S3StorageService) private readonly storage: S3StorageService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  private text(value: unknown, field: string, max: number, required = false): string {
    if (value === undefined || value === null) {
      if (!required) return '';
      throw new BadRequestException(`${field} is required.`);
    }
    if (typeof value !== 'string') throw new BadRequestException(`${field} must be text.`);
    const output = value.trim();
    if (required && !output) throw new BadRequestException(`${field} is required.`);
    if (output.length > max) throw new BadRequestException(`${field} must be ${max} characters or fewer.`);
    return output;
  }

  private parseType(value: unknown): JobType {
    if (typeof value !== 'string' || !TYPE_MAP[value]) {
      throw new BadRequestException('Job type must be Leak, Roofing PM, HVAC PM, or Custom Assignment.');
    }
    return TYPE_MAP[value];
  }

  private parseStatus(value: unknown): JobStatus {
    if (typeof value !== 'string' || !STATUS_MAP[value]) {
      throw new BadRequestException('Status must be New, In Progress, Needs Approval, or Completed.');
    }
    return STATUS_MAP[value];
  }

  private initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  }

  private timeLabel(value: Date): string {
    return value.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  private dateOnly(value: unknown, field: string): Date {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`${field} must be a valid date in YYYY-MM-DD format.`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException(`${field} must be a real calendar date.`);
    }
    return date;
  }

  private sourceFor(actor: AuthenticatedUser): JobSource {
    if (actor.role === Role.ADMIN) return JobSource.ADMIN;
    if (actor.role === Role.CUSTODIAN) return JobSource.CUSTODIAN;
    if (actor.role === Role.CLIENT) return JobSource.CUSTODIAN;
    return JobSource.TEAM;
  }

  private accessWhere(actor: AuthenticatedUser): Prisma.JobWhereInput {
    if (actor.role === Role.ADMIN) return {};
    if (actor.role === Role.MANAGER) return { OR: [{ managerId: null }, { managerId: actor.id }] };
    if (actor.role !== Role.WORKER) throw new ForbiddenException('This account cannot access team jobs.');
    return {
      OR: [
        { isAllTeam: true },
        { assignments: { some: { userId: actor.id } } },
      ],
    };
  }

  private async getJob(reference: string, actor: AuthenticatedUser, includeArchived = false): Promise<CoreJob> {
    const job = await this.prisma.job.findFirst({
      where: {
        reference: { equals: reference, mode: 'insensitive' },
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      include: coreJobInclude,
    });
    if (!job) throw new NotFoundException('Job not found.');
    if (actor.role === Role.WORKER && !job.isAllTeam && !job.assignments.some((entry) => entry.userId === actor.id)) {
      throw new ForbiddenException('You no longer have access to this job.');
    }
    if (actor.role === Role.MANAGER && job.managerId && job.managerId !== actor.id) {
      throw new ForbiddenException('This job has already been claimed by another Manager.');
    }
    if (actor.role !== Role.ADMIN && actor.role !== Role.MANAGER && actor.role !== Role.WORKER) {
      throw new ForbiddenException('You do not have access to this job.');
    }
    return job;
  }

  private serialize(job: CoreJob, actor: AuthenticatedUser) {
    const colors = ['brand', 'violet', 'amber', 'emerald', 'rose'];
    const location = job.building
      ? (job.building.address ? `${job.building.name} · ${job.building.address}` : job.building.name)
      : (job.customDetails?.title || job.projectName);
    return {
      id: job.id,
      reference: job.reference,
      type: TYPE_LABEL[job.type],
      projectName: job.projectName,
      buildingId: job.buildingId,
      clientId: job.clientId,
      location,
      building: job.building,
      client: job.client?.name ?? '',
      status: STATUS_LABEL[job.status === JobStatus.CANCELLED_BY_WORKER && actor.role !== Role.ADMIN && !job.assignments.some((item) => item.user.id === actor.id) ? JobStatus.NEW : job.status],
      manager: job.manager,
      managerId: job.managerId,
      source: job.source,
      isAllTeam: job.isAllTeam,
      updated: this.timeLabel(job.updatedAt),
      date: `Reported ${this.timeLabel(job.createdAt)}`,
      reporter: job.reporterName,
      reporterRole: job.reporterRole,
      reporterInitials: job.reporterInitials,
      description: job.description,
      workNote: job.workNote,
      completedAt: job.completedAt?.toISOString() ?? null,
      completedById: job.completedById,
      completedByName: job.completedByName,
      createdById: job.createdById,
      createdByName: job.createdByName,
      assigned: job.assignments.map((assignment, index) => ({
        id: assignment.user.id,
        name: assignment.user.name,
        initials: this.initials(assignment.user.name),
        color: colors[index % colors.length],
      })),
      diary: job.diary.map((entry) => ({
        id: entry.id,
        author: entry.author,
        text: entry.text,
        time: entry.createdAt.toISOString(),
        color: entry.color,
        eventType: entry.eventType,
        metadata: entry.metadata,
      })),
      notes: job.notes.map((note) => ({
        id: note.id,
        authorId: note.authorId,
        author: note.author,
        text: note.text,
        editedAt: note.editedAt?.toISOString() ?? null,
        createdAt: note.createdAt.toISOString(),
      })),
      photos: job.photos.map((photo) => ({
        id: photo.id,
        filename: photo.filename,
        mimeType: photo.mimeType,
        category: photo.category,
        size: photo.size,
        uploadedAt: photo.createdAt.toISOString(),
        updatedAt: photo.updatedAt.toISOString(),
      })),
      attachments: job.attachments.map((file) => ({
        id: file.id,
        filename: file.filename,
        mimeType: file.mimeType,
        category: file.category,
        size: file.size,
        uploadedByName: file.uploadedByName,
        uploadedAt: file.createdAt.toISOString(),
      })),
      leakDetails: job.leakDetails,
      roofingPmDetails: job.roofingPmDetails,
      hvacPmVisit: job.hvacPmVisit,
      customDetails: job.customDetails,
      archivedAt: job.archivedAt?.toISOString() ?? null,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    };
  }

  private async validateBuilding(buildingId: string | undefined, clientIdInput: string | undefined, type: JobType) {
    if (!buildingId) {
      if (type !== JobType.CUSTOM) throw new BadRequestException('Select an active building.');
      if (clientIdInput) {
        const client = await this.prisma.client.findFirst({ where: { id: clientIdInput, archivedAt: null }, select: { id: true } });
        if (!client) throw new BadRequestException('Select an active client.');
      }
      return { buildingId: null as string | null, clientId: clientIdInput || null };
    }

    const building = await this.prisma.building.findFirst({
      where: { id: buildingId, archivedAt: null },
      select: { id: true, clientId: true, type: true },
    });
    if (!building) throw new BadRequestException('Select an active building.');

    if (type === JobType.LEAK || type === JobType.ROOFING_PM) {
      if (building.type !== 'ROOFING' && building.type !== 'BOTH') {
        throw new BadRequestException('This job type requires a Roofing or Both building.');
      }
    }
    if (type === JobType.HVAC_PM && building.type !== 'HVAC' && building.type !== 'BOTH') {
      throw new BadRequestException('An HVAC PM requires an HVAC or Both building.');
    }

    const clientId = clientIdInput || building.clientId || undefined;
    if (clientIdInput && building.clientId && clientIdInput !== building.clientId) {
      throw new BadRequestException('The selected client must own the selected building.');
    }
    if (clientId) {
      const client = await this.prisma.client.findFirst({ where: { id: clientId, archivedAt: null }, select: { id: true } });
      if (!client) throw new BadRequestException('Select an active client.');
    }
    return { buildingId: building.id, clientId: clientId ?? null };
  }

  private async validateWorkers(value: unknown): Promise<string[]> {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
      throw new BadRequestException('Assigned workers must be a list of team member IDs.');
    }
    const ids = [...new Set(value as string[])];
    if (!ids.length) return [];
    if (ids.length > 1) throw new BadRequestException('A job can be assigned to only one Technician at a time.');
    const active = await this.prisma.user.findMany({
      where: { id: { in: ids }, role: Role.WORKER, disabledAt: null },
      select: { id: true },
    });
    if (active.length !== ids.length) throw new BadRequestException('Select active Technician accounts only.');
    return ids;
  }

  private async validateRoofSection(roofSectionId: string | undefined, buildingId: string | null) {
    if (!roofSectionId) return null;
    if (!buildingId) throw new BadRequestException('A roof section requires a building.');
    const section = await this.prisma.roofSection.findFirst({
      where: { id: roofSectionId, buildingId, archivedAt: null },
      select: { id: true },
    });
    if (!section) throw new BadRequestException('Select an active roof section from the selected building.');
    return section.id;
  }

  private async validateHvacUnit(hvacUnitId: string | undefined, buildingId: string | null) {
    if (!hvacUnitId) return null;
    if (!buildingId) throw new BadRequestException('An HVAC unit requires a building.');
    const unit = await this.prisma.hvacUnit.findFirst({
      where: { id: hvacUnitId, buildingId, archivedAt: null },
      select: { id: true, furnaceType: true, maintenancePlan: true },
    });
    if (!unit) throw new BadRequestException('Select an active HVAC unit from the selected building.');
    return unit;
  }

  async list(query: Record<string, string | undefined>, actor: AuthenticatedUser) {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 100);
    if (!Number.isInteger(page) || page < 1) throw new BadRequestException('page must be a positive integer.');
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException('limit must be between 1 and 100.');

    const conditions: Prisma.JobWhereInput[] = [this.accessWhere(actor)];
    const archived = (query.archived || 'false').toLowerCase();
    if (!['true', 'false', 'all'].includes(archived)) throw new BadRequestException('archived must be true, false, or all.');
    if (archived === 'true') conditions.push({ archivedAt: { not: null } });
    else if (archived === 'false') conditions.push({ archivedAt: null });
    if (actor.role !== Role.ADMIN && archived !== 'false') throw new ForbiddenException('Only Admin can view archived jobs.');

    if (query.type) conditions.push({ type: this.parseType(query.type) });
    if (query.status) conditions.push({ status: this.parseStatus(query.status) });
    if (query.clientId) conditions.push({ clientId: query.clientId });
    if (query.buildingId) conditions.push({ buildingId: query.buildingId });
    if (query.assignedUserId) conditions.push({ assignments: { some: { userId: query.assignedUserId } } });
    if (query.assignment === 'all-team') conditions.push({ isAllTeam: true });
    if (query.assignment === 'assigned') conditions.push({ isAllTeam: false });
    if (query.from || query.to) {
      const dateFilter: { gte?: Date; lte?: Date } = {};
      if (query.from) {
        const from = new Date(query.from);
        if (!Number.isFinite(from.getTime())) throw new BadRequestException('from must be a valid date.');
        dateFilter.gte = from;
      }
      if (query.to) {
        const to = new Date(query.to);
        if (!Number.isFinite(to.getTime())) throw new BadRequestException('to must be a valid date.');
        dateFilter.lte = to;
      }
      conditions.push({ createdAt: dateFilter });
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      conditions.push({ OR: [
        { reference: { contains: search, mode: 'insensitive' } },
        { projectName: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { client: { is: { name: { contains: search, mode: 'insensitive' } } } },
      ] });
    }
    const where: Prisma.JobWhereInput = { AND: conditions };

    const [total, records] = await Promise.all([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        include: coreJobListInclude,
        orderBy: [{ createdAt: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { data: records.map((job) => this.serialize({ ...job, diary: [], notes: [], photos: [], attachments: [] }, actor)), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(reference: string, actor: AuthenticatedUser) {
    return this.serialize(await this.getJob(reference, actor, actor.role === Role.ADMIN), actor);
  }

  async create(body: Record<string, unknown>, actor: AuthenticatedUser) {
    const type = this.parseType(body.type);
    if (type === JobType.CUSTOM && actor.role === Role.WORKER) {
      throw new ForbiddenException('Workers cannot create Custom Assignments.');
    }
    if (actor.role !== Role.ADMIN && actor.role !== Role.MANAGER && actor.role !== Role.WORKER) {
      throw new ForbiddenException('Only staff can create jobs.');
    }

    const customTitle = type === JobType.CUSTOM
      ? this.text(body.title ?? body.projectName, 'Assignment title', 120, true)
      : '';
    const projectName = type === JobType.CUSTOM
      ? customTitle
      : (this.text(body.projectName, 'Project name', 200) || TYPE_LABEL[type]);
    const requestedBuilding = this.text(body.buildingId, 'Building', 64);
    const requestedClient = this.text(body.clientId, 'Client', 64);
    const refs = await this.validateBuilding(requestedBuilding || undefined, requestedClient || undefined, type);
    const notes = Array.isArray(body.notes)
      ? (body.notes as unknown[]).map((value, index) => this.text(value, `Note ${index + 1}`, 4000)).filter(Boolean)
      : [];
    const rawDescription = body.description ?? notes[0] ?? '';
    const description = this.text(rawDescription, 'Description', type === JobType.LEAK ? 2000 : 4000, type === JobType.LEAK);
    if (type === JobType.LEAK && description.length < 10) {
      throw new BadRequestException('A leak description must be at least 10 characters.');
    }
    const workNote = notes.length > 1 ? notes.slice(1).join('\n') : this.text(body.workNote, 'Work note', 8000);

    if (body.assignedUserIds !== undefined && Array.isArray(body.assignedUserIds) && body.assignedUserIds.length) {
      throw new BadRequestException('New jobs always start in All Team. Assignments are claimed or made by Admin after creation.');
    }
    const workerIds: string[] = [];
    const isAllTeam = true;

    const roofSectionId = await this.validateRoofSection(this.text(body.roofSectionId, 'Roof section', 64) || undefined, refs.buildingId);
    const hvacUnit = await this.validateHvacUnit(this.text(body.hvacUnitId, 'HVAC unit', 64) || undefined, refs.buildingId);
    if ((type === JobType.LEAK || type === JobType.ROOFING_PM) && !roofSectionId) {
      throw new BadRequestException(type === JobType.LEAK ? 'Select a roof section for this leak.' : 'A Roofing PM must be linked to one roof section.');
    }
    if (type === JobType.ROOFING_PM && roofSectionId) {
      const activeInspection = await this.prisma.roofingPmDetails.findFirst({
        where: {
          roofSectionId,
          job: { type: JobType.ROOFING_PM },
        },
        select: { id: true },
      });
      if (activeInspection) {
        throw new ConflictException('A Roofing PM has already been created for this roof section. Roofing PMs do not repeat for the same section.');
      }
    }
    if (type === JobType.HVAC_PM && !hvacUnit) {
      throw new BadRequestException('An HVAC PM must be linked to one active HVAC unit.');
    }

    let reporterFirstName = '';
    let reporterLastName = '';
    let reporterPhone = '';
    let reporterEmail = '';

    if (type === JobType.LEAK) {
      if (actor.role === Role.ADMIN) {
        // Admin-created leaks take contact details from the authenticated
        // Admin's database profile. Never trust hidden/client-supplied fields.
        const adminProfile = await this.prisma.user.findUnique({
          where: { id: actor.id },
          select: {
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            username: true,
          },
        });
        if (!adminProfile) throw new NotFoundException('The signed-in Admin profile could not be found.');

        reporterFirstName = this.text(adminProfile.firstName, 'Admin profile first name', 80, true);
        reporterLastName = this.text(adminProfile.lastName, 'Admin profile last name', 80, true);
        reporterPhone = this.text(adminProfile.phone, 'Admin profile phone', 40, true);
        reporterEmail = this.text(adminProfile.email || adminProfile.username, 'Admin profile email', 254, true).toLowerCase();
      } else {
        reporterFirstName = this.text(body.reporterFirstName, 'Reporter first name', 80, true);
        reporterLastName = this.text(body.reporterLastName, 'Reporter last name', 80, true);
        reporterPhone = this.text(body.reporterPhone, 'Reporter phone', 40, true);
        reporterEmail = this.text(body.reporterEmail, 'Reporter email', 254, true).toLowerCase();
      }

      const digits = reporterPhone.replace(/\D/g, '').length;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) {
        throw new BadRequestException('Enter a valid reporter email address. Check the Admin profile if you are creating this leak as Admin.');
      }
      if (digits < 10 || digits > 15) {
        throw new BadRequestException('Enter a valid reporter phone number. Check the Admin profile if you are creating this leak as Admin.');
      }
    }

    const now = new Date();
    const reporterName = this.text(body.reporterName, 'Reporter name', 160) || actor.name;
    const displayReporterName = type === JobType.LEAK ? `${reporterFirstName} ${reporterLastName}`.trim() : reporterName;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const sequence = await tx.jobSequence.upsert({
          where: { type },
          create: { type, nextNumber: 2 },
          update: { nextNumber: { increment: 1 } },
          select: { nextNumber: true },
        });
        const reference = `${TYPE_PREFIX[type]}-${String(sequence.nextNumber - 1).padStart(5, '0')}`;
        return tx.job.create({
        data: {
          reference,
          type,
          projectName,
          ...(refs.buildingId ? { building: { connect: { id: refs.buildingId } } } : {}),
          ...(refs.clientId ? { client: { connect: { id: refs.clientId } } } : {}),
          status: JobStatus.NEW,
          source: this.sourceFor(actor),
          isAllTeam,
          reporterName: displayReporterName,
          reporterRole: `${actor.role === Role.ADMIN ? 'Admin' : actor.role === Role.MANAGER ? 'Manager' : 'Worker'} · ${this.timeLabel(now)}`,
          reporterInitials: this.initials(displayReporterName),
          description,
          workNote,
          createdById: actor.id,
          createdByName: actor.name,
          assignments: { create: workerIds.map((userId) => ({ user: { connect: { id: userId } } })) },
          diary: {
            create: [
              {
                author: actor.name,
                text: `${actor.name} created ${reference}`,
                color: 'slate',
                eventType: 'JOB_CREATED',
                metadata: { source: this.sourceFor(actor), type: TYPE_LABEL[type] },
              },
              {
                author: 'System',
                text: isAllTeam ? 'Job placed in All Team.' : `Job assigned to ${workerIds.length} worker(s) at creation.`,
                color: 'brand',
                eventType: 'ASSIGNMENT_SET',
                metadata: { isAllTeam, workerIds },
              },
            ],
          },
          ...(type === JobType.LEAK ? {
            leakDetails: { create: {
              roofSectionId,
              reporterFirstName,
              reporterLastName,
              reporterPhone,
              reporterEmail,
              severity: this.text(body.severity, 'Leak severity', 40) || null,
            } },
          } : {}),
          ...(type === JobType.ROOFING_PM ? {
            roofingPmDetails: { create: {
              roofSectionId,
              inspectionDate: body.inspectionDate ? this.dateOnly(body.inspectionDate, 'Inspection date') : this.dateOnly(new Date().toISOString().slice(0, 10), 'Inspection date'),
              inspectorName: actor.name,
              weather: this.text(body.weather, 'Weather', 80) || null,
            } },
          } : {}),
          ...(type === JobType.HVAC_PM ? {
            hvacPmVisit: { create: {
              hvacUnitId: hvacUnit?.id ?? null,
              visitDate: body.visitDate ? this.dateOnly(body.visitDate, 'Visit date') : this.dateOnly(new Date().toISOString().slice(0, 10), 'Visit date'),
              technicianName: actor.name,
              furnaceTypeSnapshot: hvacUnit?.furnaceType ?? null,
              maintenancePlanSnapshot: hvacUnit?.maintenancePlan ?? null,
            } },
          } : {}),
          ...(type === JobType.CUSTOM ? {
            customDetails: { create: { title: customTitle, description: description || null } },
          } : {}),
        },
          include: coreJobInclude,
        });
      });
      // Not awaited: the person creating the job should not wait for the fan-out.
      // notifyJobCreated catches and logs its own errors.
      void this.notifications.notifyJobCreated({
        actorId: actor.id,
        actorName: actor.name,
        reference: created.reference,
        clientId: created.clientId || created.building?.clientId,
        buildingName: created.building?.name,
        jobType: created.type,
      });
      return this.serialize(created, actor);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = error.meta?.target;
        const targetText = Array.isArray(target) ? target.join(',') : String(target ?? '');
        if (targetText.includes('roofSectionId')) {
          throw new ConflictException('A Roofing PM has already been created for this roof section. Roofing PMs do not repeat for the same section.');
        }
        throw new ConflictException('A job reference already exists. Please retry.');
      }
      throw error;
    }
  }

  async update(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, false);
    const nextStatus = 'status' in body ? this.parseStatus(body.status) : job.status;
    const titleInput = body.title ?? body.projectName;
    const newTitle = titleInput === undefined ? undefined : this.text(titleInput, 'Title', job.type === JobType.CUSTOM ? 120 : 200, true);
    const newDescription = body.description === undefined ? undefined : this.text(body.description, 'Description', job.type === JobType.LEAK ? 2000 : 4000);
    const titleChanged = newTitle !== undefined && newTitle !== job.projectName;
    const descriptionChanged = newDescription !== undefined && newDescription !== job.description;
    if (job.type === JobType.LEAK && descriptionChanged && (newDescription ?? '').length < 10) {
      throw new BadRequestException('A leak description must be at least 10 characters.');
    }
    const statusChanged = nextStatus !== job.status;
    if (nextStatus === JobStatus.CANCELLED_BY_WORKER && (actor.role !== Role.WORKER || job.assignments.length !== 1 || job.assignments[0].userId !== actor.id)) {
      throw new ForbiddenException('Only the Technician assigned to this job can mark it Cancelled By Worker.');
    }
    const detailFields = ['roofConditions', 'flashingConditions', 'wallConditions', 'copingConditions', 'drainConditions', 'weather', 'comments', 'repairsMade', 'repairsCount', 'checklist', 'severity', 'reporterFirstName', 'reporterLastName', 'reporterPhone', 'reporterEmail', 'roofSectionId', 'inspectionDate', 'visitDate'];
    const hasDetailEdit = detailFields.some((key) => key in body);
    const allowedDetailFields: string[] = job.type === JobType.LEAK
      ? ['severity', 'reporterFirstName', 'reporterLastName', 'reporterPhone', 'reporterEmail', 'roofSectionId']
      : job.type === JobType.ROOFING_PM
        ? ['roofConditions', 'flashingConditions', 'wallConditions', 'copingConditions', 'drainConditions', 'weather', 'comments', 'repairsMade', 'repairsCount', 'inspectionDate']
        : job.type === JobType.HVAC_PM
          ? ['checklist', 'comments', 'visitDate']
          : [];
    const unsupportedFields = detailFields.filter((key) => key in body && !allowedDetailFields.includes(key));
    if (unsupportedFields.length) throw new BadRequestException(`These fields do not belong to ${TYPE_LABEL[job.type]}: ${unsupportedFields.join(', ')}.`);
    const currentDetails: Record<string, unknown> = job.type === JobType.LEAK
      ? (job.leakDetails as unknown as Record<string, unknown> | null) ?? {}
      : job.type === JobType.ROOFING_PM
        ? (job.roofingPmDetails as unknown as Record<string, unknown> | null) ?? {}
        : job.type === JobType.HVAC_PM
          ? (job.hvacPmVisit as unknown as Record<string, unknown> | null) ?? {}
          : {};
    const detailChanges = Object.fromEntries(detailFields
      .filter((key) => key in body)
      .map((key) => [key, { old: currentDetails[key] instanceof Date ? (currentDetails[key] as Date).toISOString() : currentDetails[key] ?? null, new: body[key] ?? null }]));

    if (!statusChanged && !titleChanged && !descriptionChanged && !hasDetailEdit) {
      throw new BadRequestException('Provide a status, description, title or type-specific field to update.');
    }
    if ((titleChanged || descriptionChanged) && job.type === JobType.CUSTOM && actor.role !== Role.ADMIN && actor.role !== Role.MANAGER) {
      throw new ForbiddenException('Only Admin or Manager can edit a Custom Assignment title or description.');
    }
    if ((titleChanged || descriptionChanged) && job.type !== JobType.CUSTOM && actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only Admin can correct original report fields.');
    }
    if (hasDetailEdit && job.type === JobType.LEAK && actor.role !== Role.ADMIN) {
      throw new ForbiddenException('The original leak report is locked. Only Admin can correct it.');
    }

    const now = new Date();
    const updateData: Prisma.JobUpdateInput = {};
    if (statusChanged) {
      updateData.status = nextStatus;
      updateData.completedAt = nextStatus === JobStatus.COMPLETED ? now : null;
      updateData.completedById = nextStatus === JobStatus.COMPLETED ? actor.id : null;
      updateData.completedByName = nextStatus === JobStatus.COMPLETED ? actor.name : null;
    }
    if (titleChanged) updateData.projectName = newTitle;
    if (descriptionChanged) updateData.description = newDescription;

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(updateData).length > 0) {
        await tx.job.update({ where: { id: job.id }, data: updateData });
      }
      if (job.type === JobType.CUSTOM && (titleChanged || descriptionChanged)) {
        await tx.customAssignmentDetails.upsert({
          where: { jobId: job.id },
          create: { jobId: job.id, title: newTitle ?? job.projectName, description: newDescription ?? job.description },
          update: { ...(titleChanged ? { title: newTitle } : {}), ...(descriptionChanged ? { description: newDescription } : {}) },
        });
      }
      if (hasDetailEdit && job.type === JobType.ROOFING_PM) {
        const data: Prisma.RoofingPmDetailsUpdateInput = {};
        for (const key of ['roofConditions', 'flashingConditions', 'wallConditions', 'copingConditions', 'drainConditions'] as const) {
          if (key in body) (data as any)[key] = body[key] as Prisma.InputJsonValue;
        }
        if ('weather' in body) data.weather = this.text(body.weather, 'Weather', 80) || null;
        if ('inspectionDate' in body) data.inspectionDate = this.dateOnly(body.inspectionDate, 'Inspection date');
        if ('comments' in body) data.comments = this.text(body.comments, 'Comments', 4000) || null;
        if ('repairsMade' in body) data.repairsMade = this.text(body.repairsMade, 'Repairs made', 4000) || null;
        if ('repairsCount' in body) {
          const count = Number(body.repairsCount);
          if (!Number.isInteger(count) || count < 0) throw new BadRequestException('Repairs count must be a whole number of zero or more.');
          data.repairsCount = count;
        }
        await tx.roofingPmDetails.update({ where: { jobId: job.id }, data });
      }
      if (hasDetailEdit && job.type === JobType.HVAC_PM) {
        const data: Prisma.HvacPmVisitUpdateInput = {};
        if ('checklist' in body) data.checklist = body.checklist as Prisma.InputJsonValue;
        if ('comments' in body) data.comments = this.text(body.comments, 'Comments', 4000) || null;
        if ('visitDate' in body) data.visitDate = this.dateOnly(body.visitDate, 'Visit date');
        await tx.hvacPmVisit.update({ where: { jobId: job.id }, data });
      }
      if (hasDetailEdit && job.type === JobType.LEAK) {
        const data: Prisma.LeakReportDetailsUpdateInput = {};
        if ('severity' in body) data.severity = this.text(body.severity, 'Severity', 40) || null;
        if ('reporterFirstName' in body) data.reporterFirstName = this.text(body.reporterFirstName, 'Reporter first name', 80, true);
        if ('reporterLastName' in body) data.reporterLastName = this.text(body.reporterLastName, 'Reporter last name', 80, true);
        if ('reporterPhone' in body) {
          const phone = this.text(body.reporterPhone, 'Reporter phone', 40, true);
          const digits = phone.replace(/\D/g, '').length;
          if (digits < 10 || digits > 15) throw new BadRequestException('Enter a valid reporter phone number.');
          data.reporterPhone = phone;
        }
        if ('reporterEmail' in body) {
          const email = this.text(body.reporterEmail, 'Reporter email', 254, true).toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Enter a valid reporter email address.');
          data.reporterEmail = email;
        }
        if ('roofSectionId' in body) {
          const sectionId = this.text(body.roofSectionId, 'Roof section', 64, true);
          const validSectionId = await this.validateRoofSection(sectionId, job.buildingId);
          if (!validSectionId) throw new BadRequestException('Select an active roof section.');
          data.roofSection = { connect: { id: validSectionId } };
        }
        await tx.leakReportDetails.update({ where: { jobId: job.id }, data });
        const first = data.reporterFirstName ?? job.leakDetails?.reporterFirstName;
        const last = data.reporterLastName ?? job.leakDetails?.reporterLastName;
        if (first || last) {
          const reporterName = `${first || ''} ${last || ''}`.trim();
          await tx.job.update({ where: { id: job.id }, data: { reporterName, reporterInitials: this.initials(reporterName) } });
        }
      }

      if (statusChanged) {
        await tx.jobDiary.create({
          data: {
            jobId: job.id,
            author: actor.name,
            text: `Status changed from ${STATUS_LABEL[job.status]} to ${STATUS_LABEL[nextStatus]}`,
            color: nextStatus === JobStatus.COMPLETED ? 'emerald' : nextStatus === JobStatus.NEEDS_APPROVAL ? 'rose' : 'brand',
            eventType: 'STATUS_CHANGED',
            metadata: {
              oldStatus: STATUS_LABEL[job.status],
              newStatus: STATUS_LABEL[nextStatus],
              completedBy: nextStatus === JobStatus.COMPLETED ? actor.name : null,
              completedAt: nextStatus === JobStatus.COMPLETED ? now.toISOString() : null,
              previousCompletedAt: job.completedAt?.toISOString() ?? null,
              previousCompletedBy: job.completedByName,
            },
          },
        });
      }
      if (titleChanged || descriptionChanged || hasDetailEdit) {
        await tx.jobDiary.create({
          data: {
            jobId: job.id,
            author: actor.name,
            text: `${actor.name} updated job details.`,
            color: 'amber',
            eventType: 'JOB_FIELDS_CHANGED',
            metadata: {
              ...(titleChanged ? { title: { old: job.projectName, new: newTitle } } : {}),
              ...(descriptionChanged ? { description: { old: job.description, new: newDescription } } : {}),
              detailChanges: JSON.parse(JSON.stringify(detailChanges)),
            },
          },
        });
      }
    });
    if (statusChanged && nextStatus === JobStatus.COMPLETED && actor.role === Role.WORKER) {
      void this.notifications.notifyJobCompleted({
        actorId: actor.id,
        actorName: actor.name,
        reference: job.reference,
        clientId: job.clientId || job.building?.clientId,
        buildingName: job.building?.name,
        jobType: job.type,
      });
    }
    return this.findOne(job.reference, actor);
  }

  async addNote(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, false);
    const noteText = this.text(body.note, 'Note', 4000, true);
    await this.prisma.$transaction(async (tx) => {
      const note = await tx.jobNote.create({ data: { jobId: job.id, authorId: actor.id, author: actor.name, text: noteText } });
      await tx.job.update({ where: { id: job.id }, data: { workNote: job.workNote ? `${job.workNote}\n\n${noteText}` : noteText } });
      await tx.jobDiary.create({
        data: {
          jobId: job.id,
          author: actor.name,
          text: `${actor.name} added a note.`,
          color: 'brand',
          eventType: 'NOTE_CREATED',
          metadata: { noteId: note.id },
        },
      });
    });
    return this.findOne(job.reference, actor);
  }

  async editNote(reference: string, noteId: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    if (actor.role !== Role.ADMIN) throw new ForbiddenException('Only Admin can edit a job note.');
    const job = await this.getJob(reference, actor, false);
    const note = await this.prisma.jobNote.findFirst({ where: { id: noteId, jobId: job.id } });
    if (!note) throw new NotFoundException('Job note not found.');
    const text = this.text(body.note, 'Note', 4000, true);
    await this.prisma.$transaction([
      this.prisma.jobNote.update({ where: { id: note.id }, data: { text, editedAt: new Date() } }),
      this.prisma.jobDiary.create({
        data: {
          jobId: job.id,
          author: actor.name,
          text: `${actor.name} edited a note by ${note.author}.`,
          color: 'amber',
          eventType: 'NOTE_EDITED',
          metadata: { noteId: note.id, oldText: note.text, newText: text, originalAuthor: note.author },
        },
      }),
    ]);
    return this.findOne(job.reference, actor);
  }

  async assign(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    if (actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only Admin can directly assign or transfer a Technician. Managers and Technicians claim jobs from the shared queue.');
    }
    const job = await this.getJob(reference, actor, false);
    const allTeam = body.allTeam === true || body.assignment === 'ALL_TEAM';
    const rawIds = body.teamMemberIds ?? body.assignedUserIds ?? (body.teamMemberId ? [body.teamMemberId] : []);
    const ids = allTeam ? [] : await this.validateWorkers(rawIds);
    if (!allTeam && ids.length !== 1) throw new BadRequestException('Choose All Team or exactly one active Technician.');

    const oldIds = job.assignments.map((entry) => entry.user.id);
    const oldNames = job.assignments.map((entry) => entry.user.name);
    const nextNames = ids.length
      ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
      : [];
    const nextNameMap = new Map(nextNames.map((entry) => [entry.id, entry.name]));
    const added = ids.filter((id) => !oldIds.includes(id));
    const removed = oldIds.filter((id) => !ids.includes(id));

    await this.prisma.$transaction(async (tx) => {
      await tx.jobAssignment.deleteMany({ where: { jobId: job.id } });
      if (ids.length) await tx.jobAssignment.createMany({ data: ids.map((userId) => ({ jobId: job.id, userId })) });
      await tx.job.update({ where: { id: job.id }, data: { isAllTeam: allTeam } });
      await tx.jobDiary.create({
        data: {
          jobId: job.id,
          author: actor.name,
          text: allTeam
            ? `${actor.name} moved the job to All Team.`
            : `${actor.name} updated the assignment to ${ids.map((id) => nextNameMap.get(id)).filter(Boolean).join(', ')}.`,
          color: 'brand',
          eventType: 'ASSIGNMENT_CHANGED',
          metadata: {
            oldIsAllTeam: job.isAllTeam,
            newIsAllTeam: allTeam,
            oldUserIds: oldIds,
            oldNames,
            newUserIds: ids,
            newNames: ids.map((id) => nextNameMap.get(id) ?? id),
            addedUserIds: added,
            removedUserIds: removed,
            statusUnchanged: job.status,
          },
        },
      });
    });
    return this.findOne(job.reference, actor);
  }

  async archive(reference: string, actor: AuthenticatedUser) {
    if (actor.role !== Role.ADMIN) throw new ForbiddenException('Only Admin can archive jobs.');
    const job = await this.getJob(reference, actor, true);
    if (!job.archivedAt) {
      await this.prisma.$transaction([
        this.prisma.job.update({ where: { id: job.id }, data: { archivedAt: new Date() } }),
        this.prisma.jobDiary.create({
          data: { jobId: job.id, author: actor.name, text: `Job archived by ${actor.name}.`, color: 'slate', eventType: 'JOB_ARCHIVED' },
        }),
      ]);
    }
    return { success: true };
  }

  async restore(reference: string, actor: AuthenticatedUser) {
    if (actor.role !== Role.ADMIN) throw new ForbiddenException('Only Admin can restore jobs.');
    const job = await this.getJob(reference, actor, true);
    if (job.archivedAt) {
      await this.prisma.$transaction([
        this.prisma.job.update({ where: { id: job.id }, data: { archivedAt: null } }),
        this.prisma.jobDiary.create({
          data: { jobId: job.id, author: actor.name, text: `Job restored by ${actor.name}.`, color: 'emerald', eventType: 'JOB_RESTORED' },
        }),
      ]);
    }
    return { success: true };
  }

  private safeFilename(filename: string): string {
    const clean = basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
    return clean || 'job-upload';
  }

  private validateImage(file: Upload, maxBytes = MAX_IMAGE_BYTES) {
    if (!file?.buffer?.length) throw new BadRequestException('The selected image is empty.');
    if (!IMAGE_MIME.has(file.mimetype)) throw new BadRequestException('Only JPG, PNG, WEBP and GIF images are allowed.');
    if (file.size > maxBytes || file.buffer.length > maxBytes) throw new BadRequestException(`Each image must be ${Math.floor(maxBytes / (1024 * 1024))} MB or smaller.`);
    const b = file.buffer;
    const jpeg = file.mimetype === 'image/jpeg' && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const png = file.mimetype === 'image/png' && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const gif = file.mimetype === 'image/gif' && ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('ascii'));
    const webp = file.mimetype === 'image/webp' && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!jpeg && !png && !gif && !webp) throw new BadRequestException('The uploaded file content does not match its image type.');
  }

  async uploadPhotos(reference: string, files: Upload[], actor: AuthenticatedUser, categoryInput: unknown) {
    const job = await this.getJob(reference, actor, false);
    const category = categoryInput === undefined || categoryInput === '' || categoryInput === 'REPORT'
      ? JobPhotoCategory.REPORT
      : categoryInput === 'WORK' ? JobPhotoCategory.WORK : null;
    if (!category) throw new BadRequestException('Photo category must be REPORT or WORK.');
    if (!files?.length) throw new BadRequestException('Choose at least one photo to upload.');
    const maxPhotosForCategory = job.type === JobType.LEAK && category === JobPhotoCategory.REPORT ? 10 : 200;
    if (files.length > MAX_PHOTO_UPLOAD_BATCH) throw new BadRequestException(`Upload photos in batches of ${MAX_PHOTO_UPLOAD_BATCH} files or fewer.`);
    if (files.length > maxPhotosForCategory) throw new BadRequestException(`You can upload at most ${maxPhotosForCategory} ${category === JobPhotoCategory.REPORT ? 'report' : 'work'} photos to this job.`);
    if (job.type === JobType.LEAK && category === JobPhotoCategory.REPORT && actor.role !== Role.ADMIN) {
      const withinCreationWindow = job.createdById === actor.id && Date.now() - job.createdAt.getTime() < 5 * 60 * 1000;
      if (!withinCreationWindow) throw new ForbiddenException('Original report photos are locked. Add new files to Work Photos instead.');
    }
    const categoryCount = await this.prisma.jobPhoto.count({ where: { jobId: job.id, category } });
    if (categoryCount + files.length > maxPhotosForCategory) throw new BadRequestException(`A ${TYPE_LABEL[job.type]} can have at most ${maxPhotosForCategory} ${category === JobPhotoCategory.REPORT ? 'report' : 'work'} photos.`);
    files.forEach((file) => this.validateImage(file));

    const uploadedKeys: string[] = [];
    try {
      // allSettled: every finished upload is known before any cleanup runs.
      const results = await Promise.allSettled(files.map(async (file): Promise<Prisma.JobPhotoCreateManyInput> => {
        const filename = this.safeFilename(file.originalname);
        const storageKey = `jobs/${job.id}/photos/${randomUUID()}-${filename}`;
        await this.storage.putObject(storageKey, file.buffer, file.mimetype);
        uploadedKeys.push(storageKey);
        return { jobId: job.id, filename, mimeType: file.mimetype, category, size: file.size, storageKey, data: null };
      }));
      const records = results.map((result) => {
        if (result.status === 'rejected') throw result.reason;
        return result.value;
      });
      await this.prisma.$transaction(async (tx) => {
        await tx.jobPhoto.createMany({ data: records });
        await tx.jobDiary.create({
          data: {
            jobId: job.id,
            author: actor.name,
            text: `${actor.name} uploaded ${files.length} ${category === JobPhotoCategory.REPORT ? 'original report' : 'work'} photo(s).`,
            color: 'brand', eventType: 'PHOTO_UPLOADED',
            metadata: { category, filenames: files.map((file) => this.safeFilename(file.originalname)) },
          },
        });
      });
    } catch (error) {
      await Promise.all(uploadedKeys.map((key) => this.storage.deleteObjectBestEffort(key)));
      throw error;
    }
    return this.findOne(job.reference, actor);
  }

  async replacePhoto(reference: string, photoId: string, file: Upload | undefined, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, false);
    if (!file) throw new BadRequestException('Choose a replacement image.');
    this.validateImage(file);
    const existing = await this.prisma.jobPhoto.findFirst({ where: { id: photoId, jobId: job.id } });
    if (!existing) throw new NotFoundException('Job photo not found.');
    if (job.type === JobType.LEAK && existing.category === JobPhotoCategory.REPORT && actor.role !== Role.ADMIN) throw new ForbiddenException('Original report photos are locked.');

    const filename = this.safeFilename(file.originalname);
    const storageKey = `jobs/${job.id}/photos/${randomUUID()}-${filename}`;
    await this.storage.putObject(storageKey, file.buffer, file.mimetype);
    try {
      await this.prisma.$transaction([
        this.prisma.jobPhoto.update({ where: { id: photoId }, data: { filename, mimeType: file.mimetype, size: file.size, storageKey, data: null } }),
        this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} replaced a job photo.`, color: 'brand', eventType: 'PHOTO_REPLACED', metadata: { photoId, category: existing.category } } }),
      ]);
    } catch (error) {
      await this.storage.deleteObjectBestEffort(storageKey);
      throw error;
    }
    await this.storage.deleteObjectBestEffort(existing.storageKey);
    return this.findOne(job.reference, actor);
  }

  async deletePhoto(reference: string, photoId: string, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, false);
    const existing = await this.prisma.jobPhoto.findFirst({ where: { id: photoId, jobId: job.id } });
    if (!existing) throw new NotFoundException('Job photo not found.');
    if (job.type === JobType.LEAK && existing.category === JobPhotoCategory.REPORT && actor.role !== Role.ADMIN) throw new ForbiddenException('Original report photos are locked.');
    await this.prisma.$transaction([
      this.prisma.jobPhoto.delete({ where: { id: photoId } }),
      this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} removed a job photo.`, color: 'slate', eventType: 'PHOTO_REMOVED', metadata: { photoId, category: existing.category } } }),
    ]);
    await this.storage.deleteObjectBestEffort(existing.storageKey);
    return { success: true };
  }

  async getPhotoContent(reference: string, photoId: string, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, actor.role === Role.ADMIN);
    const photo = await this.prisma.jobPhoto.findFirst({ where: { id: photoId, jobId: job.id }, select: { filename: true, mimeType: true, size: true, storageKey: true, data: true } });
    if (!photo) throw new NotFoundException('Job photo not found.');
    const data = photo.storageKey ? await this.storage.getObject(photo.storageKey) : photo.data ? Buffer.from(photo.data) : null;
    if (!data) throw new NotFoundException('Job photo content is unavailable.');
    return { filename: photo.filename, mimeType: photo.mimeType, size: photo.size, data };
  }

  private validateAttachment(file: Upload) {
    if (!file?.buffer?.length) throw new BadRequestException('The selected file is empty.');
    if (!DOCUMENT_MIME.has(file.mimetype)) throw new BadRequestException('Only PDF, JPG, PNG, WEBP and GIF files are allowed.');
    if (file.size > MAX_DOCUMENT_BYTES || file.buffer.length > MAX_DOCUMENT_BYTES) throw new BadRequestException('Each document must be 25 MB or smaller.');
    if (file.mimetype === 'application/pdf' && file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new BadRequestException('The uploaded file content does not match PDF format.');
    if (file.mimetype.startsWith('image/')) this.validateImage(file, MAX_DOCUMENT_BYTES);
  }

  async uploadAttachments(reference: string, files: Upload[], actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, false);
    if (!files?.length) throw new BadRequestException('Choose at least one file to upload.');
    files.forEach((file) => this.validateAttachment(file));
    const uploadedKeys: string[] = [];
    try {
      const records: Prisma.JobAttachmentCreateManyInput[] = [];
      for (const file of files) {
        const filename = this.safeFilename(file.originalname);
        const storageKey = `jobs/${job.id}/attachments/${randomUUID()}-${filename}`;
        await this.storage.putObject(storageKey, file.buffer, file.mimetype);
        uploadedKeys.push(storageKey);
        records.push({ jobId: job.id, filename, mimeType: file.mimetype, category: JobPhotoCategory.WORK, size: file.size, storageKey, data: null, uploadedById: actor.id, uploadedByName: actor.name });
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.jobAttachment.createMany({ data: records });
        await tx.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} uploaded ${files.length} work document(s).`, color: 'brand', eventType: 'ATTACHMENT_UPLOADED', metadata: { filenames: files.map((file) => this.safeFilename(file.originalname)) } } });
      });
    } catch (error) {
      await Promise.all(uploadedKeys.map((key) => this.storage.deleteObjectBestEffort(key)));
      throw error;
    }
    return this.findOne(job.reference, actor);
  }

  async getAttachmentContent(reference: string, attachmentId: string, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, actor, actor.role === Role.ADMIN);
    const file = await this.prisma.jobAttachment.findFirst({ where: { id: attachmentId, jobId: job.id }, select: { filename: true, mimeType: true, size: true, storageKey: true, data: true } });
    if (!file) throw new NotFoundException('Job attachment not found.');
    const data = file.storageKey ? await this.storage.getObject(file.storageKey) : file.data ? Buffer.from(file.data) : null;
    if (!data) throw new NotFoundException('Job attachment content is unavailable.');
    return { filename: file.filename, mimeType: file.mimeType, size: file.size, data };
  }


  async claim(reference: string, actor: AuthenticatedUser) {
    if (actor.role !== Role.MANAGER && actor.role !== Role.WORKER) throw new ForbiddenException('Only a Manager or Technician can claim a team job.');
    const job = await this.getJob(reference, actor, false);
    if (job.status === JobStatus.COMPLETED || job.status === JobStatus.CANCELLED_BY_WORKER) throw new BadRequestException('Only active jobs can be claimed.');
    let didClaim = false;
    await this.prisma.$transaction(async (tx) => {
      if (actor.role === Role.MANAGER) {
        if (job.managerId === actor.id) return;
        const claimed = await tx.job.updateMany({ where: { id: job.id, managerId: null, archivedAt: null }, data: { managerId: actor.id } });
        if (claimed.count !== 1) throw new ConflictException('Another Manager has already claimed this job.');
        await tx.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} claimed the Manager slot for this job.`, color: 'brand', eventType: 'MANAGER_CLAIMED', metadata: { managerId: actor.id } } });
        didClaim = true;
      } else {
        if (job.assignments.some((item) => item.userId === actor.id)) return;
        if (!job.isAllTeam || job.assignments.length > 0) throw new ConflictException('Another Technician has already claimed or been assigned this job.');
        const claimed = await tx.job.updateMany({ where: { id: job.id, isAllTeam: true, archivedAt: null, assignments: { none: {} } }, data: { isAllTeam: false } });
        if (claimed.count !== 1) throw new ConflictException('Another Technician has just claimed this job. Refresh the job list.');
        await tx.jobAssignment.create({ data: { jobId: job.id, userId: actor.id } });
        await tx.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} claimed this job as its Technician.`, color: 'brand', eventType: 'TECHNICIAN_CLAIMED', metadata: { technicianId: actor.id } } });
        didClaim = true;
      }
    });
    if (didClaim) {
      void this.notifications.notifyJobClaimed({
        actorId: actor.id,
        actorName: actor.name,
        reference: job.reference,
        clientId: job.clientId || job.building?.clientId,
        buildingName: job.building?.name,
        roleLabel: actor.role === Role.MANAGER ? 'Manager' : 'Technician',
        jobType: job.type,
      });
    }
    return this.findOne(job.reference, actor);
  }

  async assignManager(reference: string, managerId: string | null, actor: AuthenticatedUser) {
    if (actor.role !== Role.ADMIN) throw new ForbiddenException('Only Admin can assign a Manager to a job.');
    const job = await this.getJob(reference, actor, false);
    if (job.status === JobStatus.COMPLETED || job.status === JobStatus.CANCELLED_BY_WORKER) throw new BadRequestException('Only active jobs can be assigned.');
    let nextManager: { id: string; name: string } | null = null;
    if (managerId) {
      nextManager = await this.prisma.user.findFirst({ where: { id: managerId, role: Role.MANAGER, disabledAt: null }, select: { id: true, name: true } });
      if (!nextManager) throw new BadRequestException('Select an active Manager.');
    }
    const previousManager = job.manager;
    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({ where: { id: job.id }, data: { managerId: nextManager?.id ?? null } });
      await tx.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: nextManager ? `${actor.name} assigned Manager ${nextManager.name}.` : `${actor.name} removed Manager ${previousManager?.name ?? 'assignment'}.`, color: 'brand', eventType: 'MANAGER_ASSIGNMENT_CHANGED', metadata: { oldManagerId: previousManager?.id ?? null, oldManagerName: previousManager?.name ?? null, newManagerId: nextManager?.id ?? null, newManagerName: nextManager?.name ?? null } } });
    });
    return this.findOne(job.reference, actor);
  }
}
