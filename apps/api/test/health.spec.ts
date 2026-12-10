import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { healthResponseSchema } from '@openrahat/contracts';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

describe('GET /v1/health', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('answers with the contracted response', async () => {
    const response = await fetch(`${baseUrl}/v1/health`);

    expect(response.status).toBe(200);
    expect(healthResponseSchema.parse(await response.json())).toEqual({
      status: 'ok',
      service: 'openrahat-api',
    });
  });

  it('does not advertise the server framework', async () => {
    const response = await fetch(`${baseUrl}/v1/health`);

    expect(response.headers.has('x-powered-by')).toBe(false);
  });

  it('does not answer on an unversioned path', async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(404);
  });
});
