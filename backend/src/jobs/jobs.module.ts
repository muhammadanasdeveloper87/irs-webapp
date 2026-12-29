import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CoreJobsController } from './core-jobs.controller';
import { CoreJobsService } from './core-jobs.service';

// Core Jobs is the single /jobs API. The former Admin-only CRUD controller is
// intentionally no longer registered, so All Team/role/reference rules cannot
// be bypassed through a parallel legacy endpoint.
@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [CoreJobsController],
  providers: [CoreJobsService],
})
export class JobsModule {}
