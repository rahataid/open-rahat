# Claude Code configuration

Layout follows the official [`.claude` directory reference](https://code.claude.com/docs/en/claude-directory). Only shareable configuration is committed; personal settings go in `.claude/settings.local.json` (gitignored) or `~/.claude/`.

| Path | Committed | Purpose |
|---|---|---|
| `CLAUDE.md` | yes | Always-on operating contract |
| `.claude/settings.json` | yes | Model, effort, permissions, enabled plugins and marketplaces, hooks |
| `.claude/settings.local.json` | no | Personal overrides and local paths |
| `.claude/requirements.json` | yes | Tools the project needs (git, python3, gh, ...) with install hints |
| `.claude/rules/*.md` | yes | Topic rules; add `paths:` frontmatter to scope a rule to part of the code |
| `.claude/skills/<name>/SKILL.md` | yes | Slash commands. Only you start them (`disable-model-invocation: true`), except `dev-handoff`, which Claude can also run when stuck |
| `.claude/agents/*.md` | yes | Subagents: architect, implementer, qa-engineer, ui-qa, security-reviewer |
| `.claude/hooks/*.py` | yes | `session-start.py` (preflight into context) and `stop-reminder.py`, wired in `settings.json` |
| `.claude/HANDOFF.md` | yes | Resume note for a stuck or interrupted task |
| `Dockerfile`, `compose.yaml`, `.dockerignore` | yes, once the project starts | The Docker environment for every service; created by the scaffold task (see `05-docker.md`) |
| `~/.claude/projects/<project>/memory/MEMORY.md` | no | Auto memory index |

Slash commands: `/dev-start`, `/dev-pull [#issue]`, `/dev-next [task|#issue]`, `/dev-verify [task]`, `/dev-ui-check [task]`, `/dev-feedback`, `/dev-handoff`, `/dev-issue [discussion|task ID|text]`, `/dev-review`, `/dev-cleanup [task|branch]`. The `dev-` prefix avoids clashes with built-in commands such as `/feedback` and `/review`.

## How Claude detects tools and plugins
1. **At every session start** the `SessionStart` hook runs `python3 scripts/preflight.py --brief --json` and adds the result to Claude's context: blockers, warnings, an active handoff, and each missing tool or plugin with its install command. It is advisory and never fails the session.
2. **Tools** come from `.claude/requirements.json` plus the stack detected from project files (`package.json`, `.node-version`/`.nvmrc`, lockfiles, `go.mod`, `Cargo.toml`, Dockerfile/compose), with versions compared to the pinned ones. Once `docker_required` is true, the stack comes from the Docker image and only Docker is checked.
3. **Plugins** are every entry in `enabledPlugins` (settings.json or settings.local.json), checked with `claude plugin list --json`, falling back to `~/.claude/plugins/installed_plugins.json`. A plugin enabled in committed settings is not installed automatically: a teammate must run `claude plugin marketplace add <repo>` and `claude plugin install <name>@<marketplace> --scope project` (or `/plugin install` inside Claude Code), then `/reload-plugins`. `check-starter.py` fails if an enabled plugin's marketplace is not declared in `extraKnownMarketplaces`.
4. **Installing is always the developer's call.** Claude asks which missing items to install and runs only the approved command; `preflight.py --ask` does the same with a y/N per tool in a terminal. Nothing is installed silently or with sudo.

Add a plugin: put it in `enabledPlugins` and its source in `extraKnownMarketplaces` in `.claude/settings.json`; preflight then checks it. Third-party plugins run code on every machine that installs them, so review one before enabling it for a team.

## Handoff
When a task is stuck (same failure twice, undecided blocker, needed approval) or a session ends mid-task, run `/dev-handoff`. It overwrites `.claude/HANDOFF.md` with `Status: ACTIVE`, the task, branch, evidence, what failed, decisions needed and the next command, and adds a STATUS.md row. `/dev-start`, `/dev-next` and preflight read it and warn while it is ACTIVE; set `Status: NONE` when the work is finished. STATUS.md is the project-level cursor; HANDOFF.md is the single in-flight task.

## Memory
Auto memory lives outside the repository in `~/.claude/projects/<project>/memory/`. `MEMORY.md` there is an index with one line per topic file; only its first 200 lines (25 KB) load each session. Keep project rules in `CLAUDE.md` and `.claude/rules/`, task state in `STATUS.md` and `HANDOFF.md`, and never save secrets, personal data or anything the repository already records. Subagent memory (`memory: project` in an agent's frontmatter) would live in `.claude/agent-memory/<agent>/MEMORY.md`; no agent uses it yet.

## Guardrails
No automatic external MCP config. Permissions deny common destructive patterns and direct reads of secret files; they are **not** a sandbox (shell commands can bypass patterns), so never rely on them for production isolation. Do not grant bypassPermissions. `git push` is denied as shipped; a developer who wants the agent to push task branches changes this ([project setup](06-project-setup.md), Getting started). Deploy stays with the developer. Hooks are advisory; inspect them before trusting a project. CI and `scripts/verify.py` are the real gates. Use `/doctor`, `/model`, `/effort`, `/permissions` and `/hooks` to verify configuration.
