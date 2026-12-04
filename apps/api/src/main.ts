import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { API_PREFIX, CSRF_HEADER } from '@r2t/contracts';
import { AppModule } from './app.module';
import { loadConfig } from './core/config/env.schema';
import { ProblemDetailsFilter } from './core/http/problem-details.filter';
import { WorkerModule } from './worker.module';

// Local development reads apps/api/.env; in production Docker provides the variables.
if (existsSync('.env')) process.loadEnvFile('.env');

async function startHttp(): Promise<void> {
  const config = loadConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.set('trust proxy', config.TRUST_PROXY_HOPS); // number of proxies in front (Caddy, Cloudflare, Railway): see env.schema.ts
  app.use(helmet());
  app.use(cookieParser());
  // File bodies for local-storage upload links (dev). JSON routes are unaffected (different content types).
  app.useBodyParser('raw', { type: ['image/*', 'video/*', 'application/pdf'], limit: '60mb' });
  app.enableCors({ origin: config.WEB_ORIGIN, credentials: true, allowedHeaders: ['content-type', CSRF_HEADER] });
  app.setGlobalPrefix(API_PREFIX.slice(1));
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();
  await app.listen(config.PORT);
  app.get(Logger).log(`Ready 2 Teach API listening on :${config.PORT}`);
}

async function startWorker(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
}

void (loadConfig().ROLE === 'worker' ? startWorker() : startHttp());
