import { Module } from '@nestjs/common';
import { HvacSchedulesController } from './hvac-schedules.controller';
import { HvacSchedulesService } from './hvac-schedules.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [HvacSchedulesController],
  providers: [HvacSchedulesService],
})
export class HvacSchedulesModule {}
