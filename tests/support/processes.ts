import { spawn, spawnSync } from 'node:child_process';
import { connect, createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import path from 'node:path';

export const root = path.resolve(__dirname, '../..');

/** The test runner's environment without anything that could point at a real database. */
export function cleanEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env['DATABASE_URL'];
  delete env['API_HOST'];
  delete env['API_PORT'];
  delete env['NODE_OPTIONS'];
  return { ...env, NODE_ENV: 'test', CHECKPOINT_DISABLE: '1', ...extra };
}

export function databaseCommand(command: 'migrate' | 'seed', env: Record<string, string>) {
  return spawnSync(process.execPath, ['dist/cli.js', command], {
    cwd: path.join(root, 'packages/database'),
    env: cleanEnv(env),
    encoding: 'utf8',
  });
}

/** The Prisma CLI as a developer would run it inside the database package. */
export function prismaCommand(args: string[], env: Record<string, string>) {
  const cwd = path.join(root, 'packages/database');
  const cli = path.join(cwd, 'node_modules/prisma/build/index.js');
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    env: cleanEnv(env),
    encoding: 'utf8',
  });
}

export function canConnect(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout: 2000 });
    const done = (result: boolean) => {
      socket.destroy();
      resolve(result);
    };
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

/** The addresses other machines on the network would use to reach this one. */
export function outwardAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .flatMap((a) => (a && !a.internal && a.family === 'IPv4' ? [a.address] : []));
}

export async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() =>
        address && typeof address === 'object' ? resolve(address.port) : reject(new Error('port')),
      );
    });
  });
}

export interface RunningApi {
  url: string;
  port: number;
  logs(): string;
  stop(): Promise<void>;
}

/** Starts the compiled API the way an operator would, with no env file. */
export async function startApi(env: Record<string, string> = {}): Promise<RunningApi> {
  const port = await freePort();
  const child = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.join(root, 'apps/api'),
    env: cleanEnv({ ...env, API_PORT: String(port) }),
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  const stop = async () => {
    child.kill('SIGTERM');
    await exited;
  };

  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline && child.exitCode === null) {
    try {
      if ((await fetch(`${url}/v1/health`)).ok) {
        return { url, port, logs: () => output, stop };
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  await stop();
  throw new Error(`The API did not start:\n${output}`);
}
