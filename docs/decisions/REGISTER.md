# Decision register

Blueprint recommendations are not approved ADRs. Developer may amend. Store accepted decisions in numbered ADR files. Mark pending decisions before coding affected functionality.

| ID | Decision | Proposed direction | State |
|---|---|---|---|
| [ADR-001](ADR-001-architecture.md) | Architecture | One public engine; separate cloud plane | accepted 2026-12-08 |
| [ADR-002](ADR-002-workspace-and-versions.md) | Workspace and versions | pnpm/Nx NestJS/React/Prisma; inspect existing repos | accepted 2026-12-08 |
| [ADR-003](ADR-003-tenancy.md) | Tenancy | isolated cloud workloads first | accepted 2026-12-08 |
| [ADR-004](ADR-004-plugin-trust.md) | Plugin trust | trusted native; isolated remote community | accepted 2026-12-08 |
| [ADR-005](ADR-005-financial-ownership.md) | Financial ownership | separate finance and billing; protected signer | accepted 2026-12-08 |
| [ADR-006](ADR-006-custody-and-networks.md) | Custody and networks | organization-controlled; fake adapter first | accepted 2026-12-08 |
| [ADR-007](ADR-007-license-and-ip.md) | License/IP | existing rights audit; public SDK permissive if feasible | direction approved 2026-12-08; legal pending |
| ADR-008 | Workflow engine | evaluate Temporal vs existing queue stack | [deferred](DEFERRED.md) 2026-12-08 |
| ADR-009 | AI privacy/model | optional fake/local/BYOK; scoped tools | [deferred](DEFERRED.md) 2026-12-08 |
| ADR-010 | Commercial pricing/grace | separate subscription policy; aid continuity | [deferred](DEFERRED.md) 2026-12-08 |
| [ADR-011](ADR-011-coding-strategy.md) | Coding strategy | developer-owned | accepted 2026-12-08 |
| ADR-012 | Data governance | data residency/retention, PII off-chain | [deferred](DEFERRED.md) 2026-12-08 |
| ADR-013 | Ledger and reservation | double entry, exact money, transaction state machine | [deferred](DEFERRED.md) 2026-12-08 |
| [ADR-014](ADR-014-release-and-ci.md) | Release and CI | required real checks and human gates | accepted 2026-12-08 |
| ADR-015 | Base codebase | build fresh here; [ADR-015](ADR-015-base-codebase.md) | accepted 2026-12-08 |

## ADR template
Title, status, date, owner, context, considered options, decision, rationale, consequences, affected boundaries, security/privacy risks, migration/rollback, acceptance tests, developer approval reference, supersedes. Do not silently change accepted ADRs.
