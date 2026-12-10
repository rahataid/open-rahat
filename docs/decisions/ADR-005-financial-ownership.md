# ADR-005: Protected finance domain

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
Aid funds must be protected whoever the caller is. See `docs/architecture/03-finance-blockchain.md`.

## Considered options
- **A. A first-party finance domain with its own data and a separate signer.**
- B. Each project plugin manages its own money movement.
- C. Share one money system with commercial billing.

## Decision
A. Finance alone owns the double-entry ledger, budgets, reservations, disbursements, approvals, idempotency and reconciliation. Plugins and agents can only request. Money uses exact integer or decimal quantities with an explicit asset and precision. Maker and checker are different people. The signer is a separate process with its own credentials and accepts only approved intents. SaaS billing is entirely separate.

## Rationale
B repeats the rules in every plugin. C mixes aid funds with company revenue.

## Consequences
Plugins depend on a finance API. Ledger design details follow in ADR-013.

## Affected boundaries
Finance, signer, plugins, agents, cloud.

## Security and privacy risks
Finance is the highest-value target; changes need independent finance and security review.

## Migration and rollback
Legacy disbursement flows move only after parity and reconciliation checks. No real disbursement runs twice for comparison.

## Acceptance tests
The minimum finance tests in `docs/architecture/03-finance-blockchain.md`, with a fake provider only.
