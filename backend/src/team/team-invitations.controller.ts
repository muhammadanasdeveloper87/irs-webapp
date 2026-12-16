import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamService } from './team.service';

// Invitation acceptance is intentionally public: the recipient does not have an account yet.
@ApiTags('Team Invitations')
@Controller('team-invitations')
export class TeamInvitationsController {
  constructor(@Inject(TeamService) private readonly teamService: TeamService) {}

  @Get(':token')
  @ApiOperation({ summary: 'Validate a team invitation link' })
  validate(@Param('token') token: string) {
    return this.teamService.validateInvitation(token);
  }

  @Post('accept')
  @ApiOperation({ summary: 'Accept a team invitation and set an account password' })
  accept(@Body() body: Record<string, unknown>) {
    return this.teamService.acceptInvitation(body);
  }
}
