# checkins: a plugin built outside the OpenRahat workspace

This folder is its own project. It is not part of the repository's pnpm workspace and uses only the packed
`@openrahat/plugin-sdk`, so you can copy it anywhere and start your own plugin from it.

It adds `GET` and `POST /plugins/checkins` (`{ place, note? }`), the permissions `checkins.read` and `checkins.create`,
and one table. Admins and members of an organization that activated it see all of that organization's check-ins.

## Build

The SDK is not published yet, so pack it from an OpenRahat checkout (Node 24, pnpm 11.29.0):

```bash
pnpm install && pnpm build
cd packages/plugin-sdk && pnpm pack --pack-destination ../../examples/plugin-checkins
```

Then, in this folder (or your copy of it, with the tarball beside `package.json`):

```bash
pnpm install --no-frozen-lockfile   # the tarball's hash changes with the SDK; other versions stay locked
pnpm build
pnpm pack                           # example-plugin-checkins-0.1.0.tgz, what an operator installs
```

## What a plugin is made of

| File | Holds |
|---|---|
| [`src/index.ts`](src/index.ts) | `definePlugin`: id, version, compatible SDK range, permissions per role, NestJS module, migrations folder |
| [`src/checkins.controller.ts`](src/checkins.controller.ts) | routes, mounted under `/plugins/<id>`; request and response shapes from Zod |
| [`src/checkins.service.ts`](src/checkins.service.ts) | SQL through the injected `PluginDatabase` |
| [`migrations/`](migrations/001_checkins.sql) | plain SQL, applied in name order; an applied file may not change |

Rules for the code:

- Import only `@openrahat/plugin-sdk` and your own files.
- Keep `@openrahat/plugin-sdk`, `zod` and `nestjs-zod` as **peer** dependencies: the platform provides them. `zod` and
  `nestjs-zod` are listed so `tsc` can name their types.
- Every route needs `@RequirePermission`; one without is closed.
- Every table needs `organization_id uuid NOT NULL`, and unique and foreign keys include it. The platform adds row-level
  security and grants. The full list is in the [repository README](../../README.md#plugins).
- Pass input as `$1` parameters, never by building SQL text.

## Install into Community

There is no one-step install yet. The default `Dockerfile` stage `build` is Community without outside plugins, so an operator builds a distribution of their own. The `build-checkins` stage does it for this plugin; copy it and change the names:

1. Add a stage after `build` that copies your tarball and your plugin list (as in [`examples/community-with-checkins/plugins.ts`](../community-with-checkins/plugins.ts)) over `apps/community/src/plugins.ts`, runs `pnpm --filter @openrahat/community add <tarball>` and `pnpm build`, then redeploys `/app`.
2. Build the images with `--build-arg DISTRIBUTION=<your stage>`. The `community-checkins` service in [`compose.yaml`](../../compose.yaml) shows the arguments. The `migrate` step then creates the plugin's schema and roles.

Each organization turns it on: `PUT /activations/checkins`.

Running `pnpm add` in a checkout and rebuilding the default stage does not work: the image build installs from manifests only, and refuses `plugin-checkins` in the default distribution.

**Review a plugin before installing it.** Plugins are trusted code, not sandboxed (ADR-002). Their code also runs in
the migrate step, which holds the database owner's password. `pnpm add` resolves a plugin's dependencies afresh, not
from the plugin's lockfile, so review what it adds to `pnpm-lock.yaml` too.
