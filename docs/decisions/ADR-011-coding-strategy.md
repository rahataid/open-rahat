# ADR-011: Coding strategy

- Status: **accepted**; the developer owns this decision
- Date: 2026-12-08
- Owner: developer
- Developer approval reference: chat reply "Approved and move on", 2026-12-08
- Supersedes: nothing

## Context
`DEVELOPER_STRATEGY.md` §3 lists proposed defaults, all still TODO, and §13 is open for the developer.

## Considered options
- **A. Adopt five rows of §3 now and leave the rest, and §13, open.**
- B. Wait until §13 is written.

## Decision
A, covering these §3 rows only: coding methodology, autonomy, parallelism, testing, and Git. Spec first for boundaries, test first for business rules, small vertical slices. Jest, disposable PostgreSQL and Playwright. Approved task scope with phase acceptance; stop on high-risk changes. At most two concurrent subagents with no overlapping edits. Short-lived branches and Conventional Commits; no commit, push or merge without authorization. Feedback uses the `FB-` IDs and states in `DEVELOPER_FEEDBACK.md`, which replaces the `F-001` scheme and states in §6.

## Rationale
Work can proceed without inventing developer preferences.

## Consequences
Anything written in §13 later overrides this by a superseding ADR.

## Affected boundaries
Process only.

## Security and privacy risks
None new.

## Migration and rollback
Amend at any time.

## Acceptance tests
Task evidence follows `templates/EVIDENCE.md`.
