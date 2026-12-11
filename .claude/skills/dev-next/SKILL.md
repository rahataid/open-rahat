---
name: dev-next
description: Plan and implement the next authorized, bounded backlog task.
disable-model-invocation: true
---

# dev-next

Read .claude/HANDOFF.md (resume it first if Status is ACTIVE). Run python3 scripts/preflight.py (stop on blockers; report warnings; ask the developer before installing any missing tool or plugin, then re-run). Read STATUS.md, DEVELOPER_STRATEGY.md, DEVELOPER_FEEDBACK.md and docs/BACKLOG.md. Identify the next dependency-ready task, or the task ID in the arguments. Confirm authorization and scope; if absent, propose a plan and stop. Assign independent agents by disjoint file ownership, write tests first, implement, verify, fix, record evidence and request review. No unapproved phase advancement.

Arguments: $ARGUMENTS
