import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ClientPortalController } from './client-portal.controller';
import { ClientPortalService } from './client-portal.service';
import { ClientRoofingPmService } from './client-roofing-pm.service';

@Module({
  imports: [AuthModule],
  controllers: [ClientPortalController],
  providers: [ClientPortalService, ClientRoofingPmService],
})
export class ClientPortalModule {}
