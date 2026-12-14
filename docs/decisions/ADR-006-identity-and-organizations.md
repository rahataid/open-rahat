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
- Verification: a test with one user in two organizations with different roles shows no data or permission crossing over.
