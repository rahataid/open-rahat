// The migration step holds the database owner's password, so it reads a file and loads no plugin code.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { definePlugin } from "@openrahat/plugin-sdk";
import { describePlugins } from "../src/plugins/manifest";
import { runPluginMigrations } from "../src/plugins/migrate";

class DemoModule {}
const demo = definePlugin({
  id: "demo",
  version: "0.1.0",
  compatibility: "^0.1.0",
  permissions: { "demo.read": ["admin"] },
  module: DemoModule,
  migrations: "/plugins/demo/migrations",
});

const file = (content: string) => {
  const path = join(mkdtempSync(join(tmpdir(), "manifest-")), "plugins.json");
  writeFileSync(path, content);
  return path;
};

describe("plugin manifest", () => {
  it("lists only each plugin's id and migrations folder", () => {
    expect(JSON.parse(describePlugins([demo]))).toEqual([
      { id: "demo", migrations: "/plugins/demo/migrations" },
    ]);
  });

  it("refuses a bad plugin list when it is written", () => {
    expect(() => describePlugins([demo, demo])).toThrow(/same id/);
  });

  it.each([
    ["not JSON", "nope"],
    ["not a list", "{}"],
    ["an entry with code or extra fields", '[{"id":"demo","migrations":"m","module":"x"}]'],
    ["an entry without a folder", '[{"id":"demo"}]'],
  ])("refuses a manifest that is %s, before it connects", async (_, content) => {
    await expect(runPluginMigrations(file(content))).rejects.toThrow(/manifest/i);
  });

  it("refuses a missing manifest", async () => {
    await expect(runPluginMigrations("/nonexistent/plugins.json")).rejects.toThrow(/manifest/i);
  });
});
