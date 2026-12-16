import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TeamController } from './team.controller';
import { TeamInvitationsController } from './team-invitations.controller';
import { TeamService } from './team.service';

@Module({
  imports: [AuthModule],
  controllers: [TeamController, TeamInvitationsController],
  providers: [TeamService],
})
export class TeamModule {}
