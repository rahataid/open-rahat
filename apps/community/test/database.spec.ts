// Isolation as the database enforces it: SQL as the application's role, with no application code.
import { createHash } from "node:crypto";
import { Client } from "pg";
import { createOrganization } from "./helpers";

const TABLES = ["organizations", "users", "memberships", "api_tokens", "plugin_activations"];

describe("database isolation", () => {
  let db: Client;
  let a: Awaited<ReturnType<typeof createOrganization>>;
  let b: Awaited<ReturnType<typeof createOrganization>>;

  beforeAll(async () => {
    [a, b] = await Promise.all([createOrganization(), createOrganization()]);
    db = new Client({
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: "openrahat_app",
      password: process.env.APP_DB_PASSWORD,
    });
    await db.connect();
  });
  afterAll(() => db.end());

  beforeEach(() => db.query("BEGIN"));
  afterEach(() => db.query("ROLLBACK"));

  const set = (name: string, value: string) =>
    db.query("SELECT set_config($1, $2, true)", [name, value]);
  const rows = async (sql: string, values: string[] = []) =>
    (await db.query<Record<string, unknown>>(sql, values)).rows;

  it.each(TABLES)("shows nothing from %s without a context", async (table) => {
    expect(await rows(`SELECT * FROM core.${table}`)).toEqual([]);
  });

  it("shows only the organization in context, even with no filter", async () => {
    await set("app.organization_id", b.organizationId);
    expect(await rows("SELECT id FROM core.organizations")).toEqual([{ id: b.organizationId }]);
    for (const table of ["memberships", "api_tokens"]) {
      expect(await rows(`SELECT DISTINCT organization_id FROM core.${table}`)).toEqual([
        { organization_id: b.organizationId },
      ]);
    }
    expect(await rows("SELECT email FROM core.users")).toEqual([{ email: b.adminEmail }]);
  });

  it("cannot change or delete another organization's rows", async () => {
    await set("app.organization_id", b.organizationId);
    const update = await db.query(
      "UPDATE core.memberships SET revoked_at = now() WHERE organization_id = $1",
      [a.organizationId],
    );
    const remove = await db.query("DELETE FROM core.api_tokens WHERE organization_id = $1", [
      a.organizationId,
    ]);
    expect([update.rowCount, remove.rowCount]).toEqual([0, 0]);
  });

  it("refuses to insert into another organization", async () => {
    await set("app.organization_id", b.organizationId);
    await expect(
      db.query(
        `INSERT INTO core.memberships (id, organization_id, user_id, display_name, role)
         SELECT gen_random_uuid(), $1, id, 'x', 'admin' FROM core.users LIMIT 1`,
        [a.organizationId],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("stores a token only as its hash, readable only by presenting it", async () => {
    const hash = createHash("sha256").update(a.token).digest("hex");
    await set("app.token_hash", hash);
    const found = await rows("SELECT * FROM core.api_tokens");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ token_hash: hash, organization_id: a.organizationId });
    expect(Object.values(found[0])).not.toContain(a.token);
    // Presenting a token opens that one row and nothing else.
    expect(await rows("SELECT * FROM core.memberships")).toEqual([]);
  });

  it("connects as a role that cannot step around the rules", async () => {
    expect(
      await rows("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user"),
    ).toEqual([{ rolsuper: false, rolbypassrls: false }]);
    expect(await rows("SELECT 1 FROM pg_tables WHERE tableowner = current_user")).toEqual([]);
    expect(
      await rows(
        `SELECT relname FROM pg_class
         WHERE relnamespace = 'core'::regnamespace AND relkind = 'r'
           AND relrowsecurity AND relforcerowsecurity
         ORDER BY relname`,
      ),
    ).toEqual([...TABLES].sort().map((relname) => ({ relname })));
  });

  it.each([
    ["UPDATE core.users SET email = email", /permission denied/],
    ["DELETE FROM core.organizations", /permission denied/],
    ["UPDATE core.memberships SET user_id = user_id", /permission denied/],
    ["SELECT * FROM public._prisma_migrations", /permission denied/],
    ["ALTER TABLE core.memberships DISABLE ROW LEVEL SECURITY", /must be owner/],
  ])("may not run: %s", async (sql, reason) => {
    await expect(db.query(sql)).rejects.toThrow(reason);
  });
});
