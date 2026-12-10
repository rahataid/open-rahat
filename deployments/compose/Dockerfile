# Images for running the application locally. Not a production build: there is no
# authentication yet. Built from the repository root (see compose.yaml).
FROM node:24.23.0-trixie-slim@sha256:83079001d4ca6bf276035aa1c7b819b9542fc87a858a4fdc52ccc014bbf92143 AS base
ENV CHECKPOINT_DISABLE=1 NEXT_TELEMETRY_DISABLED=1 NX_DAEMON=false COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /app

FROM base AS build
RUN corepack enable pnpm
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/database/package.json packages/database/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && rm -rf apps/web/.next/cache
# Each program with what it runs, as listed in its package.json "files". The database
# package keeps its development dependencies: the Prisma CLI applies the migrations.
RUN pnpm --filter @openrahat/api deploy --prod --legacy /out/api \
 && pnpm --filter @openrahat/web deploy --prod --legacy /out/web \
 && pnpm --filter @openrahat/database deploy --legacy /out/database

# Applies the schema and the synthetic seed, then exits.
FROM base AS migrate
COPY --from=build /out/database ./
USER node
CMD ["sh", "-c", "node dist/cli.js migrate && node dist/cli.js seed"]

FROM base AS api
ENV NODE_ENV=production
COPY --from=build /out/api ./
USER node
CMD ["node", "dist/main.js"]

FROM base AS web
ENV NODE_ENV=production
COPY --from=build /out/web ./
USER node
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
