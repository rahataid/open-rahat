# ADR-007: Licence and IP

- Status: **proposed**: developer approved direction B; legal sign-off pending
- Date: 2026-12-08
- Owner: developer and legal (not yet named)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08 (direction only)
- Supersedes: nothing

## Context
OpenRahat is meant to be open source. Existing Rahat repositories do not all declare the same licence, and rights to reuse existing code are not yet confirmed.

## Considered options
| Option | Effect |
|---|---|
| A. MPL-2.0 for everything public | Matches the core; file-level copyleft also applies to the SDK |
| **B. MPL-2.0 engine; Apache-2.0 for plugin SDK and contracts (recommended)** | Keeps engine changes open; easy for plugin authors |
| C. Apache-2.0 for everything new | Most permissive; copied MPL files stay MPL |
| D. AGPL-3.0 engine | Strongest for hosted use; may deter adopters |

## Decision (proposed)
B. Contributions require a DCO sign-off.

Developer approval settles the preferred direction only. This record stays unaccepted until a named legal reviewer signs off.

Until accepted: no code is copied from legacy or `rahat-v2` repositories, packages are marked private and `UNLICENSED`, and nothing is published.

## Rationale
Follows the strategy default of keeping existing MPL-2.0 obligations and the register's preference for a permissive SDK.

## Consequences
Package boundaries must keep Apache-2.0 packages free of MPL-2.0 source.

## Affected boundaries
Every package manifest, the extension SDK, any reused code.

## Security and privacy risks
Publishing code without rights to it. Internal inventory notes in `docs/inventory/` must never be published.

## Migration and rollback
Easy before the first publication, very hard after outside contributions.

## Acceptance tests
Every package declares a licence; a dependency licence check passes in CI before first publication.
