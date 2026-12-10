import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { assertDisposableDatabase } from './guard';
import { seed } from './seed';

async function main(command: string | undefined): Promise<void> {
  const url = process.env['DATABASE_URL'];
  assertDisposableDatabase(url, process.env['NODE_ENV']);

  if (command === 'migrate') {
    const prisma = path.join(
      path.dirname(require.resolve('prisma/package.json')),
      'build/index.js',
    );
    const result = spawnSync(process.execPath, [prisma, 'migrate', 'deploy'], {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit',
      env: { ...process.env, CHECKPOINT_DISABLE: '1' },
    });
    process.exitCode = result.status ?? 1;
    return;
  }
  if (command === 'seed') {
    console.log(`Seeded synthetic data: ${await seed(url)} markers.`);
    return;
  }
  throw new Error('Usage: cli.js <migrate|seed>');
}

main(process.argv[2]).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Database command failed.');
  process.exitCode = 1;
});
