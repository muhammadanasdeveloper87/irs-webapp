import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CustodianPortalController } from './custodian-portal.controller';
import { CustodianPortalService } from './custodian-portal.service';

@Module({
  imports: [AuthModule],
  controllers: [CustodianPortalController],
  providers: [CustodianPortalService],
})
export class CustodianPortalModule {}
