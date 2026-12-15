# Security policy

## Report a problem privately
Use [Report a vulnerability](https://github.com/rahataid/open-rahat/security/advisories/new) on the repository's Security tab.
If that page is not available to you, open an issue that only asks for a private way to reach the maintainers, with no details.

Say what an attacker can do, how to reproduce it, and which commit you used. Never include real keys or personal data.

## What we especially want to hear about
- One organization reading or changing another's data.
- Getting past authentication, a role or a plugin permission.
- A plugin's SQL reaching another plugin's tables or core's.
- Tokens, passwords or secrets showing up where they should not, such as logs or images.

## What to know
- OpenRahat has no release yet. Fixes go to `main`.
- Plugins run inside the application and are **not sandboxed**: their code can read what the application can. Install only code you have reviewed ([ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).
- Plugin code is also loaded by the migration step, which holds the database owner's password: a hostile plugin can act as the database superuser there ([ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).
- Tokens do not expire and cannot be rotated. If the only admin's token leaks, recovery needs database access ([ADR-006](docs/decisions/ADR-006-identity-and-organizations.md)).
- The test container can write to the repository, so a compromised test dependency could plant a file such as `compose.override.yaml` that later runs on your machine. Run the checks only on code you trust.
- A plugin's own SQL can change which organization it works for, within its own tables ([ADR-002](docs/decisions/ADR-002-plugin-model-and-data.md)).
- Known limits, such as no rate limiting, are listed in [ADR-006](docs/decisions/ADR-006-identity-and-organizations.md).
