import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  canConnect,
  outwardAddresses,
  root,
  startApi,
  type RunningApi,
} from '../support/processes';

const password = 'sample-password-in-logs';
const unreachable = ['postgresql://user:', password, '@127.0.0.1:1/openrahat_test'].join('');

/** A file's lines without indentation, blank lines or comments. */
function meaningfulLines(file: string): string[] {
  return readFileSync(path.join(root, file), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

async function expectLoopbackOnly(port: number): Promise<void> {
  const outward = outwardAddresses();
  // Without a network address the check below would prove nothing.
  expect(outward.length).toBeGreaterThan(0);

  expect(await canConnect('127.0.0.1', port)).toBe(true);
  for (const address of outward) {
    expect(await canConnect(address, port)).toBe(false);
  }
}

describe('exposure', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi({ DATABASE_URL: unreachable });
  });

  afterAll(async () => {
    await api?.stop();
  });

  it('listens on this machine only by default', async () => {
    await expectLoopbackOnly(api.port);
  });

  it('still listens on this machine only when API_HOST is empty', async () => {
    const empty = await startApi({ API_HOST: '' });
    try {
      await expectLoopbackOnly(empty.port);
    } finally {
      await empty.stop();
    }
  });

  it('does not reveal why it is unavailable, in the response or the logs', async () => {
    const response = await fetch(`${api.url}/v1/ready`);
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).toBe('{"status":"unavailable"}');
    expect(api.logs()).not.toContain(password);
    expect(api.logs()).not.toMatch(/openrahat_test|ECONNREFUSED|127\.0\.0\.1:1(?!\d)/);
  });

  it('does not advertise the server framework', async () => {
    const response = await fetch(`${api.url}/v1/health`);

    expect(response.headers.has('x-powered-by')).toBe(false);
  });

  it('serves the web app on the loopback address only', () => {
    const { scripts } = JSON.parse(
      readFileSync(path.join(root, 'apps/web/package.json'), 'utf8'),
    ) as { scripts: Record<'dev' | 'start', string> };

    for (const script of [scripts.dev, scripts.start]) {
      expect(script.match(/(?:--hostname|-H)[ =]\S+/g)).toEqual(['--hostname 127.0.0.1']);
    }
  });

  it('publishes every container port on the loopback address only', () => {
    const lines = meaningfulLines('deployments/compose/compose.yaml');
    const mappings: string[] = [];
    lines.forEach((line, index) => {
      if (line !== 'ports:') return;
      for (let next = index + 1; lines[next]?.startsWith('-'); next++) {
        mappings.push(lines[next] as string);
      }
    });

    // The exact lists, so that no other way of writing a mapping slips through.
    // `service:postgres` joins the database's network; it publishes nothing.
    expect(lines.filter((line) => /ports|network_mode/.test(line))).toEqual([
      'ports:',
      "network_mode: 'service:postgres'",
      'ports:',
      'ports:',
    ]);
    expect(mappings).toEqual([
      "- '127.0.0.1:5433:5432'",
      "- '127.0.0.1:${API_PORT:-3001}:3001'",
      "- '127.0.0.1:${WEB_PORT:-3000}:3000'",
    ]);
  });
});

describe('container images', () => {
  it('receive only an allow-list of files, never environment files or keys', () => {
    const rules = meaningfulLines('.dockerignore');

    expect(rules[0]).toBe('*');
    expect(rules.filter((rule) => rule.startsWith('!'))).toEqual([
      '!package.json',
      '!pnpm-lock.yaml',
      '!pnpm-workspace.yaml',
      '!nx.json',
      '!tsconfig.base.json',
      '!apps',
      '!packages',
    ]);
    expect(rules).toEqual(expect.arrayContaining(['**/.env', '**/.env.*', '**/*.pem', '**/*.key']));
  });

  it('start from the pinned Node version by digest and do not run as root', () => {
    const version = meaningfulLines('.node-version')[0];
    const lines = meaningfulLines('deployments/compose/Dockerfile');
    const external = lines.filter((line) => /^FROM (?!base )/.test(line));

    expect(external).toHaveLength(1);
    expect(external[0]).toMatch(
      new RegExp(`^FROM node:${version}-trixie-slim@sha256:[0-9a-f]{64} AS base$`),
    );
    for (const stage of ['migrate', 'api', 'web']) {
      const body = lines.slice(lines.indexOf(`FROM base AS ${stage}`) + 1);
      const end = body.findIndex((line) => line.startsWith('FROM '));
      expect(body.slice(0, end === -1 ? undefined : end)).toContain('USER node');
    }
  });
});
