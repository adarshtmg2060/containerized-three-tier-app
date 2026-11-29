# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
# Data tier — MySQL 8 with NeoStore server configuration baked in
# Build context: app/
# ─────────────────────────────────────────────────────────────────────────────
FROM mysql:26.10

LABEL org.opencontainers.image.title="neostore-database" \
      org.opencontainers.image.description="NeoStore MySQL 8 data tier" \
      org.opencontainers.image.source="https://github.com/OWNER/containerized-three-tier-app"

# Server tuning (charset, timezone, connections, slow-query log)
COPY database/conf/my.cnf /etc/mysql/conf.d/neostore.cnf

# Runs once, on first start with an empty data volume
COPY --chmod=755 database/init/ /docker-entrypoint-initdb.d/

# Ready = accepts authenticated connections (env is read at check time)
HEALTHCHECK --interval=5s --timeout=5s --start-period=30s --retries=20 \
  CMD mysqladmin ping -h 127.0.0.1 -uroot -p"$MYSQL_ROOT_PASSWORD" --silent || exit 1

EXPOSE 3306
