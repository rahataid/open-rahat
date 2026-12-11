---
name: dev-verify
description: Run the task's verification gates and capture evidence.
disable-model-invocation: true
---

# dev-verify

Read docs/engineering/02-testing.md and the task criteria. Inspect the diff including untracked files. Choose profiles from scripts/verify.config.json (base always; add ui for any UI change and others as applicable). Run python3 scripts/verify.py --task TASK-ID with repeated --profile flags; once docker_required is true (scripts/verify.config.json) it validates compose.yaml and runs the gates inside Docker (docker compose run --rm --build verify); a --host-only run is then never evidence and unavailable Docker is BLOCKED. Confirm the Dockerfile and compose.yaml reflect the change. Inspect logs and failing tests, assign fixes, rerun. Use independent QA where available. A profile with no commands is BLOCKED, not passed. Record evidence with templates/EVIDENCE.md and the exact status; nothing is accepted without developer review.

Arguments: $ARGUMENTS
