import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BuildingRoofDiagramsController } from './building-roof-diagrams.controller';
import { BuildingRoofDiagramsService } from './building-roof-diagrams.service';

@Module({
  imports: [AuthModule],
  controllers: [BuildingRoofDiagramsController],
  providers: [BuildingRoofDiagramsService],
})
export class BuildingRoofDiagramsModule {}
