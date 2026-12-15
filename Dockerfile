ARG NODE_IMAGE=node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8

# Which stage's /app `migrate` and `community` run: `build`, or `build-checkins`.
ARG DISTRIBUTION=build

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
# pnpm puts the root LICENSE into every package it packs.
COPY LICENSE tsconfig.base.json tsconfig.json ./
COPY apps apps
COPY packages packages
RUN pnpm build && pnpm --filter @openrahat/community deploy --prod /app

# A plugin built as someone outside this repository would: from the packed SDK, in its own folder.
FROM build AS sdk-pack
RUN cd packages/plugin-sdk && pnpm pack --pack-destination /packed
# The SDK that leaves the repository holds its built files, manifest and license, nothing else.
RUN tar -tzf /packed/openrahat-plugin-sdk-0.1.0.tgz > /tmp/packed-files \
 && ! grep -qvE '^package/(dist/|package\.json$|LICENSE$)' /tmp/packed-files \
 && grep -qx package/LICENSE /tmp/packed-files

FROM base AS checkins
WORKDIR /plugin
COPY examples/plugin-checkins ./
COPY --from=sdk-pack /packed/openrahat-plugin-sdk-0.1.0.tgz ./
# The tarball differs from one SDK build to the next, so its lockfile entry may move, and no other.
RUN cp pnpm-lock.yaml /tmp/committed-lock && pnpm install --no-frozen-lockfile \
 && ! { diff /tmp/committed-lock pnpm-lock.yaml | grep '^[<>]' | grep -v 'tarball: file:openrahat-plugin-sdk'; } \
 && pnpm build && pnpm pack --pack-destination /packed

# Community with that plugin added, as an operator would build it.
FROM build AS build-checkins
COPY --from=checkins /packed/example-plugin-checkins-0.1.0.tgz /packed/
COPY examples/community-with-checkins/plugins.ts apps/community/src/plugins.ts
RUN pnpm --filter @openrahat/community add /packed/example-plugin-checkins-0.1.0.tgz \
 && pnpm build && rm -rf /app && pnpm --filter @openrahat/community deploy --prod /app

FROM ${DISTRIBUTION} AS distribution
# Lists the plugins for the migration step here, where no database password exists.
RUN cd /app && node dist/describe.js

# Applies core's migrations, then each plugin's, then exits. Kept apart so the app image has no Prisma CLI.
FROM distribution AS migrate
WORKDIR /workspace/packages/core
USER node
# Plugin migrations run from the deployed bundle, so they are the files the app will check.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node /app/dist/migrate.js"]

# The Community image holds only what @openrahat/community depends on.
FROM ${NODE_IMAGE} AS community
WORKDIR /app
ENV NODE_ENV=production
COPY --from=distribution /app .
COPY LICENSE ./
USER node
# The outside plugin from examples/ is only ever in the distribution that adds it.
ARG DISTRIBUTION
RUN test "$DISTRIBUTION" != build || ! ls node_modules/.pnpm | grep -q plugin-checkins
RUN test "$(id -u)" != 0 && ! ls node_modules/.pnpm | grep -qE '^(typescript|jest|eslint|prisma)@'
EXPOSE 3000
CMD ["node", "dist/main.js"]

# Test environment: the repository is bind-mounted at /workspace (see compose.yaml).
FROM deps AS verify
RUN apt-get update && apt-get install -y --no-install-recommends python3 git ca-certificates \
 && rm -rf /var/lib/apt/lists/* && git config --system --add safe.directory /workspace
# The repository is mounted read-only; these are the folders the build writes (see compose.yaml). Any
# user id may write them, because the container runs as the developer's own.
RUN for d in apps/community/dist packages/core/dist packages/core/src/generated packages/plugin-database/dist packages/plugin-notes/dist packages/plugin-sdk/dist; do \
      mkdir -p "/workspace/$d" && chmod 777 "/workspace/$d"; done
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VERIFY_IN_CONTAINER=1
