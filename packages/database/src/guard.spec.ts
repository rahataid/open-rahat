import { assertDisposableDatabase, assertSafePrismaCommand, UnsafeDatabaseError } from './guard';

// Built from parts so the secret scanner does not mistake it for a real connection string.
const url = (host: string, database: string, query = '') =>
  ['postgresql://', 'user', ':', 'sample-password', '@', host, '/', database, query].join('');

describe('assertDisposableDatabase', () => {
  it.each([
    url('127.0.0.1:5433', 'openrahat_dev'),
    url('localhost:5432', 'openrahat_test'),
    url('[::1]:5432', 'openrahat_test'),
    url('localhost:5432', 'openrahat_test', '?schema=public'),
  ])('accepts a local disposable database (%#)', (value) => {
    expect(() => assertDisposableDatabase(value, 'development')).not.toThrow();
  });

  it.each([
    ['production mode', url('localhost', 'openrahat_dev'), 'production'],
    ['a missing URL', undefined, 'development'],
    ['text that is not a URL', 'openrahat_dev', 'development'],
    ['another protocol', 'mysql://localhost/openrahat_dev', 'development'],
    ['a remote host', url('db.example.org', 'openrahat_dev'), 'development'],
    ['a look-alike host', url('localhost.example.org', 'openrahat_dev'), 'development'],
    ['a database without a safe suffix', url('localhost', 'openrahat'), 'development'],
    ['a host override', url('localhost', 'openrahat_dev', '?host=db.example.org'), 'development'],
    ['an address override', url('localhost', 'openrahat_dev', '?hostaddr=10.0.0.1'), 'development'],
    ['leading whitespace', ` ${url('localhost', 'openrahat_dev')}`, 'development'],
    ['a trailing newline', `${url('localhost', 'openrahat_dev')}\n`, 'development'],
  ])('refuses %s', (_label, value, nodeEnv) => {
    expect(() => assertDisposableDatabase(value, nodeEnv)).toThrow(UnsafeDatabaseError);
  });

  it('never repeats the connection string in its message', () => {
    expect(() => assertDisposableDatabase(url('db.example.org', 'live'), 'development')).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining('sample-password'),
      }),
    );
  });
});

describe('assertSafePrismaCommand', () => {
  const local = url('127.0.0.1:5433', 'openrahat_dev');
  const remote = url('db.example.org', 'openrahat_dev');
  const run = (command: string, value: string | undefined) => () =>
    assertSafePrismaCommand(command.split(' ').filter(Boolean), value, 'development');

  it.each(['generate', 'validate', 'format', '--version', 'db push --help', ''])(
    'allows "%s" without a database',
    (command) => {
      expect(run(command, undefined)).not.toThrow();
    },
  );

  it.each(['migrate reset --force', 'migrate dev', 'db push', 'db execute', 'studio'])(
    'checks the database before "%s"',
    (command) => {
      expect(run(command, local)).not.toThrow();
      expect(run(command, remote)).toThrow(UnsafeDatabaseError);
    },
  );

  it.each([`db push --url ${remote}`, `db push --url=${remote}`])(
    'refuses a URL override (%#)',
    (command) => {
      expect(run(command, local)).toThrow(UnsafeDatabaseError);
    },
  );
});
