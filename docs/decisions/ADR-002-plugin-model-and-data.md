# ADR-002: Trusted in-process plugins with platform-managed data access

- State: accepted (2026-12-14): the decision, then the details with the Phase 2 plan's six recommendations (developer, chat)
- Context: plugins need their own data without receiving database credentials or other plugins' tables.
- Decision:
  - Native plugins are trusted, reviewed packages loaded in the host. Remote plugin isolation is a later concern.
  - Core strictly uses Prisma for its data; no other query layer in core. Plugins use SQL through the plugin SDK; Prisma is not required of them. Existing Prisma-based Rahat services stay compatible where needed.
  - Each plugin owns a PostgreSQL schema, its database types and its migrations. The platform owns connections, migration execution, transactions, schema permissions and organization context (Backstage's plugin-scoped database service).
  - Plugin and tenant isolation use PostgreSQL privileges and row-level security, not only query filters or `search_path`.
  - Plugins talk to each other only through public APIs and contracts.
- Alternatives considered: Prisma per plugin (own client and pool, and the author can connect to anything); community plugins as remote services (earlier ADR-004, deferred).

## Details
- What "core strictly uses Prisma" still needs in SQL: row-level security policies, roles and grants inside Prisma migration files, and one `$executeRaw` statement that sets the organization in each transaction. Nothing else.
- The plugin database service (plugin connections and migrations) is not core data access. It lives in its own module or package, so the Prisma rule for core has no exceptions there.
- One database login role and pool per plugin, held by the platform. A shared login with `SET ROLE` is not enough: the plugin's SQL can `RESET ROLE`.
- Tables use `FORCE ROW LEVEL SECURITY`; plugin roles own no tables; migrations run under a separate owner role per plugin, which **logs in** itself. `SET ROLE` from the superuser is not enough, for the same reason as above.
- The platform sets the organization with `SET LOCAL` inside each transaction.
- **Limit (Phase 5 review):** the `migrate` step holds the database owner's password, so it must not run plugin code. It reads `plugins.json`, written when the image is built (`describePlugins`), which lists only each plugin's id and migrations folder; a test shows it loads no plugin. Plugin code still runs at build time and in the application. PostgreSQL large objects (`lo_*`) have no row-level security, so a plugin that stores files in them has no separation between organizations. A plugin's role can also change its own role settings, such as `statement_timeout`.
- **Limit:** SQL written by a plugin can change that setting. Schema privileges hold against plugin SQL; tenant RLS holds against mistakes, not against a hostile plugin. In-process code can also read the process environment. This is why native plugins must be reviewed.
- No query builder. Plugins write parameterized SQL and give each query a Zod schema for its rows. Kysely was evaluated and not adopted: 0.29 is ESM-only, and 0.28.x would put a third-party type in the public SDK. Column names are therefore checked when a query runs, not at compile time.
- A plugin declares which built-in roles get each of its permissions; they apply only while the organization has it active.
- Plugin role passwords are derived from one `.env` value, `PLUGIN_DB_SECRET`.
- The SDK re-exports the NestJS and Zod pieces a plugin needs, so plugins import only the SDK.
- An outside plugin names the SDK as a peer dependency. `pnpm deploy` can still install a second copy, so the `PluginDatabase` injection token is registered under `Symbol.for` and every copy hands out the same one (developer, chat, 2026-12-14).

## Added in the Phase 2 security review (accepted 2026-12-14, developer, chat)
- `set_config` is revoked from `PUBLIC` and granted to `openrahat_app` alone; the platform sets a plugin's organization with `SET LOCAL`. Before this, SQL injected into one plugin query could switch organization. SQL a plugin builds itself can still `SET` it: on purpose, or by pasting input into dynamic SQL inside a database function (`EXECUTE` there takes several statements).
- Unique indexes and foreign keys on plugin tables must include `organization_id` (a primary key of one uuid with a default is allowed), because they are checked without row-level security.
- Migrations run through `EXECUTE`, so a file cannot begin, commit or roll back. Only a plugin's two roles may use its schema.
- A plugin route that names no permission is closed.

- Verification / how we will know: Phase 2 tests that one plugin's role is refused another's schema, and that organization B reads nothing of organization A's with the filter removed.
