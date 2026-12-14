# ADR-004: License

- State: accepted (2026-12-14, developer, chat: "Yes, use MPL-2.0"), after the review below.
- Context: this repository is public and had no license, so others had no right to use or change it. The community is expected to develop it, and Rahat Cloud, a private repository, will take its changes.
- Review of the public `rahataid` repositories on 2026-12-14:
  - The platform, the program projects (AA, CVA, C2C, AidLink, triggers), the UI, off-ramp, OTP, beneficiary management and the CVA vendor app are MPL-2.0.
  - Older archived repositories are LGPL; the documentation is CC BY-SA 4.0; the Stellar disbursement forks keep Apache-2.0.
  - Several public repositories declare no license.
  - `rahat-project-aa` has an MPL-2.0 `LICENSE` but `"license": "MIT"` in `package.json`.
- Decision: MPL-2.0 for the engine, SDK and first-party plugins. It matches the current Rahat code, keeps changes to these files open, and lets plugin authors choose their own license.
- Alternatives considered: Apache-2.0 (permits closed forks); AGPL-3.0 (hosted forks must share source; may deter adopters).
- Consequences and risks: whether code may be reused from Rahat repositories depends on their copyright holders. Not legal advice.
