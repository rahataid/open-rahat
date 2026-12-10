import type { NestExpressApplication } from '@nestjs/platform-express';

/** HTTP settings shared by the running server and the tests. */
export function configureApp(app: NestExpressApplication): void {
  app.disable('x-powered-by');
}
