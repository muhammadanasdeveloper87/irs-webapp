import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient<Prisma.PrismaClientOptions, 'query'> implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      transactionOptions: { maxWait: 10_000, timeout: 20_000 },
      log: [{ emit: 'event', level: 'query' }],
    });

    const slowQueryMs = Number(process.env.SLOW_QUERY_LOG_MS || 500);
    this.$on('query', (event: Prisma.QueryEvent) => {
      if (event.duration < slowQueryMs) return;
      // Do not log query parameters: they can contain personal or credential data.
      const statement = event.query.replace(/\s+/g, ' ').slice(0, 220);
      console.warn(`[IRS slow DB query] ${event.duration}ms ${statement}`);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
