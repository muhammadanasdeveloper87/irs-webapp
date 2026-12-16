import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HvacScheduleFrequency,
  HvacScheduleStatus,
  Prisma,
  Role,
} from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';

type FrequencyLabel = 'Monthly' | 'Quarterly' | 'Semiannual' | 'Annual';
type StatusLabel = 'Active' | 'Stopped';
type ScheduleStatusFilter = 'active' | 'stopped' | 'all';

interface HvacScheduleListQuery {
  search?: string;
  frequency?: string;
  status?: string;
  page?: string;
  limit?: string;
}

const scheduleInclude = {
  unit: {
    select: {
      id: true,
      name: true,
      archivedAt: true,
      building: {
        select: {
          id: true,
          name: true,
          clientId: true,
          archivedAt: true,
        },
      },
    },
  },
} satisfies Prisma.HvacScheduleInclude;

type HvacScheduleWithUnit = Prisma.HvacScheduleGetPayload<{
  include: typeof scheduleInclude;
}>;

@Injectable()
export class HvacSchedulesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private parsePositiveInteger(value: string | undefined, fallback: number, field: string): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer.`);
    }
    return parsed;
  }

  private validateFrequency(value: unknown): HvacScheduleFrequency {
    const allowed: Record<FrequencyLabel, HvacScheduleFrequency> = {
      Monthly: HvacScheduleFrequency.MONTHLY,
      Quarterly: HvacScheduleFrequency.QUARTERLY,
      Semiannual: HvacScheduleFrequency.SEMIANNUAL,
      Annual: HvacScheduleFrequency.ANNUAL,
    };
    if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(allowed, value)) {
      throw new BadRequestException('Duration must be Monthly, Quarterly, Semiannual, or Annual.');
    }
    return allowed[value as FrequencyLabel];
  }

  private parseDateOnly(value: unknown, field: string, optional = false): Date | null {
    if (optional && (value === undefined || value === null || value === '')) return null;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`${field} must be a valid date in YYYY-MM-DD format.`);
    }
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException(`${field} must be a real calendar date.`);
    }
    return parsed;
  }

  private dateOnly(value: Date): string {
    return value.toISOString().slice(0, 10);
  }

  private frequencyLabel(value: HvacScheduleFrequency): FrequencyLabel {
    const labels: Record<HvacScheduleFrequency, FrequencyLabel> = {
      [HvacScheduleFrequency.MONTHLY]: 'Monthly',
      [HvacScheduleFrequency.QUARTERLY]: 'Quarterly',
      [HvacScheduleFrequency.SEMIANNUAL]: 'Semiannual',
      [HvacScheduleFrequency.ANNUAL]: 'Annual',
    };
    return labels[value];
  }

  private statusLabel(value: HvacScheduleStatus): StatusLabel {
    return value === HvacScheduleStatus.ACTIVE ? 'Active' : 'Stopped';
  }

  private serializeSchedule(schedule: HvacScheduleWithUnit) {
    const { unit, ...rest } = schedule;
    return {
      ...rest,
      unitId: unit.id,
      unitName: unit.name,
      frequency: this.frequencyLabel(schedule.frequency),
      status: this.statusLabel(schedule.status),
      nextVisit: this.dateOnly(schedule.nextVisit),
      endDate: schedule.endDate ? this.dateOnly(schedule.endDate) : null,
      unit: {
        id: unit.id,
        name: unit.name,
        archivedAt: unit.archivedAt,
        building: { id: unit.building.id, name: unit.building.name },
      },
    };
  }

  private accessWhere(user: AuthenticatedUser): Prisma.HvacScheduleWhereInput {
    if (user.role !== Role.MANAGER && user.role !== Role.CLIENT) return {};
    if (!user.clientId) {
      throw new ForbiddenException('This account is not linked to a client profile.');
    }
    return {
      unit: {
        is: {
          building: { is: { clientId: user.clientId } },
        },
      },
    };
  }

  private buildListWhere(
    user: AuthenticatedUser,
    query: HvacScheduleListQuery,
  ): Prisma.HvacScheduleWhereInput {
    const conditions: Prisma.HvacScheduleWhereInput[] = [];
    const access = this.accessWhere(user);
    if (Object.keys(access).length) conditions.push(access);

    const status = (query.status || 'all').toLowerCase() as ScheduleStatusFilter;
    if (!['active', 'stopped', 'all'].includes(status)) {
      throw new BadRequestException('status must be active, stopped, or all.');
    }
    if (status === 'active') conditions.push({ status: HvacScheduleStatus.ACTIVE });
    if (status === 'stopped') conditions.push({ status: HvacScheduleStatus.STOPPED });

    if (query.frequency) {
      conditions.push({ frequency: this.validateFrequency(query.frequency) });
    }

    const search = query.search?.trim();
    if (search) {
      if (search.length > 120) {
        throw new BadRequestException('Search must be 120 characters or fewer.');
      }
      conditions.push({
        unit: {
          is: {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { building: { is: { name: { contains: search, mode: 'insensitive' } } } },
            ],
          },
        },
      });
    }

    return conditions.length ? { AND: conditions } : {};
  }

  private async assertActiveUnit(unitId: unknown) {
    if (typeof unitId !== 'string' || !unitId.trim() || unitId.length > 64) {
      throw new BadRequestException('Select an HVAC unit.');
    }
    const unit = await this.prisma.hvacUnit.findFirst({
      where: {
        id: unitId.trim(),
        archivedAt: null,
        building: { is: { archivedAt: null } },
      },
      select: { id: true },
    });
    if (!unit) throw new BadRequestException('Select an active HVAC unit.');
    return unit;
  }

  async list(user: AuthenticatedUser, query: HvacScheduleListQuery) {
    const page = this.parsePositiveInteger(query.page, 1, 'page');
    const limit = this.parsePositiveInteger(query.limit, 25, 'limit');
    if (limit > 100) throw new BadRequestException('limit cannot exceed 100.');

    const where = this.buildListWhere(user, query);
    const [total, schedules] = await this.prisma.$transaction([
      this.prisma.hvacSchedule.count({ where }),
      this.prisma.hvacSchedule.findMany({
        where,
        include: scheduleInclude,
        orderBy: [{ nextVisit: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: schedules.map((schedule) => this.serializeSchedule(schedule)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const where: Prisma.HvacScheduleWhereInput = {
      id,
      ...this.accessWhere(user),
    };
    const schedule = await this.prisma.hvacSchedule.findFirst({
      where,
      include: scheduleInclude,
    });
    if (!schedule) throw new NotFoundException('HVAC schedule not found.');
    return this.serializeSchedule(schedule);
  }

  async create(body: Record<string, unknown>) {
    const unit = await this.assertActiveUnit(body.unitId);
    const frequency = this.validateFrequency(body.frequency);
    const nextVisit = this.parseDateOnly(body.nextVisit, 'Next visit') as Date;
    const endDate = this.parseDateOnly(body.endDate, 'End date', true);
    if (endDate && endDate.getTime() < nextVisit.getTime()) {
      throw new BadRequestException('End date must be on or after the next visit.');
    }

    const schedule = await this.prisma.hvacSchedule.create({
      data: {
        unitId: unit.id,
        frequency,
        nextVisit,
        endDate,
        status: HvacScheduleStatus.ACTIVE,
      },
      include: scheduleInclude,
    });
    return this.serializeSchedule(schedule);
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.hvacSchedule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('HVAC schedule not found.');

    const data: Prisma.HvacScheduleUncheckedUpdateInput = {};
    if ('unitId' in body && body.unitId !== existing.unitId) {
      const unit = await this.assertActiveUnit(body.unitId);
      data.unitId = unit.id;
    }
    if ('frequency' in body) data.frequency = this.validateFrequency(body.frequency);
    if ('nextVisit' in body) {
      data.nextVisit = this.parseDateOnly(body.nextVisit, 'Next visit') as Date;
    }
    if ('endDate' in body) {
      data.endDate = this.parseDateOnly(body.endDate, 'End date', true);
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one supported HVAC schedule field to update.');
    }

    const nextVisit = data.nextVisit instanceof Date ? data.nextVisit : existing.nextVisit;
    const endDate = Object.prototype.hasOwnProperty.call(data, 'endDate')
      ? (data.endDate instanceof Date ? data.endDate : null)
      : existing.endDate;
    if (endDate && endDate.getTime() < nextVisit.getTime()) {
      throw new BadRequestException('End date must be on or after the next visit.');
    }

    const schedule = await this.prisma.hvacSchedule.update({
      where: { id },
      data,
      include: scheduleInclude,
    });
    return this.serializeSchedule(schedule);
  }

  async stop(id: string) {
    const existing = await this.prisma.hvacSchedule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('HVAC schedule not found.');
    if (existing.status === HvacScheduleStatus.STOPPED) {
      return { success: true, status: 'Stopped' as StatusLabel };
    }
    await this.prisma.hvacSchedule.update({
      where: { id },
      data: { status: HvacScheduleStatus.STOPPED },
    });
    return { success: true, status: 'Stopped' as StatusLabel };
  }

  async resume(id: string) {
    const existing = await this.prisma.hvacSchedule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('HVAC schedule not found.');
    if (existing.status === HvacScheduleStatus.ACTIVE) {
      return { success: true, status: 'Active' as StatusLabel };
    }
    await this.prisma.hvacSchedule.update({
      where: { id },
      data: { status: HvacScheduleStatus.ACTIVE },
    });
    return { success: true, status: 'Active' as StatusLabel };
  }
}
