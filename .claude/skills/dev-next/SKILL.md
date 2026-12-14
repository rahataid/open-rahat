---
name: dev-next
description: Plan and implement the next authorized, bounded backlog task.
disable-model-invocation: true
---

# dev-next

Read .claude/HANDOFF.md (resume it first if Status is ACTIVE). Run python3 scripts/preflight.py (stop on blockers; report warnings; ask the developer before installing any missing tool or plugin, then re-run). Read STATUS.md, DEVELOPER_STRATEGY.md, DEVELOPER_FEEDBACK.md, docs/BACKLOG.md and the task's plan in docs/project/plans/ (keep it current as scope or steps change). Identify the next dependency-ready task, or the task ID or issue number (#N) in the arguments. Implement only a task whose docs/BACKLOG.md row is APPROVED (via /dev-pull) or that the developer authorizes in chat now; a GitHub label alone is not authorization. If neither, propose a plan, point to /dev-pull and stop. Once the project has started (docker_required true in scripts/verify.config.json), reflect every change in Dockerfile, compose.yaml and .dockerignore and test it in Docker (python3 scripts/verify.py runs the gates through docker compose); before that, do not add Docker files. Work on a feat/<n>-<slug>, fix/ or chore/ branch, never on main. Assign independent agents by disjoint file ownership, write tests first, implement, verify, fix, record evidence and request review. Then commit and push the task branch, send the developer the summary of all work on it, and open its PR (CLAUDE.md, Authority). No unapproved phase advancement.

Arguments: $ARGUMENTS
