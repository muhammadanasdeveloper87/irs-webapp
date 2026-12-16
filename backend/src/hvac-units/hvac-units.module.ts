import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { HvacUnitsController } from './hvac-units.controller';
import { HvacUnitsService } from './hvac-units.service';

@Module({
  imports: [AuthModule],
  controllers: [HvacUnitsController],
  providers: [HvacUnitsService],
})
export class HvacUnitsModule {}
