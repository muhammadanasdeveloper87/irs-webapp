import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JobPhotoCategory, JobStatus, JobType, Prisma, Role } from '@prisma/client';
import { basename } from 'node:path';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';

const jobInclude = {
  building: { select: { id: true, name: true, address: true } },
  client: { select: { id: true, name: true } },
  assignments: {
    orderBy: { assignedAt: 'asc' as const },
    include: { user: { select: { id: true, name: true, role: true } } },
  },
  diary: { orderBy: { createdAt: 'desc' as const }, take: 100 },
  photos: {
    orderBy: { createdAt: 'asc' as const },
    select: { id: true, filename: true, mimeType: true, category: true, size: true, createdAt: true, updatedAt: true },
  },
  customDetails: true,
} satisfies Prisma.JobInclude;

type JobWithRelations = Prisma.JobGetPayload<{ include: typeof jobInclude }>;
type UploadedImage = { originalname: string; mimetype: string; size: number; buffer: Buffer };

const TYPE_MAP: Record<string, JobType> = {
  Leak: JobType.LEAK,
  'Roofing PM': JobType.ROOFING_PM,
  'HVAC PM': JobType.HVAC_PM,
  Custom: JobType.CUSTOM,
  LEAK: JobType.LEAK,
  ROOFING_PM: JobType.ROOFING_PM,
  HVAC_PM: JobType.HVAC_PM,
  CUSTOM: JobType.CUSTOM,
};

const TYPE_LABEL: Record<JobType, string> = {
  LEAK: 'Leak',
  ROOFING_PM: 'Roofing PM',
  HVAC_PM: 'HVAC PM',
  CUSTOM: 'Custom',
};

const TYPE_PREFIX: Record<JobType, string> = {
  LEAK: 'L',
  ROOFING_PM: 'RPM',
  HVAC_PM: 'HPM',
  CUSTOM: 'CUS',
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
};

const STATUS_LABEL: Record<JobStatus, string> = {
  NEW: 'New',
  IN_PROGRESS: 'In Progress',
  NEEDS_APPROVAL: 'Needs Approval',
  COMPLETED: 'Completed',
  CANCELLED_BY_WORKER: 'Cancelled By Worker',
};

const PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const MAX_PHOTOS_PER_JOB = 10;

@Injectable()
export class JobsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private text(value: unknown, field: string, maxLength: number, required = false): string {
    if (typeof value !== 'string') {
      if (!required && (value === undefined || value === null)) return '';
      throw new BadRequestException(`${field} must be a string.`);
    }
    const result = value.trim();
    if (required && !result) throw new BadRequestException(`${field} is required.`);
    if (result.length > maxLength) throw new BadRequestException(`${field} must be ${maxLength} characters or fewer.`);
    return result;
  }

  private parseType(value: unknown): JobType {
    if (typeof value !== 'string' || !TYPE_MAP[value]) {
      throw new BadRequestException('Job type must be Leak, Roofing PM, HVAC PM, or Custom.');
    }
    return TYPE_MAP[value];
  }

  private parseStatus(value: unknown): JobStatus {
    if (typeof value !== 'string' || !STATUS_MAP[value]) {
      throw new BadRequestException('Status must be New, In Progress, Needs Approval, or Completed.');
    }
    return STATUS_MAP[value];
  }

  private parseNotes(value: unknown): string[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) throw new BadRequestException('Notes must be a list of text entries.');
    return value.map((entry, index) => {
      const raw = typeof entry === 'string' ? entry : (entry as { text?: unknown })?.text;
      return this.text(raw, `Note ${index + 1}`, 4000);
    }).filter(Boolean);
  }

  private initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  }

  private timeLabel(date: Date): string {
    return date.toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  }

  private serialize(job: JobWithRelations) {
    const colors = ['brand', 'violet', 'amber', 'emerald', 'rose'];
    const location = job.building
  ? (job.building.address
      ? `${job.building.name} · ${job.building.address}`
      : job.building.name)
  : (job.customDetails?.title || job.projectName);

    return {
      id: job.id,
      reference: job.reference,
      type: TYPE_LABEL[job.type],
      projectName: job.projectName,
      buildingId: job.buildingId,
      clientId: job.clientId,
      location: location,
      building: job.building,
      client: job.client?.name ?? '',
      status: STATUS_LABEL[job.status],
      updated: this.timeLabel(job.updatedAt),
      date: `Reported ${this.timeLabel(job.createdAt)}`,
      reporter: job.reporterName,
      reporterRole: job.reporterRole,
      reporterInitials: job.reporterInitials,
      description: job.description,
      workNote: job.workNote,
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
      archivedAt: job.archivedAt,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    };
  }

  private async getJob(reference: string, allowArchived = true): Promise<JobWithRelations> {
    const where: Prisma.JobWhereInput = {
      reference: { equals: reference, mode: 'insensitive' },
    };
    if (!allowArchived) where.archivedAt = null;
    const job = await this.prisma.job.findFirst({ where, include: jobInclude });
    if (!job) throw new NotFoundException('Job not found.');
    return job;
  }

  private async validateBuildingAndClient(buildingId: string, clientId: string) {
    const [building, client] = await Promise.all([
      this.prisma.building.findFirst({ where: { id: buildingId, archivedAt: null }, select: { id: true } }),
      this.prisma.client.findFirst({ where: { id: clientId, archivedAt: null }, select: { id: true } }),
    ]);
    if (!building) throw new BadRequestException('Select an active building.');
    if (!client) throw new BadRequestException('Select an active client.');
  }

  private async validateTechnicians(ids: unknown): Promise<string[]> {
    if (ids === undefined || ids === null) return [];
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
      throw new BadRequestException('Assigned technicians must be a list of member IDs.');
    }
    const uniqueIds = [...new Set(ids as string[])];
    if (uniqueIds.length > 10) throw new BadRequestException('A job can have at most 10 assigned technicians.');
    if (!uniqueIds.length) return [];
    const members = await this.prisma.user.findMany({
      where: { id: { in: uniqueIds }, role: Role.WORKER, disabledAt: null },
      select: { id: true },
    });
    if (members.length !== uniqueIds.length) {
      throw new BadRequestException('Select active Technician accounts only.');
    }
    return uniqueIds;
  }

  async list(query: Record<string, string | undefined>) {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 100);
    if (!Number.isInteger(page) || page < 1) throw new BadRequestException('page must be a positive integer.');
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException('limit must be between 1 and 100.');

    const where: Prisma.JobWhereInput = {};
    const archived = (query.archived || 'false').toLowerCase();
    if (!['true', 'false', 'all'].includes(archived)) throw new BadRequestException('archived must be true, false, or all.');
    if (archived === 'true') where.archivedAt = { not: null };
    else if (archived === 'false') where.archivedAt = null;

    if (query.type) where.type = this.parseType(query.type);
    if (query.status) where.status = this.parseStatus(query.status);
    if (query.clientId) where.clientId = query.clientId;
    if (query.assignedUserId) where.assignments = { some: { userId: query.assignedUserId } };

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) throw new BadRequestException('Search must be 120 characters or fewer.');
      where.OR = [
        { reference: { contains: search, mode: 'insensitive' } },
        { projectName: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { client: { is: { name: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const [total, jobs] = await this.prisma.$transaction([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        include: jobInclude,
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      data: jobs.map((job) => this.serialize(job)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(reference: string) {
    return this.serialize(await this.getJob(reference));
  }

  async create(body: Record<string, unknown>, actor: AuthenticatedUser) {
    const type = this.parseType(body.type);
    const projectName = this.text(body.projectName, 'Project name', 200, true);
    const buildingId = this.text(body.buildingId, 'Building', 64, true);
    const clientId = this.text(body.clientId, 'Client', 64, true);
    const notes = this.parseNotes(body.notes);
    await this.validateBuildingAndClient(buildingId, clientId);
    const assignedUserIds = await this.validateTechnicians(body.assignedUserIds);
    let finalAssignedIds = assignedUserIds;

    // Preserve the existing Quick Create behaviour: assign the first active Technician by default.
    if (finalAssignedIds.length === 0) {
      const firstTechnician = await this.prisma.user.findFirst({
        where: { role: Role.WORKER, disabledAt: null },
        orderBy: { name: 'asc' },
        select: { id: true },
      });
      if (firstTechnician) finalAssignedIds = [firstTechnician.id];
    }

    const sequence = await this.prisma.$transaction((tx) => tx.jobSequence.upsert({
      where: { type },
      create: { type, nextNumber: 2 },
      update: { nextNumber: { increment: 1 } },
      select: { nextNumber: true },
    }));
    const reference = `${TYPE_PREFIX[type]}-${String(sequence.nextNumber - 1).padStart(5, '0')}`;
    const description = notes[0] || 'Newly logged task through Quick Create.';
    const workNote = notes.slice(1).join('\n') || 'Pending assessment.';
    const now = new Date();

    try {
      const job = await this.prisma.job.create({
        data: {
          reference,
          type,
          projectName,
          building: { connect: { id: buildingId } },
          client: { connect: { id: clientId } },
          status: JobStatus.NEW,
          reporterName: actor.name,
          reporterRole: `${actor.role === Role.ADMIN ? 'Admin' : actor.role} · ${this.timeLabel(now)}`,
          reporterInitials: this.initials(actor.name),
          description,
          workNote,
          assignments: { create: finalAssignedIds.map((userId) => ({ user: { connect: { id: userId } } })) },
          diary: {
            create: [
              { author: actor.name, text: `Job created by ${actor.name}`, color: 'slate' },
              ...notes.map((text) => ({ author: actor.name, text, color: 'slate' })),
            ],
          },
        },
        include: jobInclude,
      });
      return this.serialize(job);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A job reference already exists. Please retry.');
      }
      throw error;
    }
  }

  async update(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, false);
    if (!('status' in body)) throw new BadRequestException('No supported job field was provided.');
    const nextStatus = this.parseStatus(body.status);
    if (nextStatus !== job.status) {
      await this.prisma.$transaction([
        this.prisma.job.update({ where: { id: job.id }, data: { status: nextStatus } }),
        this.prisma.jobDiary.create({
          data: {
            jobId: job.id,
            author: actor.name,
            text: `Status changed from ${STATUS_LABEL[job.status]} to ${STATUS_LABEL[nextStatus]}`,
            color: nextStatus === JobStatus.COMPLETED ? 'emerald' : nextStatus === JobStatus.NEEDS_APPROVAL ? 'rose' : 'brand',
          },
        }),
      ]);
    }
    return this.findOne(job.reference);
  }

  async addDiaryEntry(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, false);
    const note = this.text(body.note, 'Note', 4000, true);
    await this.prisma.$transaction([
      this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} added note: ${note}`, color: 'brand' } }),
      this.prisma.job.update({ where: { id: job.id }, data: { workNote: job.workNote ? `${job.workNote}\n\nNote: ${note}` : note } }),
    ]);
    return this.findOne(job.reference);
  }

  async assign(reference: string, body: Record<string, unknown>, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, false);
    const rawIds = body.teamMemberIds ?? (body.teamMemberId ? [body.teamMemberId] : undefined);
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw new BadRequestException('Select at least one Technician.');
    }
    const ids = await this.validateTechnicians(rawIds);
    await this.prisma.$transaction(async (tx) => {
      await tx.jobAssignment.deleteMany({ where: { jobId: job.id } });
      await tx.jobAssignment.createMany({ data: ids.map((userId) => ({ jobId: job.id, userId })) });
      const names = await tx.user.findMany({ where: { id: { in: ids } }, select: { name: true } });
      await tx.jobDiary.create({
        data: {
          jobId: job.id,
          author: actor.name,
          text: `${actor.name} assigned ${names.map((member) => member.name).join(', ')}`,
          color: 'brand',
        },
      });
    });
    return this.findOne(job.reference);
  }

  async archive(reference: string, actor: AuthenticatedUser) {
    const job = await this.getJob(reference);
    if (!job.archivedAt) {
      await this.prisma.$transaction([
        this.prisma.job.update({ where: { id: job.id }, data: { archivedAt: new Date() } }),
        this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `Job archived by ${actor.name}`, color: 'slate' } }),
      ]);
    }
    return { success: true };
  }

  async restore(reference: string, actor: AuthenticatedUser) {
    const job = await this.getJob(reference);
    if (job.archivedAt) {
      await this.prisma.$transaction([
        this.prisma.job.update({ where: { id: job.id }, data: { archivedAt: null } }),
        this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `Job restored by ${actor.name}`, color: 'emerald' } }),
      ]);
    }
    return { success: true };
  }

  private validateImage(file: UploadedImage) {
    if (!file?.buffer?.length) throw new BadRequestException('The selected image is empty.');
    if (!PHOTO_MIME_TYPES.has(file.mimetype)) throw new BadRequestException('Only JPG, PNG, WEBP, and GIF images are allowed.');
    if (file.size > MAX_PHOTO_SIZE || file.buffer.length > MAX_PHOTO_SIZE) {
      throw new BadRequestException('Each image must be 5 MB or smaller.');
    }
    const bytes = file.buffer;
    const isJpeg = file.mimetype === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = file.mimetype === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isGif = file.mimetype === 'image/gif' && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'));
    const isWebp = file.mimetype === 'image/webp' && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isGif && !isWebp) {
      throw new BadRequestException('The uploaded file content does not match its image type.');
    }
  }

  private safeFilename(filename: string): string {
    const name = basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
    return name || 'job-photo';
  }

  async uploadPhotos(reference: string, files: UploadedImage[], actor: AuthenticatedUser, categoryInput: unknown) {
    const job = await this.getJob(reference, false);
    const category = categoryInput === undefined || categoryInput === '' ? JobPhotoCategory.REPORT
      : categoryInput === 'REPORT' ? JobPhotoCategory.REPORT
      : categoryInput === 'WORK' ? JobPhotoCategory.WORK
      : null;
    if (!category) throw new BadRequestException('Photo category must be REPORT or WORK.');
    if (!files?.length) throw new BadRequestException('Choose at least one photo to upload.');
    if (files.length > MAX_PHOTOS_PER_JOB) throw new BadRequestException(`You can upload at most ${MAX_PHOTOS_PER_JOB} photos at a time.`);
    const existingCount = await this.prisma.jobPhoto.count({ where: { jobId: job.id } });
    if (existingCount + files.length > MAX_PHOTOS_PER_JOB) {
      throw new BadRequestException(`A job can have at most ${MAX_PHOTOS_PER_JOB} photos.`);
    }
    files.forEach((file) => this.validateImage(file));
    await this.prisma.$transaction(async (tx) => {
      await tx.jobPhoto.createMany({
        data: files.map((file) => ({
          jobId: job.id,
          filename: this.safeFilename(file.originalname),
          mimeType: file.mimetype,
          category,
          size: file.size,
          data: Uint8Array.from(file.buffer),
        })),
      });
      await tx.jobDiary.create({
        data: { jobId: job.id, author: actor.name, text: `${actor.name} uploaded ${files.length} photo${files.length === 1 ? '' : 's'}`, color: 'brand' },
      });
    });
    return this.findOne(job.reference);
  }

  async replacePhoto(reference: string, photoId: string, file: UploadedImage | undefined, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, false);
    if (!file) throw new BadRequestException('Choose a replacement image.');
    this.validateImage(file);
    const existing = await this.prisma.jobPhoto.findFirst({ where: { id: photoId, jobId: job.id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Job photo not found.');
    await this.prisma.$transaction([
      this.prisma.jobPhoto.update({
        where: { id: photoId },
        data: { filename: this.safeFilename(file.originalname), mimeType: file.mimetype, size: file.size, data: Uint8Array.from(file.buffer) },
      }),
      this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} replaced a job photo`, color: 'brand' } }),
    ]);
    return this.findOne(job.reference);
  }

  async deletePhoto(reference: string, photoId: string, actor: AuthenticatedUser) {
    const job = await this.getJob(reference, false);
    const existing = await this.prisma.jobPhoto.findFirst({ where: { id: photoId, jobId: job.id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Job photo not found.');
    await this.prisma.$transaction([
      this.prisma.jobPhoto.delete({ where: { id: photoId } }),
      this.prisma.jobDiary.create({ data: { jobId: job.id, author: actor.name, text: `${actor.name} removed a job photo`, color: 'slate' } }),
    ]);
    return { success: true };
  }

  async getPhotoContent(reference: string, photoId: string) {
    const job = await this.prisma.job.findFirst({
      where: { reference: { equals: reference, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job not found.');
    const photo = await this.prisma.jobPhoto.findFirst({
      where: { id: photoId, jobId: job.id },
      select: { filename: true, mimeType: true, size: true, data: true },
    });
    if (!photo) throw new NotFoundException('Job photo not found.');
    return photo;
  }
}
