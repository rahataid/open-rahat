# Plan: T-001 Phase 4, Rahat Cloud

- Status: DEFERRED (developer, chat, 2026-12-14): Cloud moves to a private repository, decided later. Never approved; nothing built. Kept out of this public repository (not committed); it assumes Cloud inside this workspace, so revise it before use.
- Source: [T-001 plan](T-001-plugin-foundation.md), Phase 4 and its "Cloud" section. Phases 0 to 3 are merged.
- Decisions it builds on: [ADR-001](../../decisions/ADR-001-workspace-and-distributions.md) (one engine, separate control plane), [ADR-006](../../decisions/ADR-006-identity-and-organizations.md) (organizations), [ADR-007](../../decisions/ADR-007-service-connection-logging.md) (connection logs).

## Goal
Show that the same engine can run as a managed service where each organization may use only the plugins its plan includes, while Community runs exactly as before without any of it.

## Decisions for you
Approving this plan accepts the recommendations.

| # | Question | Recommended | Other choice |
|---|---|---|---|
| 1 | How is a Cloud organization created? | With the existing `create-organization` command. No provisioning route yet; this changes what ADR-006 and the outline expected from this phase. | A token-protected route in Cloud that the control plane calls. It also needs a way for a distribution to add routes to core. |
| 2 | Where are plans defined? | Two fixed plans in control plane code: `free` (no plugins) and `standard` (`notes`). | Plans stored in the database, with admin routes to edit them. |
| 3 | What does a plugin route answer when the plan excludes it? | 403, saying the plan does not include it. | 404, as if it were not installed. |
| 4 | Cloud starts while the control plane is down? | Yes: it logs the failed connection, core routes work, plugin routes answer 503. | Refuse to start. |

## In scope

### Core: one extension point
`createApp({ plugins, entitlements })`, where `entitlements` answers "which plugins may this organization use?". Community passes none and everything is allowed, as today. Core checks it in two places: activating a plugin, and every request to a plugin route. No Cloud code and no HTTP client goes into core.

A downgrade keeps activations and data; upgrading again restores access. Deactivating is always allowed. `GET /me` and `GET /plugins` keep showing what is activated, not what the plan allows.

### `apps/control-plane`
A small NestJS app with its own PostgreSQL container and Prisma schema. It imports nothing from core or plugins.

| Route | Who | Does |
|---|---|---|
| `GET /health` | anyone | |
| `PUT /subscriptions/{organizationId}` `{ plan }` | admin token | sets the plan (this is the simulated billing) |
| `GET /entitlements/{organizationId}` | service token | the plugins the plan includes; none without a subscription |

The two tokens come from `.env` (`CONTROL_PLANE_ADMIN_TOKEN`, `CONTROL_PLANE_SERVICE_TOKEN`, at least 16 characters) and are compared in constant time. Neither token works for the other's route.

### `apps/cloud`
Core plus `notes`, plus the client that asks the control plane: a 2 second time limit, the answer checked with Zod, cached per organization for `ENTITLEMENT_CACHE_SECONDS` (default 30). An expired answer is never reused: with the control plane unreachable, plugin routes answer 503.

### Docker and settings
- New services in the `cloud` and `verify` profiles: `cloud-db`, `cloud-migrate`, `cloud`, `control-db`, `control-migrate`, `control-plane`. `docker compose up` still starts only Community; `docker compose --profile cloud up` adds Cloud.
- Cloud has its own database and network, so it cannot reach Community's.
- Compose checks required settings even for services that are not started (tried with 5.8.1), so the Cloud settings must **not** be required there. The Cloud apps validate them and stop with a named error.
- `.env.example`, the CI environment in `.github/workflows/ci.yml`, ports `CLOUD_PORT` and `CONTROL_PLANE_PORT`.

### Keeping Community free of Cloud
Lint refuses core, plugins and `apps/community` importing Cloud or control plane code. The Community image build fails if it contains either.

## Not in scope
Real billing or payment, a user interface, signup, provisioning (decision 1), plan editing (decision 2), per-plugin limits or usage metering, TLS and deployment, more than one Cloud instance (the cache is in memory), `checkins` in Cloud.

## Steps
One branch, `feat/T-001-phase-4-cloud`, one pull request.

| # | Delivers | Proof |
|---|---|---|
| 1 | The core extension point | tests with a fake control plane in the test process; Community tests unchanged and passing |
| 2 | Control plane: schema, routes, tokens | its own HTTP tests |
| 3 | Cloud app: client, cache, connection log | starts and logs "connected" or why not (ADR-007) |
| 4 | Services, images, import rules, settings | both profiles start; Community image check |
| 5 | End-to-end tests, README, independent security review | `verify.py --task T-001` in Docker |

## Tests and acceptance
Written first, over real HTTP.

1. With no subscription, activating `notes` in Cloud is refused.
2. Subscribe to `standard`: activate, then create and read a note.
3. Change to `free`: once the cache expires, the note routes and activation answer 403; core routes work; change back and the note is still there.
4. One organization's plan never affects another's.
5. The control plane refuses a missing or wrong token, and each token on the other's route.
6. Control plane unreachable, or answering nonsense: plugin routes answer 503, core routes work, the log names the cause.
7. Community starts with a `.env` that has none of the Cloud settings, and its image holds no Cloud or control plane code.
8. `/openapi.json` of Cloud and of the control plane are valid.

## Dependencies
No new package: NestJS, Prisma, Zod, `nestjs-zod` and Node's `fetch`, all already here.

## Risks
- This adds to core's public contract (`createApp`). Keep it to the one question above.
- Every plugin request in Cloud depends on the control plane, softened only by the cache. A downgrade can take up to the cache time to apply.
- Plugins run inside Cloud and can read its environment, including the service token (ADR-002). Only reviewed plugins go into Cloud.
- Six more services make verification slower; CI has a 30 minute limit.
- The `migrate` services, new and old, run plugin code with the database owner's password and are not hardened (noted in the Phase 3 review). Not addressed here.
