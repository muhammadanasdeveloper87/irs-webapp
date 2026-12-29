import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { BuildingsModule } from './buildings/buildings.module';
import { BuildingRoofDiagramsModule } from './building-roof-diagrams/building-roof-diagrams.module';
import { ClientsModule } from './clients/clients.module';
import { PrismaModule } from './prisma.module';
import { HealthController } from './health.controller';
import { RoofSectionsModule } from './roof-sections/roof-sections.module';
import { HvacUnitsModule } from './hvac-units/hvac-units.module';
import { HvacSchedulesModule } from './hvac-schedules/hvac-schedules.module';
import { TeamModule } from './team/team.module';
import { JobsModule } from './jobs/jobs.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ClientPortalModule } from './client-portal/client-portal.module';
import { CustodianPortalModule } from './custodian-portal/custodian-portal.module';
import { StorageModule } from './storage/storage.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    PrismaModule,
    StorageModule,
    NotificationsModule,
    AuthModule,
    ClientsModule,
    BuildingsModule,
    BuildingRoofDiagramsModule,
    RoofSectionsModule,
    HvacUnitsModule,
    HvacSchedulesModule,
    TeamModule,
    JobsModule,
    ApprovalsModule,
    DashboardModule,
    ClientPortalModule,
    CustodianPortalModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
