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
import { HvacUnitsService } from './hvac-units.service';

@ApiTags('HVAC Unit Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('hvac-units')
export class HvacUnitsController {
  constructor(
    @Inject(HvacUnitsService)
    private readonly hvacUnitsService: HvacUnitsService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'List HVAC units visible to the signed-in user' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.hvacUnitsService.list(user, query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'Get one HVAC unit' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.hvacUnitsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create an HVAC unit (Admin only)' })
  create(@Body() body: Record<string, unknown>) {
    return this.hvacUnitsService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update an HVAC unit (Admin only)' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.hvacUnitsService.update(id, body);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Archive an HVAC unit and retain its history (Admin only)' })
  archive(@Param('id') id: string) {
    return this.hvacUnitsService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Restore an archived HVAC unit (Admin only)' })
  restore(@Param('id') id: string) {
    return this.hvacUnitsService.restore(id);
  }
}
