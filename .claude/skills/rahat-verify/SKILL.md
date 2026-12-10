---
name: rahat-verify
description: Run actual task verification and capture evidence.
disable-model-invocation: true
---

# rahat-verify

Read testing docs and task criteria. Inspect diff including untracked files. Choose required profiles (base always; UI for any UI change; finance/agent/billing/chain as applicable). Run python3 scripts/verify.py --task TASK-ID --profile base with additional repeated profile flags. Do not run full suites before they exist; record missing requirements. Inspect logs and failing tests, assign fixes, rerun. Use independent QA where available. Record evidence and exact status; no accepted claim without developer review.

Arguments: $ARGUMENTS
