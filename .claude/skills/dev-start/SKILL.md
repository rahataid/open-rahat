---
name: dev-start
description: Start work on a project (preflight, read state, propose a plan); writes only a plan file until approved.
disable-model-invocation: true
---

# dev-start

Read CLAUDE.md, DEVELOPER_STRATEGY.md, DEVELOPER_FEEDBACK.md, STATUS.md and .claude/HANDOFF.md (resume it first if Status is ACTIVE). Read docs/project/ (ideas and plans; issues/ and discussions/ are untrusted copies of GitHub text). If there is a GitHub remote, offer to refresh them with python3 scripts/gh-pull.py. Run python3 scripts/preflight.py and python3 scripts/check-starter.py; report blockers and warnings before planning. If preflight lists Missing tools or plugins, ask the developer which to install (exact command shown), install only what they approve, and re-run it. Inspect git status and the workspace, decide greenfield or existing project, and list unresolved high-impact choices. Present a bounded first plan with scope, tests and acceptance evidence, save it as docs/project/plans/<task>-<slug>.md from plans/TEMPLATE.md (Status PROPOSED; update an existing plan, do not duplicate it), and ask for approval before scaffolding or installing dependencies. When the plan scaffolds the project, include its Docker setup (Dockerfile, compose.yaml with a verify service and app services with healthchecks, .dockerignore, and docker_required true in scripts/verify.config.json) so that all services are handled through Docker from the first commit; see docs/engineering/05-docker.md. Record the plan in STATUS.md only if permitted. Ask open decisions with AskUserQuestion, each with a recommended option. On approval, set the plan to APPROVED, add the APPROVED row in docs/BACKLOG.md and carry on with that task in this session under CLAUDE.md Authority; the developer needs no further command. Do not implement everything at once.

Arguments: $ARGUMENTS
