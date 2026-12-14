import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  // `.claude/worktrees/` holds other sessions' checkouts, not this one's code.
  globalIgnores(["**/dist/", "**/generated/", ".artifacts/", ".claude/worktrees/"]),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  // Type-aware rules catch inferred `any` as well as written `any`.
  {
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.test.json", "./apps/*/tsconfig.json", "./packages/*/tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  { files: ["**/*.{js,mjs}"], extends: [tseslint.configs.disableTypeChecked] },
  // Examples are projects of their own, not installed here: no type information, and `tsc` checks
  // their types in the image.
  { files: ["examples/**/*.ts"], extends: [tseslint.configs.disableTypeChecked] },
  // Core keeps one data path and one validation library (ADR-002, ADR-005).
  {
    files: ["packages/core/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["pg", "kysely", "class-validator", "class-transformer"].map((name) => ({
            name,
            message: "Core uses Prisma for data and Zod for validation.",
          })),
          patterns: [
            {
              regex: "^(@openrahat|\\..*)/plugin-(?!sdk($|/)|database($|/))",
              message: "Core imports no plugin; an application lists them.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name=/^\\$(queryRawUnsafe|executeRawUnsafe)$/]",
          message: "Unsafe raw queries are not allowed.",
        },
        // The import rules above do not see `import()`.
        { selector: "ImportExpression", message: "Import statically, so the rules can see it." },
      ],
    },
  },
  // A plugin sees the platform only through the SDK.
  {
    files: ["packages/plugin-*/src/**/*.ts", "examples/plugin-*/src/**/*.ts"],
    ignores: ["packages/plugin-sdk/**", "packages/plugin-database/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!@openrahat/plugin-sdk$|\\.\\.?/(?!.*\\.\\.(/|$)))",
              message: "A plugin imports only @openrahat/plugin-sdk and its own files.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression", message: "A plugin imports statically." },
      ],
    },
  },
  // Schema files stay free of frameworks, so they can be shared later.
  {
    files: ["packages/core/src/**/*.schemas.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!zod$|\\.{1,2}/.*\\.schemas$)",
              message: "Schema files import only zod and other schema files.",
            },
          ],
        },
      ],
    },
  },
);
