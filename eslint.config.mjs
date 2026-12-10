import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import nxPlugin from '@nx/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist/**',
    '**/.next/**',
    '**/next-env.d.ts',
    '.nx/**',
    'packages/database/src/generated/**',
  ]),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    languageOptions: { globals: globals.node },
    plugins: { '@nx': nxPlugin },
    rules: {
      // Dependency direction (ADR-001). Needs the Nx project graph: run through `pnpm lint`.
      '@nx/enforce-module-boundaries': [
        'error',
        {
          allow: [],
          depConstraints: [
            { sourceTag: 'type:contracts', onlyDependOnLibsWithTags: ['type:contracts'] },
            { sourceTag: 'scope:core', notDependOnLibsWithTags: ['scope:plugin'] },
            // An allow-list, so untagged and cloud projects are both rejected.
            { sourceTag: 'scope:engine', onlyDependOnLibsWithTags: ['scope:engine'] },
            { sourceTag: 'type:app', onlyDependOnLibsWithTags: ['*'] },
          ],
        },
      ],
      // The cloud control plane lives in another repository (ADR-001), so ban it by name.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(@rahat/cloud|@rahat-cloud/|rahat-cloud)',
              message: 'The public engine must not depend on Rahat Cloud (ADR-001).',
            },
          ],
        },
      ],
    },
  },
  {
    // NestJS modules are empty decorated classes.
    files: ['apps/api/**/*.ts'],
    rules: { '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }] },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['**/*.test.cjs'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { '@next/next': nextPlugin, 'react-hooks': reactHooks },
    settings: { next: { rootDir: 'apps/web' } },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      ...reactHooks.configs.recommended.rules,
      // Pages Router rule; this app uses the App Router.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
);
