# Mandatory verification and definition of done

## Agent workflow
Implementer writes regression/acceptance tests, runs targeted checks; independent QA agent reviews criteria and runs real commands against integrated branch; security reviewer checks trust boundaries. Lead resolves failures and reruns final gates. If subagents unavailable, perform separately labelled self-review, disclose lack of independence. No test result inferred from code inspection. Never modify tests to hide defects, use skip/only, remove assertions, bypass auth or stub core business logic. Fake only external rails/models for normal local E2E; real domain, API, DB and browser required.

## Test levels
- Unit: business invariants, schema, domain transitions, exact amounts, permission predicates.
- Integration: real local PostgreSQL, migration, transaction isolation, worker/outbox retry and idempotency.
- Contract: public SDK, manifest lifecycle, API/event schema and provider behavior.
- Security: cross-tenant and object auth, denied plugin/agent scope, no direct signing, webhook replay, secret leaks, XSS/SSRF where applicable.
- E2E: Playwright browser against actual locally running app/API, synthetic fixtures, independent test tenant. UI changes always require E2E including changed behavior and regression of affected journey. No static screenshots alone; no fully mocked UI acceptance.
- Financial: ledger invariants, exact money, concurrent reserve, self-approval, idempotency, unknown outcomes, reconciliation, signer denies. Chain tests on local chain only if applicable.
- Agent: deterministic fake model fixtures, tool selection, scoped grants, injection resistance, disabled model, approvals, budget caps, trace. Optional live-model eval only developer approved with synthetic data and explicit spend cap.
- Billing: simulated processor signed webhook, duplicates/out-of-order, entitlement cache/grace, no interference with finance.

## UI evidence
Run browser E2E for every UI change: happy path, invalid/empty/loading/error states, permissions, tenant switching, keyboard/focus, responsive viewport (desktop/mobile), accessibility scan; inspect actual screenshots and browser console/network. Use stable accessible locators, wait for meaningful readiness, no arbitrary sleeps. Capture before/after if existing UI, after otherwise; save Playwright HTML report, screenshots and trace for failures. Never claim visually checked without opening screenshot/browser. If browser unavailable, block UI acceptance; report exact reason. Automated accessibility does not establish full WCAG compliance.

## Required command profiles
`python3 scripts/verify.py --task P1-01 --profile base` runs lint/typecheck/unit/integration/contract/security/build. Add `--profile ui`, `finance`, `agent`, `billing`, `chain` as applicable (repeat flag). `--profile full` includes base, UI, finance, agent, billing; chain explicit. All task profiles implicitly include base. Full is required before release/phase exit once all suites exist; earlier phases use base + implemented relevant profiles, explicitly document future suites. UI profile includes Playwright E2E and a11y. Test artifacts under `.artifacts/verification/<task>/<run-id>/`; runner logs commands and exit codes plus tracked/untracked source fingerprint before/after. Any failure or change during check blocks pass; re-run after fixes. CI should use clean checkout and run full applicable checks. Evidence fingerprint is a convenience, not cryptographic attestation; CI is authoritative.

## Acceptance
Task ID, branch/diff, expected behavior, actual commands and exits, evidence path, test coverage gaps, security review, developer feedback disposition. No completion if required suite missing, flaky, skipped or failed. Record NOT RUN with reason. No unapproved commit/push. Use template. Phase approval separate from test pass. Human reviews approval-sensitive changes. Mandatory manual review of screenshots and risk decisions remains outside script.
