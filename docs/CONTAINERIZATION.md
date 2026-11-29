# Containerization — Image Design Decisions

The README covers [networking](../README.md#-docker-architecture-and-networking), [storage](../README.md#-persistent-storage), and [healthchecks](../README.md#-healthchecks-and-startup-dependencies). This document explains **how each image is built and why**.

```
app/
├── client/Dockerfile     → neostore-client    (presentation)
├── server/Dockerfile     → neostore-server    (application, target: runtime)
│                         → neostore-migrate   (schema job,  target: migrate)
├── database/Dockerfile   → neostore-database  (data)
├── nginx/Dockerfile      → neostore-gateway   (edge)
├── docker-compose.yml        dev stack
└── docker-compose.prod.yml   production overlay (+ gateway, internal-only tiers)
```

All builds use **`app/` as the build context**, so the shared npm workspace lockfile is available, and `.dockerignore` keeps `node_modules`, `.next`, `.env*`, READMEs, and Compose files out of it.

---

## client — `client/Dockerfile`

```
deps     npm ci -w client          ← exact versions from the workspace lockfile
builder  next build                ← NEXT_PUBLIC_API_URL as a build ARG
runtime  .next/standalone + static ← traced files only, USER node
```

| Decision | Why |
| --- | --- |
| `output: 'standalone'` | Next.js traces the files the server imports, so the runtime ships no TypeScript, Tailwind, or other build-only deps |
| `outputFileTracingRoot` = workspace root | npm workspaces hoist packages to `app/node_modules`; tracing from there includes them |
| `ARG NEXT_PUBLIC_API_URL` | `NEXT_PUBLIC_*` is inlined at **build** time and must be reachable from the browser |
| `HOSTNAME=0.0.0.0` | Otherwise the standalone server binds only to the container hostname |
| BuildKit `--mount=type=cache,target=/root/.npm` | Faster rebuilds |

## server and migrate — `server/Dockerfile`

```
base       node:20-alpine + openssl  (Prisma's engine needs OpenSSL on Alpine)
manifests  package.json files + lockfile (shared by both installs)
deps       npm ci (incl. prisma CLI)
prisma     prisma generate            (cached until schema.prisma changes)
migrate ◄─ + src · CMD: prisma db push && [seed]        → neostore-migrate
prod-deps  npm ci --omit=dev
runtime ◄─ prod deps + generated client + src, USER node → neostore-server
```

| Decision | Why |
| --- | --- |
| Separate `migrate` target | The API image doesn't carry the Prisma CLI or dev deps. Schema changes run as a one-shot job, so a failed migration never half-starts the API |
| Dedicated `prisma` stage | The client is generated once and copied into the slim runtime; editing `src/` doesn't re-run `prisma generate` |
| No credentials in the image | `DATABASE_URL` is injected at run time only |
| Graceful shutdown | `src/index.js` traps `SIGTERM`, drains HTTP, and disconnects Prisma |

## database — `database/Dockerfile`

| Decision | Why |
| --- | --- |
| Custom image over `mysql:8.0` | Config and first-run setup travel with the image instead of bind mounts that must exist on the host |
| `conf/my.cnf` | `utf8mb4` + `utf8mb4_unicode_ci`, UTC, `skip-name-resolve`, connection and buffer sizing, slow-query log |
| `MYSQL_USER` + `init/01-app-user-privileges.sh` | The API connects as a dedicated user with only `SELECT/INSERT/UPDATE/DELETE` and the DDL Prisma needs, never as root |
| Healthcheck via `-h 127.0.0.1` | During first-run init MySQL listens only on a socket. Checking TCP means "healthy" only after init has fully finished |
| `scripts/backup.sh` / `restore.sh` | `mysqldump --single-transaction` (consistent, non-locking) piped through gzip; password passed via `MYSQL_PWD`, not the command line |

## gateway — `nginx/Dockerfile`

| Decision | Why |
| --- | --- |
| `nginx.conf` (http level) + `conf.d/default.conf` (vhost) | Standard Nginx layout: global tuning is kept apart from routing |
| `USER nginx`, `listen 8080`, pid and temp paths in `/tmp` | Fully unprivileged. Compose maps host `80` → container `8080` |
| JSON `log_format` to stdout | `docker logs` and log shippers (Loki/ELK) get structured fields: status, latency, upstream time |
| `limit_req` 20 r/s (burst 40) on `/api/` | Edge protection in front of the API's own limiter |
| `Cache-Control: immutable` on `/_next/static/` | Fingerprinted assets cached for a year |
| `keepalive` upstreams, gzip, security headers, `server_tokens off` | Performance and hardening |

---

## Compose features used

| Feature | Where |
| --- | --- |
| `depends_on.condition: service_healthy` / `service_completed_successfully` | Health-gated startup chain |
| YAML anchors (`x-logging`, `x-database-url`) | One definition of logging and DB URL |
| `${VAR:-default}` everywhere | 12-factor config from `app/.env` |
| Named networks and volume (`neostore_*`) | Predictable names for scripts, CI, and screenshots |
| `deploy.resources.limits` | CPU and memory caps per service |
| `json-file` log rotation | 10 MB × 3 per container |
| Overlay file + `ports: !reset []` | Prod removes every host port except the gateway's |
| `build` + `image` on each service | The same file builds locally or pulls from GHCR (`IMAGE_REGISTRY` / `IMAGE_TAG`) |
