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
import { HvacSchedulesService } from './hvac-schedules.service';

@ApiTags('HVAC Schedule Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('hvac-schedules')
export class HvacSchedulesController {
  constructor(
    @Inject(HvacSchedulesService)
    private readonly hvacSchedulesService: HvacSchedulesService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'List HVAC schedules visible to the signed-in user' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.hvacSchedulesService.list(user, query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'Get one HVAC schedule' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.hvacSchedulesService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create an HVAC recurring schedule (Admin only)' })
  create(@Body() body: Record<string, unknown>) {
    return this.hvacSchedulesService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update an HVAC recurring schedule (Admin only)' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.hvacSchedulesService.update(id, body);
  }

  @Patch(':id/stop')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Stop an active HVAC schedule (Admin only)' })
  stop(@Param('id') id: string) {
    return this.hvacSchedulesService.stop(id);
  }

  @Patch(':id/resume')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Resume a stopped HVAC schedule (Admin only)' })
  resume(@Param('id') id: string) {
    return this.hvacSchedulesService.resume(id);
  }
}
