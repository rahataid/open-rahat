---
paths:
  - "apps/web/**"
  - "apps/**/src/**/*.tsx"
  - "plugins/**/frontend/**"
  - "packages/ui/**"
  - "packages/frontend-sdk/**"
---

# Frontend

Read UI/testing docs. Every visible change requires actual Playwright E2E with API/DB, accessibility and screenshots inspected. Check mobile, keyboard, error/empty/loading and forbidden states. No mocked complete acceptance flow. Never expose secrets or PII.
