# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
# Application tier — Express REST API (Prisma + MySQL)
# Build context: app/  (npm workspaces root, so the shared lockfile is used)
#
# Targets:
#   migrate  → has the Prisma CLI; runs `prisma db push` + seed as a one-shot job
#   runtime  → production API image (default), no dev dependencies, non-root
# ─────────────────────────────────────────────────────────────────────────────

# ---------- base: alpine + OpenSSL (required by Prisma's query engine) --------
FROM node:20-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# ---------- manifests: workspace package files + lockfile ---------------------
FROM base AS manifests
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/

# ---------- deps: full install (incl. prisma CLI) from the lockfile -----------
FROM manifests AS deps
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w server --include-workspace-root=false --no-audit --no-fund

# ---------- prisma: generate the client (re-runs only when the schema changes)
FROM deps AS prisma
COPY server/prisma ./server/prisma
RUN npx prisma generate --schema server/prisma/schema.prisma

# ---------- migrate: schema sync + optional demo seed -------------------------
FROM prisma AS migrate
# seed.js imports helpers from src/lib
COPY server/src ./server/src
WORKDIR /app/server
USER node
CMD ["sh", "-c", "npx prisma db push --skip-generate && if [ \"$SEED_DEMO_DATA\" = \"true\" ]; then npm run seed; fi"]

# ---------- prod-deps: production dependencies only ---------------------------
FROM manifests AS prod-deps
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w server --include-workspace-root=false --omit=dev --no-audit --no-fund

# ---------- runtime -----------------------------------------------------------
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=4000

LABEL org.opencontainers.image.title="neostore-server" \
      org.opencontainers.image.description="NeoStore Express REST API" \
      org.opencontainers.image.source="https://github.com/OWNER/containerized-three-tier-app"

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
# Generated Prisma client (built in the prisma stage, which has the CLI)
COPY --from=prisma --chown=node:node /app/node_modules/.prisma ./node_modules/.prisma
COPY --chown=node:node server/package.json ./server/
COPY --chown=node:node server/prisma ./server/prisma
COPY --chown=node:node server/src ./server/src

WORKDIR /app/server
USER node
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/health >/dev/null || exit 1

CMD ["node", "src/index.js"]
