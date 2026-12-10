# Starter package validation

- Required paths, JSON parsing, Python syntax, skill and subagent metadata: PASS.
- Verification runner profile-selection self-test: PASS.
- Negative test: required pnpm scripts absent → exit 1 / BLOCKED, all nine base + UI checks logged as NOT RUN: PASS.
- Stop reminder hook: local sample input returned valid JSON: PASS.

These are tests of this starter package, not the OpenRahat application. Claude Code itself was not executed here. No application source, dependencies, live providers, browser application E2E, or financial execution was tested. Claude must verify installed CLI compatibility, scaffold actual scripts and run application checks in the developer environment. The CI file is a template, not an active workflow. All manifests are illustrative.
