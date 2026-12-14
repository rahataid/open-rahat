---
name: dev-cleanup
description: Close out a merged task, tidying its branch, statuses, handoff and services after the developer merges the pull request.
disable-model-invocation: true
---

# dev-cleanup

Run after the developer merges a task's pull request. The task or branch is in `$ARGUMENTS`; without it, use the current branch or ask. It tidies bookkeeping only, not code.

1. `git status` must be clean. If not, stop and report; never stash, reset or discard.
2. Confirm the merge: `gh pr view <branch> --json state,headRefOid,url`. The state must be MERGED. Without `gh` or a remote, `git branch --merged main` must list the branch. Otherwise stop. If `git rev-parse <branch>` differs from `headRefOid`, the branch has commits that were not merged: keep it and report them.
3. `git switch main`, then `git pull --ff-only` if there is a remote. If it fails, stop and ask.
4. `git branch -d <branch>`. If git refuses (usual after a squash merge), say so and ask before using `-D`.
5. Ask before each of these: deleting the remote branch, and deleting the task's evidence in `.artifacts/verification/<task>/`. If settings block a command, give it to the developer.
6. Update the records: plan Status and `docs/BACKLOG.md` row to DONE only if every acceptance criterion was met and its checks passed (otherwise leave them and say why); `.claude/HANDOFF.md` to `Status: NONE` if it is about this task; `STATUS.md` log row and next action. With a remote, run `python3 scripts/gh-pull.py` to refresh issue states. Leave these edits uncommitted: the next task's branch commits them. Never commit or push to main.
7. If `docker_required` is true, run `docker compose down`. Never add `-v`: volumes hold data.
8. Report what was removed, what was kept and why. Never touch other branches, `docs/project/ideas/` or `docs/decisions/`. After a major feature, suggest `/simplify` or `/ponytail-audit` for the code.
