# Plan: T-001 Phase 3, independent plugin development

- Status: APPROVED (developer, chat, "Approve it", 2026-12-14), with both recommended decisions. The SDK fix below was approved too (chat, "Approve the fix"). DONE: pull request 3 merged (`c3bb959`, 2026-12-14), CI passed on `05b7661`
- Source: [T-001 plan](T-001-plugin-foundation.md), Phase 3. Written against `origin/feat/T-001-phase-2-plugins` (pull request 2, open, CI passed).
- Starts after: pull request 2 is merged.

## Goal
Show that someone outside this repository's workspace can write a plugin with only the SDK package, and that a Community operator can add it without changing core, the SDK or the plugin runtime.

## Decisions for you
Approving this plan accepts the recommendations.

| # | Question | Recommended | Other choice |
|---|---|---|---|
| 1 | Where is `checkins` installed? | A second distribution, built and run only for verification, the way an operator would build theirs. The default Community image stays as it is. | Add it to the default Community image, which then ships a second example and records a tarball hash in the lockfile. |
| 2 | Fix the open high advisory (`effect`, through the Prisma CLI) in this phase? | Yes, with a pnpm override to 3.22.1 or later, and drop it when Prisma updates. This is the dependency exception. | Leave it recorded; it is not in the app image and takes no outside input. |

## In scope

### The example plugin, `examples/plugin-checkins/`
Outside the pnpm workspace, with its own `package.json`, `tsconfig.json`, lockfile and README.

- Routes: `GET /plugins/checkins`, `POST /plugins/checkins` with `{ place, note? }`.
- Permissions: `checkins.read` and `checkins.create`, both for `admin` and `member`. Reading shows the whole organization.
- One table: `id`, `organization_id`, `membership_id`, `place`, `note`, `created_at`.
- The SDK is a **peer** dependency, plus a development dependency on the packed tarball. A normal dependency would install a second copy of the SDK, and injecting `PluginDatabase` would fail.
- Uses only what the SDK already exports. If it needs more, that is a finding about the SDK: stop and ask before adding to the contract.
- The README is the plugin author's guide: build, pack, install, and the database rules from ADR-002.

### How it is built, as a third party would
| Docker stage | Does |
|---|---|
| `sdk-pack` | `pnpm pack` of `packages/plugin-sdk` |
| `checkins` | copies only the example and the SDK tarball outside the workspace, installs, builds, packs |
| `build-checkins` | copies the workspace, adds the plugin tarball to Community, replaces `apps/community/src/plugins.ts` with the example's two-plugin list, builds and deploys |

`migrate` and `community` take the distribution to package as a build argument, so both distributions share the same stages.

`compose.yaml` gains `db-checkins` (throwaway, on tmpfs), `migrate-checkins` and `community-checkins`, all in the `verify` profile. `docker compose up` still starts only the default app.

### Checks on the example's code
The repository lint covers `examples/` without type information (its packages are not installed in the workspace): no written `any`, and the same "only the SDK" import rule as other plugins. `tsc` in the image checks types.

## Not in scope
Publishing the SDK or plugins to a registry, loading plugins without a rebuild, a plugin generator, new SDK features, Cloud and entitlements (Phase 4).

## Steps
One branch, `feat/T-001-phase-3-independence`, one pull request.

| # | Delivers | Proof |
|---|---|---|
| 1 | Pack the SDK and build a minimal external plugin against the tarball | the image builds; if peer resolution does not work, stop and report |
| 2 | `checkins`: routes, table, permissions | standalone build |
| 3 | The second distribution and its services | it starts and logs both plugin connections (ADR-007) |
| 4 | End-to-end tests | below |
| 5 | Author guide, README, the advisory (decision 2), independent security review | `verify.py --task T-001` in Docker |

## Tests and acceptance
Written first. Over real HTTP against `community-checkins`.

1. `GET /plugins` lists `notes` and `checkins`.
2. `checkins` is 404 before activation; after it, a member checks in and an admin reads it; after deactivation, 404 with data kept.
3. Organization B never sees A's check-ins.
4. `/openapi.json` is valid and lists both plugins' routes with their own request and response shapes, even when both use the same class name. Phase 2 left this unverified.
5. The packed SDK holds only its built files and manifest.
6. The default Community image does not contain `checkins`.
7. The commit that adds `checkins` changes nothing in `packages/core`, `packages/plugin-sdk` or `packages/plugin-database`.

## Dependencies
No new package. The example uses `typescript` 6.0.3 and `@types/node` 24.19.4, already in this repository, and the SDK's peer dependencies. Decision 2 adds a version override for `effect`.

## Risks
- Not yet proven: a packed SDK with exact peer versions installing cleanly outside the workspace, and one copy of the SDK and NestJS at runtime. Step 1 proves it before anything else.
- If two plugins' classes with the same name overwrite each other in OpenAPI (test 4), the fix is in core. It would be a separate commit, reported to you.
- The example's lockfile records the tarball's hash, which changes with the SDK. Its install updates that entry only and keeps the other versions.
- Verification builds two distributions, so it takes longer.
- A third-party plugin is not linted by this repository. Review it before installing: plugins are not sandboxed (ADR-002).

## Finding from step 1, tried early (2026-12-14)
Run in a scratch copy of the Phase 2 branch; nothing in the repository changed.

- Packing the SDK and building a plugin outside the workspace against the tarball **works**.
- In the deployed Community app, core and the outside plugin **load two copies of the SDK** (`pnpm deploy` links the workspace copy and resolves the plugin's peer separately). `PluginDatabase` is the injection token, so injecting it would fail.
- No install setting tried fixes it and keeps the lockfile: `dedupePeerDependents`, `dedupeInjectedDeps`, injected `dependenciesMeta`, an override, SDK as a runtime dependency. `pnpm deploy --legacy` gives one copy but ignores the lockfile, which the Phase 0 review fixed deliberately.

**Fix, approved by the developer (2026-12-14):** `packages/plugin-sdk/src/database.ts` registers the `PluginDatabase` class under `Symbol.for(...)`, so every copy of the SDK hands out the same token. No new export. Tried in the scratch copy: two module copies, one token, and compiled constructors still name `PluginDatabase`. It also covers operators whose package manager installs a second copy. It would be its own commit before `checkins`, so test 7 still holds.

## Result (2026-12-14)
`verify.py --task T-001` in Docker: PASS, 131 tests in 12 suites, both distributions built.

| Acceptance | Proof |
|---|---|
| 1 to 4, 6 | [`checkins.spec.ts`](../../../apps/community/test/checkins.spec.ts) over HTTP against `community-checkins`; the community image build also refuses `plugin-checkins` in the default distribution |
| 4, same class names | [`document.spec.ts`](../../../packages/core/test/document.spec.ts), seen failing first |
| 5 | a `RUN` check in the `sdk-pack` stage |
| 7 | `git show --name-only` of commit `8fa9c65` lists nothing under `packages/` |

### Done beyond or differently from the plan
- **Core fix** (its own commit, the plan's risk came true): two plugins with the same DTO class name shared one OpenAPI schema. Each plugin is now documented apart; its schema and operation names start with its id.
- **SDK fix** (approved in chat): one `PluginDatabase` token across copies. Built without it, `community-checkins` does not start.
- The example names `zod` and `nestjs-zod` as peer dependencies too, so `tsc` can name their types.
- ESLint no longer lints other sessions' checkouts under `.claude/worktrees/`, which failed the commit hook.
- The README now points at port 5555, which `.env.example` sets; the developer chose to keep it.
- `effect` overridden to 3.22.6. `pnpm audit`: the high is gone, 5 moderate remain in development tools; `--prod` clean.

### Reviews
Independent security review of `d3d5a21`: no critical, high or medium; four low.

| Low finding | Outcome |
|---|---|
| The second distribution could reach the real database | Fixed: its own Compose network; `db` no longer resolves from it |
| Only-the-SDK-entry lockfile rule was not enforced | Fixed: the build fails on any other lockfile change (seen failing) |
| Plugin code runs in the migrate step with the owner password; `migrate` is not hardened | Guide warns. Hardening `migrate` not done: it changes the default distribution, outside this plan |
| `pnpm add` ignores a plugin's lockfile | Guide tells the operator to review the lockfile diff |

Also noted: register the `@openrahat` npm scope before publishing; the `security` profile in `verify.config.json` is still empty (older than this phase).

### Not checked
CI on Linux; a real operator installing on their own machine; a second plugin author following the guide (its build commands were run in a container, the install steps through the Docker stage).
