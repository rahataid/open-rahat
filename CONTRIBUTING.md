# Contributing to OpenRahat

Thank you for helping. OpenRahat is a plugin-first backend: most new features belong in a plugin, not in core.

## Run it
You need Docker with Compose v2 and `python3`. Copy [`.env.example`](.env.example) to `.env`, then follow [Run it](README.md#run-it) in the README.

## Before you start
- **A feature:** write it as a plugin. Start from [`packages/plugin-notes`](packages/plugin-notes/src/index.ts), or from [`examples/plugin-checkins`](examples/plugin-checkins/README.md) to build outside this repository.
- **A change to core or the plugin SDK:** open an issue first and agree it with a maintainer. Everyone depends on them.
- **A new dependency:** ask in the issue first.
- **A small fix:** open a pull request directly.

## Make a change
1. Fork, and branch from `main` as `feat/...`, `fix/...` or `chore/...`.
2. Write the test first. Behavior is tested end to end, over real HTTP and a real database.
3. Run every check in Docker. This is what CI runs; `--profile security` adds the dependency audit, which needs network access:
   ```bash
   python3 scripts/verify.py --task LOCAL --profile security
   ```
   On Linux, set `LOCAL_UID` and `LOCAL_GID` in `.env` first.
4. Open a pull request and fill in the template. Leave out what does not apply to you; maintainers keep `STATUS.md` and the backlog.

A maintainer reviews and merges. Code you contribute can run with database access on other people's servers, so expect a careful review.

## Rules the code follows
- TypeScript without `any`. Zod validates everything that comes from outside.
- Core reaches its data through Prisma only. Plugins write SQL through the SDK, with input as `$1` parameters.
- A plugin imports only `@openrahat/plugin-sdk` and its own files. Core imports no plugin.
- Organization data carries `organization_id`, taken from the signed-in caller, never from the request.
- A new service, setting or port is reflected in `Dockerfile`, `compose.yaml` and `.env.example` in the same change.
- A new connected service logs whether it connected ([ADR-007](docs/decisions/ADR-007-service-connection-logging.md)).

Why these rules exist: [decision records](docs/decisions/).

## Editor setup (optional)
For types in your editor, with Node 24 and pnpm 11:

```bash
pnpm install --frozen-lockfile && pnpm build
```

To lint before each commit:

```bash
git config core.hooksPath .githooks
```

## Security problems
Do not open a public issue with details. See [SECURITY.md](SECURITY.md).

## License
Your contributions are licensed under the [Mozilla Public License 2.0](LICENSE), like the rest of the repository.
