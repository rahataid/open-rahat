# ADR-007: Every connected service says in the log whether it connected

- State: accepted (2026-12-14, developer request in chat)
- Context: when a start fails, or a service goes away, the log should name the service and the cause without anyone reading a stack trace.
- Decision:
  - At startup the application checks each service it connects to, and writes one line:
    - `LOG [<Service>] <Service> connected (<address>)`
    - `ERROR [<Service>] <Service> connection failed (<address>): <cause>`
  - The check does real work (for the database: a read as the application role), so it proves the address, the credentials and the schema, not only that a port is open.
  - A service the application cannot work without stops the start when its check fails (exit code 1). A check never waits without a time limit.
  - A connection lost while running is logged as `<Service> connection lost: <cause>`.
  - Lines carry the host, port, database and user. They never carry passwords, tokens or connection URLs.
  - The rule applies to every service added later (for example Redis), in the change that adds it.
- Today: the database is the only connected service (`packages/core/src/database/database.ts`).
- Alternatives considered: connect on first use (a wrong password shows up as failed requests, far from the start); start anyway and report through `/health` (no readiness endpoint exists yet).
- Consequences and risks: with the database down, the application does not start, and Compose does not restart it by itself. The `connection lost` line has no automated test. An optional service will need its own answer to whether a failed check stops the start.
- Verification: `apps/community/test/startup.spec.ts` starts the built application with a good password, a wrong one and an unreachable host.
