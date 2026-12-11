# Commands

Everything here runs from the repository root. Python 3 is the only hard requirement of the setup itself; stack tools are detected from project files.

| Command | Does |
|---|---|
| `python3 scripts/preflight.py` | read-only check before work: git branch/state, remote, `gh`, tools from `.claude/requirements.json` plus the detected stack, enabled Claude plugins, active handoff. Exit 1 on blockers. |
| `python3 scripts/preflight.py --offline` / `--brief` | skip GitHub calls / also skip docker daemon and plugin CLI calls (what the SessionStart hook runs) |
| `python3 scripts/preflight.py --json` | machine-readable result |
| `python3 scripts/preflight.py --ask` | in a terminal, offer a y/N per missing tool or plugin using its fixed install command |
| `python3 scripts/gh-labels.py [--apply]` | list (dry run) or create the GitHub labels in `.github/labels.json`; `--apply` writes to the repository, so it needs the developer's approval |
| `python3 scripts/check-starter.py` | validate settings, hook targets, skills, agents, plugin marketplaces and requirements |
| `python3 scripts/verify.py --task ID [--profile P]` | validate `compose.yaml`, then run the gates from `scripts/verify.config.json` inside Docker (`docker compose run --rm --build verify`); logs and `report.json` under `.artifacts/verification/`. `--host-only` is a quick loop and can never PASS. |
| `docker compose config -q` / `docker compose build` / `docker compose run --rm verify` | the underlying Docker commands |
| `python3 scripts/verify.py --self-test` | check profile selection only |

## Docker
Docker is the test environment. `Dockerfile` builds the verification image (add the project's toolchain there), `compose.yaml` defines the `verify` service and, as the project grows, its application services and dependencies with healthchecks, and `.dockerignore` keeps the build context small and free of secrets. Every change that touches runtime, dependencies, ports, environment variables or services updates these files in the same change. On Linux, run as your user with `LOCAL_UID=$(id -u) LOCAL_GID=$(id -g)` so evidence files are not root-owned.

## Adding project commands
- **Gates (run inside the container):** list them under `profiles` in `scripts/verify.config.json` as argv arrays, for example `{ "name": "pytest", "cmd": ["python3", "-m", "pytest", "-q"] }`. For Node projects, scripts named `lint`, `typecheck`, `test` and `build` in `package.json` are added to `base` automatically. A profile with no commands is BLOCKED, never PASS.
- **Permissions:** add the exact commands you want to run without a prompt to `permissions.allow` in `.claude/settings.json`. Keep `git push`, `rm -rf` and secret reads denied.
- **Tools:** add anything else the project needs to `.claude/requirements.json` (`name`, `check`, `level`, optional `min_version`, `brew`, `hint`). Node, pnpm/yarn, uv/poetry, go, cargo and docker are detected from `package.json`, `.node-version`/`.nvmrc`, lockfiles, `go.mod`, `Cargo.toml` and Dockerfile/compose files.
- **Dev servers for the desktop app's browser:** add `.claude/launch.json` (`name`, `runtimeExecutable`, `runtimeArgs`, `port`).

Install and run commands are never executed silently: a missing tool is reported with its command and installed only after the developer says yes.
