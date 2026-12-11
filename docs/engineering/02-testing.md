# Verification and definition of done

## Agent workflow
The implementer writes regression and acceptance tests first and runs targeted checks. An independent `qa-engineer` reviews the criteria and runs real commands against the integrated branch; `security-reviewer` checks trust boundaries. The lead resolves failures and reruns the final gates. If subagents are unavailable, do a separately labelled self-review and disclose the lack of independence. No test result is inferred from code inspection. Never modify tests to hide defects, use skip/only, remove assertions, bypass auth or stub core business logic. Fake only external services; use the real domain, API, database and browser for E2E.

## Test levels
Choose the levels your project needs and define each as a profile in `scripts/verify.config.json`.
- **Unit:** business invariants, schema, state transitions, permission predicates.
- **Integration:** real local database or services (disposable), migrations, retries and idempotency.
- **Contract:** public API, event and schema compatibility.
- **Security:** object-level authorization, secret leaks, injection, dependency audit.
- **E2E:** browser tests against the actual local app and API with synthetic fixtures. UI changes always need E2E covering the change and a regression of the affected journey. Static screenshots alone and fully mocked UI acceptance do not count.

## UI evidence
For every UI change run browser E2E for the happy path, invalid, empty, loading and error states, permissions, keyboard and focus, and desktop and mobile viewports, plus an accessibility scan. Inspect the actual screenshots and the browser console and network. Use stable accessible locators and wait for meaningful readiness, never arbitrary sleeps. Save the HTML report, screenshots and traces for failures. Never claim a visual check without opening the screenshot or browser. If no browser is available, UI acceptance is blocked; report the exact reason. Automated accessibility scans do not establish full WCAG compliance.

## Docker
There are no Docker files until the project starts. From the scaffold task on (`docker_required` true in `scripts/verify.config.json`), everything is composed and tested in Docker: the gates run inside the `verify` service of `compose.yaml`, and any service the tests need (database, queue, the app itself) is a compose service with a healthcheck that `verify` waits for. Evidence from a run outside Docker (`--host-only`) is then recorded as BLOCKED. Each change updates the `Dockerfile`, `compose.yaml` and `.dockerignore` it affects, and the PR says what changed there. Details: `05-docker.md`.

## Running the gates
`python3 scripts/verify.py --task ID` runs `base` (before the project starts, directly on the host; afterwards it validates `compose.yaml` and runs it in the container); repeat `--profile NAME` for more, or `--profile full` for all configured profiles. Evidence goes to `.artifacts/verification/<task>/<run-id>/` with commands, exit codes and a tracked/untracked source fingerprint before and after. A failure, an unconfigured profile, or a change during the run is BLOCKED; re-run after fixes. CI runs the same command on a clean checkout and is authoritative; the report's `environment` is `host` before the project starts, then `docker` (host orchestration) with a nested `container` report; the fingerprint is a convenience, not cryptographic attestation.

## Acceptance
Task ID, branch/diff, expected behavior, actual commands and exits, evidence path, coverage gaps, security review and feedback disposition (`templates/EVIDENCE.md`). No completion if a required suite is missing, flaky, skipped or failed; record NOT RUN with the reason. No unapproved commit or push. Phase approval is separate from a test pass, and a human reviews approval-sensitive changes and screenshots.
