import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['**/dist/', '.artifacts/']),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  // Type-aware rules catch inferred `any` as well as written `any`.
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.test.json', './apps/*/tsconfig.json', './packages/*/tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  { files: ['**/*.{js,mjs}'], extends: [tseslint.configs.disableTypeChecked] },
);
