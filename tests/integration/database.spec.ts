import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import {
  canConnect,
  databaseCommand,
  outwardAddresses,
  prismaCommand,
  startApi,
  type RunningApi,
} from '../support/processes';
import { startPostgres } from '../support/postgres';

describe('database lifecycle', () => {
  let container: StartedPostgreSqlContainer;
  let api: RunningApi;
  let url: string;
  let databaseStopped = false;

  const ready = async () => {
    const response = await fetch(`${api.url}/v1/ready`);
    return { status: response.status, body: await response.json() };
  };
  const query = async (sql: string) => {
    const result = await container.exec([
      'psql',
      '--username',
      container.getUsername(),
      '--dbname',
      'openrahat_test',
      '--tuples-only',
      '--no-align',
      '--command',
      sql,
    ]);
    expect(result.exitCode).toBe(0);
    return result.output.trim();
  };

  beforeAll(async () => {
    container = await startPostgres();
    url = container.getConnectionUri();
    api = await startApi({ DATABASE_URL: url });
  });

  afterAll(async () => {
    await api?.stop();
    if (!databaseStopped) await container?.stop();
  });

  it('publishes the test database on this machine only', async () => {
    const port = container.getPort();

    expect(await canConnect('127.0.0.1', port)).toBe(true);
    expect(outwardAddresses().length).toBeGreaterThan(0);
    for (const address of outwardAddresses()) {
      expect(await canConnect(address, port)).toBe(false);
    }
  });

  // These steps build on each other and run in order.
  it('is not ready before the schema exists', async () => {
    expect(await ready()).toEqual({ status: 503, body: { status: 'unavailable' } });
  });

  it('migrates an empty database', async () => {
    const result = databaseCommand('migrate', { DATABASE_URL: url });

    expect(result.status).toBe(0);
    expect(await ready()).toEqual({ status: 200, body: { status: 'ready' } });
  });

  it('has migrations that match the schema', () => {
    const result = prismaCommand(
      [
        'migrate',
        'diff',
        '--from-config-datasource',
        '--to-schema',
        'prisma/schema.prisma',
        '--exit-code',
      ],
      { DATABASE_URL: url },
    );

    // 0 = no difference, 2 = the schema changed without a migration.
    expect({ status: result.status, output: result.stdout }).toMatchObject({ status: 0 });
  });

  it('seeds synthetic data, and again without duplicating it', async () => {
    expect(databaseCommand('seed', { DATABASE_URL: url }).status).toBe(0);
    expect(databaseCommand('seed', { DATABASE_URL: url }).status).toBe(0);

    expect(await query('SELECT key, value FROM system_marker ORDER BY key')).toBe(
      'data.kind|synthetic\nseed.version|1',
    );
  });

  it('turns unavailable, and stays up, when the database goes away', async () => {
    await container.stop();
    databaseStopped = true;

    expect(await ready()).toEqual({ status: 503, body: { status: 'unavailable' } });
    expect((await fetch(`${api.url}/v1/health`)).status).toBe(200);
  });
});
