import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RoofSectionsController } from './roof-sections.controller';
import { RoofSectionsService } from './roof-sections.service';

@Module({
  imports: [AuthModule],
  controllers: [RoofSectionsController],
  providers: [RoofSectionsService],
})
export class RoofSectionsModule {}
