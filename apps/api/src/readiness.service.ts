import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { createDatabaseProbe } from '@openrahat/database';

@Injectable()
export class ReadinessService implements OnApplicationShutdown {
  private readonly database = createDatabaseProbe(process.env['DATABASE_URL']);

  isReady(): Promise<boolean> {
    return this.database.check();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.database.close();
  }
}
