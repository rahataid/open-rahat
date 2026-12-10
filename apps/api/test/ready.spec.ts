import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { readyResponseSchema } from '@openrahat/contracts';
import { AppModule } from '../src/app.module';
import { ReadinessService } from '../src/readiness.service';

describe('GET /v1/ready', () => {
  let app: NestExpressApplication | undefined;

  async function request(databaseAnswers: boolean) {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ReadinessService)
      .useValue({ isReady: async () => databaseAnswers })
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    await app.listen(0, '127.0.0.1');
    const response = await fetch(`${await app.getUrl()}/v1/ready`);
    return { status: response.status, body: readyResponseSchema.parse(await response.json()) };
  }

  afterEach(async () => {
    await app?.close();
  });

  it('answers 200 when the database does', async () => {
    expect(await request(true)).toEqual({ status: 200, body: { status: 'ready' } });
  });

  it('answers 503 without detail when the database does not', async () => {
    expect(await request(false)).toEqual({ status: 503, body: { status: 'unavailable' } });
  });
});
