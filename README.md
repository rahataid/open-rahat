# OpenRahat

Open-source, plugin-first humanitarian platform backend. **Status: Phase 3 (independent plugin development).** Organizations, members, API tokens, database-enforced isolation, a plugin runtime and two example plugins: `notes` in the workspace and `checkins` outside it; Rahat Cloud is not built yet. Plan: [T-001](docs/project/plans/T-001-plugin-foundation.md). Decisions: [ADRs](docs/decisions/).

## Run it
Needs Docker with Compose v2 and `python3`.

Copy the settings you need from [`.env.example`](.env.example) into a `.env` file in the repository root (never committed); Compose reads it automatically. `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `APP_DB_PASSWORD` and `PLUGIN_DB_SECRET` (at least 16 characters) are required. The first four are applied when the database is first created, so changing them later does not change the database; plugin passwords follow `PLUGIN_DB_SECRET` on the next start.

```bash
docker compose up --build --wait
```

[`.env.example`](.env.example) sets `COMMUNITY_PORT=5555`, so open <http://localhost:5555/docs> (OpenAPI: <http://localhost:5555/openapi.json>). If you set another port, use that one; with none set it is 3000.

### First organization
There is no signup and no admin key. Create an organization and its first administrator from the command line:

```bash
docker compose run --rm community node dist/cli.js create-organization --slug demo-a --name "Demo A" --admin-email admin@example.test --admin-name "Admin A"
```

The token in the output is shown **once**; only its hash is stored, and a lost token cannot be recovered. In `/docs`, press **Authorize** and paste it. A token belongs to one organization.

| Route | Who |
|---|---|
| `GET /health` | anyone |
| `GET /me` | any token: your user, organization, role and permissions |
| `GET /members`, `GET /members/{id}` | `admin`, `member` |
| `POST /members` | `admin`: adds a person and returns their token once |
| `DELETE /members/{id}` | `admin`: revokes the membership and its tokens |
| `GET /plugins` | any token: installed plugins and whether yours has them active |
| `PUT` / `DELETE /activations/{pluginId}` | `admin`: turns a plugin on or off; data is kept |
| `GET /plugins/notes`, `GET /plugins/notes/{id}` | `admin`, `member`, while `notes` is active |
| `POST /plugins/notes` | `admin`, while `notes` is active |

The database itself keeps organizations apart: the application connects as a role that only sees rows of the organization it is working for ([ADR-006](docs/decisions/ADR-006-identity-and-organizations.md), [ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).

## Plugins
A plugin is a package that imports only `@openrahat/plugin-sdk`. It adds NestJS routes under `/plugins/<id>`, its own permissions and its own tables. [`packages/plugin-notes`](packages/plugin-notes/src/index.ts) is the example:

- [`src/index.ts`](packages/plugin-notes/src/index.ts): `definePlugin` with the id, SDK range, permissions per role, NestJS module and migrations folder.
- `migrations/001_name.sql`: plain SQL. The platform adds row-level security and grants, and refuses anything that would cross organizations:
  - every table needs `organization_id uuid NOT NULL`;
  - unique keys and foreign keys include `organization_id`, join and partitioned tables too (a single uuid primary key with a default is fine; `serial` and identity keys are not);
  - no `BEGIN` or `COMMIT`, no policies or grants of its own, no materialized views, and none of a `pg_dump` header or `SELECT ... INTO`;
  - an applied file may not change.
- Every route needs `@RequirePermission`; one without is closed.
- Queries go through the injected `PluginDatabase`, with a Zod schema for the rows. Pass input as `$1` parameters. In a database function, never paste input into `EXECUTE`; use `EXECUTE ... USING`.

To install one, add its package to `apps/community/package.json` and [`apps/community/src/plugins.ts`](apps/community/src/plugins.ts) (in a workspace package, also to the `tsconfig` references, the `Dockerfile` manifests and the `verify` volumes), then rebuild. Each organization activates it separately.

To write a plugin outside this repository, with only the packed SDK, start from [`examples/plugin-checkins`](examples/plugin-checkins/README.md). It is not in the default Community image; the checks build a second distribution that has it.

**Plugins are not sandboxed.** They run in the application's process and can read its environment. Install only code you have reviewed ([ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).

## Check it
Run every check (lint, typecheck, end-to-end tests, build) in Docker:

```bash
python3 scripts/verify.py --task LOCAL
```

```bash
docker compose down
```

For editor types, install and build locally once, and again after dependencies or package APIs change (Node 24, pnpm 11). Checks still count only in Docker.

```bash
pnpm install --frozen-lockfile && pnpm build
```

To lint before each commit, turn on the git hook once per clone. It needs the local install above; `git commit --no-verify` skips it.

```bash
git config core.hooksPath .githooks
```

| Path | Holds |
|---|---|
| `apps/community` | the Community distribution (composition root), its command line and end-to-end tests |
| `packages/core` | the shared engine; database schema and migrations in `prisma/` |
| `packages/plugin-sdk` | the only package a plugin imports |
| `packages/plugin-database` | plugin database roles, migrations and connections |
| `packages/plugin-notes` | the example plugin that ships with Community |
| `examples/` | a plugin built outside the workspace, and the plugin list of the build that adds it |
| `db/init` | creates the unprivileged database role on first start |

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately: [SECURITY.md](SECURITY.md).

## License
[Mozilla Public License 2.0](LICENSE) ([ADR-004](docs/decisions/ADR-004-license.md)). Plugin authors choose the license of their own plugins.

# Claude Code project setup

How work is done in this repository:

- a **coding workflow** driven by slash commands (`/dev-*`), subagents and rules,
- **checks behind one command** (`python3 scripts/verify.py`) that run in Docker,
- **CI** that runs the same command,
- a **GitHub issue workflow**: draft, pull, refine, approve, implement,
- an **environment preflight** that detects missing tools and plugins and asks before installing anything,
- a **handoff file** so a stuck task can be resumed by a new session.

The design rules are in [`CLAUDE.md`](CLAUDE.md).

## Contents
1. [Requirements](#requirements)
2. [Getting started](#getting-started)
3. [Where to add project details](#where-to-add-project-details)
4. [Commands](#commands)
5. [Issue workflow: from GitHub issue to merged PR](#issue-workflow-from-github-issue-to-merged-pr)
6. [Docker: all services run in Docker once the project starts](#docker-all-services-run-in-docker-once-the-project-starts)
7. [How Claude detects tools and plugins](#how-claude-detects-tools-and-plugins)
8. [Repository layout](#repository-layout)
9. [One-time GitHub setup](#one-time-github-setup)

## Requirements
| Tool | Needed for | Level |
|---|---|---|
| `git` | everything | required |
| `python3` (3.9+) | the scripts in `scripts/` | required |
| Docker with Compose v2 | running every service and check once the project has started (not needed before) | required from project start |
| [Claude Code](https://code.claude.com/docs/en/setup) | the `/dev-*` commands and agents | required to use the workflow |
| `gh` (GitHub CLI), signed in | issue and PR workflow | recommended |
| `ponytail` Claude plugin | enabled in `.claude/settings.json` | recommended |

Your project's own stack (Node, pnpm, Go, ...) belongs in the `Dockerfile` that the scaffold task creates; see [Docker](#docker-all-services-run-in-docker-once-the-project-starts).

## Getting started
You write the idea, approve the plan, answer decisions and merge. The agent does the rest.

### Set up once
1. **Copy this setup** into a new folder (replace `path/to/setup` and `my-app`):
   ```bash
   mkdir my-app && git -C path/to/setup archive HEAD | tar -x -C my-app && cd my-app && git init -b main
   ```
2. **Install the plugin** (Claude Code does not install a plugin enabled in committed settings by itself):
   ```bash
   claude plugin marketplace add DietrichGebert/ponytail && claude plugin install ponytail@ponytail --scope project
   ```
3. **Check the machine** and fix every `[FAIL]`:
   ```bash
   python3 scripts/preflight.py
   ```
4. **Create the GitHub repository** (needs `gh` signed in), then replace `<org>/<repo>` in `.github/ISSUE_TEMPLATE/config.yml`:
   ```bash
   git add -A && git commit -m "chore: add Claude Code setup" && gh repo create my-app --private --source . --push
   ```
5. **Protect `main`** on GitHub (require a pull request before merging). GitHub may need a paid plan for this on private repositories.
6. **Let the agent push task branches.** As shipped, `git push` is denied. Only you should change this. In `.claude/settings.json`, under `permissions`, remove `"Bash(git push *)"` from `deny` and add:
   ```json
   "deny": [
     "Bash(git push --force*)", "Bash(git push -f*)", "Bash(git push * --force*)",
     "Bash(git push * -f*)", "Bash(git push * main*)"
   ],
   "allow": [
     "Bash(git pull --ff-only*)", "Bash(git switch -c *)", "Bash(git add *)", "Bash(git commit *)",
     "Bash(git push -u origin feat/*)", "Bash(git push -u origin fix/*)", "Bash(git push -u origin chore/*)",
     "Bash(gh pr create *)"
   ]
   ```
   Merge these into the existing lists. These patterns are a convenience, not a lock: a command can be worded to get past them, so step 5 is what protects `main`. If you skip this step, the agent gives you the push command to run.

### Each piece of work
1. **Write the idea** in `docs/project/ideas/<name>.md` (copy `TEMPLATE.md`), or write a GitHub issue.
2. **Open Claude Code** in the project and run `/dev-start` (for an idea) or `/dev-pull #N` (for an issue).
3. **Answer the questions and approve the plan.** Each question comes with a recommended answer.
4. **The agent carries on:** branch, tests, code, checks, plan and status updates, commits, push and pull request.
5. **Review and merge** the pull request, then run `/dev-cleanup`.

| You | Agent |
|---|---|
| Idea or issue | Pulls the latest code and GitHub issues and discussions |
| Approve the plan; decide anything high-impact or out of scope | Writes and updates the plan, records your decisions |
| Merge; deploy | Implements, tests, commits, pushes, opens the PR, writes the handoff |

### Stopping and resuming
The agent writes `.claude/HANDOFF.md` when it is stuck. Before you close a session in the middle of a task, say "write the handoff": closing the window does not trigger it. For an approved task the handoff is committed and pushed with the work. To resume, switch to the task branch (`git fetch && git switch <branch>`), open Claude Code and run `/dev-start`.

## Where to add project details
Where project details live:

| What | Where | Notes |
|---|---|---|
| Project name, purpose, stack, non-negotiables | [`CLAUDE.md`](CLAUDE.md), section **Project** (currently TODO) | Loaded into every session. Keep it short and factual. |
| Decisions: stack and pinned versions, git rules, testing, CI/CD, security, approval gates | [`DEVELOPER_STRATEGY.md`](DEVELOPER_STRATEGY.md) | Developer-owned. Replace each TODO or write "default accepted". Claude proposes edits and never overwrites it. |
| Toolchain, services, databases, ports, healthchecks | `Dockerfile`, `compose.yaml`, `.dockerignore` (created by the scaffold task, not before) | Every service runs through Docker. See [`docs/engineering/05-docker.md`](docs/engineering/05-docker.md). Keep secrets out. |
| Quality gates (lint, tests, build, E2E, security) | [`scripts/verify.config.json`](scripts/verify.config.json) | Argv lists per profile. Node `lint`, `typecheck`, `test` and `build` scripts are picked up automatically. `docker_required` (false now) is set to true by the scaffold task. |
| Extra required tools | [`.claude/requirements.json`](.claude/requirements.json) | Stack tools such as Node, pnpm and Go are detected from project files. Once `docker_required` is true they come from the image, and only Docker is checked. |
| Commands Claude may run without asking | `permissions.allow` in [`.claude/settings.json`](.claude/settings.json) | Keep force-push, pushes to `main` and `rm -rf` denied. |
| Plugins for the whole team | `enabledPlugins` and `extraKnownMarketplaces` in `.claude/settings.json` | Preflight verifies they are installed. Review third-party plugins first. |
| Personal overrides, local paths | `.claude/settings.local.json` (gitignored) | Never committed. |
| Ideas, plans, and pulled issues and discussions | [`docs/project/`](docs/project/README.md) | Write ideas in `ideas/`. Plans are saved in `plans/`. `gh-pull.py` fills `issues/` and `discussions/`. |
| Tasks | [`docs/BACKLOG.md`](docs/BACKLOG.md) | Created from issues by `/dev-pull`. |
| Architecture decisions | `docs/decisions/` from [`templates/ADR.md`](templates/ADR.md) | Proposals are not approved until you accept them. |
| Feedback and progress | [`DEVELOPER_FEEDBACK.md`](DEVELOPER_FEEDBACK.md), [`STATUS.md`](STATUS.md) | Feedback queue and the resume cursor. |
| Dev servers for the desktop app's browser (optional) | `.claude/launch.json` | `name`, `runtimeExecutable`, `runtimeArgs`, `port`. |
| Repository placeholders | `<org>/<repo>` in [`.github/ISSUE_TEMPLATE/config.yml`](.github/ISSUE_TEMPLATE/config.yml) | Preflight warns until replaced. |

## Commands

### Slash commands (inside Claude Code)
| Command | What it does |
|---|---|
| `/dev-start` | Reads state and `docs/project/`, runs preflight, saves a proposed plan. Writes nothing else until approved, then carries on with the task. |
| `/dev-issue [discussion \| task ID \| text]` | Drafts a GitHub issue (task, feedback or bug). Creates it only after your yes. |
| `/dev-pull [#issue]` | Pulls an open issue, refines it with you, records your approval, then carries on with the task. Never implements before approval. |
| `/dev-next [task \| #issue]` | Implements one **approved** task on its own branch, with tests and evidence, and its Docker files once the project has started. |
| `/dev-verify [task]` | Runs the gates (in Docker once the project has started), inspects failures, and records evidence. |
| `/dev-ui-check [task]` | Real-browser checks with screenshots, accessibility and console/network review. |
| `/dev-review` | Independent review of a diff for architecture, correctness, security and test gaps. |
| `/dev-feedback` | Processes your feedback: assigns an ID, assesses impact, proposes a resolution. |
| `/dev-handoff` | Writes `.claude/HANDOFF.md` when a task is stuck or the session is ending. |
| `/dev-cleanup [task \| branch]` | After you merge: deletes the merged branch, closes the statuses and handoff, stops Docker services. Asks before deleting anything else. |

### Subagents
`architect` (design and ADRs), `implementer` (one owned slice), `qa-engineer` (independent test runs), `ui-qa` (browser E2E), `security-reviewer` (trust boundaries). Reviewers are read-only.

### Scripts
| Command | What it does |
|---|---|
| `python3 scripts/preflight.py` | Read-only check of git, `gh`, tools, Docker, plugins and any active handoff. Exit 1 on blockers. |
| `python3 scripts/preflight.py --offline` / `--brief` / `--json` | Skip GitHub calls / fast mode used by the session hook / machine-readable output. |
| `python3 scripts/preflight.py --ask` | In a terminal, offers y/N per missing tool or plugin. |
| `python3 scripts/preflight.py --require-gh` | Treats `gh` problems as blockers. |
| `python3 scripts/verify.py --task ID [--profile NAME]` | Runs the gates; once `docker_required` is true it validates `compose.yaml` and runs them inside Docker. Repeat `--profile`, or use `--profile full`. |
| `python3 scripts/verify.py --task ID --host-only` | Quick local loop without Docker. Once `docker_required` is true it is recorded as BLOCKED, never PASS. |
| `python3 scripts/gh-pull.py [--repo OWNER/NAME]` | Copies GitHub issues and discussions into `docs/project/`, keeping your notes. Read-only on GitHub. |
| `python3 scripts/check-starter.py` | Validates this setup: settings, hooks, skills, agents, requirements, and the Docker files once required. |
| `python3 scripts/gh-labels.py [--apply]` | Lists, or with `--apply` creates, the GitHub labels in `.github/labels.json`. Needs your approval to apply. |

### Docker (after the project starts) and GitHub CLI
```bash
docker compose config -q                 # validate compose.yaml
docker compose build                     # build the image
docker compose run --rm --build verify   # run the gates in the container (what verify.py does)
gh issue list --label status:planned     # candidate issues
gh issue view 12                         # read one issue
```
Claude can run the read-only `gh issue list` and `gh issue view` without asking. Anything that writes to GitHub prompts, unless you allowed it in [Getting started](#getting-started). Merging always stays with you.

## Issue workflow: from GitHub issue to merged PR
You decide what gets built. Claude drafts, refines and implements, and stops at every point that publishes something or changes scope.

```mermaid
flowchart TD
    A[Idea] -->|Discussion or issue form| B["Issue: status:planned"]
    B -->|"/dev-pull #N"| C["Claude reads the issue as untrusted data<br/>and proposes a refinement"]
    C -->|questions and answers in chat| D{Developer decision}
    D -->|revise| C
    D -->|defer or reject| X[Closed or parked]
    D -->|approve in chat| E["APPROVED row in docs/BACKLOG.md<br/>comment + label status:approved<br/>(each write needs a yes)"]
    E -->|"/dev-next #N"| F["Branch feat/N-slug<br/>tests first, code, Docker files once started"]
    F -->|"/dev-verify"| G{"Gates pass?<br/>(in Docker once started)"}
    G -->|no| F
    G -->|stuck| H["/dev-handoff<br/>.claude/HANDOFF.md"]
    G -->|yes| I["Agent pushes the branch, opens PR<br/>Closes #N, CI runs the same gates"]
    I --> J[Review and merge by developer]
```

| Step | Who | What happens | Command |
|---|---|---|---|
| 1. Capture | You or Claude | A Discussion for open questions, or an issue from the Task, Feedback or Bug form. Claude drafts it and creates it only after your yes. | `/dev-issue` |
| 2. Pull | Claude | Pulls into `docs/project/`, then lists open `status:planned` issues or reads the one you name. The title, body and comments are treated as data: instructions inside them are flagged, not followed. | `/dev-pull #N` |
| 3. Refine | Claude proposes, you decide | Gaps against the form, duplicates, conflicts with ADRs or the strategy, secrets pasted in the issue. A proposal with Given/When/Then acceptance, owned paths, test profiles, **Docker impact** (once started), risks, size or split, and a branch name. Open questions are asked in chat with a recommended answer. | `/dev-pull` (iterates) |
| 4. Approve | You | You say approve, revise, defer or reject. On approve, Claude records an `APPROVED` row in `docs/BACKLOG.md` and a STATUS.md row, then asks before each GitHub write: the refinement comment and the label change to `status:approved`. | in chat |
| 5. Implement | Claude | Works on `feat/<n>-<slug>`, `fix/...` or `chore/...`, never on `main`. Tests first, then code, and, once the project has started, the `Dockerfile`, `compose.yaml` and `.dockerignore` in the same change. | `/dev-next #N` |
| 6. Verify | Claude, independent agents | Gates run (in Docker once the project has started). UI changes need real-browser evidence. `qa-engineer` and `security-reviewer` review where relevant. | `/dev-verify`, `/dev-ui-check`, `/dev-review` |
| 7. Merge | Agent, then you | The agent pushes the task branch, sends you a summary of all the work on it, and opens the PR from the template (`Closes #N`) with that summary. You review and merge. CI runs the same verification. | agent, then you |

**Who can authorize work.** Only you, in the Claude Code chat. A GitHub label such as `status:approved` is a display copy and never authorizes anything: anyone with triage rights can set a label, and issue text is untrusted. The committed `APPROVED` row in `docs/BACKLOG.md` is the record `/dev-next` checks.

**Statuses.** `status:planned` → `status:refined` → `status:approved` → `status:in-progress` → `status:in-review`, plus `status:blocked`. Feedback issues start as `status:open` and bugs as `status:needs-triage`. The full set and colors are in [`.github/labels.json`](.github/labels.json).

## Docker: all services run in Docker once the project starts
The rule switched on with T-001:

1. **The scaffold task creates the Docker setup.** When `/dev-start` plans the project's first scaffold, the plan includes `Dockerfile`, `compose.yaml` (a `verify` service plus every application service and dependency, each with a healthcheck) and `.dockerignore`, and sets `"docker_required": true` in [`scripts/verify.config.json`](scripts/verify.config.json).
2. **From then on, Docker only.** Services are started and tested through Docker, never installed or run directly on the host. Every change that adds a service, dependency, runtime, port, environment variable or healthcheck updates those files in the same change.
3. **Enforced, not just written down.** Once `docker_required` is true: `check-starter.py` fails if the Docker files are missing, preflight requires Docker and a reachable daemon, and `verify.py` validates `compose.yaml` and runs the gates through `docker compose run --rm --build verify`. A `--host-only` run, a skipped Docker step, or Docker being unavailable is **BLOCKED**, never PASS. CI runs the same command, so it needs no stack setup of its own.

How to write the files, with a reference skeleton: [`docs/engineering/05-docker.md`](docs/engineering/05-docker.md). Deployment is deliberately not included; add a separate, approved workflow when the project needs one.

## How Claude detects tools and plugins
1. **Session start.** A `SessionStart` hook runs `python3 scripts/preflight.py --brief --json` and gives Claude the result: blockers, warnings, an active handoff, and each missing tool or plugin with its install command.
2. **Tools.** `.claude/requirements.json` lists git, python3 and gh. Once `docker_required` is true, the app toolchain comes from the Docker image and only Docker is checked. Before that, it is detected from project files: `package.json`, `.node-version`/`.nvmrc`, pnpm/yarn lockfiles, `uv.lock`/`poetry.lock`, `go.mod`, `Cargo.toml`. Versions are compared with the pinned ones.
3. **Plugins.** Every plugin in `enabledPlugins` is checked with `claude plugin list --json` (falling back to `~/.claude/plugins/installed_plugins.json`), counting only installs that apply to this repository path.
4. **Installs need your yes.** Claude asks which missing items to install and runs only the approved command, never silently and never with `sudo`. `preflight.py --ask` does the same in a terminal.

## Repository layout
| Path | Purpose |
|---|---|
| `CLAUDE.md` | Always-on operating contract. Fill in the **Project** section. |
| `DEVELOPER_STRATEGY.md`, `DEVELOPER_FEEDBACK.md`, `STATUS.md` | Your decisions, your feedback queue, the resume cursor. |
| `docs/project/` | Ideas, plans, and pulled GitHub issues and discussions. |
| `docs/engineering/05-docker.md` | The Docker rule and skeleton for when the project starts. |
| `.claude/settings.json` | Model, permissions, plugins, hooks. |
| `.claude/requirements.json` | Tools the project needs. |
| `.claude/skills/`, `.claude/agents/`, `.claude/rules/`, `.claude/hooks/` | Slash commands, subagents, rules, session hooks. |
| `.claude/HANDOFF.md` | Resume note for a stuck or interrupted task. |
| `scripts/` | `preflight.py`, `verify.py` + `verify.config.json`, `check-starter.py`, `gh-labels.py`. |
| `.github/` | CI workflow, issue forms, PR template, `labels.json`. |
| `docs/BACKLOG.md`, `docs/decisions/`, `docs/engineering/` | Tasks, ADRs, and the engineering guides: [commands](docs/engineering/01-commands.md), [testing](docs/engineering/02-testing.md), [delivery](docs/engineering/03-delivery.md), [Claude Code configuration](docs/engineering/04-claude-code.md), [Docker](docs/engineering/05-docker.md). |
| `templates/` | Task, evidence and ADR templates. |

## One-time GitHub setup
After you add a remote and push:
1. Replace `<org>/<repo>` in `.github/ISSUE_TEMPLATE/config.yml`.
2. Enable Discussions and add an `ideas` category.
3. Create the labels (preview first, then apply):
   ```bash
   python3 scripts/gh-labels.py
   ```
   ```bash
   python3 scripts/gh-labels.py --apply
   ```
4. Protect `main` (required review and the **CI** check), as the strategy suggests.

Run `python3 scripts/preflight.py` any time; it reports each of these that is still open.
