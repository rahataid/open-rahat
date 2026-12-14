// The app says in its log whether it reached each service it needs (ADR-007). Runs the built app.
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const main = resolve(__dirname, "../dist/main.js");

/** Starts the app, then stops it once `until` is logged; otherwise waits for it to exit. */
function start(env: Record<string, string>, until?: string) {
  return new Promise<{ log: string; code: number | null }>((done) => {
    const app = spawn(process.execPath, [main], {
      env: { ...process.env, PORT: "0", NO_COLOR: "1", ...env },
      timeout: 20_000,
    });
    let log = "";
    const read = (chunk: Buffer) => {
      log += chunk.toString();
      if (until && log.includes(until)) app.kill();
    };
    app.stdout.on("data", read);
    app.stderr.on("data", read);
    app.on("close", (code) => done({ log, code }));
  });
}

describe("startup log", () => {
  const where = `${process.env.DB_HOST}:5432/${process.env.DB_NAME} as openrahat_app`;

  it("says the database is connected", async () => {
    const { log } = await start({}, "successfully started");
    expect(log).toContain(`Database connected (${where})`);
  });

  it.each([
    ["the password is wrong", { APP_DB_PASSWORD: "not-the-password" }],
    ["the server cannot be found", { DB_HOST: "nowhere.invalid" }],
  ])("says the connection failed and stops when %s", async (_, env) => {
    const { log, code } = await start(env);
    // One line holding the address and the cause.
    expect(log).toMatch(/Database connection failed \(.+\): (?!Invalid).+/);
    expect(log).not.toContain("successfully started");
    expect(log).not.toContain("not-the-password");
    expect(code).toBe(1);
  });
});
