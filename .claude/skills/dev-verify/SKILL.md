---
name: dev-verify
description: Run the task's verification gates and capture evidence.
disable-model-invocation: true
---

# dev-verify

Read docs/engineering/02-testing.md and the task criteria. Inspect the diff including untracked files. Choose profiles from scripts/verify.config.json (base always; add ui for any UI change and others as applicable). Run python3 scripts/verify.py --task TASK-ID with repeated --profile flags. Inspect logs and failing tests, assign fixes, rerun. Use independent QA where available. A profile with no commands is BLOCKED, not passed. Record evidence with templates/EVIDENCE.md and the exact status; nothing is accepted without developer review.

Arguments: $ARGUMENTS
