// The import rules that keep core, plugins and the SDK apart, checked with the real lint config.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../../..");

/** The rules broken by `code` if it were the content of `filePath`. */
function lint(filePath: string, code: string): string[] {
  // Type-aware parsing reads the file from disk instead of the given code, so it is off here.
  const script = `
    const { ESLint } = require("eslint");
    const { configs } = require("typescript-eslint");
    const [code, filePath] = process.argv.slice(1);
    new ESLint({ overrideConfig: configs.disableTypeChecked })
      .lintText(code, { filePath })
      .then(([result]) => console.log(JSON.stringify(result.messages.map((m) => m.ruleId))));
  `;
  const output = execFileSync(process.execPath, ["-e", script, code, filePath], {
    cwd: root,
    encoding: "utf8",
  });
  return JSON.parse(output) as string[];
}

const importing = (name: string) => `import * as it from "${name}";\nexport { it };\n`;

describe("import boundaries", () => {
  it.each([
    ["packages/plugin-notes/src/index.ts", "pg"],
    ["packages/plugin-notes/src/index.ts", "zod"],
    ["packages/plugin-notes/src/index.ts", "@openrahat/core"],
    ["packages/plugin-notes/src/index.ts", "../../core/dist/index"],
    ["packages/core/src/index.ts", "pg"],
    ["packages/core/src/index.ts", "@openrahat/plugin-notes"],
    ["packages/plugin-notes/src/index.ts", "./../../core/dist/index"],
    ["packages/core/src/index.ts", "../../plugin-notes/dist/index"],
  ])("lint refuses %s importing %s", (file, name) => {
    expect(lint(file, importing(name))).toContain("no-restricted-imports");
  });

  it.each([
    ["packages/plugin-notes/src/index.ts", "@openrahat/plugin-sdk"],
    ["packages/plugin-notes/src/index.ts", "./notes.service"],
    ["packages/core/src/index.ts", "@openrahat/plugin-sdk"],
  ])("lint allows %s importing %s", (file, name) => {
    expect(lint(file, importing(name))).toEqual([]);
  });

  it.each([
    ["packages/plugin-notes/src/index.ts", "pg"],
    ["packages/core/src/index.ts", "pg"],
  ])("lint refuses %s importing %s at run time", (file, name) => {
    expect(lint(file, `export const load = () => import("${name}");\n`)).toContain(
      "no-restricted-syntax",
    );
  });

  it("a plugin depends on the SDK alone", () => {
    const manifest = JSON.parse(
      readFileSync(resolve(root, "packages/plugin-notes/package.json"), "utf8"),
    ) as { dependencies: object };
    expect(Object.keys(manifest.dependencies)).toEqual(["@openrahat/plugin-sdk"]);
  });
});
