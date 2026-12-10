# Contracts and interfaces

Use versioned REST/OpenAPI and typed domain ports. Illustrative names only; confirm before implementation.

| Contract | Example | Owner |
|---|---|---|
| Plugin registration | register(manifest, contributions) | runtime |
| Extension point | aa.triggerProvider.register(provider) | AA |
| Capability invocation | invoke(capabilityId, version, input, authenticatedContext) | registry/policy |
| Budget read | GET /v1/projects/:id/budget | finance |
| Disbursement request | POST /v1/projects/:id/disbursements | finance |
| Approve | POST /v1/disbursements/:id/approvals | finance (human role) |
| Entitlement check | check(tenant, capability) | core port |
| Usage record | usage.recorded.v1 | cloud metering |

Context derived from authenticated principal/claims, never trusted from input tenant ID. Resource authorization at data access. API errors typed; do not expose cross-tenant existence. Pagination, correlation ID, idempotency for side effects, input schema and response validation. Contract tests provider/consumer compatibility and authorization negatives. Avoid generic execute-any-action APIs.

Event envelope: `eventId`, `type`, `schemaVersion`, `tenantId`, `projectId` (optional), `occurredAt`, `producer`, `correlationId`, `causationId`, `payload` (minimal). Examples: `project.created.v1`, `funds.allocated.v1`, `disbursement.requested.v1`, `disbursement.approved.v1`, `disbursement.settled.v1`, `aa.trigger.proposed.v1`. At-least-once delivery, outbox/inbox, dedupe, retry/dead-letter, authenticated producer, consumer tenant filtering; events never authorize money movement. Keep versioned schema and compatibility fixtures.
