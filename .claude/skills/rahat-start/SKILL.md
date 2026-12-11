---
name: rahat-start
description: Start the OpenRahat project in planning mode.
disable-model-invocation: true
---

# rahat-start

Read START_PROMPT.md and all referenced docs. Read .claude/HANDOFF.md (resume it first if Status is ACTIVE). Run python3 scripts/preflight.py and python3 scripts/check-starter.py; report blockers and warnings before planning. If it lists Missing tools or plugins, ask the developer which to install (exact command shown), install only what they approve, and re-run it. Inspect git status, workspace, tooling, developer strategy and feedback. Identify greenfield/migration and decision blockers. Present Phase 0 plan and ask approval before scaffolding or installing. Record plan in STATUS.md only if permitted. Do not implement all phases at once.

Arguments: $ARGUMENTS
