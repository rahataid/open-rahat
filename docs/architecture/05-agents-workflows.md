# Agent-native but AI-optional

Agents are orchestration clients. Core capability registry exposes name, version, schema, permission, risk, side effects, approval class, timeout and data classification. API and MCP gateway map authenticated caller to allowed tools; never expose every REST operation blindly. Domain API rechecks permission and tenant. Runtime includes agent definitions, model gateway (local/BYOK/managed), tenant-scoped memory/knowledge, scheduler/event triggers, run store, trace and spend/time/tool limits. Treat model outputs as untrusted typed proposals; never execute raw generated SQL/shell/code or external tool instructions. No model access to secrets. PII blocked by default; explicit approved data routing/redaction/residency. Store minimized evidence rather than unrestricted raw prompts. Agent shutdown and credential revoke.

## Control flow
Observe → plan → structured tool proposal → deterministic schema/auth/policy check → approval if needed → durable workflow → execute → verify/reconcile → audit. Humans and workflows can bypass AI but not policy. High-impact beneficiary eligibility/exclusion requires human oversight and appeals. Agent cannot approve own actions or sign. MCP optional protocol adapter, not policy engine. External clients get scoped auth, no blanket access. Remote tools treated untrusted. Knowledge sources provenance and version.

## Workflow engine
Evaluate Temporal vs simpler durable job orchestration in ADR; existing RabbitMQ/BullMQ may be sufficient for transport/background jobs, not automatically a durable multi-day workflow. Persist state, correlation IDs, retries/backoff, signals, timeouts, compensation, replay and manual recovery. Separate side effects from replay; ensure idempotency. Don't use LLM for ledger arithmetic, authorization or chain finality. Queue payloads no secrets or unnecessary PII.

## First agent slice
Read-only project summary with fake LLM and registry (authorized aggregate counts, available budget, pending disbursement count). Verify citation/evidence IDs, tenant filtering, denied tools, budget/time, disabled AI and prompt injection. Then proposal-only flood response agent: approved deterministic thresholds, aggregate beneficiary counts, budget check, structured activation proposal, human approval, deterministic simulated finance flow. Community agents use manifests, requested/granted tool scopes and evals. No self-modification or arbitrary runtime skills.

## Coding agents vs product agents
Claude Code subagents implement and test OpenRahat; runtime agents are software features operated by organizations. Do not give either production credentials. The Claude Code strategy is developer-owned; product agent manifests never override repository instructions.
