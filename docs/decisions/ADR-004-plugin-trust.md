# ADR-004: Plugin trust model

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
Community extensions must not gain core privileges. See `docs/architecture/02-plugins.md`.

## Considered options
- **A. Reviewed native plugins in the host; community plugins run remotely with scoped access.**
- B. All plugins as in-process npm packages.
- C. All plugins remote, including first-party ones.

## Decision
A. Native plugins are trusted, reviewed and built into the host. Remote plugins run outside it with their own identity, explicit tenant grants, quotas and revocation. A manifest requests permissions and never grants them. No plugin gets private keys, broad database credentials or unrestricted signing.

## Rationale
JavaScript modules are not a sandbox, so B trusts every author. C slows first-party delivery for no gain.

## Consequences
Community authors cannot ship in-process code to shared Cloud. Self-hosted operators may choose to, at their own risk.

## Affected boundaries
Plugin runtime, capability registry, UI shell.

## Security and privacy risks
A compromised native plugin has host privileges, so review and provenance matter. A valid signature does not show behaviour is safe.

## Migration and rollback
A native plugin can later move to remote behind the same contract.

## Acceptance tests
Ungranted capability is denied; revoke takes effect; duplicate IDs, cycles and incompatible versions are rejected.
