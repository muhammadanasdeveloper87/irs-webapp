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
import { RoofSectionsService } from './roof-sections.service';

@ApiTags('Roof Section Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('roof-sections')
export class RoofSectionsController {
  constructor(
    @Inject(RoofSectionsService)
    private readonly roofSectionsService: RoofSectionsService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'List roof sections visible to the signed-in user' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.roofSectionsService.list(user, query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'Get one roof section' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.roofSectionsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a roof section (Admin only)' })
  create(@Body() body: Record<string, unknown>) {
    return this.roofSectionsService.create(body);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a roof section (Admin only)' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.roofSectionsService.update(id, body);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Archive a roof section and retain its history (Admin only)' })
  archive(@Param('id') id: string) {
    return this.roofSectionsService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Restore an archived roof section (Admin only)' })
  restore(@Param('id') id: string) {
    return this.roofSectionsService.restore(id);
  }
}
