# Claude Code project setup

A clean, reusable Claude Code setup for coding, checks, CI and plugins. It contains no application code. Copy it into a new or existing repository, then fill in `CLAUDE.md` (Project section) and `DEVELOPER_STRATEGY.md`.

## Start here
1. Copy the contents of this repository into the project (merge manually into an existing one; never overwrite current code).
2. Run the preflight and fix every `[FAIL]`:
   ```sh
   python3 scripts/preflight.py
   ```
   It checks git, `gh` (installed, authenticated, repository, labels), the tools in `.claude/requirements.json`, the stack detected from your project files (Node, pnpm/yarn, uv/poetry, Go, Rust, Docker), the Claude plugins enabled in `.claude/settings.json`, and any active handoff. Missing items are listed with their install command. Nothing is installed without your yes: Claude asks first, or run `python3 scripts/preflight.py --ask` in a terminal for a y/N per tool.
3. Open the project in Claude Code and approve the project's plugin. Claude Code does not install a plugin enabled in committed settings by itself; if preflight reports one missing, run the command it prints (for example `claude plugin install ponytail@ponytail --scope project`), then `/reload-plugins`.
4. Run `python3 scripts/check-starter.py`, then `/dev-start`. It reads the project state, runs preflight, and proposes a bounded first plan. Authorize it before any scaffolding or dependency install.
5. Work one approved slice at a time with `/dev-next`, check it with `/dev-verify` (and `/dev-ui-check` for UI), and process comments with `/dev-feedback`. If a task gets stuck, `/dev-handoff` writes `.claude/HANDOFF.md` so a new session can resume.
6. Ideas go in GitHub Discussions; `/dev-issue` drafts a Task, Feedback or Bug issue from `.github/ISSUE_TEMPLATE/` and creates it only after you approve. One issue is one focused PR.

Claude also receives the preflight result automatically at every session start through a `SessionStart` hook, so it knows what is missing before it begins.

## What is included
| Path | Purpose |
|---|---|
| `CLAUDE.md` | Always-on operating contract (fill in the Project section) |
| `DEVELOPER_STRATEGY.md` | Developer-owned decisions: stack, git, testing, CI/CD, approvals |
| `DEVELOPER_FEEDBACK.md`, `STATUS.md`, `docs/BACKLOG.md` | Feedback queue, resume cursor, task list |
| `.claude/` | Settings (permissions, plugins, hooks), `requirements.json`, rules, skills (`/dev-*`), agents, hooks, `HANDOFF.md` |
| `scripts/preflight.py` | Read-only environment, tool and plugin check |
| `scripts/verify.py` + `verify.config.json` | Quality-gate runner that fails closed and keeps evidence |
| `scripts/check-starter.py` | Validates this setup |
| `.github/` | CI workflow, issue forms, PR template |
| `docs/engineering/` | Commands, testing, delivery and Claude Code configuration |
| `templates/` | Task, evidence and ADR templates |

Details: [commands](docs/engineering/01-commands.md), [testing](docs/engineering/02-testing.md), [delivery](docs/engineering/03-delivery.md), [Claude Code configuration](docs/engineering/04-claude-code.md).

## Before the GitHub flow works
Replace `<org>/<repo>` in `.github/ISSUE_TEMPLATE/config.yml`, enable Discussions with an `ideas` category, and create the labels `type:task`, `type:feedback`, `type:bug`, `status:planned`, `status:open` and `status:needs-triage`. Preflight reports each of these. Deployment is deliberately not included; add a separate approved workflow when the project needs one.
