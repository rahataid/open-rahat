# Commands

Everything here runs from the repository root. Python 3 is the only hard requirement of the setup itself; stack tools are detected from project files until the project runs in Docker.

| Command | Does |
|---|---|
| `python3 scripts/preflight.py` | read-only check before work: git branch/state, remote, `gh`, tools from `.claude/requirements.json` plus the detected stack, enabled Claude plugins, active handoff. Exit 1 on blockers. |
| `python3 scripts/preflight.py --offline` / `--brief` | skip GitHub calls / also skip docker daemon and plugin CLI calls (what the SessionStart hook runs) |
| `python3 scripts/preflight.py --json` | machine-readable result |
| `python3 scripts/preflight.py --ask` | in a terminal, offer a y/N per missing tool or plugin using its fixed install command |
| `python3 scripts/gh-labels.py [--apply]` | list (dry run) or create the GitHub labels in `.github/labels.json`; `--apply` writes to the repository, so it needs the developer's approval |
| `python3 scripts/gh-pull.py [--repo OWNER/NAME]` | copy GitHub issues and discussions into `docs/project/`, keeping developer notes; read-only on GitHub (`--self-test` checks the note keeping) |
| `python3 scripts/check-starter.py` | validate settings, hook targets, skills, agents, plugin marketplaces and requirements |
| `python3 scripts/verify.py --task ID [--profile P]` | run the gates from `scripts/verify.config.json`; logs and `report.json` under `.artifacts/verification/`. Once `docker_required` is true it validates `compose.yaml` and runs them inside Docker (`docker compose run --rm --build verify`), and `--host-only` can never PASS. |
| `docker compose config -q` / `docker compose build` / `docker compose run --rm verify` | the underlying Docker commands (after the project starts) |
| `python3 scripts/verify.py --self-test` | check profile selection only |

## Docker
No Docker files exist until the project starts. After that, all services are handled through Docker only; see `05-docker.md`.

## Adding project commands
- **Gates (run inside the container):** list them under `profiles` in `scripts/verify.config.json` as argv arrays, for example `{ "name": "pytest", "cmd": ["python3", "-m", "pytest", "-q"] }`. For Node projects, scripts named `lint`, `typecheck`, `test` and `build` in `package.json` are added to `base` automatically. A profile with no commands is BLOCKED, never PASS.
- **Permissions:** add the exact commands you want to run without a prompt to `permissions.allow` in `.claude/settings.json`. Keep force-push, pushes to `main`, `rm -rf` and secret reads denied.
- **Tools:** add anything else the project needs to `.claude/requirements.json` (`name`, `check`, `level`, optional `min_version`, `brew`, `hint`). Node, pnpm/yarn, uv/poetry, go, cargo and docker are detected from `package.json`, `.node-version`/`.nvmrc`, lockfiles, `go.mod`, `Cargo.toml` and Dockerfile/compose files. Once `docker_required` is true, only Docker is detected; the rest comes from the image, so pin its version there.
- **Dev servers for the desktop app's browser:** add `.claude/launch.json` (`name`, `runtimeExecutable`, `runtimeArgs`, `port`).

Install and run commands are never executed silently: a missing tool is reported with its command and installed only after the developer says yes.
