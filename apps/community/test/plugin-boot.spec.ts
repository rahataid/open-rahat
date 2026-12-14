// Starts the built engine with plugin lists an application must never run with.
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import request from "supertest";
import { bearer, createOrganization } from "./helpers";

const app = resolve(__dirname, "..");

/** `plugins` is JavaScript that builds the list from `notes` and the SDK. */
function boot(plugins: string) {
  const script = `
    const { createApp } = require("@openrahat/core");
    const sdk = require("@openrahat/plugin-sdk");
    const notes = require("@openrahat/plugin-notes").default;
    createApp({ title: "boot", plugins: (() => { ${plugins} })() })
      .then(async (app) => {
        await app.listen(0);
        console.log("PORT=" + app.getHttpServer().address().port);
      })
      .catch((error) => { console.error(error.message); process.exit(1); });
  `;
  const child = spawn(process.execPath, ["-e", script], {
    cwd: app,
    env: { ...process.env, NO_COLOR: "1" },
    timeout: 20_000,
  });
  let log = "";
  const exited = new Promise<number | null>((done) => child.on("close", done));
  const listening = new Promise<string>((done, fail) => {
    const read = (chunk: Buffer) => {
      log += chunk.toString();
      const port = /PORT=(\d+)/.exec(log)?.[1];
      if (port) done(`http://127.0.0.1:${port}`);
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    void exited.then(() => fail(new Error(log)));
  });
  return { child, exited, listening, log: () => log };
}

describe("plugin boot checks", () => {
  it.each([
    ["two plugins share an id", "return [notes, notes];", /same id/],
    [
      "the SDK range excludes this SDK",
      'return [{ ...notes, compatibility: "^9.0.0" }];',
      /"notes" was refused: it needs SDK \^9\.0\.0/,
    ],
    [
      "a plugin claims a permission that is not its own",
      'return [{ ...notes, permissions: { "members.manage": ["member"] } }];',
      /must start with "notes\."/,
    ],
    ["an id is reserved by the database naming", 'return [{ ...notes, id: "no-tes" }];', /lower-case/],
  ])("stops with a named error when %s", async (_, plugins, reason) => {
    const started = boot(plugins);
    await expect(started.listening).rejects.toThrow(reason);
    await expect(started.exited).resolves.toBe(1);
  });

  it("stops when a migration is pending", async () => {
    const migrations = mkdtempSync(join(tmpdir(), "migrations-"));
    cpSync(resolve(app, "../../packages/plugin-notes/migrations"), migrations, { recursive: true });
    writeFileSync(join(migrations, "002_later.sql"), "SELECT 1;");
    const started = boot(`return [{ ...notes, migrations: ${JSON.stringify(migrations)} }];`);
    await expect(started.listening).rejects.toThrow(
      /Database connection failed \(.+ as plugin_notes\): pending migration 002_later\.sql/,
    );
    await expect(started.exited).resolves.toBe(1);
  });

  it("serves no plugin route that asks for no permission", async () => {
    const started = boot(`
      class Open { get() { return {}; } }
      sdk.Controller()(Open);
      sdk.Get("open")(Open.prototype, "get", Object.getOwnPropertyDescriptor(Open.prototype, "get"));
      class Outer {}
      sdk.Module({ controllers: [Open] })(Outer);
      return [{ ...notes, module: Outer }];
    `);
    try {
      const url = await started.listening;
      const { token } = await createOrganization();
      await request(url).put("/activations/notes").set(bearer(token)).expect(204);
      await request(url).get("/plugins/notes/open").set(bearer(token)).expect(403);
    } finally {
      started.child.kill();
    }
  });

  it("does not serve a controller from a module the plugin's module imports", async () => {
    // It would be mounted outside /plugins/notes, where no activation check could apply.
    const started = boot(`
      class Nested { get() { return {}; } }
      sdk.Controller("nested-probe")(Nested);
      sdk.Get()(Nested.prototype, "get", Object.getOwnPropertyDescriptor(Nested.prototype, "get"));
      class Inner {}
      sdk.Module({ controllers: [Nested] })(Inner);
      class Outer {}
      sdk.Module({ imports: [Inner] })(Outer);
      return [{ ...notes, module: Outer }];
    `);
    try {
      const url = await started.listening;
      const { token } = await createOrganization();
      await request(url).get("/me").set(bearer(token)).expect(200);
      await request(url).get("/nested-probe").set(bearer(token)).expect(404);
      expect(started.log()).toContain("nested-probe");
      expect(started.log()).toMatch(/Database connected \(.+ as plugin_notes\)/);
    } finally {
      started.child.kill();
    }
  });
});
