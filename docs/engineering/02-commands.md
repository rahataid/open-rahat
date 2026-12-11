# Command contract

Phase 0 implements these root package scripts. Until implemented they are specifications, not working commands. Ensure nonzero on failure, fail when zero relevant tests selected, no `|| true` or silent skip. Record tools and versions in README. Keep scripts portable where possible. Developer approves dependency installation and Docker resource use. Local fixtures only.

| Command | Intended behavior |
|---|---|
| `python3 scripts/preflight.py` | read-only check before starting work: git branch/state, remote, `gh` install/auth/repo/labels, node/pnpm/docker versions; lists missing tools/plugins with install commands; exit 1 on blockers (`--offline`, `--require-gh`, `--ask` offers y/N installs in a terminal) |
| `python3 scripts/check-starter.py` | validate instruction archive now |
| `pnpm install --frozen-lockfile` | reproducible install after scaffold |
| `pnpm dev` | local web/api/worker with fake providers |
| `pnpm infra:up` / `pnpm infra:down` | isolated local Compose services; no volume deletion |
| `pnpm db:migrate` / `pnpm db:seed` | local test/dev only; explicit environment guard |
| `pnpm lint` | all workspace lint + architecture boundaries |
| `pnpm typecheck` | all workspace strict TS |
| `pnpm test:unit` | domain and app units |
| `pnpm test:integration` | real local DB/event integration, test containers |
| `pnpm test:contract` | manifests, APIs, event/provider compatibility |
| `pnpm test:security` | authz negatives, tenant isolation, plugin scope, secret scan |
| `pnpm build` | production-style compile, no deploy |
| `pnpm test:e2e` | Playwright actual web + API + local DB, fake external providers |
| `pnpm test:a11y` | browser accessibility checks incl keyboard |
| `pnpm test:financial` | ledger/custody/signing/transaction invariants |
| `pnpm test:agent` | fake model deterministic agent policy/evals |
| `pnpm test:billing` | fake processor, subscription and entitlements |
| `pnpm test:contracts-chain` | local chain smart contract suite if contracts changed |

Bootstrap only: use approved generator, review scripts before executing. Generate lockfile once with `pnpm install`; subsequent installs frozen. No global changes; do not run commands on production. `pnpm exec playwright install chromium` only with permission after reviewing versions; CI may install OS deps in ephemeral environment. Create local env from `.env.example` with placeholders, never copy credentials. CI must start disposable services and tear down without touching external env. Implement actual health checks and documented startup readiness; no arbitrary sleeps. Verify runner profiles listed in `scripts/verify.py --help`. For task checks, use profile(s) matching changed domains; full gate before phase/merge after suites exist. Bootstrap phase explicitly reports unavailable suites as NOT IMPLEMENTED, never pass. Once feature exists, missing scripts/tests block completion.
