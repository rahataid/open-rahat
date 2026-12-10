import { databaseCommand, prismaCommand } from '../support/processes';

const password = 'sample-password';
const url = (host: string, database: string) =>
  ['postgresql://', 'user', ':', password, '@', host, '/', database].join('');

/** The real commands, not the guard function: refusal happens before any connection. */
describe.each(['migrate', 'seed'] as const)('db:%s', (command) => {
  it.each([
    ['a remote host', { DATABASE_URL: url('db.invalid:5432', 'openrahat_dev') }],
    ['a database not marked disposable', { DATABASE_URL: url('127.0.0.1:1', 'openrahat') }],
    [
      'production mode',
      { DATABASE_URL: url('127.0.0.1:1', 'openrahat_dev'), NODE_ENV: 'production' },
    ],
    ['no database URL', {}],
  ])('refuses %s without printing the password', (_label, env) => {
    const result = databaseCommand(command, env as Record<string, string>);
    const output = result.stdout + result.stderr;

    expect(result.status).toBe(1);
    expect(output).toContain('Refusing to change the database');
    expect(output).not.toContain(password);
  });
});

/** `.invalid` never resolves, so nothing can be harmed even if the guard were broken. */
describe('the Prisma CLI', () => {
  const remote = url('db.invalid:5432', 'openrahat_dev');

  it.each([
    ['migrate reset', ['migrate', 'reset', '--force']],
    ['migrate deploy', ['migrate', 'deploy']],
    ['db push', ['db', 'push']],
    ['db push --url', ['db', 'push', '--url', remote]],
  ])('refuses %s against a remote host', (_label, args) => {
    const result = prismaCommand(args, { DATABASE_URL: remote });
    const output = result.stdout + result.stderr;

    expect(result.status).not.toBe(0);
    expect(output).toContain('Refusing to change the database');
    expect(output).not.toContain(password);
  });
});
