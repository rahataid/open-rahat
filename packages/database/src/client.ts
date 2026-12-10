import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

const TIMEOUT_MS = 2000;

export function createClient(url: string): PrismaClient {
  const adapter = new PrismaPg(
    {
      connectionString: url,
      connectionTimeoutMillis: TIMEOUT_MS,
      query_timeout: TIMEOUT_MS,
      max: 2,
    },
    // A dropped idle connection must not end the process; the next check reports it.
    { onPoolError: () => undefined, onConnectionError: () => undefined },
  );
  return new PrismaClient({ adapter });
}

export interface DatabaseProbe {
  /** True when the database answers and the schema has been migrated. */
  check(): Promise<boolean>;
  close(): Promise<void>;
}

export function createDatabaseProbe(url: string | undefined): DatabaseProbe {
  if (!url) {
    return { check: async () => false, close: async () => undefined };
  }
  const client = createClient(url);
  return {
    async check() {
      try {
        await client.systemMarker.count();
        return true;
      } catch {
        // The cause is deliberately dropped: it can contain connection details.
        return false;
      }
    },
    close: () => client.$disconnect(),
  };
}
