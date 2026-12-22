import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';
import { ClientPortalInvitationsController } from './client-portal-invitations.controller';
import { SmtpMailerService } from '../email/smtp-mailer.service';

@Module({
  imports: [AuthModule],
  controllers: [ClientsController, ClientPortalInvitationsController],
  providers: [ClientsService, SmtpMailerService],
})
export class ClientsModule {}
