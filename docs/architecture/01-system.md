# System context and architectural direction

## Product boundaries
One public OpenRahat engine powers self-hosted Community and managed Rahat Cloud. A separate cloud control plane handles subscriptions, commercial invoices, usage, entitlements, provision/upgrade/backup and support. Extension Hub is available to both; catalog access is optional for self-hosted installs. Fund management, blockchain and deterministic workflows function without AI or cloud access (network dependencies depend on configured providers).

```mermaid
flowchart TB
  U[Human web / mobile] --> API[Public API + tenant identity]
  X[External app / agent] --> MCP[MCP / scoped API gateway]
  MCP --> CAP[Capability dispatch + policy]
  A[Optional agent runtime] --> CAP
  W[Durable workflow engine] --> CAP
  API --> CAP
  CAP --> CORE[Core: org, project, identity, plugin registry, audit]
  CAP --> P[Domain plugins: CVA, AA, C2C, beneficiary, reporting]
  P --> F[Protected finance API]
  F --> S[Policy / ledger / execution / signer]
  S --> B[Blockchain or payment rail]
  C[Cloud control plane] -->|Provision and entitlement| API
  API -->|Minimal usage events| C
  H[Extension Hub] -->|Verified artifacts| CORE
  R[Remote community plugin] -->|Scoped APIs / events| API
```

Arrows represent logical calls, not permission to bypass domain authorization. Humans, workflows, agents and external apps call the same services. Core knows abstractions, not optional implementations. Financial policy is enforced inside finance regardless of caller. No dependency from public runtime to cloud code.

## Reference synthesis
Backstage: explicit plugin/service/module contracts, backend composition and frontend extensions. Vendure: NestJS plugin registration, lifecycle and provider strategy implementation. Plane: product/monorepo organization and remote integrations. Grafana: distribution and signature governance. Safe: threshold-controlled treasury. Temporal: candidate durable orchestration. MCP: optional agent tool adapter, not authorization. See references.

## Deployment
Start as a modular NestJS application + web + worker + isolated signing boundary, separate control plane; logical packages are not necessarily microservices. Self-host via Compose; managed cloud initially isolated workload/databases per tenant with shared control plane. Remote plugins run outside core with scoped access. Financial execution and signer are isolated from untrusted workloads. Keep existing working Rahat services behind adapters; migration/rewrite requires approved ADR. No production deployment in starter. The first vertical slice must run locally without cloud or model provider.

## Core vs extensions
Core: identity, organization, project registry, permission/audit/config, event abstraction, plugin and capability registries, entitlement interface. Domain plugins own functionality and data. Protected first-party finance is required for financial workflows, optional for non-financial installations. Modules extend explicit plugin extension points. Providers implement replaceable integrations. Agents and workflows consume capabilities. Cross-plugin contracts versioned; no direct database joins between owners; use API/read projections.
