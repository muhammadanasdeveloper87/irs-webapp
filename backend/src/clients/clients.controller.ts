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
import { ClientsService } from './clients.service';

@ApiTags('Client Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('clients')
export class ClientsController {
  constructor(@Inject(ClientsService) private readonly clientsService: ClientsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'List clients visible to the signed-in user' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.clientsService.list(user, query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'Get one client profile and its linked buildings' })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.clientsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a client (Admin only)' })
  create(@Body() body: Record<string, unknown>) {
    return this.clientsService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a client profile (Admin only)' })
  update(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.clientsService.update(id, body);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Archive a client and keep its history (Admin only)' })
  archive(@Param('id') id: string) {
    return this.clientsService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Restore an archived client (Admin only)' })
  restore(@Param('id') id: string) {
    return this.clientsService.restore(id);
  }

  @Post(':id/send-reset-link')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Send a client portal password reset link (Admin only)',
  })
  sendResetLink(@Param('id') id: string) {
    return this.clientsService.sendPortalPasswordSetup(id);
  }
}
