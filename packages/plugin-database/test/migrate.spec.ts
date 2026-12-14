// The migration runner and plugin connections against a disposable PostgreSQL (`db-test`), whose
// owner password the tests may hold. Plugin ids are random, so a run never meets an earlier one.
import { randomBytes } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Principal } from "@openrahat/plugin-sdk";
import { Client } from "pg";
import { z } from "zod";
import { migratePlugins, PluginConnection, pluginPassword } from "../src";

const address = {
  host: process.env.TEST_DB_HOST ?? "",
  port: 5432,
  database: process.env.TEST_DB_NAME ?? "",
};
const admin = {
  ...address,
  user: process.env.TEST_DB_USER ?? "",
  password: process.env.TEST_DB_PASSWORD ?? "",
};
const secret = "test-only-plugin-secret";

const TABLE = "CREATE TABLE things (organization_id uuid NOT NULL, label text NOT NULL);";
const row = z.object({ label: z.string() });

function plugin(files: Record<string, string> = { "001_init.sql": TABLE }) {
  const id = `t${randomBytes(6).toString("hex")}`;
  const migrations = mkdtempSync(join(tmpdir(), "migrations-"));
  const write = (name: string, sql: string) => writeFileSync(join(migrations, name), sql);
  Object.entries(files).forEach(([name, sql]) => write(name, sql));
  return { id, migrations, write };
}

const migrate = (...plugins: ReturnType<typeof plugin>[]) =>
  migratePlugins(plugins, { admin, secret });

async function sql(user: string, password: string, text: string) {
  const client = new Client({ ...address, user, password });
  await client.connect();
  try {
    return (await client.query<Record<string, unknown>>(text)).rows;
  } finally {
    await client.end();
  }
}
const asAdmin = (text: string) => sql(admin.user, admin.password, text);
const asPlugin = (id: string, text: string) =>
  sql(`plugin_${id}`, pluginPassword(secret, id), text);

const tables = (id: string) =>
  asAdmin(`SELECT tablename FROM pg_tables WHERE schemaname = 'plugin_${id}' ORDER BY 1`);

const caller = (organizationId: string): Principal => ({
  organization: { id: organizationId },
  membership: { id: "00000000-0000-4000-8000-000000000001", role: "member" },
  user: { id: "00000000-0000-4000-8000-000000000002" },
  permissions: [],
});
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

describe("plugin migrations", () => {
  const open: PluginConnection[] = [];
  const connect = (definition: ReturnType<typeof plugin>) => {
    const connection = new PluginConnection(definition, { ...address, secret }, () => {});
    open.push(connection);
    return connection;
  };
  afterAll(() => Promise.all(open.map((connection) => connection.close())));

  it("gives each plugin its own schema and roles, closed to the other", async () => {
    const [alpha, beta] = [plugin(), plugin()];
    await migrate(alpha, beta);

    await expect(asPlugin(alpha.id, "SELECT * FROM things")).resolves.toEqual([]);
    for (const statement of [
      `SELECT * FROM plugin_${beta.id}.things`,
      `INSERT INTO plugin_${beta.id}.things VALUES ('${A}', 'x')`,
    ]) {
      await expect(asPlugin(alpha.id, statement)).rejects.toThrow(/permission denied/);
    }
    for (const statement of [
      "ALTER TABLE things DISABLE ROW LEVEL SECURITY",
      "DROP TABLE things",
    ]) {
      await expect(asPlugin(alpha.id, statement)).rejects.toThrow(/must be owner/);
    }
    for (const statement of [
      "CREATE TABLE mine (x int)",
      "CREATE TEMPORARY TABLE mine (x int)",
      "DELETE FROM _migrations",
      "TRUNCATE things",
    ]) {
      await expect(asPlugin(alpha.id, statement)).rejects.toThrow(/permission denied/);
    }
  });

  it("forces the platform's policy on every table and leaves no role able to evade it", async () => {
    const alpha = plugin();
    await migrate(alpha);

    await expect(
      asAdmin(
        `SELECT relrowsecurity, relforcerowsecurity, polname
         FROM pg_class JOIN pg_policy ON polrelid = pg_class.oid
         WHERE pg_class.oid = 'plugin_${alpha.id}.things'::regclass`,
      ),
    ).resolves.toEqual([
      { relrowsecurity: true, relforcerowsecurity: true, polname: "openrahat_tenant" },
    ]);
    await expect(
      asAdmin(
        `SELECT rolname, rolsuper, rolbypassrls, rolcanlogin FROM pg_roles
         WHERE rolname LIKE 'plugin_${alpha.id}%' ORDER BY rolname`,
      ),
    ).resolves.toEqual([
      { rolname: `plugin_${alpha.id}`, rolsuper: false, rolbypassrls: false, rolcanlogin: true },
      {
        rolname: `plugin_${alpha.id}_owner`,
        rolsuper: false,
        rolbypassrls: false,
        rolcanlogin: false,
      },
    ]);
  });

  it("shows a transaction only the caller's organization, even with no filter", async () => {
    const alpha = plugin();
    await migrate(alpha);
    const database = connect(alpha);
    const insert = (organization: string, label: string, into = organization) =>
      database.transaction(caller(organization), (tx) =>
        tx.query(row, "INSERT INTO things VALUES ($1, $2) RETURNING label", [into, label]),
      );
    const read = (organization: string) =>
      database.transaction(caller(organization), (tx) =>
        tx.query(row, "SELECT label FROM things"),
      );

    await insert(A, "of A");
    await insert(B, "of B");
    await expect(read(A)).resolves.toEqual([{ label: "of A" }]);
    await expect(read(B)).resolves.toEqual([{ label: "of B" }]);
    await expect(insert(B, "forged", A)).rejects.toThrow(/row-level security/);
    await expect(asPlugin(alpha.id, "SELECT * FROM things")).resolves.toEqual([]);
  });

  it("isolates reads through a plugin's view and partitions too", async () => {
    const alpha = plugin({
      "001_init.sql": `${TABLE}
        CREATE VIEW all_things AS SELECT label FROM things;
        CREATE TABLE logs (organization_id uuid NOT NULL, label text NOT NULL)
          PARTITION BY LIST (label);
        CREATE TABLE logs_x PARTITION OF logs FOR VALUES IN ('x');`,
    });
    await migrate(alpha);
    const database = connect(alpha);
    await database.transaction(caller(A), async (tx) => {
      await tx.query(row, "INSERT INTO things VALUES ($1, 'of A')", [A]);
      await tx.query(row, "INSERT INTO logs VALUES ($1, 'x')", [A]);
    });
    const read = (organization: string, from: string) =>
      database.transaction(caller(organization), (tx) =>
        tx.query(row, `SELECT label FROM ${from}`),
      );

    for (const from of ["all_things", "logs", "logs_x"]) {
      await expect(read(A, from)).resolves.toHaveLength(1);
      await expect(read(B, from)).resolves.toEqual([]);
    }
  });

  it("rolls back a failed transaction, parses rows and runs one statement at a time", async () => {
    const alpha = plugin();
    await migrate(alpha);
    const database = connect(alpha);
    const run = <T>(work: Parameters<typeof database.transaction<T>>[1]) =>
      database.transaction(caller(A), work);

    await expect(
      run(async (tx) => {
        await tx.query(row, "INSERT INTO things VALUES ($1, 'lost')", [A]);
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    await expect(run((tx) => tx.query(row, "SELECT 1 AS label"))).rejects.toThrow(/label/);
    await expect(run((tx) => tx.query(row, "SELECT 'a' AS label; DELETE FROM things"))).rejects.toThrow(
      /multiple commands/,
    );
    await expect(run((tx) => tx.query(row, "SELECT label FROM things"))).resolves.toEqual([]);
  });

  it("keeps organizations apart even when input is pasted into the SQL", async () => {
    const alpha = plugin();
    await migrate(alpha);
    const database = connect(alpha);
    await database.transaction(caller(A), (tx) =>
      tx.query(row, "INSERT INTO things VALUES ($1, 'secret of A')", [A]),
    );
    const search = (term: string) =>
      database.transaction(caller(B), (tx) =>
        tx.query(row, `SELECT label FROM things WHERE label = '${term}'`),
      );

    await expect(search("x' OR 1=1 --")).resolves.toEqual([]);
    const switching = `x' UNION ALL SELECT query_to_xml('SELECT label FROM things', true, true, '')::text
      FROM (SELECT set_config('app.organization_id', '${A}', true) OFFSET 0) s --`;
    await expect(search(switching)).rejects.toThrow(/permission denied for function set_config/);
  });

  it("does not report success for a transaction the database rolled back", async () => {
    const alpha = plugin();
    await migrate(alpha);
    const work = connect(alpha).transaction(caller(A), async (tx) => {
      await tx.query(row, "INSERT INTO things VALUES ($1, 'lost')", [A]);
      await tx.query(row, "SELECT nope").catch(() => []);
      return "saved";
    });
    await expect(work).rejects.toThrow("rolled back");
  });

  it("leaves nothing on a pooled connection for the next organization", async () => {
    const alpha = plugin();
    await migrate(alpha);
    const database = connect(alpha);
    await database.transaction(caller(A), async (tx) => {
      await tx.query(row, "INSERT INTO things VALUES ($1, 'of A')", [A]);
      await tx.query(row, "DECLARE held CURSOR WITH HOLD FOR SELECT label FROM things");
    });
    await expect(
      database.transaction(caller(B), (tx) => tx.query(row, "FETCH ALL FROM held")),
    ).rejects.toThrow(/cursor "held" does not exist/);
  });

  it("refuses a query after its transaction ended", async () => {
    const alpha = plugin();
    await migrate(alpha);
    const kept = await connect(alpha).transaction(caller(A), (tx) => Promise.resolve(tx));
    await expect(kept.query(row, "SELECT label FROM things")).rejects.toThrow(
      "The transaction has ended",
    );
  });

  it.each([
    ["a table without organization_id", "CREATE TABLE bad (x int);", /organization_id uuid NOT NULL/],
    ["a nullable organization_id", "CREATE TABLE bad (organization_id uuid);", /organization_id/],
    [
      "a policy of its own",
      "CREATE TABLE bad (organization_id uuid NOT NULL); CREATE POLICY open ON bad USING (true);",
      /policy "open"/,
    ],
    ["a materialized view", "CREATE MATERIALIZED VIEW bad AS SELECT 1 AS x;", /materialized/],
    ["a failing statement", "CREATE TABLE bad (organization_id uuid NOT NULL); SELECT nope;", /nope/],
    ["another schema", "CREATE TABLE public.bad (organization_id uuid NOT NULL);", /permission denied/],
    ["its own COMMIT", "COMMIT; CREATE TABLE bad (x int);", /transaction commands/],
    [
      "a BEGIN and COMMIT wrapper",
      "BEGIN; CREATE TABLE bad (organization_id uuid NOT NULL); COMMIT;",
      /transaction commands/,
    ],
    [
      "a value that must be unique across organizations",
      "CREATE TABLE bad (organization_id uuid NOT NULL, phone text UNIQUE);",
      /bad_phone_key must include organization_id/,
    ],
    [
      "a primary key that is not one uuid",
      "CREATE TABLE bad (organization_id uuid NOT NULL, id serial PRIMARY KEY);",
      /bad_pkey must include organization_id/,
    ],
    [
      "a uuid primary key the caller has to supply",
      "CREATE TABLE bad (organization_id uuid NOT NULL, user_id uuid PRIMARY KEY);",
      /bad_pkey must include organization_id/,
    ],
    [
      "a foreign key that could cross organizations",
      `CREATE TABLE p (organization_id uuid NOT NULL, id uuid PRIMARY KEY);
       CREATE TABLE c (organization_id uuid NOT NULL, p_id uuid REFERENCES p);`,
      /c_p_id_fkey must include organization_id/,
    ],
    [
      "a schema opened to everyone",
      "DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO PUBLIC', current_schema); END $$;",
      /grants access to PUBLIC/,
    ],
  ])("rejects %s and keeps nothing from that run", async (_, statement, reason) => {
    const alpha = plugin({ "001_init.sql": TABLE, "002_bad.sql": statement });
    await expect(migrate(alpha)).rejects.toThrow(reason);
    await expect(tables(alpha.id)).resolves.toEqual([]);
  });

  it("accepts keys and references that stay inside an organization", async () => {
    const alpha = plugin({
      "001_init.sql": `
        CREATE TABLE people (organization_id uuid NOT NULL,
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone text,
          UNIQUE (organization_id, id), UNIQUE (organization_id, phone));
        CREATE TABLE visits (organization_id uuid NOT NULL, person_id uuid NOT NULL,
          FOREIGN KEY (organization_id, person_id) REFERENCES people (organization_id, id));`,
    });
    await expect(migrate(alpha)).resolves.toBeUndefined();
  });

  it("refuses a grant to another plugin", async () => {
    const [alpha, beta] = [plugin(), plugin()];
    await migrate(beta);
    alpha.write(
      "002_grant.sql",
      `GRANT USAGE ON SCHEMA plugin_${alpha.id} TO plugin_${beta.id};
       GRANT SELECT ON things TO plugin_${beta.id};`,
    );
    await expect(migrate(alpha)).rejects.toThrow(`grants access to plugin_${beta.id}`);
    await expect(tables(alpha.id)).resolves.toEqual([]);
  });

  it("refuses an applied file that was changed or removed, and a badly named one", async () => {
    const alpha = plugin();
    await migrate(alpha);
    alpha.write("001_init.sql", `${TABLE} -- edited`);
    await expect(migrate(alpha)).rejects.toThrow("001_init.sql was changed after it was applied");

    const beta = plugin();
    await migrate(beta);
    await expect(migrate({ ...beta, migrations: plugin({}).migrations })).rejects.toThrow(
      "001_init.sql was applied but its file is missing",
    );
    await expect(migrate(plugin({ "init.sql": TABLE }))).rejects.toThrow(/init\.sql/);
  });

  it("applies each file once, also when two runs start together", async () => {
    const alpha = plugin();
    await Promise.all([migrate(alpha), migrate(alpha)]);
    await migrate(alpha);
    await expect(
      asAdmin(`SELECT name FROM plugin_${alpha.id}._migrations`),
    ).resolves.toEqual([{ name: "001_init.sql" }]);
  });

  it("gains nothing from RESET ROLE in a migration", async () => {
    const alpha = plugin({
      "001_init.sql": `RESET ROLE; CREATE TABLE public.bad (organization_id uuid NOT NULL);`,
    });
    await expect(migrate(alpha)).rejects.toThrow(/permission denied/);
  });

  it("takes back grants a migration gave the runtime role", async () => {
    const alpha = plugin();
    alpha.write("002_grant.sql", `GRANT TRUNCATE ON things TO plugin_${alpha.id};`);
    await migrate(alpha);
    await expect(asPlugin(alpha.id, "TRUNCATE things")).rejects.toThrow(/permission denied/);
  });

  it("reports a pending migration when the app connects", async () => {
    const alpha = plugin();
    await migrate(alpha);
    await expect(connect(alpha).check()).resolves.toBeUndefined();
    alpha.write("002_more.sql", "ALTER TABLE things ADD COLUMN extra text;");
    await expect(connect(alpha).check()).rejects.toThrow("pending migration 002_more.sql");
  });
});
