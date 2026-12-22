import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../common/guards/access-token.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { ClientPortalService } from './client-portal.service';

@ApiTags('Client Portal')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles(Role.CLIENT)
@Controller('client-portal')
export class ClientPortalController {
  constructor(
    @Inject(ClientPortalService)
    private readonly clientPortalService: ClientPortalService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get the authenticated Client overview and summary statistics' })
  overview(@CurrentUser() actor: AuthenticatedUser) {
    return this.clientPortalService.getOverview(actor);
  }
}
