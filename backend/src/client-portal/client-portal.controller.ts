import {
  Controller,
  Get,
  Inject,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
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
  @ApiOperation({
    summary: 'Get the authenticated Client overview and summary statistics',
  })
  overview(@CurrentUser() actor: AuthenticatedUser) {
    return this.clientPortalService.getOverview(actor);
  }

  @Get('leaks')
  @ApiOperation({
    summary: 'List leak reports belonging to the authenticated Client',
  })
  listLeaks(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.clientPortalService.listLeaks(actor, query);
  }

  @Get('leaks/:reference')
  @ApiOperation({
    summary: 'Get one Client-owned leak report without internal staff notes',
  })
  getLeak(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('reference') reference: string,
  ) {
    return this.clientPortalService.getLeak(actor, reference);
  }

  @Get('leaks/:reference/photos/:photoId/content')
  @ApiOperation({
    summary: 'Read an original leak report photo after Client ownership validation',
  })
  async leakPhotoContent(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @Res() response: any,
  ) {
    const photo = await this.clientPortalService.getLeakPhotoContent(
      actor,
      reference,
      photoId,
    );

    response.setHeader('Content-Type', photo.mimeType);
    response.setHeader('Content-Length', String(photo.size));
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${photo.filename.replace(/["\\\r\n]/g, '_')}"`,
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(photo.data));
  }
}
