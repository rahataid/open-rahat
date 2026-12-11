---
name: dev-ui-check
description: Validate UI changes in a real browser with visual and accessibility evidence.
disable-model-invocation: true
---

# dev-ui-check

Read docs/engineering/02-testing.md (UI evidence). Start the app locally with synthetic fixtures and fake external services; never production. Map acceptance criteria to E2E tests, add regression tests, and run python3 scripts/verify.py --profile ui. Inspect actual screenshots plus browser console and network at desktop and mobile sizes; check keyboard, accessibility, and loading, error, empty and forbidden states. Save report paths. A missing browser blocks UI acceptance. Ask the developer for design feedback.

Arguments: $ARGUMENTS
