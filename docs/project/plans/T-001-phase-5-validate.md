# Plan: T-001 Phase 5, validate the open-source version

- Status: APPROVED (developer, chat, 2026-12-14: "Approve plan"), with every recommendation below. Built on `chore/T-001-phase-5-validate`; IN REVIEW.
- Source: [T-001 plan](T-001-plugin-foundation.md), Phase 5. Phases 0 to 3 are merged; Phase 4 (Cloud) is deferred to a private repository.

## Goal
Show that what is public is correct, documented as it behaves, and safe to hand to contributors. No new features. This closes T-001.

## Decisions for you
Approving this plan accepts the recommendations.

| # | Question | Recommended | Other choice |
|---|---|---|---|
| 1 | The Phase 4 Cloud plan is now on public `main` (commit `5cd6b0f`). | Remove the file in this phase and keep your copy for the private repository. It stays readable in git history and pull request 4. | Keep it public, and correct the line in it that says it was never committed. |
| 2 | What does "every documented operation is called" require? | Every operation succeeds once, and every status it documents is received and matches its schema. Statuses that no request can produce (a 403 for a read permission every built-in role holds) are listed in the test by name. | Only one successful call per operation. |
| 3 | The README is mostly a guide to the Claude Code workflow. | Move that guide to `docs/engineering/`, leaving a link, so the README is about OpenRahat. | Leave it. |
| 4 | Should known vulnerable dependencies fail a check? | Yes: `pnpm audit --prod --audit-level high` in the `security` profile, and CI runs that profile. | Run the audit by hand before each release. |
| 5 | What happens to review findings? | High or worse is fixed here (asking first if the fix changes a public contract). The rest is written down and left. | Fix everything found. |
| 6 | Accept the rules the Phase 2 security review added to [ADR-002](../../decisions/ADR-002-plugin-model-and-data.md)? | Yes. The code and tests already follow them. | Discuss them first. |
| 7 | Release? | After the merge, you tag `v0.1.0`, so a private Cloud repository has a fixed version to use. | No tag yet. |

## In scope
- **API document:** the existing test calls every operation but does not fail if one, or a documented status, is left out. Make it fail. Check the responses of `checkins` in its distribution too, which are not checked against its document today.
- **Acceptance:** list each acceptance line of the T-001 plan beside the test that proves it, and add a test where there is none. Drop the Cloud lines.
- **Fresh clone:** follow the README word for word on a new clone, with `.env.example` copied to `.env`, and fix what does not work.
- **README:** current status, accurate routes and steps (decision 3).
- **Reviews:** an independent security review of the whole codebase (earlier ones looked at one phase each) and an independent QA run.
- **Records:** bring the T-001 plan, ADRs and `STATUS.md` up to date.

## Not in scope
Cloud, new features, rate limiting (a known limit, [ADR-006](../../decisions/ADR-006-identity-and-organizations.md)), publishing to npm, deployment, a code of conduct, GitHub settings (yours).

## Steps
One branch, `chore/T-001-phase-5-validate`, one pull request.

| # | Delivers | Proof |
|---|---|---|
| 1 | Coverage check on the API document, both distributions | it fails when a documented status is not exercised (seen failing first) |
| 2 | Acceptance table and any missing tests | each line names a passing test |
| 3 | Dependency audit in the gate (decision 4) | runs in Docker and in CI |
| 4 | Fresh-clone walkthrough and README | the commands and their results, recorded here |
| 5 | Security and QA review, fixes, records | findings and what was done with each |

## Tests and acceptance
1. `verify.py --task T-001` passes in Docker, and CI passes.
2. No documented operation or status goes unchecked, apart from the listed ones.
3. Every acceptance line of T-001 that is not about Cloud has a passing test.
4. A new clone reaches a working `/docs` and a first organization using only the README.
5. No open high or critical finding.

## Acceptance lines and their tests
From the [T-001 plan](T-001-plugin-foundation.md), Cloud lines left out. Each already had a test; none was added.

| Line | Test in `apps/community/test` |
|---|---|
| Inactive plugin 404, active 2xx, inactive again 404 with data kept | `plugins.spec.ts`: "serves a plugin's routes only while the organization has it active, keeping data" |
| Member without `notes.write` gets 403 | `plugins.spec.ts`: "gives each role the plugin's permissions, and only while active" |
| Organization B gets 404 for A's note | `plugins.spec.ts`: "keeps organizations apart, also for one person in both" |
| Row-level security blocks it in direct SQL | `plugin-database.spec.ts`: "shows only the organization in context, even with no filter" |
| Duplicate id or wrong SDK range stops the boot with a named error | `plugin-boot.spec.ts`: "stops with a named error when %s" |
| `checkins` installs into Community with no core change | `checkins.spec.ts`, against the image built by the `build-checkins` stage |
| `/openapi.json` is valid, lists each plugin's routes and matches real responses | `api.spec.ts` and `checkins.spec.ts` (coverage enforced since this phase) |

## Results so far (2026-12-14, commit `5c612fc`)
- Fresh clone: the README's run steps work; `verify.py --task LOCAL --profile security` PASS, 132 tests.
- Security review: no critical or high.
  - Medium: plugin code runs in `migrate` with the database owner's password (reproduced).
  - Medium: the `verify` container mounts the repository read-write, so it can plant `compose.override.yaml` or edit `scripts/verify.py`, despite the comment in `compose.yaml`.
  - Medium: the only admin's leaked token cannot be revoked; there is no rotation command.
  - Low: PostgreSQL large objects are outside organization isolation. More bodies are logged before authentication than ADR-006 says.
- QA: `verify.py --task T-001 --profile security` PASS; CI not run.
  - **High, fixed:** the outside-plugin install steps did not build; `examples/plugin-checkins/README.md` now describes the distribution build that works.
  - Medium: the coverage check ignores `PATCH`; the teardown command left services running (fixed in README).
  - Low: 413 and 415 are undocumented; error schemas are loose; `06-project-setup.md` is stale; two unreachable 403s are core routes, not plugin routes.

## Medium findings, fixed at your request (2026-12-15)
- `migrate` no longer loads plugin code: it reads `plugins.json`, written at image build. A test fails if it loads `./plugins` (seen failing when put back).
- `verify` mounts the repository read-only, with writable build folders and `.artifacts`; a write to `compose.override.yaml` is refused. TypeScript's build-info moved into each `dist/`.
- `reset-token --organization-id <id> --email <email>` replaces one member's tokens; tests cover the leaked token, other members, and refusal for non-members. The tests were written first but I did not see them fail.

## Left open
Plugin large objects have no organization isolation (low; fix: revoke `lo_*` from `PUBLIC` in `provision`). 413 and 415 answers are undocumented and error schemas accept extra fields (low). Not run: CI on this branch; the `PATCH` coverage change was not seen failing. Gate after the fixes: PASS, 143 tests.

## Dependencies
No new package.

## Risks and open questions
- The coverage check may show documented answers that cannot happen. Removing them changes the API document that contributors see.
- The audit needs network access from the check container; not yet tried. A new advisory can then fail CI with no code change.
- `main` is not protected and private vulnerability reporting is off, so the link in `SECURITY.md` does not work for reporters. Both are repository settings.
