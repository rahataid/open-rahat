# P0-04 task and evidence: local infrastructure and test harness

- Status: **IN REVIEW, not complete.** The browser and accessibility suites are not implemented yet, so the acceptance gate (`--profile ui`) has not been run.
- Authorization: developer chat reply "Yes, run P0-04", 2026-12-08, against [the request](P0-04-dependencies.md).
- Branch: `main`, no commits, no remote.
- Environment: macOS arm64, Node **24.15.0** (pin 24.23.0 NOT installed), pnpm 11.29.0, Docker.

## Delivered
Local PostgreSQL in `deployments/compose/` on 127.0.0.1:5433; `packages/database` (one system table, first migration, synthetic seed, database safeguard); `GET /v1/ready`; integration, contract and security suites in `tests/`; CI workflow running the `base` profile.

## Checks on the final code
`python3 scripts/verify.py --task P0-04` (base profile): **PASS**, source stable, fingerprint `9b66086dc6cc59b4eb95a6a74087b72eeeb6a2384c7d8a19f9daef108fd34b76` (taken before the records were last updated). Report: `.artifacts/verification/P0-04/20261208T112113126271Z/report.json` (local, ignored by git).

| Check | Result |
|---|---|
| lint, typecheck, build, `format:check` | exit 0 |
| unit and boundary | 61 passed (database 29, contracts 8, API 5, boundaries 19) |
| integration | 6 passed |
| contract | 5 passed |
| security | 27 passed |
| `check-starter.py` | exit 0 (not an application test) |
| `infra:up`, `db:migrate`, `db:seed` twice, compiled API `/v1/ready` | 200 (run before the review fixes) |
| `infra:down` then `infra:up` | seeded rows still there |
| `pnpm audit --prod` / all | none / 5 moderate, 1 low (dev tools, as listed in the request) |

## Added on request: run the application with Docker Compose
Developer chat reply "Yes, add it", 2026-12-08, to a proposal naming the `node:24.23.0-trixie-slim` download.

`deployments/compose/Dockerfile`, `.dockerignore` (allow-list), and `migrate`, `api` and `web` services under the `app` profile; `pnpm app:up`. Containers run Node 24.23.0 as a non-root user; ports are published on 127.0.0.1 only. `migrate` shares the database's network, so the database safeguard is unchanged. `package.json` "files" lists keep each image to what it runs.

| Check (manual, macOS arm64) | Result |
|---|---|
| Stack from an empty in-memory database | migration and seed applied; `/v1/ready` 200; web 200 |
| `pnpm app:up` on the existing volume | healthy; `/v1/ready` 200; web 200 |
| Web page served from the container, built-in browser | renders; no console errors |
| `.env`, `.pem`, `.key` files in the three images | none |
| Image sizes (arm64) | api 496 MB, web 785 MB, migrate 797 MB |

Port 3000 was held by another project's container on this machine, so these runs used `WEB_PORT=3002`.

**Limits:** no automated test or CI step builds the images (the security suite only checks the files); amd64 NOT RUN; **not yet independently reviewed**.

Also fixed: the boundary test failed once macOS added `.DS_Store` files to `apps/` and `packages/`.

## NOT IMPLEMENTED
- `test:e2e`, `test:a11y`: Playwright 1.65.2 passes the 7-day release age at 18:46 UTC on 2026-12-08. No exception was made.
- `test:financial`, `test:agent`, `test:billing`: later phases (ADR-014).
- Authorization and tenant isolation tests: nothing to authorize until P1-01.

## Changes from the request
- **Testcontainers cleanup container switched off** (the request named this option). It is published on every network interface, takes commands without authentication and holds the Docker socket. A killed test run can leave a database container behind. Its image was downloaded and is now unused.
- The local environment file is `deployments/compose/.env`, not the repository root: Nx loads a root `.env` into every task, which broke the web build.
- CI also uses `actions/upload-artifact` (pinned by SHA) to keep the verification report, and runs checks through `scripts/verify.py`.

## Independent review
**Security (`rahat-security`):** nothing critical or high. 1 medium, 4 low, all fixed:
- test database had a default password and was reachable from the network;
- the safeguard accepted a URL with leading whitespace, which the driver reads differently;
- an empty `API_HOST` listened on every interface;
- direct Prisma commands (`migrate reset`, `db push`) skipped the safeguard;
- the exposure tests missed some port syntaxes and log details.

The cleanup container problem above was found by the lead while fixing these.

**QA (`rahat-qa`):** reran every gate in a clean copy, including the security fixes; mutations of the safeguard, readiness, bindings and schema all made tests fail. 2 medium, 2 low, all fixed:
- the secret scan missed ed25519 and secp256k1 keys, named hex keys and the database password;
- records were incomplete;
- per-package unit test counts were hidden in logs;
- the web app's loopback binding was untested.

**Not re-reviewed:** the security reviewer did not see the fixes; QA did not see the fixes to its own findings.

## Known limits
- The database safeguard judges the URL only. A localhost tunnel to a real database named `_dev` or `_test` would pass, as would `prisma --url` run outside `packages/database`.
- The secret scan cannot tell an unnamed 64-digit hex key from a hash.
- The web binding is checked from `package.json`, not by connecting.
- CI never run (no remote). Linux and Node 24.23.0 NOT RUN.
- Developer feedback IDs: none.
