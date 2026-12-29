import { resolve } from 'node:path';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

function loadEnvironment(): void {
  try {
    // Node 22 provides a built-in .env loader; values already set in the process win.
    process.loadEnvFile(resolve(__dirname, '..', '.env'));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') throw error;
  }
}

async function bootstrap(): Promise<void> {
  loadEnvironment();

  if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32) {
    throw new Error('Set JWT_ACCESS_SECRET in backend/.env (minimum 32 characters).');
  }

  const app = await NestFactory.create(AppModule);
  app.use((request: any, response: any, next: () => void) => {
    const startedAt = process.hrtime.bigint();
    response.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      if (durationMs >= Number(process.env.SLOW_HTTP_LOG_MS || 750)) {
        // Path only (not query string) keeps tokens and search terms out of logs.
        console.warn(`[IRS slow API] ${request.method} ${request.path} ${response.statusCode} ${durationMs.toFixed(0)}ms`);
      }
    });
    next();
  });
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  const allowedOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ): void => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by IRS API CORS policy.'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-IRS-Client'],
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('IRS Management API')
    .setDescription('Central API for the IRS Admin, Client, Custodian and Team applications.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`IRS API listening on http://localhost:${port}/api/v1`);
  console.log(`Swagger documentation: http://localhost:${port}/docs`);
}

void bootstrap();