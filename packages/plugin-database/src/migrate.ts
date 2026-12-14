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
  // Otherwise SQL injected into one query could switch organization. Only SET can, which cannot
  // be injected into a statement.
  await admin.query(
    "REVOKE EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) FROM PUBLIC",
  );
}

/**
 * Unique indexes and foreign keys are checked without row-level security. One that leaves out
 * organization_id lets an organization collide with, or point at, another's rows. A primary key
 * of one uuid with a default is allowed: generated ids do not collide or get guessed. One the
 * caller supplies, such as a user id, would.
 */
async function refuseSharedKeys(owner: Client, table: string, name: string) {
  const { rows } = await owner.query<{ name: string }>(
    `SELECT i.relname AS name
     FROM pg_index x
     JOIN pg_class i ON i.oid = x.indexrelid
     JOIN pg_attribute o ON o.attrelid = x.indrelid AND o.attname = 'organization_id'
     WHERE x.indrelid = $1::regclass AND (x.indisunique OR x.indisexclusion)
       AND o.attnum <> ALL ((x.indkey::int2[])[0:x.indnkeyatts - 1])
       AND NOT (x.indisprimary AND x.indnkeyatts = 1 AND EXISTS (
         SELECT 1 FROM pg_attribute k WHERE k.attrelid = x.indrelid AND k.attnum = x.indkey[0]
           AND k.atttypid = 'uuid'::regtype AND k.atthasdef))
     UNION ALL
     SELECT c.conname
     FROM pg_constraint c
     JOIN pg_attribute o ON o.attrelid = c.conrelid AND o.attname = 'organization_id'
     LEFT JOIN pg_attribute f ON f.attrelid = c.confrelid AND f.attname = 'organization_id'
     WHERE c.conrelid = $1::regclass AND c.contype = 'f' AND NOT EXISTS (
       SELECT 1 FROM unnest(c.conkey, c.confkey) AS pair(own, other)
       WHERE pair.own = o.attnum AND pair.other = f.attnum)`,
    [table],
  );
  if (rows.length > 0) {
    throw new Error(`Table ${name}: ${rows[0].name} must include organization_id`);
  }
}

/** Only the two roles of a plugin may use its schema, so no migration can open it to others. */
async function refuseOtherGrantees(owner: Client, schema: string) {
  const { rows } = await owner.query<{ name: string }>(
    `SELECT CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS name
     FROM pg_namespace n, aclexplode(n.nspacl) a
     WHERE n.nspname = $1
       AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ($1, $1 || '_owner'))`,
    [schema],
  );
  if (rows.length > 0) {
    throw new Error(`Schema ${schema} grants access to ${rows[0].name}; the platform owns grants`);
  }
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
    await refuseSharedKeys(owner, table, name);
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

/**
 * Runs one file through EXECUTE, where the server refuses BEGIN, COMMIT and ROLLBACK. Sent as
 * plain SQL, a file could end the transaction and keep half of a rejected migration.
 */
async function runFile(owner: Client, name: string, sql: string) {
  const block = `BEGIN EXECUTE ${escapeLiteral(sql)}; END`;
  try {
    await owner.query(`DO ${escapeLiteral(block)}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Migration ${name} failed: ${reason}`, { cause: error });
  }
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
    await runFile(owner, name, sql);
    await owner.query(`INSERT INTO ${ledger} (name, checksum) VALUES ($1, $2)`, [name, checksum]);
  }
  await isolate(owner, schema);
  await grant(owner, schema);
  await refuseOtherGrantees(owner, schema);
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
