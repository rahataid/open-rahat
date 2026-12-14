# Developer strategy (developer-owned)

Agents propose edits here; they do not overwrite it. Replace each TODO, or write "default accepted" to authorize the suggested default.

| Area                      | Decision | Suggested default                                                                                                                                                                                                                                                                                      |
| ------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Product and users         | TODO     | one paragraph in CLAUDE.md `Project`                                                                                                                                                                                                                                                                   |
| Stack and pinned versions | TODO     | pin runtime and package manager in repo files (`.node-version`, `packageManager`, `pyproject.toml`) so preflight detects them                                                                                                                                                                          |
| Repository layout         | TODO     | single repo; split only when a boundary is proven                                                                                                                                                                                                                                                      |
| Git                       | TODO     | protected `main`; short-lived `feat/<task>-<slug>`, `fix/...`, `chore/...`; one issue per focused PR; no push, merge or deploy without developer authorization                                                                                                                                         |
| Commits                   | TODO     | Conventional Commits                                                                                                                                                                                                                                                                                   |
| Docker                    | TODO     | none until the project starts; the scaffold task then adds `Dockerfile`, `compose.yaml` (`verify` service plus app services with healthchecks) and `.dockerignore` and sets `docker_required` true; after that every service runs through Docker only and every change is tested with `docker compose` |
| Testing                   | TODO     | tests first for business logic; real browser E2E for UI; gates defined in `scripts/verify.config.json`                                                                                                                                                                                                 |
| CI/CD                     | TODO     | CI runs `scripts/verify.py` (in Docker once the project has started); deployment is a separate, approved workflow                                                                                                                                                                                      |
| Security and data         | TODO     | no secrets or personal data in repo, logs, fixtures or prompts; dependency audit triaged, never auto-suppressed                                                                                                                                                                                        |
| Agent autonomy            | TODO     | agents implement approved slices and verify them; they stop at high-impact decisions and never self-approve                                                                                                                                                                                            |
| Metrics                   | TODO     | time from approved issue to verified PR, review rework, escaped regressions, flaky-test rate, CI time                                                                                                                                                                                                  |

## Issue approval

Issues are refined with `/dev-pull`; work starts only after the developer approves the refined scope in chat (recorded as APPROVED in `docs/BACKLOG.md`). GitHub labels are a display copy and never authorize work.

## Approval gates (suggested)

Production or external-data access, new dependencies, license changes, breaking contracts, security exceptions, phase advancement, and anything irreversible need the developer's explicit yes in chat.

## Decisions

Accepted decisions live as ADRs in `docs/decisions/` (template: `templates/ADR.md`). Change this file only with the developer's instruction.
