# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
# Gateway — Nginx reverse proxy, the single public entrypoint
# Build context: app/
# ─────────────────────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine

LABEL org.opencontainers.image.title="neostore-gateway" \
      org.opencontainers.image.description="NeoStore Nginx reverse proxy" \
      org.opencontainers.image.source="https://github.com/OWNER/containerized-three-tier-app"

COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/conf.d/ /etc/nginx/conf.d/

# Unprivileged: listens on 8080, pid + temp files in /tmp
USER nginx
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8080/nginx-health >/dev/null || exit 1
