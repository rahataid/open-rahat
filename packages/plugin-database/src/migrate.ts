import { randomBytes } from "node:crypto";
import { Client, escapeIdentifier, escapeLiteral } from "pg";
import { pendingMigrations, readMigrations } from "./files";
import { pluginPassword, schemaName } from "./names";

export interface Address {
  host: string;
  port: number;
  database: string;
}

export interface MigratablePlugin {
  id: string;
  migrations: string;
}

interface Options {
  /** The database owner: creates the roles and schemas, and runs none of a plugin's SQL. */
  admin: Address & { user: string; password: string };
  secret: string;
}

const POLICY = "openrahat_tenant";
const TENANT = `organization_id = NULLIF(current_setting('app.organization_id', true), '')::uuid`;
const ATTRIBUTES = "NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS";

async function session<T>(config: Options["admin"], work: (client: Client) => Promise<T>) {
  const client = new Client({ ...config, connectionTimeoutMillis: 5_000 });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

async function ensureRole(client: Client, name: string) {
  const { rowCount } = await client.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [name]);
  if (!rowCount) await client.query(`CREATE ROLE ${escapeIdentifier(name)}`);
}

async function provision(admin: Client, id: string, database: string, secret: string) {
  const runtime = escapeIdentifier(schemaName(id));
  const owner = escapeIdentifier(`${schemaName(id)}_owner`);
  await ensureRole(admin, schemaName(id));
  await ensureRole(admin, `${schemaName(id)}_owner`);
  const password = escapeLiteral(pluginPassword(secret, id));
  await admin.query(`ALTER ROLE ${runtime} LOGIN ${ATTRIBUTES} PASSWORD ${password}`);
  await admin.query(`ALTER ROLE ${owner} NOLOGIN ${ATTRIBUTES}`);
  await admin.query(`CREATE SCHEMA IF NOT EXISTS ${runtime} AUTHORIZATION ${owner}`);
  await admin.query(`GRANT USAGE ON SCHEMA ${runtime} TO ${runtime}`);
  await admin.query(`ALTER ROLE ${runtime} SET search_path = ${runtime}`);
  await admin.query(`ALTER ROLE ${owner} SET search_path = ${runtime}`);
  // A temporary table on a pooled connection would have no row-level security.
  await admin.query(`REVOKE TEMPORARY ON DATABASE ${escapeIdentifier(database)} FROM PUBLIC`);
}

/** Every table gets the platform's tenant policy and no other, so authors write none. */
async function isolate(owner: Client, schema: string) {
  const { rows } = await owner.query<{ name: string; kind: string; tenant: boolean }>(
    `SELECT c.relname AS name, c.relkind AS kind, EXISTS (
       SELECT 1 FROM pg_attribute a
       WHERE a.attrelid = c.oid AND a.attname = 'organization_id' AND NOT a.attisdropped
         AND a.atttypid = 'uuid'::regtype AND a.attnotnull
     ) AS tenant
     FROM pg_class c
     WHERE c.relnamespace = $1::regnamespace AND c.relkind IN ('r', 'p', 'm', 'f')
       AND c.relname <> '_migrations'
     ORDER BY c.relname`,
    [schema],
  );
  for (const { name, kind, tenant } of rows) {
    if (kind === "m" || kind === "f") {
      throw new Error(`${name}: materialized views and foreign tables cannot isolate organizations`);
    }
    if (!tenant) throw new Error(`Table ${name} needs organization_id uuid NOT NULL`);
    const table = `${escapeIdentifier(schema)}.${escapeIdentifier(name)}`;
    const policies = await owner.query<{ name: string }>(
      "SELECT polname AS name FROM pg_policy WHERE polrelid = $1::regclass AND polname <> $2",
      [table, POLICY],
    );
    if (policies.rows.length > 0) {
      throw new Error(`Table ${name} has policy "${policies.rows[0].name}"; the platform owns them`);
    }
    await owner.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
    await owner.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
    // Recreated on every run, so a migration cannot leave it loosened.
    await owner.query(`DROP POLICY IF EXISTS ${POLICY} ON ${table}`);
    await owner.query(`CREATE POLICY ${POLICY} ON ${table} USING (${TENANT}) WITH CHECK (${TENANT})`);
  }
}

/** The runtime role gets exactly the row statements, whatever a migration granted. */
async function grant(owner: Client, schema: string) {
  const [name, ledger] = [escapeIdentifier(schema), `${escapeIdentifier(schema)}._migrations`];
  await owner.query(`REVOKE ALL ON ALL TABLES IN SCHEMA ${name} FROM PUBLIC, ${name}`);
  await owner.query(
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${name} TO ${name}`,
  );
  await owner.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${name} TO ${name}`);
  await owner.query(`REVOKE INSERT, UPDATE, DELETE ON ${ledger} FROM ${name}`);
}

/** Applies pending files and the isolation rules in one transaction: all of it or nothing. */
async function apply(owner: Client, plugin: MigratablePlugin) {
  const schema = schemaName(plugin.id);
  const ledger = `${escapeIdentifier(schema)}._migrations`;
  await owner.query("BEGIN");
  await owner.query(
    `CREATE TABLE IF NOT EXISTS ${ledger} (
       name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`,
  );
  const { rows } = await owner.query<{ name: string; checksum: string }>(
    `SELECT name, checksum FROM ${ledger}`,
  );
  const pending = pendingMigrations(readMigrations(plugin.migrations), rows);
  for (const { name, sql, checksum } of pending) {
    await owner.query(sql);
    await owner.query(`INSERT INTO ${ledger} (name, checksum) VALUES ($1, $2)`, [name, checksum]);
  }
  await isolate(owner, schema);
  await grant(owner, schema);
  await owner.query("COMMIT");
  return pending.length;
}

/**
 * Creates each plugin's roles and schema and applies its migrations. A plugin's SQL runs on a
 * connection logged in as its own owner role, so RESET ROLE there gains nothing.
 */
export function migratePlugins(
  plugins: MigratablePlugin[],
  { admin, secret }: Options,
  log: (line: string) => void = () => {},
): Promise<void> {
  return session(admin, async (client) => {
    // Held until this session ends, so two runs cannot interleave.
    await client.query("SELECT pg_advisory_lock(hashtext('openrahat:plugin-migrations'))");
    for (const plugin of plugins) {
      await provision(client, plugin.id, admin.database, secret);
      const user = `${schemaName(plugin.id)}_owner`;
      const password = randomBytes(32).toString("hex");
      const owner = escapeIdentifier(user);
      await client.query(`ALTER ROLE ${owner} LOGIN PASSWORD ${escapeLiteral(password)}`);
      try {
        // Closing the connection rolls back a failed run.
        const applied = await session({ ...admin, user, password }, (c) => apply(c, plugin));
        log(`Plugin ${plugin.id} migrated (${applied} new)`);
      } finally {
        await client.query(`ALTER ROLE ${owner} NOLOGIN PASSWORD NULL`);
      }
    }
  });
}
