import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../common/guards/access-token.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { CoreJobsService } from './core-jobs.service';

const photoFilter = (_request: unknown, file: { mimetype?: string }, callback: (error: Error | null, accept: boolean) => void) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!file.mimetype || !allowed.includes(file.mimetype)) {
    callback(new BadRequestException('Only JPG, PNG, WEBP and GIF images are allowed.'), false);
    return;
  }
  callback(null, true);
};

const attachmentFilter = (_request: unknown, file: { mimetype?: string }, callback: (error: Error | null, accept: boolean) => void) => {
  const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!file.mimetype || !allowed.includes(file.mimetype)) {
    callback(new BadRequestException('Only PDF, JPG, PNG, WEBP and GIF files are allowed.'), false);
    return;
  }
  callback(null, true);
};

@ApiTags('Core Jobs')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('jobs')
export class CoreJobsController {
  constructor(@Inject(CoreJobsService) private readonly jobs: CoreJobsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'List jobs visible to the signed-in staff member' })
  list(@Query() query: Record<string, string | undefined>, @CurrentUser() actor: AuthenticatedUser) {
    return this.jobs.list(query, actor);
  }

  @Get(':reference')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Get one job after role and assignment access checks' })
  get(@Param('reference') reference: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.jobs.findOne(reference, actor);
  }

  @Post()
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Create a typed job; new jobs default to All Team' })
  create(@Body() body: Record<string, unknown>, @CurrentUser() actor: AuthenticatedUser) {
    return this.jobs.create(body, actor);
  }

  @Patch(':reference')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Change status or save permitted type-specific fields' })
  update(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.update(reference, body, actor);
  }

  @Post(':reference/diary')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Add a work note to the job and append an audit event' })
  addNote(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.addNote(reference, body, actor);
  }

  @Patch(':reference/notes/:noteId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin edits a note; previous text is retained in the job diary' })
  editNote(
    @Param('reference') reference: string,
    @Param('noteId') noteId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.editNote(reference, noteId, body, actor);
  }


  @Post(':reference/claim')
  @Roles(Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Claim the Manager or Technician queue slot for a job' })
  claim(@Param('reference') reference: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.jobs.claim(reference, actor);
  }

  @Patch(':reference/manager')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin assigns or removes the Manager on a job' })
  assignManager(@Param('reference') reference: string, @Body() body: Record<string, unknown>, @CurrentUser() actor: AuthenticatedUser) {
    const managerId = body.managerId === null || body.managerId === '' ? null : body.managerId;
    if (managerId !== null && typeof managerId !== 'string') throw new BadRequestException('managerId must be a Manager ID or null.');
    return this.jobs.assignManager(reference, managerId, actor);
  }

  @Patch(':reference/assignments')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Assign multiple active workers or explicitly move a job to All Team' })
  assign(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.assign(reference, body, actor);
  }

  @Patch(':reference/archive')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Archive a job without deleting records' })
  archive(@Param('reference') reference: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.jobs.archive(reference, actor);
  }

  @Patch(':reference/restore')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Restore an archived job' })
  restore(@Param('reference') reference: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.jobs.restore(reference, actor);
  }

  @Post(':reference/photos')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload original-report or work photos' })
  @UseInterceptors(FilesInterceptor('photos', 5, {
    limits: { fileSize: 15 * 1024 * 1024, files: 5 },
    fileFilter: photoFilter,
  }))
  uploadPhotos(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: Array<{ originalname: string; mimetype: string; size: number; buffer: Buffer }> = [],
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.uploadPhotos(reference, files, actor, body.category);
  }

  @Put(':reference/photos/:photoId')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Replace a job photo; original-report photos are Admin-only' })
  @UseInterceptors(FileInterceptor('photo', {
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: photoFilter,
  }))
  replacePhoto(
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.replacePhoto(reference, photoId, file, actor);
  }

  @Delete(':reference/photos/:photoId')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Delete a work photo; original-report photos are Admin-only' })
  deletePhoto(
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.deletePhoto(reference, photoId, actor);
  }

  @Get(':reference/photos/:photoId/content')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Read one protected job photo after access validation' })
  async photoContent(
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Res() response: any,
  ) {
    const photo = await this.jobs.getPhotoContent(reference, photoId, actor);
    response.setHeader('Content-Type', photo.mimeType);
    response.setHeader('Content-Length', String(photo.size));
    response.setHeader('Content-Disposition', `inline; filename="${photo.filename.replace(/["\\\r\n]/g, '_')}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(photo.data));
  }

  @Post(':reference/attachments')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload work documents (PDF or images), max 25 MB each' })
  @UseInterceptors(FilesInterceptor('files', 5, {
    limits: { fileSize: 25 * 1024 * 1024, files: 5 },
    fileFilter: attachmentFilter,
  }))
  uploadAttachments(
    @Param('reference') reference: string,
    @UploadedFiles() files: Array<{ originalname: string; mimetype: string; size: number; buffer: Buffer }> = [],
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobs.uploadAttachments(reference, files, actor);
  }

  @Get(':reference/attachments/:attachmentId/content')
  @Roles(Role.ADMIN, Role.MANAGER, Role.WORKER)
  @ApiOperation({ summary: 'Read a protected job attachment' })
  async attachmentContent(
    @Param('reference') reference: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Res() response: any,
  ) {
    const file = await this.jobs.getAttachmentContent(reference, attachmentId, actor);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Length', String(file.size));
    response.setHeader('Content-Disposition', `inline; filename="${file.filename.replace(/["\\\r\n]/g, '_')}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(file.data));
  }
}
