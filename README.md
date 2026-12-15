# OpenRahat

Open-source, plugin-first humanitarian platform backend. **Status: validating the first version, 0.1.0; nothing is released yet.** Organizations, members, API tokens, database-enforced isolation, a plugin runtime and two example plugins: `notes` in the workspace and `checkins` outside it. A managed service, Rahat Cloud, is planned separately and is not part of this repository. Plan: [T-001](docs/project/plans/T-001-plugin-foundation.md). Decisions: [ADRs](docs/decisions/).

## Run it
Needs Docker with Compose v2 and `python3`.

Copy the settings you need from [`.env.example`](.env.example) into a `.env` file in the repository root (never committed); Compose reads it automatically. `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `APP_DB_PASSWORD` and `PLUGIN_DB_SECRET` (at least 16 characters) are required. The first four are applied when the database is first created, so changing them later does not change the database; plugin passwords follow `PLUGIN_DB_SECRET` on the next start.

```bash
docker compose up --build --wait
```

[`.env.example`](.env.example) sets `COMMUNITY_PORT=5555`, so open <http://localhost:5555/docs> (OpenAPI: <http://localhost:5555/openapi.json>). If you set another port, use that one; with none set it is 3000.

### First organization
There is no signup and no admin key. Create an organization and its first administrator from the command line:

```bash
docker compose run --rm community node dist/cli.js create-organization --slug demo-a --name "Demo A" --admin-email admin@example.test --admin-name "Admin A"
```

The token in the output is shown **once**; only its hash is stored, and a lost token cannot be recovered, but it can be replaced: `reset-token --organization-id <id> --email <email>` (the id is in the output above) deletes all of that member's tokens and prints a new one. In `/docs`, press **Authorize** and paste it. A token belongs to one organization.

| Route | Who |
|---|---|
| `GET /health` | anyone |
| `GET /me` | any token: your user, organization, role and permissions |
| `GET /members`, `GET /members/{id}` | `admin`, `member` |
| `POST /members` | `admin`: adds a person and returns their token once |
| `DELETE /members/{id}` | `admin`: revokes the membership and its tokens |
| `GET /plugins` | any token: installed plugins and whether yours has them active |
| `PUT` / `DELETE /activations/{pluginId}` | `admin`: turns a plugin on or off; data is kept |
| `GET /plugins/notes`, `GET /plugins/notes/{id}` | `admin`, `member`, while `notes` is active |
| `POST /plugins/notes` | `admin`, while `notes` is active |

The database itself keeps organizations apart: the application connects as a role that only sees rows of the organization it is working for ([ADR-006](docs/decisions/ADR-006-identity-and-organizations.md), [ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).

## Plugins
A plugin is a package that imports only `@openrahat/plugin-sdk`. It adds NestJS routes under `/plugins/<id>`, its own permissions and its own tables. [`packages/plugin-notes`](packages/plugin-notes/src/index.ts) is the example:

- [`src/index.ts`](packages/plugin-notes/src/index.ts): `definePlugin` with the id, SDK range, permissions per role, NestJS module and migrations folder.
- `migrations/001_name.sql`: plain SQL. The platform adds row-level security and grants, and refuses anything that would cross organizations:
  - every table needs `organization_id uuid NOT NULL`;
  - unique keys and foreign keys include `organization_id`, join and partitioned tables too (a single uuid primary key with a default is fine; `serial` and identity keys are not);
  - no `BEGIN` or `COMMIT`, no policies or grants of its own, no materialized views, and none of a `pg_dump` header or `SELECT ... INTO`;
  - an applied file may not change.
- Every route needs `@RequirePermission`; one without is closed.
- Queries go through the injected `PluginDatabase`, with a Zod schema for the rows. Pass input as `$1` parameters. In a database function, never paste input into `EXECUTE`; use `EXECUTE ... USING`.

To install one, add its package to `apps/community/package.json` and [`apps/community/src/plugins.ts`](apps/community/src/plugins.ts) (in a workspace package, also to the `tsconfig` references, the `Dockerfile` manifests and the `verify` volumes), then rebuild. Each organization activates it separately.

To write a plugin outside this repository, with only the packed SDK, start from [`examples/plugin-checkins`](examples/plugin-checkins/README.md). It is not in the default Community image; the checks build a second distribution that has it.

**Plugins are not sandboxed.** They run in the application's process and can read its environment. Install only code you have reviewed ([ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).

## Check it
Run every check (lint, typecheck, end-to-end tests, build, dependency audit) in Docker:

```bash
python3 scripts/verify.py --task LOCAL --profile security
```

```bash
docker compose --profile verify down
```

For editor types, install and build locally once, and again after dependencies or package APIs change (Node 24, pnpm 11). Checks still count only in Docker.

```bash
pnpm install --frozen-lockfile && pnpm build
```

To lint before each commit, turn on the git hook once per clone. It needs the local install above; `git commit --no-verify` skips it.

```bash
git config core.hooksPath .githooks
```

| Path | Holds |
|---|---|
| `apps/community` | the Community distribution (composition root), its command line and end-to-end tests |
| `packages/core` | the shared engine; database schema and migrations in `prisma/` |
| `packages/plugin-sdk` | the only package a plugin imports |
| `packages/plugin-database` | plugin database roles, migrations and connections |
| `packages/plugin-notes` | the example plugin that ships with Community |
| `examples/` | a plugin built outside the workspace, and the plugin list of the build that adds it |
| `db/init` | creates the unprivileged database role on first start |

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately: [SECURITY.md](SECURITY.md). How this repository is developed, with Claude Code: [project setup](docs/engineering/06-project-setup.md).

## License
[Mozilla Public License 2.0](LICENSE) ([ADR-004](docs/decisions/ADR-004-license.md)). Plugin authors choose the license of their own plugins.
