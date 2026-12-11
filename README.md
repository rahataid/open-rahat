# OpenRahat — Claude Code project starter

An implementation blueprint and project-local Claude Code configuration, **not a completed application**. Open this directory as a new project; do not extract over existing work without reviewing conflicts. No production infrastructure, dependencies, credentials or blockchain transactions are created by this archive.

## Start here
1. Extract the ZIP. Open the `openrahat-claude-starter` directory in Claude Code Desktop or a terminal. If using an existing repository, merge instructions manually; never overwrite current code.
2. Read and edit `DEVELOPER_STRATEGY.md` (owner-controlled). Fill in the minimum decisions or explicitly authorize the suggested defaults. See `DEVELOPER_FEEDBACK.md` for ongoing changes.
3. From this directory run `python3 scripts/check-starter.py`. Optionally initialize a new local Git repo (`git init`) after checking whether one already exists.
4. Select **Sonnet 5.5 / High** in Claude Code Desktop, or start the CLI:
   ```sh
   claude --model sonnet --effort high --permission-mode plan
   ```
   On Anthropic's native API the `sonnet` alias currently resolves to Sonnet 5.5; third-party gateways can resolve differently. Verify `/model` and `/effort status`; choose the exact provider model if necessary. Project settings set `model: sonnet`, `effortLevel: high`. Do not bypass permissions. If unavailable, ask the developer rather than silently switch.
5. Before every work session, run the read-only preflight and fix any `[FAIL]` before starting:
   ```sh
   python3 scripts/preflight.py
   ```
   It checks the git branch and uncommitted changes, the `origin` remote, `gh` (installed, authenticated, repository access, Issues/Discussions enabled, issue-form labels), node/pnpm/docker versions and dependencies. It lists missing tools (node, pnpm, python3, docker, gh) and enabled Claude plugins with the install command; nothing is installed without your yes (Claude asks first, or run it with `--ask` in a terminal for a y/N per tool). `--offline` skips GitHub calls and `--require-gh` turns `gh` warnings into failures. It writes nothing and never prints credentials. Claude runs it itself in `/rahat-start`, `/rahat-next` and `/rahat-issue`.
6. Run `/rahat-start` or paste `START_PROMPT.md`. The first session produces a repository inventory, decision register and a bounded implementation plan. Review and authorize Phase 0 before switching out of Plan mode. Use `/rahat-next` for each approved task.
7. Work from an issue: ideas start in GitHub Discussions; a maintainer or `/rahat-issue` turns agreed scope into a **Task**, **Feedback** or **Bug** issue (forms in `.github/ISSUE_TEMPLATE/`; blank issues are disabled). One issue is one focused PR on a short-lived branch `feat/<task>-<slug>`, `fix/...` or `chore/...`, and the PR template (`Closes #<issue>`) lists the evidence. Claude drafts issues but only creates one after your explicit approval; creating an issue does not authorize implementation, and push/merge stay with the developer.
8. For each change use `/rahat-verify`; for UI changes use `/rahat-ui-check`. Review evidence before acceptance. `/rahat-feedback` processes developer comments and `/rahat-handoff` makes work resumable.

## Directory guide
| File | Purpose |
|---|---|
| CLAUDE.md | Always-on project operating contract |
| DEVELOPER_STRATEGY.md | Developer-owned agent-first coding strategy and authority |
| DEVELOPER_FEEDBACK.md | Feedback queue and responses |
| docs/architecture/ | Target architecture, plugin, financial, SaaS, agent and data boundaries |
| docs/engineering/ | Code organization, commands, testing, delivery, security and UI |
| docs/roadmap/ | Ordered backlog, acceptance criteria and phase gates |
| docs/decisions/ | ADRs, pending decisions and templates |
| .claude/ | Project-scoped skills, agents, rules, settings, hook, `HANDOFF.md` (see docs/engineering/06-claude-code.md) |
| scripts/ | Starter validator and executable quality-gate runner |
| templates/ | Manifest examples, task/evidence templates, CI example |
| STATUS.md | Resume cursor (initial state is not started) |
| scripts/preflight.py | Read-only pre-work check: git, `gh`, toolchain |
| .github/ | CI workflow, issue forms (task/feedback/bug), Discussions link, PR template |

The root `apps/`, `packages/`, `plugins/` etc. are intentionally not scaffolded yet: Claude must inventory the target, select compatible pinned dependencies and generate actual code in Phase 0/1. Commands in the engineering docs are required future interfaces, not claims that the application already runs. The only immediately executable commands are starter checks and the verification runner's help/self-test. The CI workflow is a template until package scripts exist.

## Project-scoped configuration
All custom skills and agents are in `.claude/` inside this repository. No global skill installation, MCP credentials, production secrets or auto-deployment. Skills double as slash commands; no duplicate legacy commands. The included Stop hook is an advisory reminder, not a test enforcement mechanism. CI and `scripts/verify.py` provide actual command exit-code gates after scaffolding. Claude permissions and organization policy still apply.

## Run with Docker

Needs Docker, Node and pnpm. For local use: the application has no authentication yet.

```bash
pnpm app:up
```

This builds the images, starts PostgreSQL, applies the schema and synthetic seed, and starts the web app on http://127.0.0.1:3000 and the API on http://127.0.0.1:3001. Both are reachable from this machine only. If a port is taken, choose others with `WEB_PORT` or `API_PORT`:

```bash
WEB_PORT=3002 pnpm app:up
```

Run `pnpm app:up` again after changing code, and `pnpm infra:down` to stop (data is kept).

## Development

Needs Node from `.node-version` (24.23.0), pnpm from `packageManager` (via `corepack enable pnpm`) and Docker. Scripts assume a POSIX shell.

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm infra:up
```

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

```bash
pnpm dev
```

| Command | Does |
|---|---|
| `pnpm infra:up` / `infra:down` | start local PostgreSQL on 127.0.0.1:5433, or stop everything; data is kept |
| `pnpm db:migrate` / `db:seed` | local `_dev` or `_test` databases only; refuses anything else |
| `pnpm dev` | web on http://127.0.0.1:3000, API on http://127.0.0.1:3001 (`/v1/health`, `/v1/ready`) |
| `pnpm lint` | lint and module boundaries (run through this command, not bare `eslint`) |
| `pnpm typecheck` | strict TypeScript |
| `pnpm test:unit` | unit and boundary tests |
| `pnpm test:integration` | disposable database in a container; needs Docker |
| `pnpm test:contract` | running API against the published schemas |
| `pnpm test:security` | secret scan, database safeguards, exposure checks |
| `pnpm build` | build all packages |

`infra:up` writes the local database password to `deployments/compose/.env`. Do not put a `.env` at the repository root with `NODE_ENV` in it: Nx loads it into every task.

The database safeguard also covers Prisma commands run inside `packages/database`. It judges the URL only: a tunnel on localhost to a real database named `_dev` or `_test` would pass it.

The Testcontainers cleanup container is switched off, so a test run that is killed can leave its database behind. `docker ps -a --filter label=org.testcontainers=true` lists leftovers.

The API has no authentication yet and listens on this machine only. API tests need Node's experimental VM modules flag (set in the script), because NestJS 12 ships ES modules only.

Browser and accessibility suites are not implemented yet.
