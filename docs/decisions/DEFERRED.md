# Deferred decisions

Proposed in P0-02; deferrals approved by the developer on 2026-12-08 (chat reply "Approved and move on"). Each must be decided before the task named.

| ID | Decision | Why not now | Decide before | Safe default meanwhile |
|---|---|---|---|---|
| ADR-008 | Workflow engine and job queue | Needs a crash-recovery proof | Queue: P1-02. Engine: P3-04 | No broker or queue installed |
| ADR-009 | AI model and privacy | No agent work before P4 | P4-01 | AI off; fake model; no personal data to any model |
| ADR-010 | Pricing and grace policy | Business decision, no cloud before P5 | P5-02 | No billing code |
| ADR-012 | Data residency and retention | Needs legal and programme input | P1-02 for audit retention; P1-06 for beneficiary data | Synthetic data only; nothing personal on chain, in fixtures, logs or prompts |
| ADR-013 | Ledger and reservation rules | Needs finance review of the state machine | P2-01 | No finance code |
| none | Named product, engineering, finance and security owners, and a legal reviewer | Only the developer can name them | P1-01 (legal: before first publication) | The developer approves; nothing is published |
| none | Agent and tool spending limit | Developer preference | P0-03 | No paid services; at most two concurrent subagents |
