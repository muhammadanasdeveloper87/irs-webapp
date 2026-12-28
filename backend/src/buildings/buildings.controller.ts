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
  Query,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../common/guards/access-token.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { BuildingsService } from './buildings.service';

const buildingImageFilter = (_request: unknown, file: { mimetype?: string }, callback: (error: Error | null, accept: boolean) => void) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype || '')) {
    callback(new BadRequestException('Only JPG, PNG and WEBP images are allowed.'), false);
    return;
  }
  callback(null, true);
};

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


  @Post(':id/images')
  @Roles(Role.ADMIN)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload up to 10 building gallery images, 500 KB each' })
  @UseInterceptors(FilesInterceptor('images', 10, { limits: { fileSize: 500 * 1024, files: 10 }, fileFilter: buildingImageFilter }))
  uploadImages(
    @Param('id') id: string,
    @UploadedFiles() files: Array<{ originalname: string; mimetype: string; size: number; buffer: Buffer }> = [],
  ) {
    return this.buildingsService.uploadImages(id, files);
  }

  @Get(':id/images/:imageId/content')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT, Role.CUSTODIAN)
  async imageContent(@Param('id') id: string, @Param('imageId') imageId: string, @CurrentUser() user: AuthenticatedUser, @Res() response: any) {
    const image = await this.buildingsService.getImageContent(id, imageId, user);
    response.setHeader('Content-Type', image.mimeType);
    response.setHeader('Content-Length', String(image.size));
    response.setHeader('Content-Disposition', `inline; filename="${image.filename.replace(/["\\\r\n]/g, '_')}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(image.data));
  }

  @Delete(':id/images/:imageId')
  @Roles(Role.ADMIN)
  deleteImage(@Param('id') id: string, @Param('imageId') imageId: string) {
    return this.buildingsService.deleteImage(id, imageId);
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
