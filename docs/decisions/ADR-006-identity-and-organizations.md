# ADR-006: Global users, organization memberships, organization-scoped tokens

- State: accepted (2026-12-14, developer choices in chat)
- Context: one person may work for several organizations with different rights in each.
- Decision:
  - A user is a global identity. A membership links a user to an organization and carries the role. Permissions follow from the membership.
  - API tokens are issued to an active membership, so each request has exactly one organization. Membership and permissions are checked on every request. No client-supplied organization id is trusted.
  - Plugin activation, plugin permissions, data isolation, subscriptions and entitlements belong to an organization.
  - Organizations are created by one application service, called by a CLI command. No platform-wide administrator key and no public creation route. In Phase 4, Cloud provisioning calls the same service through a protected interface.
  - Community does not depend on Cloud.
- Alternatives considered: one organization per person (cannot express shared staff); organization chosen by a request header (the client would name the tenant).
- Consequences and risks: a person in two organizations holds two tokens. Switching, invitations and SSO come later.
- Phase 1 limits, from the security review:
  - The migration owner is the database superuser, so row-level security does not apply to it. The application never holds that password; the `migrate` step does, and it loads no plugin code (ADR-002).
  - Code running as `openrahat_app` can set any organization context. Isolation protects against missing filters, not hostile code, so plugins must never receive this role (ADR-002).
  - An admin can add any email without consent and receives a token that reports that person's user id and email. Do not authorize or attribute actions by user id alone.
  - No rate limiting. A request the body parser refuses (oversized, bad gzip, unknown encoding or charset) is logged with a stack trace before authentication; the header value appears in the log and the response.
  - Tokens do not expire. A leaked token of the only admin could add an admin and remove the owner, so the operator can replace any member's tokens with `reset-token --organization-id <id> --email <email>` (Phase 5 review).
- Verification: a test with one user in two organizations with different roles shows no data or permission crossing over.
