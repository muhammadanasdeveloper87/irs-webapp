import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { BuildingsModule } from './buildings/buildings.module';
import { ClientsModule } from './clients/clients.module';
import { PrismaModule } from './prisma.module';
import { HealthController } from './health.controller';
import { RoofSectionsModule } from './roof-sections/roof-sections.module';
import { HvacUnitsModule } from './hvac-units/hvac-units.module';

@Module({
  imports: [PrismaModule, AuthModule, ClientsModule, BuildingsModule, RoofSectionsModule, HvacUnitsModule],
  controllers: [HealthController],
})
export class AppModule {}
