---
paths:
  - "plugins/fund-management/**"
  - "services/**"
  - "providers/**"
  - "smart-contracts/**"
  - "workflows/disbursement/**"
---

# Finance

Read docs/architecture/03-finance-blockchain.md. Exact amounts, double-entry, tenant/project scope, idempotency, maker/checker and deterministic policy. No live funds or key material. Agent cannot sign/approve. Finance gate and independent review required; local chain tests if contract changes.
