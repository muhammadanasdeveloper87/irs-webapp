import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CustodianPortalController } from './custodian-portal.controller';
import { CustodianPortalService } from './custodian-portal.service';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [CustodianPortalController],
  providers: [CustodianPortalService],
})
export class CustodianPortalModule {}
