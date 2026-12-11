# Commands

Everything here runs from the repository root. Python 3 is the only hard requirement of the setup itself; stack tools are detected from project files.

| Command | Does |
|---|---|
| `python3 scripts/preflight.py` | read-only check before work: git branch/state, remote, `gh`, tools from `.claude/requirements.json` plus the detected stack, enabled Claude plugins, active handoff. Exit 1 on blockers. |
| `python3 scripts/preflight.py --offline` / `--brief` | skip GitHub calls / also skip docker daemon and plugin CLI calls (what the SessionStart hook runs) |
| `python3 scripts/preflight.py --json` | machine-readable result |
| `python3 scripts/preflight.py --ask` | in a terminal, offer a y/N per missing tool or plugin using its fixed install command |
| `python3 scripts/check-starter.py` | validate settings, hook targets, skills, agents, plugin marketplaces and requirements |
| `python3 scripts/verify.py --task ID [--profile P]` | run the gates in `scripts/verify.config.json`; logs and `report.json` under `.artifacts/verification/` |
| `python3 scripts/verify.py --self-test` | check profile selection only |

## Adding project commands
- **Gates:** list them under `profiles` in `scripts/verify.config.json` as argv arrays, for example `{ "name": "pytest", "cmd": ["python3", "-m", "pytest", "-q"] }`. For Node projects, scripts named `lint`, `typecheck`, `test` and `build` in `package.json` are added to `base` automatically. A profile with no commands is BLOCKED, never PASS.
- **Permissions:** add the exact commands you want to run without a prompt to `permissions.allow` in `.claude/settings.json`. Keep `git push`, `rm -rf` and secret reads denied.
- **Tools:** add anything else the project needs to `.claude/requirements.json` (`name`, `check`, `level`, optional `min_version`, `brew`, `hint`). Node, pnpm/yarn, uv/poetry, go, cargo and docker are detected from `package.json`, `.node-version`/`.nvmrc`, lockfiles, `go.mod`, `Cargo.toml` and Dockerfile/compose files.
- **Dev servers for the desktop app's browser:** add `.claude/launch.json` (`name`, `runtimeExecutable`, `runtimeArgs`, `port`).

Install and run commands are never executed silently: a missing tool is reported with its command and installed only after the developer says yes.
