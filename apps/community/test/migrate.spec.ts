// The migration step holds the database owner's password, so it must never load plugin code.
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const app = resolve(__dirname, "..");

/** Starts the built migration step, and says which modules it asked for before it stopped. */
async function modulesLoadedByMigrate() {
  const script = `
    const Module = require("node:module");
    const requested = [];
    const load = Module._load;
    Module._load = function (request, ...rest) { requested.push(request); return load.call(this, request, ...rest); };
    process.on("exit", () => console.log("REQUESTED=" + JSON.stringify(requested)));
    require("./dist/migrate.js");
  `;
  // No manifest is built here, so the step stops on that. It must not have reached for plugins first.
  const { stdout } = await run(process.execPath, ["-e", script], {
    cwd: app,
    env: { ...process.env, NO_COLOR: "1" },
  }).catch((error: { stdout: string }) => error);
  return JSON.parse(/REQUESTED=(.*)/.exec(stdout)?.[1] ?? "null") as string[];
}

describe("the migration step", () => {
  it("loads the engine but no plugin and not the distribution's plugin list", async () => {
    const requested = await modulesLoadedByMigrate();
    expect(requested).toContain("@openrahat/core");
    expect(requested.filter((name) => /plugin-notes|plugins$/.test(name))).toEqual([]);
  });
});
