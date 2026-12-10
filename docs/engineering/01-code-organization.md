# Code organization and standards

Target pnpm/Nx TypeScript monorepo (approve and pin versions during Phase 0). NestJS, React/Next.js, PostgreSQL/Prisma, Redis/RabbitMQ as needed. Prefer existing Rahat conventions after inventory. No speculative service proliferation. Cloud repo separate; if prototyping locally, separate workspace with explicit dependency direction and no proprietary code in public release.

```text
openrahat/
  apps/{web,api,worker,agent-worker,mcp-gateway}/
  packages/{core,plugin-sdk,plugin-runtime,frontend-sdk,capability-registry,contracts,policy,agent-sdk,agent-runtime,workflow-sdk,model-provider-sdk,ui,testing,cli}/
  plugins/{beneficiary,fund-management,cva,aa,c2c,reporting,communications}/
  modules/{aa-trigger-flood,aa-trigger-drought}/
  services/{treasury,wallet,ledger,blockchain,transaction-policy,signer,model-gateway,knowledge}/
  providers/{payment-fake,blockchain-evm,blockchain-stellar,model-fake,model-local,weather,communications}/
  agents/{rahat-assistant,aa,donor-reporting}/
  workflows/{disbursement,emergency-response,reconciliation}/
  smart-contracts/  # chain-specific, audited before production
  tests/{integration,contract,security,e2e,fixtures}/
  deployments/{compose,kubernetes}/
  docs/ scripts/ .claude/
rahat-cloud/ # separate repo, depends only on public API/SDK
  apps/{console,control-plane,worker}/
  modules/{plans,subscriptions,billing,metering,entitlements,provisioning,tenant-management,managed-agents}/
  providers/{billing-fake,billing-gateway}/
  infrastructure/
rahat-extension-hub/ # independent ecosystem service later
  catalog/ registry/ review/ artifact-signing/ developer-portal/
```

## Package conventions
Each plugin package: `package.json`, `manifest.json`, `src/domain/` (pure entities/invariants), `src/application/` (use cases/ports), `src/infrastructure/` (repositories/provider adapters), `src/api/` (controllers/DTO), `src/plugin.ts`, `src/capabilities/`, `frontend/` or separate frontend package, `migrations/`, `tests/`, `README.md`. Split only when needed. Public exports in `index.ts`; no deep imports. Domain must not depend on NestJS/ORM where practical. Adapter implements port. Core cannot import optional plugin implementations; composition roots wire providers. Contracts packages contain schema/types, no services. UI calls typed clients; no privileged backend imports. Enforce using Nx tags or ESLint restrictions and an architecture test. Use explicit types, strict TS, no `any` escape without reason, async errors typed, structured logs. No secrets in code. Avoid premature abstractions; extract shared utilities after evidence. Migrations reviewed and tested with synthetic data. Use UTC timestamps, explicit currency/asset precision, stable IDs. No hardcoded tenant IDs in runtime; fixture IDs only in test.

## Versioning
Pin Node and pnpm, lockfile; use stable compatible versions verified from official docs. Track dependency decision and license. Do not install unreviewed global skills/tools or run arbitrary install scripts. Semver public APIs, versioned events/manifests, compatibility test and migration guide for breaking changes. Separate plugin releases where justified.
