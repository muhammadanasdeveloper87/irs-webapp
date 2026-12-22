import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { BuildingsModule } from './buildings/buildings.module';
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

@Module({
  imports: [PrismaModule, AuthModule, ClientsModule, BuildingsModule, RoofSectionsModule, HvacUnitsModule, HvacSchedulesModule, TeamModule, JobsModule, ApprovalsModule, DashboardModule, ClientPortalModule],
  controllers: [HealthController],
})
export class AppModule {}
