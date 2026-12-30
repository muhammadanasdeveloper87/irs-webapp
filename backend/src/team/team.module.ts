import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TeamController } from './team.controller';
import { TeamInvitationsController } from './team-invitations.controller';
import { TeamService } from './team.service';
import { SmtpMailerService } from '../email/smtp-mailer.service';

@Module({
  imports: [AuthModule],
  controllers: [TeamController, TeamInvitationsController],
  providers: [TeamService, SmtpMailerService],
})
export class TeamModule {}
