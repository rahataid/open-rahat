# ADR-002: Workspace and version baseline

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
The scaffold (P0-03) needs one pinned, mutually compatible stack.

## Considered options
- Task runner: **Nx** (blueprint, existing Rahat core, tag-based boundary rules) or Turborepo (`rahat-v2`, now superseded).
- NestJS: **12 with CommonJS apps and Jest**; 11 (CommonJS, no stated end of support); 12 with ESM apps and Vitest (the NestJS default for ESM, but departs from the Jest default).

## Decision
pnpm workspace with Nx, one lockfile, and these exact versions:

| Component | Pin | Why this and not newer |
|---|---|---|
| Node.js | 24.23.0 (LTS, supported to 2028-04-30) | Prisma 7 documents Node 24, not 26 |
| pnpm | 11.29.0 | 12.x is current, but Nx support for it is not documented |
| Nx, `@nx/*` | 24.1.0 | 24.1.1 was 5 days old |
| TypeScript | 6.0.3 | 7.0 is outside the declared ranges of Nx, typescript-eslint and ts-jest |
| NestJS (`core`, `common`) | 12.6.3 | |
| NestJS CLI | 12.0.15 | |
| React, React DOM | 19.3.1 | |
| Next.js | 16.4.6 | 16.5.1 was 1 day old |
| PostgreSQL | 18.7 | 19.0 was 19 days old and is not on Prisma 7's list |
| Prisma (`prisma`, client, `adapter-pg`) | 7.10.1 | 8 is a release candidate, yet npm tags it `latest` for `prisma` |
| Jest, ts-jest | 30.5.2, 29.4.15 | |
| Playwright, `@axe-core/playwright` | 1.65.2, 4.14.1 | |
| Testcontainers (incl. PostgreSQL) | 12.2.2 | |
| ESLint, typescript-eslint, Prettier | 10.16.0, 8.74.0, 3.10.1 | ESLint 9 is no longer supported |
| Zod (runtime contract schemas) | 4.6.7 | |

Rules: exact versions held in the pnpm workspace catalog; new releases wait 7 days unless they fix a security issue; dependency build scripts run only from an explicit allowlist; any further package goes in the P0-03 dependency list for approval before install.

## Rationale
Newest release in a supported line that has had at least 7 days in the registry and fits the others' declared ranges.

## Evidence and limits
- Versions, release dates, engine and peer ranges: public npm registry, nodejs.org and postgresql.org, read 2026-12-08.
- No advisory was reported by npm for the pinned direct dependencies. Transitive dependencies were not checked.
- Documentation read through a fetch agent: [NestJS migration guide](https://docs.nestjs.com/migration-guide), [Jest ESM](https://jestjs.io/docs/ecmascript-modules), [Prisma requirements](https://www.prisma.io/docs/orm/reference/system-requirements), [Next.js installation](https://nextjs.org/docs/app/getting-started/installation).
- No official Nx 24 compatibility matrix was found for Node, pnpm, Jest, ESLint or NestJS.
- **Nothing has been installed. Compatibility is declared, not proven, until P0-03.**

## Consequences
- NestJS 12 ships ESM only. Jest loads it from CommonJS only on Node 24.9 or later, and Jest's ESM support is still experimental.
- Developer machines need Node 24.23.0. This workspace has 24.15.0, and Node 24 has had security releases since.

## Affected boundaries
All packages and CI.

## Security and privacy risks
New majors (Nx 24, NestJS 12) may carry undiscovered defects.

## Migration and rollback
If NestJS 12 fails under Jest or Nx in P0-03, stop and bring the choice between NestJS 11 and Vitest to the developer. Cheap to change before application code exists.

## Acceptance tests
P0-03: frozen install, lint, typecheck, unit and build exit 0, including a Jest test that boots a NestJS module, and a minimal CI file exists (ADR-014).

## Implementation note (P0-03, 2026-12-08)
Jest loads NestJS 12 only with `node --experimental-vm-modules`, set in `apps/api`. The compiled API runs without the flag. The decision above is unchanged.
