# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
# Presentation tier — Next.js storefront + admin panel
# Build context: app/  (npm workspaces root, so the shared lockfile is used)
# ─────────────────────────────────────────────────────────────────────────────

# ---------- 1. deps: install exact versions from the lockfile ----------------
FROM node:25-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w client --include-workspace-root=false --no-audit --no-fund

# ---------- 2. builder: compile the production bundle ------------------------
FROM node:25-alpine AS builder
WORKDIR /app
# NEXT_PUBLIC_* values are inlined into the JS bundle at build time
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY client/ ./client/
RUN npm run build -w client

# ---------- 3. runtime: minimal standalone server, non-root ------------------
FROM node:25-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

LABEL org.opencontainers.image.title="neostore-client" \
      org.opencontainers.image.description="NeoStore Next.js storefront and admin panel" \
      org.opencontainers.image.source="https://github.com/OWNER/containerized-three-tier-app"

COPY --from=builder --chown=node:node /app/client/.next/standalone ./
COPY --from=builder --chown=node:node /app/client/.next/static ./client/.next/static
COPY --from=builder --chown=node:node /app/client/public ./client/public

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1

CMD ["node", "client/server.js"]
