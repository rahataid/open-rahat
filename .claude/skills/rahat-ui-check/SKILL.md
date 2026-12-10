---
name: rahat-ui-check
description: Validate UI changes in real browser E2E with visual and accessibility evidence.
disable-model-invocation: true
---

# rahat-ui-check

Read docs/engineering/05-ui.md and 03-testing.md. Start local app with synthetic fixtures and fake external services; no prod. Map acceptance to E2E IDs, add regression tests, run verify.py with --profile ui. Inspect actual screenshots and browser console/network at desktop/mobile; check keyboard, a11y, loading/error/empty/forbidden states. Save report paths; missing browser blocks UI acceptance. Ask developer for design feedback.

Arguments: $ARGUMENTS
