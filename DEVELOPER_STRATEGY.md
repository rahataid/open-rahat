# Developer strategy (developer-owned)

Agents propose edits here; they do not overwrite it. Replace each TODO, or write "default accepted" to authorize the suggested default.

| Area                      | Decision | Suggested default                                                                                                                                                                                                                                                                                      |
| ------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Product and users         | TODO     | one paragraph in CLAUDE.md `Project`                                                                                                                                                                                                                                                                   |
| Stack and pinned versions | NestJS, TypeScript, pnpm, PostgreSQL, Prisma (ADR-003) | pin runtime and package manager in repo files (`.node-version`, `packageManager`, `pyproject.toml`) so preflight detects them                                                                                                                                                                          |
| Repository layout         | pnpm workspaces monorepo, no Nx or Turborepo (ADR-001) | single repo; split only when a boundary is proven                                                                                                                                                                                                                                                      |
| Git                       | TODO     | protected `main`; short-lived `feat/<task>-<slug>`, `fix/...`, `chore/...`; one issue per focused PR; no push, merge or deploy without developer authorization                                                                                                                                         |
| Commits                   | TODO     | Conventional Commits                                                                                                                                                                                                                                                                                   |
| Docker                    | Docker Compose for local development | none until the project starts; the scaffold task then adds `Dockerfile`, `compose.yaml` (`verify` service plus app services with healthchecks) and `.dockerignore` and sets `docker_required` true; after that every service runs through Docker only and every change is tested with `docker compose` |
| Testing                   | Jest and Supertest; E2E over real HTTP against the running containers | tests first for business logic; real browser E2E for UI; gates defined in `scripts/verify.config.json`                                                                                                                                                                                                 |
| CI/CD                     | TODO     | CI runs `scripts/verify.py` (in Docker once the project has started); deployment is a separate, approved workflow                                                                                                                                                                                      |
| Security and data         | TODO     | no secrets or personal data in repo, logs, fixtures or prompts; dependency audit triaged, never auto-suppressed                                                                                                                                                                                        |
| Agent autonomy            | TODO     | agents implement approved slices and verify them; they stop at high-impact decisions and never self-approve                                                                                                                                                                                            |
| Metrics                   | TODO     | time from approved issue to verified PR, review rework, escaped regressions, flaky-test rate, CI time                                                                                                                                                                                                  |

## Design decisions

Stated by the developer in chat. Claude adds or updates a row whenever a design decision is made (developer instruction, 2026-12-14); it records what was said and does not invent decisions.

| Date | Decision |
|---|---|
| 2026-12-14 | pnpm workspaces manage the monorepo. No Nx or Turborepo until a requirement is shown. |
| 2026-12-14 | Local development is configured through `.env`, read by Docker Compose. `.env` is never committed; `.env.example` documents every variable. |
| 2026-12-14 | Core strictly uses Prisma. Plugins use SQL through the platform-managed SDK and do not require Prisma (ADR-002). |
| 2026-12-14 | TypeScript is type-driven: no `any`, explicit or inferred. Lint enforces it. |
| 2026-12-14 | Community and Cloud are thin composition roots over one engine. The Cloud control plane stays in this workspace with its own build (ADR-001). |
| 2026-12-14 | Native plugins are trusted and reviewed; isolation between plugins and organizations uses database privileges and row-level security (ADR-002). |
| 2026-12-14 | Code uses double quotes; `.prettierrc` holds the editor's format settings. |
| 2026-12-14 | A git `pre-commit` hook runs lint locally (`.githooks/`, no extra dependency). CI stays the gate. |
| 2026-12-14 | Zod 4 (with `nestjs-zod`) is the one schema and validation system; types are inferred from schemas; unknown request properties are rejected (ADR-005). |
| 2026-12-14 | Users are global; organization memberships carry roles; API tokens are organization-scoped (ADR-006). |
| 2026-12-14 | Organizations are created by one service run from a CLI command; no platform admin key or public creation route (ADR-006). |
| 2026-12-14 | Keep it minimal: no unnecessary abstractions or dependencies, and no scaffolding for future features. |
| 2026-12-14 | Before a PR is opened, the status records cover all work on the branch and the developer is sent a summary of it. |
| 2026-12-14 | The database owner, database name and passwords come from `.env`, with `.env.example` as the reference to fill in. |
| 2026-12-14 | The application logs whether each service it connects to was reached, such as the database or later Redis (ADR-007). |
| 2026-12-14 | Plugins write parameterized SQL with a Zod schema for each query's rows; no query builder (ADR-002). |
| 2026-12-14 | Each plugin has a runtime database role and a separate owner role that logs in itself to migrate (ADR-002). |
| 2026-12-14 | A plugin declares which built-in roles get its permissions; they apply only while the organization has the plugin active (ADR-002). |
| 2026-12-14 | Plugin database passwords are derived from one `.env` value, `PLUGIN_DB_SECRET` (ADR-002). |
| 2026-12-14 | Plugins import only the SDK, which re-exports the NestJS and Zod pieces they need (ADR-002). |
| 2026-12-14 | Phase 2 is proven with `notes` in the workspace; the build from a packed SDK outside it stays in Phase 3. |
| 2026-12-14 | Every piece of work ends with a review guide: what was done and what to review in the code. |
| 2026-12-14 | The outside plugin `checkins` is installed only in a second distribution built for verification; the default Community image stays as it is (Phase 3 plan). |
| 2026-12-14 | Every copy of the SDK hands out the same `PluginDatabase` injection token, so an outside plugin with its own copy still gets its database (ADR-002). |
| 2026-12-14 | The high `effect` advisory is fixed with a pnpm override, dropped when Prisma updates (Phase 3 plan). |
| 2026-12-14 | Work focuses on the open-source version for now; Rahat Cloud is decided later. |
| 2026-12-14 | Rahat Cloud will be a private repository. The community will develop this one, and its changes will flow into Rahat Cloud (ADR-001). |
| 2026-12-14 | The open-source repository is licensed under MPL-2.0 (ADR-004). |
| 2026-12-14 | The plugin data rules added in the Phase 2 security review are accepted (ADR-002). |
| 2026-12-14 | Every documented API response is tested, and known high vulnerabilities in shipped dependencies fail a check (Phase 5 plan). |
| 2026-12-14 | Review findings rated high or worse are fixed; the rest are written down (Phase 5 plan). |
| 2026-12-15 | The developer asked for the Phase 5 security review's medium findings to be fixed: the migrate step reads a plugin list written at build time and loads no plugin code; the test container mounts the repository read-only; a `reset-token` command replaces a member's tokens. |

## Issue approval

Issues are refined with `/dev-pull`; work starts only after the developer approves the refined scope in chat (recorded as APPROVED in `docs/BACKLOG.md`). GitHub labels are a display copy and never authorize work.

## Approval gates (suggested)

Production or external-data access, new dependencies, license changes, breaking contracts, security exceptions, phase advancement, and anything irreversible need the developer's explicit yes in chat.

## Decisions

Accepted decisions live as ADRs in `docs/decisions/` (template: `templates/ADR.md`). Change this file only with the developer's instruction.
