# ADR-006: Custody and networks

- Status: **accepted** (production custody deliberately deferred)
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
Custody carries legal and financial risk. Nothing before P2-05 needs a real chain.

## Considered options
- **A. Organization-controlled custody as the direction; fake provider only for now.**
- B. Platform-held keys.
- C. Choose chain and custody product now.

## Decision
A. Development, tests and CI use a fake payment provider. EVM and Stellar are later provider targets, neither mandatory. Local chain nodes need approval with P2-05; testnets need separate approval. **No production custody, mainnet or real funds are approved.**

## Rationale
B makes the platform a custodian. C decides before the information exists.

## Consequences
Chain-specific behaviour such as finality is unproven until adapters are built.

## Affected boundaries
Signer, treasury, blockchain providers.

## Security and privacy risks
The fake provider can hide real-world failure modes; unknown, timeout and reorg cases must be simulated.

## Migration and rollback
Providers sit behind ports.

## Acceptance tests
No key material or live endpoint exists in the repository or CI. Production custody needs a new ADR with legal, custody and security review.
