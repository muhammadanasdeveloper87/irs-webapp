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
import { JobsService } from './jobs.service';

const imageFileFilter = (_request: unknown, file: { mimetype?: string }, callback: (error: Error | null, acceptFile: boolean) => void) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!file.mimetype || !allowed.includes(file.mimetype)) {
    callback(new BadRequestException('Only JPG, PNG, WEBP, and GIF images are allowed.'), false);
    return;
  }
  callback(null, true);
};

@ApiTags('Jobs Management')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('jobs')
export class JobsController {
  constructor(@Inject(JobsService) private readonly jobsService: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'List jobs with search, filters, archive status and pagination' })
  list(@Query() query: Record<string, string | undefined>) {
    return this.jobsService.list(query);
  }

  @Get(':reference')
  @ApiOperation({ summary: 'Get one job with assignments, diary and photo metadata' })
  get(@Param('reference') reference: string) {
    return this.jobsService.findOne(reference);
  }

  @Post()
  @ApiOperation({ summary: 'Create a job' })
  create(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.create(body, user);
  }

  @Patch(':reference')
  @ApiOperation({ summary: 'Update job status or editable details' })
  update(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.jobsService.update(reference, body, user);
  }

  @Post(':reference/diary')
  @ApiOperation({ summary: 'Add a note to the job diary and work accomplished' })
  addDiary(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.jobsService.addDiaryEntry(reference, body, user);
  }

  @Patch(':reference/assignments')
  @ApiOperation({ summary: 'Replace assigned technicians for a job' })
  assign(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.jobsService.assign(reference, body, user);
  }

  @Patch(':reference/archive')
  @ApiOperation({ summary: 'Archive a job without deleting its history or photos' })
  archive(@Param('reference') reference: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.archive(reference, user);
  }

  @Patch(':reference/restore')
  @ApiOperation({ summary: 'Restore an archived job' })
  restore(@Param('reference') reference: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.restore(reference, user);
  }

  @Post(':reference/photos')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload one or more photos to a job' })
  @UseInterceptors(FilesInterceptor('photos', 10, {
    limits: { fileSize: 5 * 1024 * 1024, files: 10 },
    fileFilter: imageFileFilter,
  }))
  uploadPhotos(
    @Param('reference') reference: string,
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: Array<{ originalname: string; mimetype: string; size: number; buffer: Buffer }> = [],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.jobsService.uploadPhotos(reference, files, user, body.category);
  }

  @Put(':reference/photos/:photoId')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Replace an existing job photo with a new image' })
  @UseInterceptors(FileInterceptor('photo', {
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: imageFileFilter,
  }))
  replacePhoto(
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.jobsService.replacePhoto(reference, photoId, file, user);
  }

  @Delete(':reference/photos/:photoId')
  @ApiOperation({ summary: 'Delete a job photo' })
  deletePhoto(
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.jobsService.deletePhoto(reference, photoId, user);
  }

  @Get(':reference/photos/:photoId/content')
  @ApiOperation({ summary: 'Read a protected job photo image' })
  async photoContent(
    @Param('reference') reference: string,
    @Param('photoId') photoId: string,
    @Res() response: any,
  ) {
    const photo = await this.jobsService.getPhotoContent(reference, photoId);
    response.setHeader('Content-Type', photo.mimeType);
    response.setHeader('Content-Length', String(photo.size));
    response.setHeader('Content-Disposition', `inline; filename="${photo.filename.replace(/["\\\r\n]/g, '_')}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    if (!photo.data) {
      response.status(404).send('Job photo content is unavailable.');
      return;
    }
    response.send(Buffer.from(photo.data));
  }
}
