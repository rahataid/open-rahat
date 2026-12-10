# P0-03 task and evidence: scaffold workspace

- Status: **ACCEPTED** (developer chat reply "Yes, accept P0-03", 2026-12-08)
- Authorization: developer chat reply "Yes, scaffold P0-03", 2026-12-08, against [the request](P0-03-dependencies.md).
- Branch: `main`, no commits, no remote.
- Environment: macOS, Node **24.15.0** (pin 24.23.0 NOT installed), pnpm 11.29.0.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` in a source-only copy | exit 0 |
| `pnpm lint`, `typecheck`, `test:unit`, `build`, `format:check` (project and copy) | exit 0 |
| Unit and boundary tests | 25 passed: contracts 4, API 3, boundaries 18; none skipped |
| Removing each boundary rule in a copy | boundary suite fails every time |
| Forbidden relative import added to `apps/web`, then removed | `pnpm lint` exit 1 |
| Compiled API, `GET /v1/health`, listening on 127.0.0.1 | 200 with the contracted body |
| Web shell in the built-in browser, 1280 and 375 wide (dark) | renders; no console errors, no horizontal overflow; one `h1`, one `main`, `lang=en` |
| `pnpm audit --prod` / all | none / 5 moderate, 1 low (dev tools, as accepted in the request) |
| `sharp` installed | no |

Screenshots and logs: `.artifacts/verification/P0-03/` (local, ignored by git). Screenshots were taken before the QA fixes, which did not change the page.

## Found and fixed while building
- Jest could not load NestJS 12 without `node --experimental-vm-modules`; flag added (noted in ADR-002).
- Boundary lint silently ignored undeclared and some declared imports; apps were not marked as applications.

## Independent QA (`rahat-qa`)
Reported: starter check broken by `node_modules`; gaps in the boundary rules; one untested rule; stale records; `next dev` writing `apps/web/AGENTS.md`; minor compiler and lint settings. All fixed and rechecked by the lead; **the fixes were not re-reviewed**.

`scripts/check-starter.py` was changed to skip installed and generated folders.

## Outside the listed scope
- `.claude/launch.json`, so the built-in browser can start the servers.
- `apps/api/src/configure-app.ts`, removing the `X-Powered-By` header.
- README development section.

## Remaining gaps
- Boundary lint depends on the Nx project graph: run it through `pnpm lint`.
- Integration, contract, security, browser (Playwright) and accessibility suites: **NOT IMPLEMENTED** (P0-04).
- CI workflow written, never run (no remote). Linux and Node 24.23.0 NOT RUN.
- Developer feedback IDs: none.

## Runner
`python3 scripts/verify.py --task P0-03`: **BLOCKED**, as ADR-014 expects: `test:integration`, `test:contract` and `test:security` do not exist yet. `lint`, `typecheck`, `test:unit` and `build` exit 0. Source stable during the run; fingerprint `726ef86d385f8ad29750cc948956d4c43f39b1fff2a0024351ace8ee73e57aed` (taken before this section was added).
