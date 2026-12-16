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
import { BuildingsService } from './buildings.service';

@ApiTags('Building Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('buildings')
export class BuildingsController {
  constructor(@Inject(BuildingsService) private readonly buildingsService: BuildingsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'List buildings visible to the signed-in user' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.buildingsService.list(user, query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'Get a building and its recorded roof sections' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.buildingsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a building (Admin only)' })
  create(@Body() body: Record<string, unknown>) {
    return this.buildingsService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a building (Admin only)' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.buildingsService.update(id, body);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Archive a building and retain its history (Admin only)' })
  archive(@Param('id') id: string) {
    return this.buildingsService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Restore an archived building (Admin only)' })
  restore(@Param('id') id: string) {
    return this.buildingsService.restore(id);
  }
}
