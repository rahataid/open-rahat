import { defineConfig } from 'prisma/config';
import { assertSafePrismaCommand } from './src/guard';

assertSafePrismaCommand(
  process.argv.slice(2),
  process.env['DATABASE_URL'],
  process.env['NODE_ENV'],
);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Empty is enough for `generate`; commands that connect were checked above.
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
