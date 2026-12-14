# ADR-001: One engine, thin distributions, separate control plane

- State: accepted (2026-12-14, developer approval in chat)
- Context: Community (self-hosted) and Rahat Cloud (managed) must run the same core, plugin runtime and SDK.
- Decision:
  - pnpm workspaces. No Nx or Turborepo until a requirement is shown.
  - A NestJS modular monolith. `apps/community` and `apps/cloud` are thin composition roots over the same packages.
  - The Cloud control plane lives in this workspace for now, with its own build and deployment boundary (own app, image and database).
  - Follow Backstage's plugin architecture and Vendure's NestJS plugin patterns.
- Alternatives considered: cloud features behind flags in one app (leaks commercial concerns into the engine); separate forks (they diverge).
- Consequences: core never imports a plugin or Cloud code. Each image is built with `pnpm deploy`, so it holds only its app's dependencies.
- Verification: the Community image is built from `@openrahat/community` alone. Import rules and their tests arrive with the first plugin (Phase 2).
- Note: supersedes the Nx choice in the earlier, removed ADR-002 (commit `2a33e4b`).
