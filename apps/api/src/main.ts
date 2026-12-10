import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  app.enableShutdownHooks();
  // Loopback unless an operator opts in: there is no authentication yet.
  // `||`, not `??`: an empty API_HOST would otherwise listen on every interface.
  await app.listen(Number(process.env['API_PORT'] || 3001), process.env['API_HOST'] || '127.0.0.1');
}

void bootstrap();
