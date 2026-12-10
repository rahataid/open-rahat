# ADR-014: Quality gates, CI and release

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
The blueprint's runner always requires integration, contract and security suites, which first exist in P0-04. It judges each script by exit code only, and does not list profiles that were not selected. Its CI template asks for the `full` profile, which needs suites that arrive in P4 and P5.

## Considered options
- **A. Gates grow with the suites; suites that do not exist yet are recorded by hand as NOT IMPLEMENTED.**
- B. Add empty placeholder scripts so `full` passes.

## Decision
A.
- P0-03 is evidenced by running its commands directly. It cannot pass `scripts/verify.py`; the first runner PASS is P0-04.
- P0-03 adds a minimal CI file (frozen install, lint, typecheck, unit, build), not pushed. P0-04 extends it.
- Every test script fails when it finds no tests. P0-04 includes at least a seed environment-guard test, a contract schema test and a secret scan.
- Task evidence lists every suite that does not exist yet as NOT IMPLEMENTED.
- CI runs only implemented profiles and adds `finance`, `agent`, `billing` and `chain` as those suites arrive.
- CI uses read-only tokens, actions pinned to commit SHAs, and no secrets for pull requests from forks. No privileged workflow builds untrusted code.
- A person approves merges of high-risk changes and each phase exit. Publishing and deployment are separate, explicitly approved steps.

## Rationale
B reports success for checks that do not exist.

## Consequences
The CI template is edited when copied in P0-03.

## Affected boundaries
CI, release.

## Security and privacy risks
Test reports must contain no personal or secret data.

## Migration and rollback
Tighten gates as suites arrive; never loosen them to pass.

## Acceptance tests
A failing or missing required script makes the run BLOCKED, and a script with zero tests fails.
