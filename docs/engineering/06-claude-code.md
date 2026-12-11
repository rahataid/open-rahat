# Claude Code configuration

Layout follows the official [`.claude` directory reference](https://code.claude.com/docs/en/claude-directory). Only starter-related, shareable configuration is committed; personal and third-party settings go in `.claude/settings.local.json` (gitignored) or `~/.claude/`.

## Layout
| Path | Committed | Purpose |
|---|---|---|
| `CLAUDE.md` | yes | Always-on operating contract |
| `.claude/settings.json` | yes | Model, effort, permission allow/deny, Stop hook |
| `.claude/settings.local.json` | no | Personal overrides, extra plugins, local paths |
| `.claude/rules/*.md` | yes | Topic rules; `paths:` frontmatter scopes finance, frontend and agents rules to their code |
| `.claude/skills/<name>/SKILL.md` | yes | Explicit slash commands (`disable-model-invocation: true`) |
| `.claude/agents/*.md` | yes | Subagents: architect, implementer, QA, UI QA, security, finance review |
| `.claude/hooks/stop-reminder.py` | yes | Script run by the Stop hook declared in `settings.json` |
| `.claude/HANDOFF.md` | yes | Resume note for a stuck or interrupted task |
| `.claude/launch.json` | yes | Dev servers (`web` 3000, `api` 3001) for the desktop app's built-in browser |
| `~/.claude/projects/<project>/memory/MEMORY.md` | no | Auto memory index (see below) |

Slash commands: `/rahat-start`, `/rahat-next [task]`, `/rahat-verify [task]`, `/rahat-ui-check [task]`, `/rahat-feedback`, `/rahat-handoff`, `/rahat-plugin`, `/rahat-finance`, `/rahat-agent`, `/rahat-cloud`, `/rahat-review`, `/rahat-issue [discussion|task ID|text]` (`gh issue create` always prompts and needs developer approval).

## Handoff
When a task is stuck (same failure twice, undecided blocker, needed approval) or a session ends mid-task, run `/rahat-handoff`. It overwrites `.claude/HANDOFF.md` with `Status: ACTIVE`, the task, branch, evidence, what failed, decisions needed and the next command, and adds a STATUS.md row. `/rahat-start`, `/rahat-next` and `python3 scripts/preflight.py` read it and warn while it is ACTIVE; set `Status: NONE` when the work is resumed and finished. STATUS.md stays the project-level cursor; HANDOFF.md is the single in-flight task.

## Memory
- Auto memory lives outside the repository in `~/.claude/projects/<project>/memory/`. `MEMORY.md` there is an index, one line per topic file; only its first 200 lines (25 KB) load each session. Topic files hold one fact each.
- Keep project rules in `CLAUDE.md` and `.claude/rules/`, task state in `STATUS.md` and `HANDOFF.md`. Do not save secrets, beneficiary data or anything the repository already records.
- Subagent memory (`memory: project` in an agent's frontmatter) would live in `.claude/agent-memory/<agent>/MEMORY.md`; no agent uses it yet.

## Guardrails
No automatic external MCP config. Permissions deny common destructive patterns and direct reads of common secret files; they are **not** a sandbox (shell commands can bypass patterns), so never rely on them for production isolation. Do not grant bypassPermissions. Push and deploy are performed by the developer or via a reviewed policy change; do not circumvent denies. The Stop hook is advisory only; inspect it before trusting the project. CI and `scripts/verify.py` are the real gates. Hook behavior depends on the installed Claude Code version and Python 3; use `/doctor`, `/model`, `/effort`, `/permissions` and `/hooks` to verify. Missing tools or plugins are never installed silently: `python3 scripts/preflight.py` lists them with the install command, Claude asks the developer first, and `--ask` prompts y/N per tool in a terminal. Plugins enabled in `settings.json` or `settings.local.json` are checked against `~/.claude/plugins/installed_plugins.json`.
