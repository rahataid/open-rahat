import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["**/dist/", "**/generated/", ".artifacts/"]),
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
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name=/^\\$(queryRawUnsafe|executeRawUnsafe)$/]",
          message: "Unsafe raw queries are not allowed.",
        },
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
