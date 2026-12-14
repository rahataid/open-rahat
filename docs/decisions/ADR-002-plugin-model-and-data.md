# ADR-002: Trusted in-process plugins with platform-managed data access

- State: accepted (2026-12-14) for the decision; the "Proposed details" section needs approval before Phase 2
- Context: plugins need their own data without receiving database credentials or other plugins' tables.
- Decision:
  - Native plugins are trusted, reviewed packages loaded in the host. Remote plugin isolation is a later concern.
  - Core strictly uses Prisma for its data; no other query layer in core. Plugins use SQL through the plugin SDK; Prisma is not required of them. Existing Prisma-based Rahat services stay compatible where needed.
  - Each plugin owns a PostgreSQL schema, its database types and its migrations. The platform owns connections, migration execution, transactions, schema permissions and organization context (Backstage's plugin-scoped database service).
  - Plugin and tenant isolation use PostgreSQL privileges and row-level security, not only query filters or `search_path`.
  - Plugins talk to each other only through public APIs and contracts.
- Alternatives considered: Prisma per plugin (own client and pool, and the author can connect to anything); community plugins as remote services (earlier ADR-004, deferred).

## Proposed details
- What "core strictly uses Prisma" still needs in SQL: row-level security policies, roles and grants inside Prisma migration files, and one `$executeRaw` statement that sets the organization in each transaction. Nothing else.
- The plugin database service (plugin connections and migrations) is not core data access. It lives in its own module or package, so the Prisma rule for core has no exceptions there.
- One database login role and pool per plugin, held by the platform. A shared login with `SET ROLE` is not enough: the plugin's SQL can `RESET ROLE`.
- Tables use `FORCE ROW LEVEL SECURITY`; plugin roles own no tables; migrations run under a separate role.
- The platform sets the organization with `SET LOCAL` inside each transaction.
- **Limit:** SQL written by a plugin can change that setting. Schema privileges hold against plugin SQL; tenant RLS holds against mistakes, not against a hostile plugin. In-process code can also read the process environment. This is why native plugins must be reviewed.
- Query builder: evaluate Kysely in Phase 2. `kysely` 0.29 is ESM-only and will not load in the current CommonJS Jest setup; 0.28.x ships CommonJS.

- Verification / how we will know: Phase 2 tests that one plugin's role is refused another's schema, and that organization B reads nothing of organization A's with the filter removed.
