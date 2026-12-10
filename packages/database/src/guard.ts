const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
/** Prisma commands that never open a database connection. */
const OFFLINE_PRISMA_COMMANDS = new Set(['generate', 'validate', 'format', 'version']);

export class UnsafeDatabaseError extends Error {
  override readonly name = 'UnsafeDatabaseError';
}

function refuse(reason: string): never {
  throw new UnsafeDatabaseError(`Refusing to change the database: ${reason}.`);
}

/**
 * Refuses to migrate or seed anything but a local, disposable database.
 * Messages never include the connection string, which carries a password.
 */
export function assertDisposableDatabase(
  url: string | undefined,
  nodeEnv: string | undefined,
): asserts url is string {
  if (nodeEnv === 'production') refuse('NODE_ENV is production');
  if (!url || !URL.canParse(url)) refuse('DATABASE_URL is missing or not a URL');
  // `URL` ignores surrounding whitespace but the database driver does not, and would
  // read the whole string, password included, as a database name.
  if (/\s/.test(url)) refuse('DATABASE_URL contains whitespace');

  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) refuse('not a PostgreSQL URL');
  if (!LOCAL_HOSTS.has(parsed.hostname)) refuse('the host is not this machine');
  // Parameters such as `host` and `hostaddr` would redirect the connection elsewhere.
  if ([...parsed.searchParams.keys()].some((key) => key !== 'schema')) {
    refuse('only the "schema" URL parameter is allowed');
  }
  if (!/^\/[a-z0-9_]+_(dev|test)$/.test(parsed.pathname)) {
    refuse('the database name must end in _dev or _test');
  }
}

/** Guards the Prisma CLI itself, so `migrate reset` or `db push` cannot skip the checks. */
export function assertSafePrismaCommand(
  args: readonly string[],
  url: string | undefined,
  nodeEnv: string | undefined,
): void {
  const command = args.find((arg) => !arg.startsWith('-'));
  if (!command || OFFLINE_PRISMA_COMMANDS.has(command)) return;
  if (args.includes('--help') || args.includes('-h')) return;
  if (args.some((arg) => arg === '--url' || arg.startsWith('--url='))) {
    refuse('--url would bypass these checks');
  }
  assertDisposableDatabase(url, nodeEnv);
}
