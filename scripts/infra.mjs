// `up` starts the local database, `app` the whole application, `down` stops both.
// Stopping keeps the data volume.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Beside the compose file, not at the root: Nx would load a root .env into every task.
const envFile = path.join(root, 'deployments/compose/.env');
const composeFile = path.join(root, 'deployments/compose/compose.yaml');
const command = process.argv[2];

const actions = {
  up: ['up', '--detach', '--wait'],
  app: ['--profile', 'app', 'up', '--build', '--detach', '--wait'],
  down: ['--profile', 'app', 'down'],
};

if (!Object.hasOwn(actions, command ?? '')) {
  console.error('Usage: node scripts/infra.mjs <up|app|down>');
  process.exit(2);
}

// An existing .env belongs to the developer and is never edited.
if (command !== 'down' && !existsSync(envFile)) {
  const password = randomBytes(24).toString('hex');
  const url = ['postgresql://openrahat:', password, '@127.0.0.1:5433/openrahat_dev'].join('');
  writeFileSync(envFile, `POSTGRES_PASSWORD=${password}\nDATABASE_URL=${url}\n`, {
    mode: 0o600,
    flag: 'wx',
  });
  console.log('Created deployments/compose/.env with a new local database password.');
}

const args = ['compose', '--file', composeFile];
if (existsSync(envFile)) args.push('--env-file', envFile);
args.push(...actions[command]);

const result = spawnSync('docker', args, {
  stdio: 'inherit',
  // `down` only needs the variable to exist.
  env: command === 'down' ? { POSTGRES_PASSWORD: 'unused', ...process.env } : process.env,
});
process.exit(result.status ?? 1);
