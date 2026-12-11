---
name: rahat-handoff
description: Write .claude/HANDOFF.md so a new session can resume a task that is stuck, blocked or ending.
disable-model-invocation: true
---

# rahat-handoff

Use when a task is stuck (same failure twice, an undecided blocker, a needed approval) or the session is ending mid-task.

1. Overwrite `.claude/HANDOFF.md` using its existing sections and set `Status: ACTIVE`. Fill in: task or issue, branch and last commit, uncommitted paths (`git status`), goal and acceptance, what is done with exact commands, exit codes and evidence paths, what is stuck and what was already tried, decisions needed from the developer, the smallest next step as a reproducible command, and what not to touch.
2. Add one row to the STATUS.md session log and update its Current task and Next action. Record only what actually ran; never claim a check that did not run.
3. Include no secrets, keys or beneficiary data. Do not commit, push or change code to "finish" the handoff.
4. Summarize the handoff to the developer in a few lines. When the work is resumed and finished, set `Status: NONE`.

Arguments: $ARGUMENTS
