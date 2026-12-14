# Plan: T-001 Phase 1, organizations and isolation

- Status: DONE; merged by the developer in pull request 1 (2026-12-14), CI passed
- Source: [T-001 plan](T-001-plugin-foundation.md), step 1. Phase 0 approved in chat, 2026-12-14.
- Decisions: [ADR-005](../../decisions/ADR-005-validation-with-zod.md) (Zod), [ADR-006](../../decisions/ADR-006-identity-and-organizations.md) (identity), [ADR-002](../../decisions/ADR-002-plugin-model-and-data.md) (data access).

## Goal
The core knows who is calling and for which organization, and the database refuses to show one organization another's data, including when the same person belongs to both.

## In scope

### Data (schema `core`, Prisma only)
| Table | Columns | A request can see |
|---|---|---|
| `organizations` | id, slug (unique), name, created_at | its own organization |
| `users` | id, email (unique, lower case), created_at | users with a membership in its organization |
| `memberships` | id, organization_id, user_id, display_name, role, revoked_at, created_at; unique (organization_id, user_id) | its own organization's |
| `api_tokens` | id, membership_id, organization_id, token_hash (unique), created_at | its own organization's |

- The name shown for a person belongs to the membership, so adding someone by email reveals nothing another organization typed.
- A token's organization must match its membership's (composite foreign key).
- Two narrow exceptions, set per transaction: the one token matching the presented hash can be read before the organization is known, and the one user matching an email can be read so an existing user can be associated.

### Database roles
- The owner role runs migrations. The app connects as `openrahat_app`: not a superuser, no `BYPASSRLS`, owns no table, no update or delete on `users`.
- Every table has row-level security enabled and forced.
- One `$executeRaw` statement per transaction sets the context. With none set, queries return nothing.

### Roles and permissions
| Role | `members.read` | `members.manage` |
|---|---|---|
| `admin` | yes | yes |
| `member` | yes | no |

Routes require a permission, not a role (`@RequirePermission`); plugins add their permissions in Phase 2.

### API
| Route | Permission | Does |
|---|---|---|
| `GET /me` | any token | user, organization, role and permissions of this token |
| `GET /members`, `GET /members/{id}` | `members.read` | this organization's members; another's id is 404 |
| `POST /members` `{email, displayName, role}` | `members.manage` | associates an existing or new user and returns a token once; already active 409; revoked is reactivated |
| `DELETE /members/{id}` | `members.manage` | revokes the membership and deletes its tokens; not your own (409) |

- `Authorization: Bearer <token>`. Every route needs a token unless marked public (`/health`). `/docs` and `/openapi.json` stay public.
- Tokens are 32 random bytes, stored only as SHA-256.
- No route takes an organization id.

### Creating an organization
One application service, run by a command:

```bash
docker compose run --rm community node dist/cli.js create-organization \
  --slug demo-a --name "Demo A" --admin-email admin@example.test --admin-name "Admin A"
```
In one transaction it creates the organization, creates or associates the user, adds the admin membership and issues a token, printed once. An existing slug fails without changing anything, so a repeated or concurrent run cannot create a second organization or token.

### Validation
Zod 4 with `nestjs-zod`, following the rules in ADR-005. Environment variables are parsed with Zod too. `400` has one shape: `{statusCode, message, errors: [{path, message}]}`.

### Code
All in `packages/core`: `prisma/`, `src/database/`, `src/auth/`, `src/organizations/`, `src/members/`, `src/cli.ts`, schemas in `*.schemas.ts` beside their module. The generated Prisma client is not committed.

### Docker and configuration
- New services: `db` (PostgreSQL 18.7, healthcheck) and one-shot `migrate` (`prisma migrate deploy`). `community` starts after both and does not contain the Prisma CLI.
- New `.env` values, required, no default: `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, and (added in review) `POSTGRES_USER`, `POSTGRES_DB`. **You add them to your `.env`;** `.env.example` documents them.
- CI sets throwaway values. The database uses a named volume; passwords apply only when it is first created.

### New dependencies (approving this plan approves these)
`prisma`, `@prisma/client`, `@prisma/adapter-pg` 7.10.1; `zod` 4.6.7; `nestjs-zod` 5.6.0; `pg` 8.23.1 and `@types/pg` 8.23.1.

## Not in scope
Plugins, organization switching, invitations, SSO, passwords, frontend, editing organizations or roles, token expiry, pagination, rate limiting, audit log, readiness endpoint, Cloud. **No token recovery:** a lost admin token cannot be replaced in Phase 1.

## Steps
1. `db`, `migrate`, schema, policies, app role. First prove Prisma's client builds and runs from CommonJS in the image.
2. Zod pipe, error shape, undeclared-query rejection, OpenAPI setup.
3. Organization service and command; token guard and permissions.
4. Member routes.
5. Tests, lint rules, `.env.example`, README, CI, independent security review.

## Tests and acceptance
End-to-end over real HTTP and the real database. Each run creates its own organizations through the command.

1. No token or a wrong token: 401 on every non-public route.
2. **One user, two organizations:** admin in A, `member` in B. With A's token they manage A and see only A. With B's token `POST` and `DELETE` are 403 and only B is visible. A's member ids are 404 under B's token.
3. Another organization's member id answers exactly like an unknown id.
4. A new token works and only its hash is stored. After revocation it gets 401, while the same user's token for the other organization still works.
5. A repeated `create-organization` fails and changes nothing; two at once create one organization.
6. SQL as `openrahat_app`: no context gives zero rows; with B's context, none of A's rows, and an insert carrying A's id is refused. The role is not superuser, has no `BYPASSRLS`, owns no table.
7. Unknown properties (including `organizationId`) and query strings give 400 in the common shape.
8. `/openapi.json` is valid; request schemas are strict; no `default` responses; routes with input document 400; responses match.
9. Lint fails if core imports `pg`, `kysely`, `class-validator` or `class-transformer`, uses an unsafe raw query, or a schema file imports anything but `zod`.

## Risks
- Prisma 7 with CommonJS is not yet proven here; if the build fails, stop and report. Tests do not load the Prisma client inside Jest.
- Row-level security protects against missing filters, not against code that sets another context.
- An admin who adds an existing person receives a token for that person's membership in the admin's organization only. Invitations would remove this later.
- Test runs leave their organizations in the local database.

## Changes during review (2026-12-14)
- `POSTGRES_USER` and `POSTGRES_DB` come from `.env`.
- Compose always builds the `community` and `migrate` images.
- The application logs whether the database connected and stops if it did not (ADR-007).
