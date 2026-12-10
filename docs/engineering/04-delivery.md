# Agent-first delivery and collaboration

Developer is product/architecture authority; lead Claude coordinates. Use narrow slices with acceptance tests first. Start with inventory and architecture proposal; pause at scope, irreversible and high-risk gates. Developer may intervene mid-task; acknowledge, preserve changes, update plan/ADR, reverify. Feedback file plus chat instructions; status must reflect latest approved decision. No endless autonomous loop or background tasks without permission.

## Roles
Architect (design/ADR), implementation agent (one owned slice), QA (test plan and real validation), UI reviewer (browser E2E and visual checks), security/finance reviewer (negative tests and risks), lead (integration). Parallel only independent file ownership; use worktrees if approved; never multiple writers to same files. Reviewers normally read-only, can run tests; fixes assigned to implementer. Keep context small, share contracts/test IDs/evidence rather than relying on chat memory. If no subagents, execute roles sequentially and disclose. Ask developer before material tool/model/dependency cost.

## Session protocol
Start: read strategy/feedback/status, git status/diff, current branch and actual tooling. Plan: scope and acceptance, owner, test matrix, ADR/risks. Implement: incremental commits only if authorized, preserve unrelated edits. Verify: run gates, independent QA, fix and rerun. Report: what changed, why, exact evidence, blockers, developer questions, next action. Record feedback and update STATUS. Handoff includes file paths, reproduction commands, pending decisions and next bounded task. No unapproved remote push, deployment, database reset, real payment, secret access, package publishing, or external data transfer.

## CI/CD
Template `templates/ci/quality-gates.yml` only; activate after scripts/infra configured. Build/test PR on disposable environment with no production secrets, pin action versions/SHAs before adoption, require branch protection and review. Test reports artifacts must be scrubbed of PII. Deployment separate approved workflow; migrations, rollback/restore rehearsed, license/SBOM/security checks and signed artifacts. Dependency audit results triaged; no automatic suppression. Developer sets coverage threshold after baseline; critical paths require explicit tests regardless of percentage.
