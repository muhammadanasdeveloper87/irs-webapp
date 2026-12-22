import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../common/guards/access-token.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { CustodianPortalService } from './custodian-portal.service';

const custodianImageFilter = (_request: unknown, file: { mimetype?: string; originalname?: string }, callback: (error: Error | null, accept: boolean) => void) => {
  const mime = (file.mimetype || '').toLowerCase();
  const name = (file.originalname || '').toLowerCase();
  const allowedMime = ['image/jpeg', 'image/png', 'image/heic', 'image/heif'];
  const allowedExtension = /\.(jpe?g|png|heic|heif)$/.test(name);
  if (!allowedMime.includes(mime) && !allowedExtension) {
    callback(new BadRequestException('Only JPG, PNG and HEIC photos are allowed.'), false);
    return;
  }
  callback(null, true);
};

@ApiTags('Custodian Portal')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles(Role.CUSTODIAN)
@Controller('custodian-portal')
export class CustodianPortalController {
  constructor(
    @Inject(CustodianPortalService)
    private readonly custodianPortal: CustodianPortalService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get the authenticated Custodian organization profile' })
  overview(@CurrentUser() actor: AuthenticatedUser) {
    return this.custodianPortal.overview(actor);
  }

  @Get('buildings')
  @ApiOperation({ summary: 'List active Roofing and Both buildings belonging to this Custodian' })
  buildings(@CurrentUser() actor: AuthenticatedUser) {
    return this.custodianPortal.listBuildings(actor);
  }

  @Get('buildings/:buildingId/roof-sections')
  @ApiOperation({ summary: 'List active roof sections for one owned building' })
  roofSections(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('buildingId') buildingId: string,
  ) {
    return this.custodianPortal.listRoofSections(actor, buildingId);
  }

  @Get('leaks')
  @ApiOperation({ summary: 'List Custodian-submitted leak reports for the authenticated organization' })
  leaks(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.custodianPortal.listReports(actor, query);
  }

  @Post('leaks')
  @ApiOperation({ summary: 'Create a leak report for the authenticated Custodian organization' })
  createLeak(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.custodianPortal.createLeak(actor, body);
  }

  @Post('leaks/:reference/photos')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload one locked original-report photo (JPG, PNG or HEIC, max 15 MB)' })
  @UseInterceptors(FileInterceptor('photo', {
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: custodianImageFilter,
  }))
  uploadPhoto(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
  ) {
    return this.custodianPortal.uploadOriginalPhoto(actor, reference, file, body.uploadId);
  }

  @Get('buildings/:buildingId/roof-diagram')
  @ApiOperation({ summary: 'Read the labelled roof diagram for one owned building' })
  async roofDiagram(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('buildingId') buildingId: string,
    @Res() response: any,
  ) {
    const diagram = await this.custodianPortal.getRoofDiagram(actor, buildingId);
    response.setHeader('Content-Type', diagram.mimeType);
    response.setHeader('Content-Length', String(diagram.size));
    response.setHeader('Content-Disposition', `inline; filename="${diagram.filename.replace(/["\\\r\n]/g, '_')}"`);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(diagram.data));
  }
}
