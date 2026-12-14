// The example plugin's isolation as the database enforces it: SQL as its role, no application code.
import { Client, escapeLiteral } from "pg";
import request from "supertest";
import { pluginPassword } from "../../../packages/plugin-database/src/names";
import { api, bearer, createOrganization } from "./helpers";

describe("plugin database isolation", () => {
  const connect = (user: string, password: string) =>
    new Client({ host: process.env.DB_HOST, database: process.env.DB_NAME, user, password });
  let db: Client;
  let a: Awaited<ReturnType<typeof createOrganization>>;
  let b: Awaited<ReturnType<typeof createOrganization>>;

  beforeAll(async () => {
    [a, b] = await Promise.all([createOrganization(), createOrganization()]);
    for (const { token } of [a, b]) {
      await request(api).put("/activations/notes").set(bearer(token)).expect(204);
      await request(api).post("/plugins/notes").set(bearer(token)).send({ text: "x" }).expect(201);
    }
    db = connect("plugin_notes", pluginPassword(process.env.PLUGIN_DB_SECRET ?? "", "notes"));
    await db.connect();
  });
  afterAll(() => db.end());

  beforeEach(() => db.query("BEGIN"));
  afterEach(() => db.query("ROLLBACK"));

  const use = (organizationId: string) =>
    db.query(`SET LOCAL app.organization_id = ${escapeLiteral(organizationId)}`);
  const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;

  it("shows nothing without an organization", async () => {
    await expect(rows("SELECT * FROM notes")).resolves.toEqual([]);
  });

  it("shows only the organization in context, even with no filter", async () => {
    await use(b.organizationId);
    await expect(rows("SELECT DISTINCT organization_id FROM notes")).resolves.toEqual([
      { organization_id: b.organizationId },
    ]);
    const changed = await db.query("UPDATE notes SET text = 'y' WHERE organization_id = $1", [
      a.organizationId,
    ]);
    expect(changed.rowCount).toBe(0);
    await expect(
      db.query(
        "INSERT INTO notes (organization_id, membership_id, text) VALUES ($1, gen_random_uuid(), 'x')",
        [a.organizationId],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it.each([
    ["SELECT * FROM core.organizations", /permission denied/],
    ["SELECT * FROM core.api_tokens", /permission denied/],
    ["SELECT * FROM public._prisma_migrations", /permission denied/],
    ["DELETE FROM _migrations", /permission denied/],
    ["CREATE TABLE mine (x int)", /permission denied/],
    ["CREATE TEMPORARY TABLE mine (x int)", /permission denied/],
    ["ALTER TABLE notes DISABLE ROW LEVEL SECURITY", /must be owner/],
    ["DROP TABLE notes", /must be owner/],
    ["SET ROLE openrahat_app", /permission denied/],
  ])("may not run: %s", async (sql, reason) => {
    await expect(db.query(sql)).rejects.toThrow(reason);
  });

  it.each([
    "SELECT set_config('app.organization_id', gen_random_uuid()::text, true)",
    "UPDATE pg_settings SET setting = 'x' WHERE name = 'search_path'",
  ])("cannot change settings from inside a query: %s", async (sql) => {
    await expect(db.query(sql)).rejects.toThrow(/permission denied for function set_config/);
  });

  it("is not superuser and cannot bypass row-level security", async () => {
    await expect(
      rows("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user"),
    ).resolves.toEqual([{ rolsuper: false, rolbypassrls: false }]);
  });

  it("is closed to the application's own role", async () => {
    const app = connect("openrahat_app", process.env.APP_DB_PASSWORD ?? "");
    await app.connect();
    await expect(app.query("SELECT * FROM plugin_notes.notes")).rejects.toThrow(
      /permission denied/,
    );
    await app.end();
  });
});
