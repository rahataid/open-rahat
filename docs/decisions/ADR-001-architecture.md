# ADR-001: One public engine, separate cloud control plane

- Status: **accepted**
- Date: 2026-12-08
- Owner: developer (named owners not yet assigned)
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
Self-hosted Community and managed Rahat Cloud must run the same engine. See `docs/architecture/01-system.md`.

## Considered options
- **A. One public engine plus a separate cloud control plane** that consumes public contracts.
- B. One codebase with cloud features behind flags.
- C. Two forks, community and commercial.

## Decision
A. The engine starts as a modular monolith (`api`, `web`, `worker`) with a separate signing process. Packages are logical boundaries, not automatically microservices. Core never imports optional plugins or cloud code; composition roots wire them. Humans, workflows, agents and external apps call the same domain services. AI is optional.

## Rationale
B leaks commercial concerns into aid operations. C diverges. A keeps self-hosting independent.

## Consequences
The cloud control plane lives in its own repository and is not scaffolded before P5. Process splits need a trust, availability, scaling or ownership reason.

## Affected boundaries
Core, plugins, finance, signer, cloud.

## Security and privacy risks
A modular monolith is not a security boundary between modules; untrusted code must run outside it (ADR-004).

## Migration and rollback
Legacy Rahat services are reached through adapters. No legacy deployment is modified.

## Acceptance tests
A forbidden import (core to plugin, engine to cloud) fails lint. The engine starts with no cloud or model provider configured.
