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
@Controller('team')
export class TeamController {
  constructor(@Inject(TeamService) private readonly teamService: TeamService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'List team members; Managers can read active technician options for job assignments' })
  list(@Query() query: Record<string, string | undefined>) {
    return this.teamService.list(query);
  }

  @Post('invitations')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Email a team invitation with a set-password link (Admin only)' })
  invite(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.teamService.createInvitation(body, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a team member profile (Admin only)' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.teamService.update(id, body, user);
  }

  @Patch(':id/deactivate')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Deactivate a team member and revoke their sessions (Admin only)' })
  deactivate(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.teamService.deactivate(id, user);
  }

  @Patch(':id/activate')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Reactivate a team member (Admin only)' })
  activate(@Param('id') id: string) {
    return this.teamService.activate(id);
  }
}
