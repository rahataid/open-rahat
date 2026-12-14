# Plan: T-001 Plugin-based backend foundation

- Status: Phase 0 accepted (developer, chat, 2026-12-14). [Phase 1](T-001-phase-1-core.md) done: merged by the developer in pull request 1 (2026-12-14), CI passed. [Phase 2](T-001-phase-2-plugins.md) approved (developer, chat, 2026-12-14). [Phase 3](T-001-phase-3-independence.md) done (pull request 3). Phase 4 (Cloud) is deferred and will be built in a private repository (developer, chat, 2026-12-14). [Phase 5](T-001-phase-5-validate.md) approved (developer, chat, 2026-12-14).
- Source: developer request in chat, 2026-12-14

## Goal
A small, working backend that shows OpenRahat's plugin architecture and Community/Cloud split through Swagger and OpenAPI. Stop once it is validated. Since 2026-12-14 the Cloud side is built in a private repository; this repository delivers Community.

## Architecture
A NestJS modular monolith. Two distributions are two thin composition roots over the same packages.

```
apps/
  community/        createApp({ plugins })                      -> no Cloud import
  cloud/            createApp({ plugins, entitlements: http })  -> same core
  control-plane/    plans, subscriptions, entitlements (simulated); own database
packages/
  plugin-sdk/       the only package a plugin may import
  core/             auth, organizations, members, plugin runtime, OpenAPI
  plugin-notes/     first-party example plugin, with persistence
examples/
  plugin-checkins/  "community" plugin: own package.json and build, depends only on the SDK
```

Dependency rule, enforced by lint and a test: plugins import `plugin-sdk` only; `core` imports no plugin and no Cloud code; only `apps/*` wire them.

### Plugin contract (from Vendure and Backstage)
```ts
definePlugin({
  id: 'notes', version: '1.0.0',
  compatibility: '^0.1.0',             // SDK semver range, checked at boot
  permissions: ['notes.read', 'notes.write'],
  module: NotesModule,                 // an ordinary NestJS module
  migrations: 'migrations/',           // SQL, applied into the plugin's own schema
});
```
- The SDK gives a plugin: `definePlugin`, `@RequirePermission`, the current organization and user, and a database handle limited to its schema.
- Routes are mounted at `/plugins/<id>` and tagged in OpenAPI by plugin, so registering a plugin documents it.

| Term | Meaning here |
|---|---|
| Install | add the package and list it in the app's plugin config; restart |
| Discover | runtime validates each listed plugin (unique id, compatible version); `GET /plugins` lists them |
| Activate / deactivate | per organization, through the API; inactive returns 404; data is kept |
| Permissions | declared by the plugin, granted to organization roles; denied by default |
| Entitlement | which plugins an organization may activate; Community allows all |

There is no hot loading of code at runtime.

### Data and isolation
- One PostgreSQL server. Core uses the `core` schema through Prisma. Each plugin owns schema `plugin_<id>`.
- Every tenant row has `organization_id`, taken from the signed-in principal, never from the request body or path.
- PostgreSQL row-level security backs up the query filter, using a non-owner application role.
- Plugins run in the host process. **This is not a security sandbox:** install only reviewed plugins.

### Plugin persistence
Decided 2026-12-14: SQL through the platform-managed SDK, Kysely to be evaluated. Isolation and its limits: [ADR-002](../../decisions/ADR-002-plugin-model-and-data.md).

### Identity
Global users with organization memberships and organization-scoped bearer tokens, created by CLI command: [ADR-006](../../decisions/ADR-006-identity-and-organizations.md). Swagger's Authorize button takes the token. OIDC and passwords are out of scope.

### Cloud
The Cloud app asks the control plane "which plugins may this organization use?" over HTTP with a service token, caches the answer for a short time, and re-checks on every plugin request, so a downgrade takes effect. If the control plane is unreachable and the cache has expired, plugin routes return 503 (fail closed); core routes keep working. Billing is simulated by an admin endpoint that changes the plan. Provisioning calls the core's organization service through a protected interface (ADR-006).

## Stack
See [ADR-003](../../decisions/ADR-003-stack-versions.md).

## In scope
The layout above, `/docs`, `/openapi.json`, Docker Compose (`db`, `community`, `cloud`, `control-plane`, `verify`), tests, a short README.

## Not in scope
Frontend, humanitarian plugins, funds or blockchain, marketplace, agents or MCP, real billing, remote plugins, npm publishing, deployment, uninstall with data removal.

## Steps
Each phase ends with passing gates, a commit and a push of `feat/T-001-plugin-foundation`.

| Phase | Delivers | Proof |
|---|---|---|
| 0 Scaffold | workspace, Docker, `docker_required: true`, lint, typecheck, Jest, health, `/docs`, ADRs | `verify.py` passes in Docker |
| 1 Core | tokens, organizations, members, roles, RLS | E2E: organization B cannot see A |
| 2 Plugins | SDK, runtime, migrations, activation, permissions, `notes` | E2E: activate, use, deny, deactivate, reactivate |
| 3 Independence | `checkins` built from a packed SDK tarball outside the workspace | it installs into Community with no core change |
| 4 Cloud | control plane, entitlements, Cloud app | E2E: subscribe, activate, downgrade, denied; Community runs with Cloud absent |
| 5 Validate | OpenAPI check, README, security and QA review | every documented operation is called and its response matches the schema |

## Tests and acceptance
E2E runs over real HTTP against the running containers and database.
- Given plugin not activated, when its route is called, then 404; after activation, 2xx; after deactivation, 404 with data intact.
- Given a member without `notes.write`, when creating a note, then 403.
- Given organizations A and B, when B requests A's note by id, then 404, including a direct SQL check that RLS blocks it.
- Given a plugin with a duplicate id or incompatible SDK range, then the app fails at boot with a named error.
- Deferred with Cloud (developer, chat, 2026-12-14): the Community image holds no Cloud code; a Cloud plan that excludes a plugin refuses activation and use.
- `/openapi.json` is valid, lists each registered plugin's routes, and matches real responses.

## Risks and open questions
- In-process plugins can read anything the process can. The boundary is review and lint, not enforcement. Remote plugins are the later answer.
- Jest with TypeScript path packages needs care; packages are built and consumed as normal npm packages.
- Earlier ADRs (commit `2a33e4b`, accepted 2026-12-08) were removed with the old app. Proposed here: keep one engine plus a separate control plane and tenant keys from the first migration; replace Nx with plain pnpm; keep the control plane in this repo while billing is simulated; run the example community plugin in-process rather than remotely.
- Decided 2026-12-14: trusted in-process plugins; SDK-managed SQL; review Rahat licensing before choosing ([ADR-004](../../decisions/ADR-004-license.md), proposed).
