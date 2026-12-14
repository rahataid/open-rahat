### Continuous developer feedback

Developer: add feedback below or send it in the Claude Code chat. Feedback is checked at session start, before implementation, before verification, and at checkpoints. A new instruction can interrupt the current task; preserve work, re-plan, invalidate stale evidence and rerun tests. Never silently discard a developer comment.

| ID     | Date / author | Scope / feedback | Priority | Status             | Resolution / evidence |
| ------ | ------------- | ---------------- | -------- | ------------------ | --------------------- |
| FB-001 | TODO          | TODO             | normal   | open (placeholder) | TODO                  |

States: open → acknowledged → planned → implemented → verified → accepted; rejected/deferred requires rationale and developer acknowledgment. Placeholder rows are not actionable.

### Feedback template

- ID, author, date:
- Expected behavior / design change:
- Why / examples / screenshots:
- Scope and priority:
- Acceptance criteria:
- Agent response (impact, proposed plan, changed files):
- Verification commands and evidence:
- Developer decision: accept / revise / defer

Developer may change architecture, coding strategy and priorities at any point. The agent flags conflicts with approved ADRs and proposes a superseding ADR. It must not weaken security or quality gates to satisfy speed requests. Never store secrets or personal data here.
