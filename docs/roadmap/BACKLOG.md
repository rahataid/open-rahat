# Ordered implementation backlog

All tasks initially PLANNED; no code generated. P0 is plan-only until developer approves. Each task uses `templates/TASK.md` and evidence. Dependencies listed are minimum; lead can split but not silently expand. No production or real funds. Phase exits require developer acceptance and actual applicable gates.

| ID | Deliverable | Depends on | Acceptance criteria |
|---|---|---|---|
| P0-01 | Inventory + developer strategy | none | target repo, git status, approvals, risks and defaults recorded |
| P0-02 | ADRs + stack selection | P0-01 | compatible pinned versions, license/custody/tenancy decisions or documented deferral; local fake only |
| P0-03 | Scaffold workspace | P0-02 | package manager/lockfile, apps, contracts, lint/typecheck/build/unit, CI baseline; actual run |
| P0-04 | Local dev infra + test harness | P0-03 | disposable DB, health checks, synthetic seed, integration/contract/security suites, Playwright runner; no production config |
| P1-01 | Core identity/org/project | P0-04 | tenant-scoped API, role checks, cross-tenant negatives |
| P1-02 | Core events/audit | P1-01 | outbox/inbox, correlation IDs, retry/dedupe, redacted audit |
| P1-03 | Plugin manifest and registry | P1-01 | schema, DAG, duplicates/cycles/version mismatch, activation scoped |
| P1-04 | Capability registry and policy | P1-03 | typed schemas, explicit grants, tenant scope, denied calls |
| P1-05 | Web shell and plugin UI | P1-01,P1-03 | E2E-01/02; keyboard/mobile/visual proof |
| P1-06 | Beneficiary plugin (synthetic) | P1-04,P1-05 | scoped create/read, aggregate, permission, no PII leak; E2E |
| P2-01 | Finance ledger and budgets | P1-01,P1-02 | exact arithmetic, double entry, reservation concurrency, cross-tenant tests |
| P2-02 | Disbursement + approvals | P2-01,P1-04 | immutable intent, maker/checker, policy, idempotency and audit |
| P2-03 | Fake rail + reconciliation | P2-02 | simulated settlement, unknown/retry/dedupe/reorg tests, no real funds |
| P2-04 | Fund management UI | P2-03,P1-05 | E2E-03/04; real browser/API/DB; ledger assertions |
| P2-05 | Signer/chain ports | P2-03 | no key access; local fake + scoped intent; chain adapter proof separately approved |
| P3-01 | CVA minimal project plugin | P2-04 | requests finance via API, no direct DB/signing; E2E |
| P3-02 | AA extension point | P1-04,P2-03 | fake weather provider, approved threshold, proposal only |
| P3-03 | C2C adapter + migration plan | P2-05 | existing service inventory, no rewrite without ADR; fake workflow |
| P3-04 | Durable workflow proof | P2-03 | crash recovery, approval wait, retry/idempotency; ADR engine |
| P4-01 | Read-only agent runtime | P1-04,P2-04 | fake model summary, denied tool, trace, disabled AI works |
| P4-02 | MCP adapter | P4-01 | authenticated tool discovery, filtered scopes, input validation |
| P4-03 | AA agent proposal | P3-02,P4-01 | deterministic policy, injection tests, cannot self-approve |
| P4-04 | Agent UI | P4-01 | E2E-05, evidence IDs, errors, disabled state |
| P5-01 | Cloud control plane bootstrap | P1-01 | separate workspace/repo and DB, public engine dependency only |
| P5-02 | Entitlement + metering | P5-01 | local policy independent, signed snapshots, minimal usage |
| P5-03 | Billing fake processor | P5-02 | subscription lifecycle, replay, grace, no aid fund impact |
| P5-04 | Provisioning/console | P5-03 | isolated workloads, idempotent setup, E2E-06, export path |
| P6-01 | Remote plugin gateway | P1-04 | scoped auth, revocation, rate limits, signed event, isolation |
| P6-02 | Example community plugin | P6-01,P3-02 | E2E-07, no shared DB; declarative UI |
| P6-03 | Extension Hub catalog | P6-02 | manifest validation, version, signatures/provenance, revocation |
| P6-04 | SDK + scaffold CLI | P6-03 | independent developer builds/tests sample plugin |
| P7-01 | Hardening + release candidate | all applicable | threat model, security/contract review, backup restore, license, full gates |

## Phase gates
P0: reproducible scaffold, actual scripts and local test env. P1: core + plugin lifecycle + browser shell. P2: first complete finance vertical slice with fake provider, ledger and security review. P3: project plugins and workflows, no live rails. P4: optional agents/MCP with real safety tests. P5: cloud commercial separation proven. P6: community remote plugin sample and governance. P7: independent review, production readiness decisions (not production authorization). New tasks require ID, dependency, acceptance and owner; mark NOT RUN/BLOCKED honestly. Prioritize first working vertical slice over building every folder.
