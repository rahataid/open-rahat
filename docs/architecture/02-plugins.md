# Plugin platform and Extension Hub

## Native vs remote
Native: trusted reviewed packages registered at build/startup, explicit IDs/version/compatibility/dependencies, NestJS module metadata, frontend contributions compiled into shell, lifecycle initialization/shutdown. Not a security sandbox. Remote: external container/service using scoped OAuth/service identities, authenticated APIs, signed webhooks/event subscriptions, timeouts, rate limits, isolated origin UI or host-rendered declarative UI. No shared DB, arbitrary JS in the privileged shell or privileged credentials. Cloud permits remote by default for community authors; trusted native additions require operator review and redeploy. Self-hosted operator chooses trust at own risk.

## Lifecycle
Discover → validate manifest/compatibility/dependency DAG/signature → install artifact (operator) → migrate owned data → register/init → enable by tenant/project → configure → disable/revoke credentials/jobs → upgrade/rollback plan → uninstall (retention/export explicit). Installed vs enabled are distinct. Reject duplicate IDs, incompatible versions and cycles. Dependency disabling must block or disable dependents explicitly. Do not delete data on disable. Migration failure prevents activation; use forward fixes if irreversible. Catalog is not an authority to execute code.

## Extension types
- Domain plugins: beneficiary, CVA, AA, C2C, reporting, communications, protected fund-management.
- Modules: e.g. flood/drought triggers implement AA extension points.
- Providers: weather, wallet/chain, bank/mobile money, model, communications; each declares capabilities and versions.
- Agents/workflows/knowledge packs: manifests and capability grants, not independent authority.

Manifest and schema examples in `templates/manifests/`. Validate at runtime with JSON Schema or equivalent; semver constraints and explicit requested permissions. Platform grants are subset of requested permissions, tenant scope mandatory; deny by default. Registry has lifecycle state, version, publisher, source, digest, compatibility and audit. Use public SDK; do not expose internal repositories or ORM to optional modules. Public capability descriptions are versioned, typed and filtered by authorization.

## Hub phases
First catalog of approved artifacts + local/manual install. Later publisher onboarding, reproducible build/provenance, SBOM, vulnerability scan, artifact signature verification, compatibility checks, review/revocation and advisory feeds. Cloud activation only allowed approved versions. No paid plugin commerce until legal/business approval. Permit offline mirror for self-hosted environments. Never auto-execute code on discovery; never treat verified signature as proof of safe behavior.
