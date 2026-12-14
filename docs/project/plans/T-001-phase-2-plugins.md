# Plan: T-001 Phase 2, plugin runtime and public SDK

- Status: DONE (pull request 2 merged, 2026-12-14); approved by the developer in chat, 2026-12-14
- Source: [T-001 plan](T-001-plugin-foundation.md), Phase 2. Phase 1 merged in pull request 1.
- Decisions: [ADR-002](../../decisions/ADR-002-plugin-model-and-data.md) (plugins, data), [ADR-005](../../decisions/ADR-005-validation-with-zod.md) (Zod), [ADR-006](../../decisions/ADR-006-identity-and-organizations.md) (identity), [ADR-007](../../decisions/ADR-007-service-connection-logging.md) (connection logs).

## Goal
A plugin that imports only the SDK adds routes, permissions and its own tables. An organization turns it on and off, and the database keeps it away from other plugins and other organizations.

## Decisions
The developer accepted all six recommendations (chat, 2026-12-14). The plan itself was approved afterwards (chat, "Approve and build").

| # | Question | Decided | Not chosen |
|---|---|---|---|
| 1 | Accept ADR-002's "Proposed details"? | Yes, with two changes: plugin migrations **log in** as the plugin's own owner role (with `SET ROLE` from the superuser, a `RESET ROLE` in a migration returns to superuser); Kysely is not adopted (question 2). | Accept unchanged, or revise |
| 2 | How does a plugin write SQL? | Plain parameterized SQL, each query with a Zod schema for its rows. No new dependency, typed and checked at runtime, and no third-party type in the public SDK. Column names are checked when the query runs, not at compile time. | Kysely 0.28.20 (ships CommonJS; 0.29 is ESM-only): compile-time checks, one more dependency inside the SDK contract |
| 3 | Who gets a plugin's permissions? | The plugin declares which built-in roles (`admin`, `member`) get each one. They apply only while the organization has the plugin active; activating is the consent. | Admin grants them per organization (new table and routes), or admin only |
| 4 | Where do plugin database passwords come from? | One new `.env` value, `PLUGIN_DB_SECRET`; each plugin role's password is derived from it. Installing a plugin needs no new variable. | One variable per plugin |
| 5 | "Plugins import only the SDK": what about NestJS and Zod? | The SDK re-exports the few decorators, exceptions and Zod helpers a plugin needs. | Plugins also import NestJS and Zod directly (changes a CLAUDE.md non-negotiable) |
| 6 | Which example proves it in Phase 2? | `notes`, in the workspace, added after the runtime with no change to core or SDK. Building `checkins` from a packed SDK outside the workspace stays Phase 3. | Pull Phase 3 into this phase |

## In scope

### Packages
| Package | Holds | May import |
|---|---|---|
| `packages/plugin-sdk` (new) | the public contract | NestJS, `nestjs-zod`, Zod (peer dependencies) |
| `packages/plugin-database` (new) | plugin connections and migrations, with `pg` | `plugin-sdk` |
| `packages/plugin-notes` (new) | the example plugin | `plugin-sdk` only |
| `packages/core` | runtime: validation, mounting, activation, permissions, OpenAPI | `plugin-sdk`, `plugin-database`; no plugin |
| `apps/community` | the list of installed plugins | `core`, plugins |

`plugin-database` is separate so core stays Prisma-only (ADR-002).

### Public SDK contract (version 0.1.0)
```ts
import { definePlugin } from "@openrahat/plugin-sdk";

export default definePlugin({
  id: "notes",                   // ^[a-z][a-z0-9]{0,29}$, used in schema, role and route names
  version: "0.1.0",
  compatibility: "^0.1.0",       // SDK range
  permissions: {                 // every name starts with "<id>."
    "notes.read": ["admin", "member"],
    "notes.write": ["admin"],
  },
  module: NotesModule,           // an ordinary NestJS module
  migrations: join(__dirname, "../migrations"),
});
```

```ts
interface Principal {            // the caller, in one organization
  organization: { id: string };
  membership: { id: string; role: "admin" | "member" };
  user: { id: string };          // do not attribute actions by this alone (ADR-006)
  permissions: string[];
}

abstract class PluginDatabase {  // injected; one per plugin
  abstract transaction<T>(who: Principal, work: (sql: PluginSql) => Promise<T>): Promise<T>;
}

interface PluginSql {            // unusable after the transaction ends
  query<S extends z.ZodType>(row: S, text: string, values?: unknown[]): Promise<z.infer<S>[]>;
}
```
- Also exported: `RequirePermission`, `CurrentPrincipal`, `ErrorDto` (moved from core), and only the NestJS decorators and exceptions, `createZodDto`, `ZodResponse` and `z` that `notes` uses. More are added when a plugin needs them.
- No `Public` and no query parameters: every plugin route needs a token and an active plugin.
- The runtime adds the `PluginDatabase` provider to the plugin's module, so each plugin gets its own. Only that module's own providers can inject it.
- Each query is sent as one statement (`pg` extended query mode), so concatenated input cannot append a second one.
- A plugin's `tsconfig` needs `experimentalDecorators` and `emitDecoratorMetadata`.

### Discover and install
- Install: add the package to the app's `package.json` and to `apps/community/src/plugins.ts`, rebuild, restart. No folder scanning and no loading at runtime.
- Discover: at start, and before migrating, the runtime parses each listed definition with Zod and refuses, naming the plugin: a duplicate or invalid id, a permission outside `<id>.`, or an SDK range that excludes this SDK.
- Uninstall: remove it from the list. Its schema, roles and data stay; its activation rows are ignored.

### Activate and deactivate, per organization
New core table `plugin_activations(organization_id, plugin_id, created_at)`, primary key on the first two, through Prisma, with forced row-level security like the other core tables. New core permission `plugins.manage`, for `admin`.

| Route | Permission | Does |
|---|---|---|
| `GET /plugins` | any token | installed plugins: id, version, permissions, active for this organization |
| `PUT /activations/{pluginId}` | `plugins.manage` | activates; 204, also if already active; unknown id 404; no body |
| `DELETE /activations/{pluginId}` | `plugins.manage` | deactivates; 204, also if not active; data kept |

Activation is not under `/plugins/{id}/`, which belongs to the plugin's own routes.

On each request:
1. Authentication reads the organization's active plugins in the same transaction as the membership, so deactivation takes effect on the next request and there is no cache.
2. The principal's permissions are the role's core permissions plus those of active plugins.
3. A plugin route whose plugin is not active answers 404, then a missing permission answers 403.

The guard identifies a plugin route by its **controller class**, never by the URL, and answers 404 for a class that is neither core's nor a listed plugin's. Probed on 2026-12-14 with the installed NestJS 11.2.12: `/PLUGINS/Alpha/` reaches the handler of `/plugins/alpha`, and a controller in a module that the plugin module imports is mounted outside `/plugins/<id>`.

`/me` permissions change from a two-value enum to strings.

### Schema, roles and migrations
| Role | Used by | Can |
|---|---|---|
| `plugin_<id>` | the running app, one pool per plugin | read and write rows in `plugin_<id>`; not superuser, no `BYPASSRLS`, owns nothing |
| `plugin_<id>_owner` | the `migrate` service only | owns schema `plugin_<id>` and its tables; cannot log in outside a migration |

Neither has any privilege on `core`, `public` tables or another plugin's schema.

Migrations are numbered `.sql` files in the plugin package. The `migrate` service runs `prisma migrate deploy`, then for each listed plugin, holding one advisory lock:
1. As the database owner: create or update both roles and the schema, set their `search_path`, revoke `TEMPORARY` on the database from `PUBLIC` (a temporary table on a pooled connection would have no row-level security).
2. Give the owner role a random password, log in as it, and in **one transaction**: apply pending files; on every table, require `organization_id uuid NOT NULL`, enable and force row-level security, and create the platform's tenant policy; refuse other policies, materialized views and foreign tables; grant the runtime role; record name and checksum in `plugin_<id>._migrations`.
3. Disable the owner role's login.

So plugin authors write tables, not policies. A changed, already applied file stops the run. At start, the app connects as each plugin role, stops if a migration is pending, and logs the result (ADR-007).

The organization is set with `set_config('app.organization_id', …, true)` in each transaction, the setting core uses.

### OpenAPI
- Routes are mounted at `/plugins/<id>` with Nest's `RouterModule`, so `@Controller()` is the plugin's root.
- The runtime adds to each plugin controller: the plugin id as tag, bearer security, and the 400, 401, 403 and 404 responses. Authors declare only their own.
- `/openapi.json` lists every installed plugin, active or not: the document is global, activation is per organization.

### Example plugin `notes`
`GET /plugins/notes`, `GET /plugins/notes/{id}`, `POST /plugins/notes`. One table: `id`, `organization_id`, `membership_id`, `text`, `created_at`. Reading needs `notes.read`, creating needs `notes.write`.

### Docker and configuration
- `Dockerfile`: the new manifests; `migrate` also runs the plugin migrations from the deployed app bundle; plugin `migrations/` are in each package's `files`.
- `compose.yaml`: `PLUGIN_DB_SECRET` (required) for `migrate`, `community` and `verify`; `node_modules` volumes for the new packages; a `db-test` service (throwaway PostgreSQL on tmpfs, healthcheck) for migration tests.
- `.env.example`, CI and README get the new variable. **You add it to your `.env`.**

### Dependencies (approving this plan approves these)
Versions checked against the npm registry on 2026-12-14.

| Package | Version | Where | Note |
|---|---|---|---|
| `semver` | 7.8.6 (ISC, latest) | core | SDK range check; already in the lockfile |
| `@types/semver` | 7.8.0 (MIT, latest) | core, development | |
| `pg`, `@types/pg` | 8.23.1 (latest `pg`) | `plugin-database` | already approved and installed, today only for tests |

NestJS, `nestjs-zod` and Zod keep their current versions. No Kysely.

## Not in scope
Entitlements and Cloud (Phase 4), packing or publishing the SDK and `checkins` (Phase 3), remote or untrusted plugins, hot loading, uninstall with data removal, down migrations, data backfills across organizations, events or calls between plugins, per-organization permission grants, custom roles, query parameters and pagination, plugin settings.

## Steps
One branch, `feat/T-001-phase-2-plugins`, one pull request.

| # | Delivers | Proof |
|---|---|---|
| 1 | SDK, definition checks, import rules | boot-failure tests; lint |
| 2 | `plugin-database`: roles, schema, migration runner, connections | tests against `db-test` |
| 3 | Runtime: mounting, activation table and routes, guard, permissions, OpenAPI | tests with a fixture plugin under `test/` |
| 4 | `notes` | a commit that changes no file in `core`, `plugin-sdk` or `plugin-database` |
| 5 | README, ADR-002 update, independent security review and QA | `verify.py --task T-001` in Docker |

## Tests and acceptance
Written first. End-to-end over real HTTP and the real database, in Docker.

Through HTTP:
1. Before activation a `notes` route is 404; after it, 2xx; after deactivation, 404; after reactivation the earlier notes are back. Upper-case and trailing-slash forms of the URL behave the same.
2. A `member` can read and gets 403 on create. Only `plugins.manage` can activate or deactivate; without a token, 401.
3. Organization B, with `notes` active, gets 404 for A's note id and never lists it. A's activation does not activate B. A user in both sees each organization's notes only under that organization's token.
4. `GET /me` shows plugin permissions only while active.
5. `/openapi.json` is valid, lists the plugin's routes with their tag, has strict request bodies, and responses match it. The existing document tests cover the new routes.
6. Unknown body properties and query strings are 400.

In the database, as `plugin_notes`:

7. No context: no rows. B's context: none of A's rows, and an insert with A's id is refused.
8. Refused: any `core` table, `_prisma_migrations`, altering or dropping its tables, creating objects, temporary tables. The role is not superuser and has no `BYPASSRLS`. `openrahat_app` is refused `plugin_notes`.

Migration runner, on `db-test` with two fixture plugins:

9. One plugin's role is refused the other's schema.
10. Rejected and rolled back completely: a table without `organization_id`, a plugin's own policy, a materialized view, a failing statement, an edited applied file.
11. A second run changes nothing; two runs at once apply each file once; `RESET ROLE` in a migration gains nothing; the owner role cannot log in afterwards.

Boot and boundaries:

12. Duplicate id, incompatible range and a foreign permission name each stop the start with a named error. So does a pending migration.
13. A controller from a nested module is not reachable.
14. A query after its transaction ended is refused.
15. Lint fails if a plugin imports anything but the SDK or its own files, or core imports a plugin or `pg`.

## Risks and open questions
- **In-process plugins are not sandboxed.** They can read the environment (every database password derived or given to the app), register global Nest providers or middleware, and set another organization in their own SQL. Schema privileges hold against plugin SQL; tenant isolation holds against mistakes only. Review every plugin (ADR-002).
- Schemas run migrations one plugin at a time: a failure leaves earlier plugins migrated. Re-running is safe.
- A plugin migration cannot read existing rows (forced row-level security applies to the owner role too). Schema changes work; data backfills need a later decision.
- A plugin cannot have tables shared by all organizations, such as reference data.
- No foreign keys from plugin tables to `core`. Nothing deletes organizations yet.
- A second copy of `@nestjs/core` would break injection; SDK peer dependencies and a boot test guard it.
- Two plugins with the same DTO or controller class name may overwrite each other in the OpenAPI document. Not verified; `notes` is the only plugin here, so it is checked with `checkins` in Phase 3.
- Each plugin adds a connection pool (limit 5); PostgreSQL's default of 100 connections bounds the number of plugins.
- Not yet proven here: `tsc` build and `pnpm deploy` of the new packages, and the migration steps against PostgreSQL 18.

## Changes while building (2026-12-14)
- The SDK does not export `ErrorDto`: the platform documents the error answers on plugin routes, and `notes` needs no other.
- A route without `@Body()` now refuses a body, whatever its method (before: `GET` and `DELETE` only), so the activation `PUT` cannot silently ignore one.
- The plugin import rule also refuses `../../` paths, which would reach outside the package.
- Lint boundary tests run without type-aware parsing: with it, ESLint checks the file on disk instead of the test's code.

## Changes after the security and QA reviews (2026-12-14)
The approved text above is unchanged; where it differs, this section holds. ADR-002 lists the new isolation rules.

| Finding | Fix |
|---|---|
| High: SQL injected into a plugin query could switch organization and read its rows | `set_config` revoked from plugin roles (new core migration); organization set with `SET LOCAL` |
| Medium: unique keys and foreign keys ignore row-level security | must include `organization_id` |
| Medium: `COMMIT` in a migration kept half of a rejected run | files run through `EXECUTE` |
| A caught query error made a rolled-back transaction look saved | the transaction throws |
| A migration could open its schema to another plugin | schema grants to other roles refused |
| Cursors and session settings stayed on pooled connections | `DISCARD ALL` before release |
| A plugin route without a permission was open to every member | answers 403 |
| Lint missed `import()` and some relative paths | refused |

Re-check of the fixes: the high finding is closed. A uuid primary key without a default (such as a user id) could still collide across organizations; now refused.

Still open:
- Input pasted into `EXECUTE` inside a plugin's database function can still switch organization; documented for authors, not enforced.
- A failed `ALTER ROLE` would put a role password in the PostgreSQL log.
- No `statement_timeout`: one plugin query can hold a pooled connection.
- Two OpenRahat databases in one PostgreSQL server would share plugin role names and overwrite each other's passwords.
