ARG NODE_IMAGE=node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8

FROM ${NODE_IMAGE} AS base
WORKDIR /workspace
RUN npm install --global pnpm@11.29.0
# Prisma's schema engine needs OpenSSL to migrate.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Manifests only, so dependency layers are cached until a manifest or the lockfile changes.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/community/package.json apps/community/
COPY packages/core/package.json packages/core/
COPY packages/plugin-database/package.json packages/plugin-database/
COPY packages/plugin-notes/package.json packages/plugin-notes/
COPY packages/plugin-sdk/package.json packages/plugin-sdk/
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY tsconfig.base.json tsconfig.json ./
COPY apps apps
COPY packages packages
RUN pnpm build && pnpm --filter @openrahat/community deploy --prod /app

# Applies core's migrations, then each plugin's, then exits. Kept apart so the app image has no Prisma CLI.
FROM build AS migrate
WORKDIR /workspace/packages/core
USER node
# Plugin migrations run from the deployed bundle, so they are the files the app will check.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node /app/dist/migrate.js"]

# The Community image holds only what @openrahat/community depends on.
FROM ${NODE_IMAGE} AS community
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app .
USER node
RUN test "$(id -u)" != 0 && ! ls node_modules/.pnpm | grep -qE '^(typescript|jest|eslint|prisma)@'
EXPOSE 3000
CMD ["node", "dist/main.js"]

# Test environment: the repository is bind-mounted at /workspace (see compose.yaml).
FROM deps AS verify
RUN apt-get update && apt-get install -y --no-install-recommends python3 git ca-certificates \
 && rm -rf /var/lib/apt/lists/* && git config --system --add safe.directory /workspace
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VERIFY_IN_CONTAINER=1
