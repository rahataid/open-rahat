---
name: dev-start
description: Start work on a project (preflight, read state, propose a plan); no changes until approved.
disable-model-invocation: true
---

# dev-start

Read CLAUDE.md, DEVELOPER_STRATEGY.md, DEVELOPER_FEEDBACK.md, STATUS.md and .claude/HANDOFF.md (resume it first if Status is ACTIVE). Run python3 scripts/preflight.py and python3 scripts/check-starter.py; report blockers and warnings before planning. If preflight lists Missing tools or plugins, ask the developer which to install (exact command shown), install only what they approve, and re-run it. Inspect git status and the workspace, decide greenfield or existing project, and list unresolved high-impact choices. Present a bounded first plan with scope, tests and acceptance evidence, and ask for approval before scaffolding or installing dependencies. Record the plan in STATUS.md only if permitted. Do not implement everything at once.

Arguments: $ARGUMENTS
