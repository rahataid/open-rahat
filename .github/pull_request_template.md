Closes #<issue>

## Summary
<!-- Every piece of work on the branch: what changed and why, and what is not done. One focused vertical slice per PR. Send the developer the same summary before opening the PR. -->

## Verification
<!-- Exact commands, exit codes, and links to evidence/artifacts. Do not claim a check that did not run. -->
- [ ] `python3 scripts/verify.py --task <ID>` passed (in Docker once the project has started; plus `--profile` entries listed on the issue)
- [ ] Once the project has started: Dockerfile, compose.yaml and .dockerignore updated for every runtime, dependency, port, env or healthcheck change (or: no Docker impact)
- [ ] UI changes: browser E2E, accessibility scan and screenshots inspected
- [ ] Security- or data-sensitive changes: independent review recorded

## Safety
- [ ] No secrets, keys or personal data
- [ ] STATUS.md / feedback resolution updated
