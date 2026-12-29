import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Check API process availability' })
  check() {
    return { status: 'ok', service: 'irs-backend', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Check API and database readiness with DB round-trip time' })
  async ready() {
    const started = process.hrtime.bigint();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const databaseLatencyMs = Number(process.hrtime.bigint() - started) / 1_000_000;
      return { status: 'ready', database: 'ok', databaseLatencyMs: Number(databaseLatencyMs.toFixed(1)) };
    } catch {
      throw new ServiceUnavailableException({ status: 'not-ready', database: 'unavailable' });
    }
  }
}
