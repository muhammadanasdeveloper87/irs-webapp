import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Param,
  Post,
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
import { BuildingRoofDiagramsService } from './building-roof-diagrams.service';

const imageFilter = (_request: unknown, file: { mimetype?: string }, callback: (error: Error | null, accept: boolean) => void) => {
  if (!['image/jpeg', 'image/png'].includes((file.mimetype || '').toLowerCase())) {
    callback(new BadRequestException('Only JPG and PNG roof diagrams are allowed.'), false);
    return;
  }
  callback(null, true);
};

@ApiTags('Building Roof Diagrams')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('buildings')
export class BuildingRoofDiagramsController {
  constructor(@Inject(BuildingRoofDiagramsService) private readonly diagrams: BuildingRoofDiagramsService) {}

  @Post(':buildingId/roof-diagram')
  @Roles(Role.ADMIN)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload or replace the labelled roof diagram for a building (Admin only)' })
  @UseInterceptors(FileInterceptor('diagram', {
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: imageFilter,
  }))
  upload(
    @Param('buildingId') buildingId: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
  ) {
    return this.diagrams.upload(buildingId, file);
  }

  @Get(':buildingId/roof-diagram')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CLIENT)
  @ApiOperation({ summary: 'Read a protected roof diagram after organization access validation' })
  async read(
    @Param('buildingId') buildingId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Res() response: any,
  ) {
    const diagram = await this.diagrams.read(buildingId, actor);
    response.setHeader('Content-Type', diagram.mimeType);
    response.setHeader('Content-Length', String(diagram.size));
    response.setHeader('Content-Disposition', `inline; filename="${diagram.filename.replace(/["\\\r\n]/g, '_')}"`);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(diagram.data));
  }
}
