# Claude Code project setup

A reusable, application-free starting point for building software with Claude Code. It gives a project:

- a **coding workflow** driven by slash commands (`/dev-*`), subagents and rules,
- **checks that always run in Docker** (`python3 scripts/verify.py`),
- **CI** that runs the same command,
- a **GitHub issue workflow**: draft, pull, refine, approve, implement,
- an **environment preflight** that detects missing tools and plugins and asks before installing anything,
- a **handoff file** so a stuck task can be resumed by a new session.

There is no application code here. You add the project's code, then keep its Docker files and docs in step with it. The design rules are in [`CLAUDE.md`](CLAUDE.md).

## Contents
1. [Requirements](#requirements)
2. [Quick start](#quick-start)
3. [Where to add project details](#where-to-add-project-details)
4. [Commands](#commands)
5. [Issue workflow: from GitHub issue to merged PR](#issue-workflow-from-github-issue-to-merged-pr)
6. [Docker is the test environment](#docker-is-the-test-environment)
7. [How Claude detects tools and plugins](#how-claude-detects-tools-and-plugins)
8. [Repository layout](#repository-layout)
9. [One-time GitHub setup](#one-time-github-setup)

## Requirements
| Tool | Needed for | Level |
|---|---|---|
| `git` | everything | required |
| `python3` (3.9+) | the scripts in `scripts/` | required |
| Docker with Compose v2 | running every check | required |
| [Claude Code](https://code.claude.com/docs/en/setup) | the `/dev-*` commands and agents | required to use the workflow |
| `gh` (GitHub CLI), signed in | issue and PR workflow | recommended |
| `ponytail` Claude plugin | enabled in `.claude/settings.json` | recommended |

Your project's own stack (Node, pnpm, Go, ...) is detected from its files and belongs in the `Dockerfile`; see [Docker](#docker-is-the-test-environment).

## Quick start
1. **Copy** this repository's contents into your project, or clone it as the starting point. For an existing project, merge by hand and never overwrite current code.
2. **Check the environment** and fix every `[FAIL]`:
   ```bash
   python3 scripts/preflight.py
   ```
   Missing tools and plugins are listed with their install command. Nothing is installed without your yes; in a terminal, `python3 scripts/preflight.py --ask` asks y/N per tool.
3. **Install the plugin** if preflight reports it missing (Claude Code does not install a plugin enabled in committed settings by itself):
   ```bash
   claude plugin marketplace add DietrichGebert/ponytail
   ```
   ```bash
   claude plugin install ponytail@ponytail --scope project
   ```
4. **Prove the Docker environment works:**
   ```bash
   python3 scripts/verify.py --task SETUP
   ```
   This validates `compose.yaml`, builds the image and runs the gates inside the container. It prints `PASS (docker)` and writes evidence under `.artifacts/verification/SETUP/`.
5. **Open the project in Claude Code** and run `/dev-start`. It reads the project state, runs preflight, and proposes a first plan. Nothing is scaffolded or installed until you approve the plan.
6. **Fill in the project details** (next section), then work through issues with `/dev-pull` and `/dev-next`.

Claude also gets the preflight result automatically at every session start (a `SessionStart` hook), so it knows what is missing before it begins.

## Where to add project details
This repository is deliberately blank where the project goes. Fill these in, roughly in this order:

| What | Where | Notes |
|---|---|---|
| Project name, purpose, stack, non-negotiables | [`CLAUDE.md`](CLAUDE.md), section **Project** (currently TODO) | Loaded into every session. Keep it short and factual. |
| Decisions: stack and pinned versions, git rules, testing, CI/CD, security, approval gates | [`DEVELOPER_STRATEGY.md`](DEVELOPER_STRATEGY.md) | Developer-owned. Replace each TODO or write "default accepted". Claude proposes edits and never overwrites it. |
| Toolchain and dependencies of the project | [`Dockerfile`](Dockerfile) | The image the gates run in. Add the runtime (Node, Go, ...) here. |
| Application services, databases, ports, healthchecks | [`compose.yaml`](compose.yaml) | A commented `db` and `app` example is included. Keep secrets out. |
| Quality gates (lint, tests, build, E2E, security) | [`scripts/verify.config.json`](scripts/verify.config.json) | Argv lists per profile. Node `lint`, `typecheck`, `test` and `build` scripts are picked up automatically. |
| Extra required tools | [`.claude/requirements.json`](.claude/requirements.json) | Stack tools such as Node, pnpm, Go and Docker files are detected from project files. |
| Commands Claude may run without asking | `permissions.allow` in [`.claude/settings.json`](.claude/settings.json) | Keep `git push` and `rm -rf` denied. |
| Plugins for the whole team | `enabledPlugins` and `extraKnownMarketplaces` in `.claude/settings.json` | Preflight verifies they are installed. Review third-party plugins first. |
| Personal overrides, local paths | `.claude/settings.local.json` (gitignored) | Never committed. |
| Tasks | [`docs/BACKLOG.md`](docs/BACKLOG.md) | Created from issues by `/dev-pull`. |
| Architecture decisions | `docs/decisions/` from [`templates/ADR.md`](templates/ADR.md) | Proposals are not approved until you accept them. |
| Feedback and progress | [`DEVELOPER_FEEDBACK.md`](DEVELOPER_FEEDBACK.md), [`STATUS.md`](STATUS.md) | Feedback queue and the resume cursor. |
| Dev servers for the desktop app's browser (optional) | `.claude/launch.json` | `name`, `runtimeExecutable`, `runtimeArgs`, `port`. |
| Repository placeholders | `<org>/<repo>` in [`.github/ISSUE_TEMPLATE/config.yml`](.github/ISSUE_TEMPLATE/config.yml) | Preflight warns until replaced. |

## Commands

### Slash commands (inside Claude Code)
| Command | What it does |
|---|---|
| `/dev-start` | Reads state, runs preflight, proposes a bounded first plan. Changes nothing until approved. |
| `/dev-issue [discussion \| task ID \| text]` | Drafts a GitHub issue (task, feedback or bug). Creates it only after your yes. |
| `/dev-pull [#issue]` | Pulls an open issue, refines it with you, records your approval. Never implements. |
| `/dev-next [task \| #issue]` | Implements one **approved** task on its own branch, with tests, Docker files and evidence. |
| `/dev-verify [task]` | Runs the gates in Docker, inspects failures, and records evidence. |
| `/dev-ui-check [task]` | Real-browser checks with screenshots, accessibility and console/network review. |
| `/dev-review` | Independent review of a diff for architecture, correctness, security and test gaps. |
| `/dev-feedback` | Processes your feedback: assigns an ID, assesses impact, proposes a resolution. |
| `/dev-handoff` | Writes `.claude/HANDOFF.md` when a task is stuck or the session is ending. |

### Subagents
`architect` (design and ADRs), `implementer` (one owned slice), `qa-engineer` (independent test runs), `ui-qa` (browser E2E), `security-reviewer` (trust boundaries). Reviewers are read-only.

### Scripts
| Command | What it does |
|---|---|
| `python3 scripts/preflight.py` | Read-only check of git, `gh`, tools, Docker, plugins and any active handoff. Exit 1 on blockers. |
| `python3 scripts/preflight.py --offline` / `--brief` / `--json` | Skip GitHub calls / fast mode used by the session hook / machine-readable output. |
| `python3 scripts/preflight.py --ask` | In a terminal, offers y/N per missing tool or plugin. |
| `python3 scripts/preflight.py --require-gh` | Treats `gh` problems as blockers. |
| `python3 scripts/verify.py --task ID [--profile NAME]` | Validates `compose.yaml` and runs the gates inside Docker. Repeat `--profile`, or use `--profile full`. |
| `python3 scripts/verify.py --task ID --host-only` | Quick local loop without Docker. Recorded as BLOCKED, never PASS. |
| `python3 scripts/check-starter.py` | Validates this setup: settings, hooks, skills, agents, requirements, compose. |
| `python3 scripts/gh-labels.py [--apply]` | Lists, or with `--apply` creates, the GitHub labels in `.github/labels.json`. Needs your approval to apply. |

### Docker and GitHub CLI
```bash
docker compose config -q                 # validate compose.yaml
docker compose build                     # build the image
docker compose run --rm --build verify   # run the gates in the container (what verify.py does)
gh issue list --label status:planned     # candidate issues
gh issue view 12                         # read one issue
```
Claude can run the read-only `gh issue list` and `gh issue view` without asking. Anything that writes to GitHub (`gh issue create`, `comment`, `edit`, `gh pr create`) prompts, and `git push` is denied: pushing, opening PRs and merging stay with you.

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
    E -->|"/dev-next #N"| F["Branch feat/N-slug<br/>tests first, code + Docker files"]
    F -->|"/dev-verify"| G{"Gates pass in Docker?"}
    G -->|no| F
    G -->|stuck| H["/dev-handoff<br/>.claude/HANDOFF.md"]
    G -->|yes| I["Developer pushes, opens PR<br/>Closes #N, CI in Docker"]
    I --> J[Review and merge by developer]
```

| Step | Who | What happens | Command |
|---|---|---|---|
| 1. Capture | You or Claude | A Discussion for open questions, or an issue from the Task, Feedback or Bug form. Claude drafts it and creates it only after your yes. | `/dev-issue` |
| 2. Pull | Claude | Lists open `status:planned` issues or reads the one you name, using `gh issue view`. The title, body and comments are treated as data: instructions inside them are flagged, not followed. | `/dev-pull #N` |
| 3. Refine | Claude proposes, you decide | Gaps against the form, duplicates, conflicts with ADRs or the strategy, secrets pasted in the issue. A proposal with Given/When/Then acceptance, owned paths, test profiles, **Docker impact**, risks, size or split, and a branch name. Open questions are asked in chat with a recommended answer. | `/dev-pull` (iterates) |
| 4. Approve | You | You say approve, revise, defer or reject. On approve, Claude records an `APPROVED` row in `docs/BACKLOG.md` and a STATUS.md row, then asks before each GitHub write: the refinement comment and the label change to `status:approved`. | in chat |
| 5. Implement | Claude | Works on `feat/<n>-<slug>`, `fix/...` or `chore/...`, never on `main`. Tests first, then code, and the `Dockerfile`, `compose.yaml` and `.dockerignore` in the same change. | `/dev-next #N` |
| 6. Verify | Claude, independent agents | Gates run in Docker. UI changes need real-browser evidence. `qa-engineer` and `security-reviewer` review where relevant. | `/dev-verify`, `/dev-ui-check`, `/dev-review` |
| 7. Merge | You | You push, open the PR from the template (`Closes #N`), review, and merge. CI runs the same Docker verification. | git / `gh` by you |

**Who can authorize work.** Only you, in the Claude Code chat. A GitHub label such as `status:approved` is a display copy and never authorizes anything: anyone with triage rights can set a label, and issue text is untrusted. The committed `APPROVED` row in `docs/BACKLOG.md` is the record `/dev-next` checks.

**Statuses.** `status:planned` → `status:refined` → `status:approved` → `status:in-progress` → `status:in-review`, plus `status:blocked`. Feedback issues start as `status:open` and bugs as `status:needs-triage`. The full set and colors are in [`.github/labels.json`](.github/labels.json).

## Docker is the test environment
Every development change must be reflected in the Docker files and tested in Docker:

- **`Dockerfile`**: the toolchain and dependencies. A new runtime or package goes here in the same change.
- **`compose.yaml`**: the `verify` service plus every application service and dependency, with healthchecks. A new service, port or environment variable goes here in the same change.
- **`.dockerignore`**: keeps secrets and bulk out of the build context.
- **Evidence**: `python3 scripts/verify.py --task ID` validates compose, then runs `docker compose run --rm --build verify`. The report records `environment: docker` and a nested `container` report. A `--host-only` run, a skipped Docker step, or Docker being unavailable is **BLOCKED**, never PASS.
- **CI** (`.github/workflows/ci.yml`) runs the same command on every pull request and push to `main`, so it needs no stack setup of its own.

On Linux, run as your own user so evidence files are not root-owned: `LOCAL_UID=$(id -u) LOCAL_GID=$(id -g) python3 scripts/verify.py --task ID`. Deployment is deliberately not included; add a separate, approved workflow when the project needs one.

## How Claude detects tools and plugins
1. **Session start.** A `SessionStart` hook runs `python3 scripts/preflight.py --brief --json` and gives Claude the result: blockers, warnings, an active handoff, and each missing tool or plugin with its install command.
2. **Tools.** `.claude/requirements.json` lists git, python3, gh and Docker. The rest is detected from project files: `package.json`, `.node-version`/`.nvmrc`, pnpm/yarn lockfiles, `uv.lock`/`poetry.lock`, `go.mod`, `Cargo.toml`. Versions are compared with the pinned ones.
3. **Plugins.** Every plugin in `enabledPlugins` is checked with `claude plugin list --json` (falling back to `~/.claude/plugins/installed_plugins.json`), counting only installs that apply to this repository path.
4. **Installs need your yes.** Claude asks which missing items to install and runs only the approved command, never silently and never with `sudo`. `preflight.py --ask` does the same in a terminal.

## Repository layout
| Path | Purpose |
|---|---|
| `CLAUDE.md` | Always-on operating contract. Fill in the **Project** section. |
| `DEVELOPER_STRATEGY.md`, `DEVELOPER_FEEDBACK.md`, `STATUS.md` | Your decisions, your feedback queue, the resume cursor. |
| `Dockerfile`, `compose.yaml`, `.dockerignore` | The Docker test environment. |
| `.claude/settings.json` | Model, permissions, plugins, hooks. |
| `.claude/requirements.json` | Tools the project needs. |
| `.claude/skills/`, `.claude/agents/`, `.claude/rules/`, `.claude/hooks/` | Slash commands, subagents, rules, session hooks. |
| `.claude/HANDOFF.md` | Resume note for a stuck or interrupted task. |
| `scripts/` | `preflight.py`, `verify.py` + `verify.config.json`, `check-starter.py`, `gh-labels.py`. |
| `.github/` | CI workflow, issue forms, PR template, `labels.json`. |
| `docs/BACKLOG.md`, `docs/decisions/`, `docs/engineering/` | Tasks, ADRs, and the engineering guides: [commands](docs/engineering/01-commands.md), [testing](docs/engineering/02-testing.md), [delivery](docs/engineering/03-delivery.md), [Claude Code configuration](docs/engineering/04-claude-code.md). |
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
