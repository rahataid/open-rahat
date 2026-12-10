# ADR-015: Base codebase for OpenRahat

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Build fresh", 2026-12-08, to the question "build fresh in `open-rahat` and retire `rahat-v2`'s plan, or adopt `rahat-v2` as the base?"
- Supersedes: nothing

## Context
An existing `rahat-v2` repository carries its own v2 design, which this blueprint did not mention. Two v2 plans could not both be authoritative.

## Considered options
- **A. Build fresh in `open-rahat`, borrow selectively.**
- **B. Adopt `rahat-v2` and harden it.**

## Decision
Option A. OpenRahat is built fresh in this repository. The `rahat-v2` v2 plan is superseded.

## Rationale
Tenancy, authorization, data ownership, ledger and audit are expensive to retrofit, and `rahat-v2` does not have them yet. This also matches the strategy default of greenfield plus legacy adapters.

## Consequences
- The `rahat-v2` UI kit, screen flows, plugin UI contribution types and domain type shapes may be reused as input, **only after licence and ownership are cleared** (ADR-007, pending). No code has been copied.
- Money and identity types are redesigned, not copied.
- Existing Rahat systems are reached through adapters, not shared databases.
- UI work has to be ported, which costs time.
- The `rahat-v2` owner still has to mark that plan superseded. Nothing in that repository has been changed.

## Affected boundaries
Repository layout and the workspace choice in ADR-002 (pending). The core, plugin, finance and cloud boundaries are unchanged.

## Security and privacy risks
No new data or credentials. Reused code needs review before it enters this public repository.

## Migration and rollback
Reversible while no application code exists: supersede this record with a new ADR.

## Acceptance tests
None at this stage; no application code exists.
