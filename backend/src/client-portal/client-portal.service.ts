import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BuildingType, JobStatus, JobType, Prisma, Role } from '@prisma/client';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma.service';

@Injectable()
export class ClientPortalService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Resolve the Client exclusively from the authenticated account. The
   * ownership predicate also supports legacy jobs whose clientId is null,
   * while rejecting inconsistent jobs attached to another Client's building.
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

  async getOverview(actor: AuthenticatedUser) {
    if (actor.role !== Role.CLIENT || !actor.clientId) {
      throw new ForbiddenException('This account is not linked to a Client profile.');
    }

    const client = await this.prisma.client.findFirst({
      where: { id: actor.clientId, archivedAt: null },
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
}
