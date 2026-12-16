import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ClientsModule } from './clients/clients.module';
import { PrismaModule } from './prisma.module';
import { HealthController } from './health.controller';

@Module({
  imports: [PrismaModule, AuthModule, ClientsModule],
  controllers: [HealthController],
})
export class AppModule {}
