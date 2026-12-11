Closes #<issue>

## Summary
<!-- What and why. One focused vertical slice per PR. -->

## Verification
<!-- Exact commands, exit codes, and links to evidence/artifacts. Do not claim a check that did not run. -->
- [ ] `python3 scripts/verify.py --task <ID>` passed (in Docker once the project has started; plus `--profile` entries listed on the issue)
- [ ] Once the project has started: Dockerfile, compose.yaml and .dockerignore updated for every runtime, dependency, port, env or healthcheck change (or: no Docker impact)
- [ ] UI changes: browser E2E, accessibility scan and screenshots inspected
- [ ] Security- or data-sensitive changes: independent review recorded

## Safety
- [ ] No secrets, keys or personal data
- [ ] STATUS.md / feedback resolution updated
