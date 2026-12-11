# Delivery and collaboration

The developer is the product and architecture authority; the lead Claude session coordinates. Work in narrow slices with acceptance tests first, and pause at scope, irreversible and high-risk gates. The developer may intervene mid-task: acknowledge, preserve changes, update the plan or ADR, reverify. Feedback arrives through `DEVELOPER_FEEDBACK.md` and chat; `STATUS.md` must reflect the latest approved decision.

## Roles
`architect` (design and ADRs), `implementer` (one owned slice), `qa-engineer` (test plan and real validation), `ui-qa` (browser E2E and visual checks), `security-reviewer` (negative tests and risks), and the lead (integration). Parallel work only on disjoint files; use worktrees if approved; never two writers on the same files. Reviewers are read-only and may run tests; fixes go to the implementer. Keep context small: share contracts, test IDs and evidence rather than relying on chat memory. With no subagents, run the roles sequentially and disclose it.

## Issue flow
Ideas start in GitHub Discussions. `/dev-issue` drafts a Task, Feedback or Bug issue from `.github/ISSUE_TEMPLATE/` and creates it only after the developer's explicit yes. One issue is one focused PR on a short-lived branch (`feat/<task>-<slug>`, `fix/...`, `chore/...`) using `.github/pull_request_template.md`. Creating an issue does not authorize implementation.

## Session protocol
Start: read strategy, feedback, status and `.claude/HANDOFF.md`; run preflight; check git status and branch. Plan: scope, acceptance, owner, test matrix, risks. Implement incrementally; commit only if authorized and preserve unrelated edits. Verify: run gates, independent QA, fix and rerun. Report: what changed, why, exact evidence, blockers, questions and next action. If stuck, `/dev-handoff` writes `.claude/HANDOFF.md`. No unapproved push, deployment, database reset, real payment, secret access, package publishing or external data transfer.

## CI/CD
`.github/workflows/ci.yml` runs the preflight and `scripts/verify.py` on pull requests and pushes to `main`, with actions pinned to commit SHAs and read-only permissions. Add stack setup steps there as needed. Deployment is a separate, approved workflow (not included): require branch protection and review, use disposable environments and no production secrets in PR builds, scrub artifacts of personal data, rehearse rollback, and triage dependency audit results without automatic suppression.
