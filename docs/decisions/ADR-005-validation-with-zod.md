# ADR-005: Zod 4 for schemas and runtime validation

- State: accepted (2026-12-14, developer instruction in chat)
- Context: request validation, OpenAPI and types should come from one definition, and the schemas should later be reusable by the plugin SDK, frontends, events, manifests and agent tools.
- Decision:
  - Zod 4 is the standard for schemas and runtime validation; `nestjs-zod` connects it to NestJS and Swagger. `class-validator` is not introduced.
  - Zod schemas are the source of truth for data crossing a boundary. TypeScript types are inferred with `z.infer`. The database shape stays in the Prisma schema.
  - Schema files import only `zod`, so they can move to a shared package when a second consumer exists.
  - Unknown request properties are rejected, and validation errors have one shape.
- Versions: `zod` 4.6.7, `nestjs-zod` 5.6.0 (MIT; declares support for NestJS 11, Swagger 11, Zod 4).
- Alternatives considered: `class-validator` (the NestJS default; decorator classes are not reusable outside Nest).

## Tested behaviour and the rules it leads to
Probed on 2026-12-14 in a throwaway app with these versions and NestJS 11.2.12. The generated document passed OpenAPI validation.

| Observed | Rule |
|---|---|
| `z.strictObject` rejects unknown keys and documents `additionalProperties: false`; nested objects need it too | request schemas use `z.strictObject` at every level |
| `.trim().min(1)` rejects `"   "` but documents only `minLength: 1`; `.refine()` is not documented at all | express request constraints as ones OpenAPI carries (`min`, `max`, `regex`, `enum`, formats) |
| A success response without an explicit status is documented as `default` | every response declares its status |
| A `Date` returned for a date-time string field gives 500 | services convert dates to ISO strings |
| Fields missing from the response schema are stripped | every route with a body declares its response schema |
| In strict mode, an input without a schema gives 500 | every declared input is a Zod DTO |
| A query string on a route that declares none is ignored | the platform rejects it |
| 400 responses appear in the document only where declared | declare them for every route with input |

- Consequences and risks: `nestjs-zod` is a third-party bridge, so a NestJS upgrade may wait for it. Schemas must avoid rules OpenAPI cannot express.
- Verification: a test walks `/openapi.json` for strict request schemas, explicit statuses and documented 400s; end-to-end tests send unknown properties to each route.
