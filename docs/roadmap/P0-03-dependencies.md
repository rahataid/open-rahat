# P0-03 scaffold and dependency request

- Status: **approved** (chat reply "Yes, scaffold P0-03", 2026-12-08) and carried out. Results: [evidence](P0-03-evidence.md).
- Date: 2026-12-08
- Versions follow [ADR-002](../decisions/ADR-002-workspace-and-versions.md).

## What P0-03 creates
- Root: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `nx.json`, TypeScript, ESLint, Prettier and Jest config, `.node-version`.
- `apps/api`: NestJS with a health endpoint. `apps/web`: empty Next.js shell. `packages/contracts`: the health response schema.
- A boundary rule, with a test showing that a forbidden import fails lint.
- `.github/workflows/ci.yml`: frozen install, lint, typecheck, unit, build. Actions pinned to commit SHAs. Not pushed.

Files are written by hand; no generator runs. Packages are private and `UNLICENSED` (ADR-007).

## Direct dependencies
| Where | Packages | Licence | Purpose |
|---|---|---|---|
| root, dev | `nx`, `@nx/eslint-plugin` 24.1.0 | MIT | task runner, boundary rules |
| root, dev | `typescript` 6.0.3 | Apache-2.0 | compile, typecheck |
| root, dev | `eslint` 10.16.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.74.0, `globals` 17.14.0, `prettier` 3.10.1 | MIT | lint, format |
| root, dev | `@next/eslint-plugin-next` 16.4.6, `eslint-plugin-react-hooks` 7.1.1 | MIT | web lint |
| root, dev | `jest` 30.5.2, `ts-jest` 29.4.15, `@types/jest` 30.0.0, `@types/node` 24.19.4 | MIT | unit tests, types |
| `apps/api` | `@nestjs/common`, `core`, `platform-express` 12.6.3, `reflect-metadata` 0.2.2, `rxjs` 7.8.2 | MIT, Apache-2.0 | API |
| `apps/api`, dev | `@nestjs/testing` 12.6.3 | MIT | module tests |
| `apps/web` | `next` 16.4.6, `react`, `react-dom` 19.3.1 | MIT | web shell |
| `apps/web`, dev | `@types/react` 19.3.3, `@types/react-dom` 19.3.0 | MIT | types |
| `packages/contracts` | `zod` 4.6.7 | MIT | runtime schemas |

Deliberately left out: Prisma, Playwright, axe and Testcontainers (P0-04); NestJS CLI and the Nx framework plugins (not needed while `tsc` and `next build` do the building).

## Install settings
- `minimumReleaseAge: 10080` (7 days).
- `ignoredOptionalDependencies: [sharp]`: removes the LGPL image libraries Next.js would otherwise pull in. Next image optimization stays off until that licence is reviewed.
- **No dependency build scripts run.** Only `nx` (postinstall) and `@parcel/watcher` (install) declare one; both are set to blocked. If the scaffold fails without them, ask first.

## Trial resolution
A lockfile was resolved in a temporary folder with `--lockfile-only` (no package downloaded, no script run), using pnpm 11.23.0, not the pinned 11.29.0.

| Check | Result |
|---|---|
| Packages in the lockfile (all platforms) | 727 |
| Peer dependency issues | none |
| `pnpm audit --prod` | no known vulnerabilities |
| `pnpm audit` including dev tools | 5 moderate, 1 low: `glob` and `minimatch` under `jest`, `ts-jest` and `nx` |
| Licences | permissive only (mostly MIT, ISC, Apache-2.0, BSD); `caniuse-lite` data is CC-BY-4.0; no GPL, LGPL or MPL |

The dev-tool advisories run only on developer machines and CI, on our own file patterns. Proposed: accept them for now, do not force overrides into Jest, recheck on each upgrade.

## Before install (developer machine)
Node 24.15.0 is installed; the pin is 24.23.0, which includes later security fixes.

```bash
nvm install 24.23.0
```

```bash
corepack enable pnpm
```

## Checks and acceptance
`pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (including a Jest test that boots a NestJS module) and `pnpm build` exit 0; the forbidden import fails lint.

**Bootstrap exception:** the web shell is visible UI, but Playwright arrives in P0-04. In P0-03 it is checked by opening it in a real browser at desktop and mobile sizes with screenshots, and its browser tests are recorded as NOT IMPLEMENTED. `scripts/verify.py` cannot pass until P0-04 (ADR-014).

If NestJS 12 does not work under Jest, work stops and the choice comes back to the developer.
