import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { root } from './processes';

// Testcontainers' cleanup container takes commands without authentication on every
// network interface while holding the Docker socket, so it stays off. Suites stop their
// own containers.
process.env['TESTCONTAINERS_RYUK_DISABLED'] = 'true';

/** The same pinned image as local development, read from the compose file. */
function image(): string {
  const compose = readFileSync(path.join(root, 'deployments/compose/compose.yaml'), 'utf8');
  const match = /image:\s*(postgres:\S+@sha256:[0-9a-f]{64})/.exec(compose);
  if (!match?.[1]) throw new Error('compose.yaml has no digest-pinned postgres image');
  return match[1];
}

/** Testcontainers publishes ports on every interface unless told otherwise. */
class LoopbackPostgres extends PostgreSqlContainer {
  protected override async beforeContainerCreated(): Promise<void> {
    this.hostConfig.PortBindings = { '5432/tcp': [{ HostIp: '127.0.0.1', HostPort: '0' }] };
  }
}

/** A throwaway database that is removed when stopped. */
export function startPostgres(): Promise<StartedPostgreSqlContainer> {
  return new LoopbackPostgres(image())
    .withDatabase('openrahat_test')
    .withPassword(randomBytes(24).toString('hex'))
    .start();
}
