# ADR-003: Stack and version baseline

- State: accepted (2026-12-14, developer: verify stable releases and compatibility before installing)
- Context: several packages' `latest` is newer than the rest of the toolchain supports.
- Decision: exact versions in `package.json`, resolved in `pnpm-lock.yaml`.

| Part | Version | Why not newer |
|---|---|---|
| Node.js | 24.24.0 (image pinned by digest) | 24 is the line Prisma 7 supports |
| pnpm | 11.29.0 | 12 is new; nothing here needs it |
| NestJS / Swagger | 11.2.12 / 11.4.8 | 12 is ESM-only; Jest's ESM support is experimental |
| TypeScript | 6.0.3 | `ts-jest` and `typescript-eslint` do not accept 7 |
| Jest / ts-jest / Supertest | 30.5.2 / 29.4.15 / 7.3.2 | |
| `@apidevtools/swagger-parser` | 12.1.0 | 13 pulls an ESM-only dependency that Jest cannot load |
| ESLint / typescript-eslint | 10.16.0 / 8.75.0 | |
| Phase 1: Prisma, PostgreSQL | 7.10.1, 18 | npm's `latest` for `prisma` is an 8.0 release candidate. Not installed yet |

- Consequences: moving to NestJS 12 means moving to ESM. Dependency install scripts are denied unless listed in `pnpm-workspace.yaml`.
- Known audit result (2026-12-14): `pnpm audit --prod` is clean; 5 moderate advisories in `glob` and `minimatch` reached through Jest (development only). Not suppressed.
- Verification: `python3 scripts/verify.py` in Docker.
