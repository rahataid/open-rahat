# ADR-003: Tenancy

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
P1-01 builds tenant-scoped identity, organizations and projects. Adding tenancy later is expensive.

## Considered options
- **A. Tenant-aware engine from the first migration; Cloud gives each customer an isolated workload and database.**
- B. Single-tenant engine with no tenant key.
- C. Shared multi-tenant data plane from the start.

## Decision
A. Every tenant-owned record, job, event, cache key and file carries a tenant ID. The tenant comes from the authenticated principal, never from request input. Access is denied by default. PostgreSQL row-level security is evaluated in P1-01 as a second layer.

## Rationale
B forces a rewrite. C puts the highest isolation risk first.

## Consequences
Slightly more work per feature. Higher per-customer cost in Cloud at the start. A shared data plane needs its own reviewed ADR.

## Affected boundaries
Core, every plugin, finance, events, Cloud provisioning.

## Security and privacy risks
Cross-tenant access through a missed filter.

## Migration and rollback
Moving to a shared data plane later is possible because the tenant key already exists.

## Acceptance tests
Tenant B cannot read or act on tenant A's data by UI, API or worker; errors do not reveal that it exists.
