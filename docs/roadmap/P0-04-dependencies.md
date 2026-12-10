# P0-04 local infrastructure and test harness: request

- Status: **approved** (chat reply "Yes, run P0-04", 2026-12-08). Results and changes from this request: [evidence](P0-04-evidence.md). The text below is the request as approved.
- Date: 2026-12-08

## What P0-04 creates
- `deployments/compose/`: PostgreSQL on `127.0.0.1:5433`. The password is generated into an untracked `.env`. Stopping keeps the data volume.
- `packages/database`: Prisma schema, first migration, synthetic seed. The migration holds one non-tenant system table; tenant tables arrive in P1-01 (ADR-003).
- `GET /v1/ready`: 200 when the database answers, 503 when not, with no further detail.
- An environment guard: migrate and seed refuse anything that is not a local `_dev` or `_test` database, or when `NODE_ENV=production`.
- Commands: `infra:up`, `infra:down`, `db:migrate`, `db:seed`, `test:integration`, `test:contract`, `test:security`, `test:e2e`, `test:a11y`.
- CI file extended to run them. Actions pinned by SHA. Not pushed.

| Suite | Contents at this stage |
|---|---|
| integration | fresh database in a container: migrate, seed twice, ready 200 and 503 |
| contract | health and ready responses against the schemas in `packages/contracts` |
| security | secret scan, environment guard, loopback binding, no detail leaked by errors. **No authorization or tenant tests yet**: there is nothing to authorize until P1-01 |
| e2e, a11y | Playwright on the web shell, desktop and mobile; axe scan |

## New dependencies
| Packages | Licence | Purpose |
|---|---|---|
| `@prisma/client`, `@prisma/adapter-pg` 7.10.1, `pg` 8.23.1 | Apache-2.0, MIT | database access (ships) |
| `prisma` 7.10.1, `@types/pg` 8.23.1 | Apache-2.0, MIT | migrations, types (dev) |
| `testcontainers`, `@testcontainers/postgresql` 12.2.2 | MIT | disposable test database (dev) |
| `@playwright/test` 1.65.2, `@axe-core/playwright` 4.14.1 | Apache-2.0, MPL-2.0 | browser and accessibility tests (dev) |
| `secretlint` 14.1.0 | MIT | secret scan; recommended rules are built in (dev) |

244 further packages come with these.

## Downloads
| What | From | Size |
|---|---|---|
| `postgres:18.7` image, `sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328` | Docker Hub | 167 MB |
| `testcontainers/ryuk:0.14.0` image (test cleanup), `sha256:7c1a8a9a47c780ed0f983770a662f80deb115d95cce3e2daa3d12115b8cd28f0` | Docker Hub | 2 MB |
| Chromium 159 and headless shell (Playwright build 1255) | cdn.playwright.dev | 307 MB |
| Prisma schema engine | binaries.prisma.sh | 10 MB |
| npm packages | registry.npmjs.org | not measured |

Sizes are for this machine (arm64), compressed.

## Settings changes and risks
- **Build scripts:** allow only `@prisma/engines` (it fetches the schema engine). Keep `prisma`, `ssh2`, `cpu-features` and `protobufjs` blocked.
- **Override `effect` to 3.22.5.** Prisma 7.10.1 pins 3.20.0, which has a high-severity advisory (a slow-regex denial of service). It is used only by the Prisma CLI. The override resolves cleanly; if migrations fail with it, I remove it and report back.
- **Docker access:** the Testcontainers cleanup container gets the Docker socket, which gives it control of local Docker. It can be switched off, at the cost of leftover containers after a crash.
- **Telemetry:** switched off for Prisma and Next.js (`CHECKPOINT_DISABLE=1`, `NEXT_TELEMETRY_DISABLED=1`).
- **Licences to note, none shipped:** `axe-core` is MPL-2.0; the Prisma CLI bundles `elkjs` (EPL-2.0); `secretlint` uses a few Artistic-2.0 helpers.
- **Timing:** Playwright 1.65.2 turns 7 days old at 18:46 UTC on 2026-12-08. Its install waits until then.

## Trial resolution
Resolved with `--lockfile-only` in a temporary folder; nothing downloaded or run.

| Check | Result |
|---|---|
| Peer dependency issues | none |
| `pnpm audit --prod` | no known vulnerabilities |
| `pnpm audit` including dev tools, with the override | 5 moderate, 1 low: the `glob` and `minimatch` items accepted in P0-03, now also reached through `testcontainers` |

## Acceptance
`python3 scripts/verify.py --task P0-04 --profile ui` reports PASS with a stable fingerprint; desktop and mobile screenshots are inspected; independent QA and security review. That PASS also closes the Phase 0 gate, subject to your acceptance.

Node 24.23.0 is still not installed. Without it, the evidence again records 24.15.0.
