# Current project status
- State: SCAFFOLD (health and readiness endpoints, local database, empty web shell; no features)
- Current phase: P0 — scaffold and test environment
- Current task: P0-04 IN REVIEW, not complete: browser and accessibility suites still to add (`docs/roadmap/P0-04-evidence.md`)
- Last developer approval: 2026-12-08, "Yes, run P0-04"
- Last verified commit/diff: none (local git repository, no commits, no remote)
- Passing application tests: unit and boundary 61, integration 6, contract 5, security 27, on Node 24.15.0 (pin is 24.23.0); e2e and a11y NOT IMPLEMENTED
- Active blockers: licence/IP, missing CVA/C2C/triggers repos, developer strategy §3/§13 TODO, named owners; production custody not approved
- Urgent, outside this project: internal findings need owner triage (see `docs/inventory/`, not for publication)
- Next action: after 18:46 UTC on 2026-12-08, add Playwright and axe suites and run `verify.py --task P0-04 --profile ui`; have the Docker files reviewed; developer installs Node 24.23.0; first commit not yet authorized; `rahat-v2` owner marks its plan superseded; name a legal reviewer (ADR-007)

## Session log
| Date | Task | Status | Evidence | Feedback / next |
|---|---|---|---|---|
| Initial | P0-01 | planned | starter docs only | developer approval pending |
| 2026-12-08 | /rahat-start | plan presented | `check-starter.py` exit 0; `verify.py --self-test` exit 0 (neither tests an application) | no actionable feedback (FB-001 is a placeholder); approval pending |
| 2026-12-08 | P0-01 | IN REVIEW | `docs/inventory/P0-01-evidence.md`; `check-starter.py` exit 0; neighbouring repos unchanged; no application tests exist | recommends greenfield here, borrowing from `rahat-v2`; decision pending |
| 2026-12-08 | Base decision | accepted | `docs/decisions/ADR-015-base-codebase.md` ("Build fresh") | P0-01 acceptance and P0-02 authorization pending |
| 2026-12-08 | P0-01 | accepted | developer reply "Yes, start P0-02" | none |
| 2026-12-08 | P0-02 | IN REVIEW | `docs/decisions/P0-02-evidence.md`; nothing installed; no application tests exist | developer decisions on ADRs pending |
| 2026-12-08 | P0-02 | accepted | developer reply "Approved and move on" | ADR-007 awaits legal; prepare P0-03 list |
| 2026-12-08 | P0-03 prep | dependency request written | `docs/roadmap/P0-03-dependencies.md`; trial lockfile only; `pnpm audit --prod` clean, dev tools 5 moderate / 1 low | scaffold and install approval pending |
| 2026-12-08 | P0-03 | IN REVIEW | `docs/roadmap/P0-03-evidence.md`; 25 tests pass on Node 24.15.0; `verify.py` BLOCKED as expected | developer acceptance pending |
| 2026-12-08 | P0-03 | accepted | developer reply "Yes, accept P0-03" | nothing committed; P0-04 needs approval |
| 2026-12-08 | P0-04 prep | request written | `docs/roadmap/P0-04-dependencies.md`; trial lockfile only | approval pending, including downloads |
| 2026-12-08 | P0-04 | IN REVIEW (partial) | `docs/roadmap/P0-04-evidence.md`; `verify.py --task P0-04` base PASS; QA and security findings fixed | `ui` profile not run: Playwright waits for the 7-day release age |
| 2026-12-08 | P0-04 addition | built, not yet reviewed | developer reply "Yes, add it"; `pnpm app:up` runs the whole application; base PASS | independent review of the Docker files pending |

Update after each bounded task; do not rewrite history or report tests not run.

## Workspace findings (2026-12-08, at /rahat-start; see docs/inventory/ for current detail)
- Tooling: Node 24.15.0, pnpm 11.23.0, Docker 29.10.1 (daemon up), Compose 5.8.1, Python 3.14.6, psql 17.5, gh 2.97.0.
- Blueprint plus the P0-03 scaffold. Local git repository initialised in P0-01. `docs/inventory/` is internal and must not reach a public remote.
- Existing Rahat checkouts sit beside this folder. Only git metadata, manifests, licence headers and READMEs were read; nothing was run or changed.

| Checkout | HEAD (date) | Local evidence |
|---|---|---|
| rahat-v2 | a97562c (2026-09-04) | pnpm + Turborepo plugin monorepo, NestJS 11, Vite web; 379 TS/TSX files, 2 Hello World test files (earlier count of 1 was wrong), backend mostly placeholder; MIT file with a template author's copyright; wants Node ^23.7, pnpm ^10 |
| rahat-platform | 0611bf88 (2026-11-06) | Nx 18, Prisma 5.20.0; MPL-2.0 |
| rahat-ui | ab13a442a (2026-10-29) | Next 14.1.3; LICENSE says LGPL, package.json says MIT |
| rahat-project-aa | bc70da61e (2024-04-30) | Prisma 5.10.2; package.json MIT, no LICENSE file |
| rahat-platform-nx | dd7c721 (2024-09-10) | LICENSE says LGPL, package.json says MIT |

- Conflict: DEVELOPER_STRATEGY §2 reports MPL-2.0 for core, UI, AA, C2C, CVA. The local UI and AA checkouts do not show that (they may be stale or on side branches). Needs legal/owner check before any code is copied.
- `rahat-v2` is not mentioned in the strategy, backlog or architecture docs.

## Phase 0 plan (P0-01 and P0-02 approved so far)
Greenfield, decided 2026-12-08 (ADR-015): built fresh here, with adapters to legacy systems.

| Task | Scope | Owned paths | Checks and acceptance evidence |
|---|---|---|---|
| P0-01 Inventory | Local `git init` (no commit, no remote). Read-only inventory of the repos above at pinned SHAs; `rahat-v2` gap review against the blueprint. No installs, no legacy code run. | `docs/inventory/`, `STATUS.md`, `DEVELOPER_FEEDBACK.md` | Each repo: SHA, versions, licence, data ownership, auth, finance/chain duties, test commands (marked NOT RUN). Base recommendation with reasons. |
| P0-02 ADRs + stack | ADR-001 to 007, 011, 014; defer 008, 009, 010, 012, 013 with reasons; versions checked against official sources. | `docs/decisions/` | ADR files with developer approval references; compatibility matrix. |
| P0-03 Scaffold | Workspace, `apps/api` health endpoint, `apps/web` empty shell, `packages/contracts`, strict TS, boundary lint, minimal CI file (not pushed). Dependency list approved before install. | `apps/`, `packages/`, root config | Frozen install, lint, typecheck, unit, build exit 0; a deliberate forbidden import fails lint. |
| P0-04 Local infra + tests | Compose PostgreSQL, migrate/seed with environment guard, synthetic seed, integration/contract/security suites, Playwright + a11y smoke, extend CI file (not pushed). | `deployments/`, `tests/`, `scripts/`, CI | `verify.py --task P0-04 --profile ui` PASS with stable fingerprint; desktop and mobile screenshots inspected; independent QA and security review. |

Non-goals: auth, tenancy features, plugins, finance, chain, AI, cloud, push, deploy, real data.

Trust boundaries carried into the design: core never imports optional plugins or cloud; finance enforces policy whoever calls it; signer is a separate process and credential scope; plugins and agents get scoped capabilities only; no beneficiary PII on chain, in fixtures, logs or prompts.

Safe local defaults (apply unless overridden): fake payment/model/billing providers, AI off, synthetic data, Jest + Playwright, at most two non-overlapping subagents, no commit/push/deploy without authorization.

Needs developer decision: licence/IP; custody and networks; tenancy; task runner (blueprint says Nx, `rahat-v2` uses Turborepo); coding strategy §13; named owners; agent budget.

Blueprint inconsistencies to fix:
- `verify.py` always requires integration, contract and security suites, so P0-03 cannot PASS through the runner; only P0-04 can.
- `templates/ci/quality-gates.yml` uses `--profile full`, which needs agent and billing suites that arrive in P4/P5.
- Feedback IDs and states differ between DEVELOPER_STRATEGY §6 and DEVELOPER_FEEDBACK.md.
