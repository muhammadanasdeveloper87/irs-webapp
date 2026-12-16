import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../common/guards/access-token.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { TeamService } from './team.service';

@ApiTags('Team Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('team')
export class TeamController {
  constructor(@Inject(TeamService) private readonly teamService: TeamService) {}

  @Get()
  @ApiOperation({ summary: 'List Admin and Technician team members' })
  list(@Query() query: Record<string, string | undefined>) {
    return this.teamService.list(query);
  }

  @Post('invitations')
  @ApiOperation({ summary: 'Create a secure team invitation link' })
  invite(
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teamService.createInvitation(body, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a team member profile' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.teamService.update(id, body);
  }

  @Patch(':id/deactivate')
  @ApiOperation({ summary: 'Deactivate a team member and revoke their sessions' })
  deactivate(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.teamService.deactivate(id, user);
  }

  @Patch(':id/activate')
  @ApiOperation({ summary: 'Reactivate a team member' })
  activate(@Param('id') id: string) {
    return this.teamService.activate(id);
  }
}
