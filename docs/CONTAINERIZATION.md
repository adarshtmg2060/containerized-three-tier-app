# Containerization

How every tier is packaged, wired together, and hardened, and why each decision was made.

---

## 1. Images at a glance

| Image | Dockerfile / target | Base | Size\* | Runs as | Healthcheck |
| --- | --- | --- | --- | --- | --- |
| `neostore-client` | `client/Dockerfile` → `runtime` | `node:20-alpine` | ~278 MB | `node` | `GET /` |
| `neostore-server` | `server/Dockerfile` → `runtime` | `node:20-alpine` + OpenSSL | ~322 MB | `node` | `GET /health` |
| `neostore-migrate` | `server/Dockerfile` → `migrate` | `node:20-alpine` + OpenSSL | ~423 MB | `node` | one-shot (exit code) |
| `mysql` | upstream `mysql:8.0` | — | — | mysql | `mysqladmin ping` |
| `gateway` | upstream `nginx:1.27-alpine` | — | — | nginx | `GET /nginx-health` |

\* Uncompressed size from `docker images`, measured locally.

---

## 2. Presentation tier — `app/client/Dockerfile`

Three-stage build:

```
deps     npm ci -w client          ← exact versions from the shared workspace lockfile
builder  next build                ← NEXT_PUBLIC_API_URL passed as a build ARG
runtime  .next/standalone + static ← only traced files, no full node_modules
```

| Decision | Why |
| --- | --- |
| `output: 'standalone'` in `next.config.mjs` | Next.js traces the files the server actually imports. The runtime image ships those files instead of the whole dependency tree, including devDependencies like TypeScript and Tailwind |
| `outputFileTracingRoot` = workspace root | npm workspaces hoist packages to `app/node_modules`; tracing from the root makes sure hoisted deps are included |
| Build context is `app/`, not `app/client/` | Gives the build access to `package-lock.json`, so `npm ci` is reproducible (the original Dockerfile used `npm install` without a lockfile) |
| `ARG NEXT_PUBLIC_API_URL` | `NEXT_PUBLIC_*` values are **inlined at build time**, so the API URL has to be known when the image is built, not when it starts |
| `HOSTNAME=0.0.0.0` | The standalone server otherwise binds to the container hostname only |
| `USER node` + `--chown` | Runtime runs unprivileged |
| `--mount=type=cache,target=/root/.npm` | BuildKit cache makes rebuilds much faster |

## 3. Application tier — `app/server/Dockerfile`

One Dockerfile with **two deliverable targets**:

```
base       node:20-alpine + openssl   (Prisma's query engine needs OpenSSL)
deps       npm ci (incl. prisma CLI)
migrate ◄─ prisma generate · CMD: prisma db push && [seed]      → neostore-migrate
prod-deps  npm ci --omit=dev
runtime ◄─ prod node_modules + generated .prisma client + src   → neostore-server
```

| Decision | Why |
| --- | --- |
| Separate `migrate` target | The API image doesn't need the Prisma CLI or devDependencies. Schema changes run as an explicit one-shot job instead of inside the API's start command, so a failed migration never leaves a half-started API |
| Copy `.prisma` from the `migrate` stage | The generated client is built once (where the CLI exists) and reused in the slim runtime |
| No `DATABASE_URL` baked into the image | The original image had DB credentials in an `ENV` line. Now they're injected only at run time |
| `apk add openssl` | Prisma's engine fails on Alpine without it |
| `HEALTHCHECK wget /health` | Busybox `wget` is already in Alpine, so curl isn't needed |
| Graceful shutdown | `src/index.js` traps `SIGTERM`, closes the HTTP server, and disconnects Prisma, so `docker stop` doesn't cut off requests mid-flight |

## 4. Data tier — MySQL 8

- Official `mysql:8.0` image, data in the named volume `mysql_data`, so `docker compose down` keeps your data and `down -v` wipes it.
- Health is checked with `mysqladmin ping`. The password is read from the container's own env (`$$MYSQL_ROOT_PASSWORD`), so it isn't duplicated in the compose file.
- The host port defaults to **3307**, which avoids a clash with a locally installed MySQL on 3306 (a common problem on Windows). Containers still talk to each other on `mysql:3306`.

---

## 5. Orchestration — Docker Compose

### Dev stack — `app/docker-compose.yml`

```bash
cd app
cp .env.example .env            # optional — sensible local defaults exist
docker compose up -d --build --wait
```

| Feature | Implementation |
| --- | --- |
| **One-command startup** | The `migrate` job creates tables and seeds demo data automatically. You don't need any manual `exec prisma db push` steps |
| **Health-gated ordering** | `depends_on.condition: service_healthy` / `service_completed_successfully` |
| **Network segmentation** | `frontend` (client, server, gateway) and `backend` (server, mysql, migrate) |
| **12-factor config** | Every secret and port comes from `.env` through `${VAR:-default}` |
| **Resource limits** | `deploy.resources.limits` caps API and web at 1 CPU / 512 MB |
| **Log rotation** | `json-file` driver, 10 MB × 3 files per container |
| **Restart policy** | `unless-stopped` for long-running services, `no` for the migrate job |
| **Deterministic project name** | `name: neostore`, so containers, networks, and volumes are always `neostore-*` |

### Production overlay — `app/docker-compose.prod.yml`

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --wait
```

The overlay is merged on top of the base file and:

- adds the **Nginx `gateway`**, the only published port (`80`)
- removes the host ports of `mysql`, `server`, and `client` (`ports: !reset []`)
- builds the client with `NEXT_PUBLIC_API_URL=${PUBLIC_URL}/api` (same origin, so no CORS)
- turns the demo seed **off** by default
- pulls images from a registry when `IMAGE_REGISTRY` / `IMAGE_TAG` are set (used by the CD pipeline)

### Nginx gateway — `app/nginx/nginx.conf`

- `/` → `client:3000`, `/api/` and `/health` → `server:4000`
- upstream keep-alive connections
- per-IP `limit_req` on `/api/` (20 r/s, burst 40)
- gzip, `server_tokens off`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- `Cache-Control: immutable` for fingerprinted `/_next/static/*` assets
- forwards `X-Forwarded-For` / `X-Forwarded-Proto` (Express has `trust proxy` enabled)

---

## 6. Verified behaviour

These checks were run locally against the stack, and CI repeats them on every push:

```text
$ docker compose up -d --build --wait
SERVICE   STATUS
client    Up (healthy)
migrate   Exited (0)
mysql     Up (healthy)
server    Up (healthy)

$ docker compose exec server whoami
node

$ docker compose exec client sh -c 'nc -z -w 2 mysql 3306'
nc: bad address 'mysql'          ← web tier cannot reach the database

# production overlay
SERVICE   STATUS            PORTS
client    Up (healthy)      3000/tcp
gateway   Up (healthy)      0.0.0.0:8080->80/tcp      ← only public port
mysql     Up (healthy)      3306/tcp, 33060/tcp
server    Up (healthy)      4000/tcp

$ sh scripts/smoke-test.sh
  PASS  API health endpoint
  PASS  Catalog returns seeded products
  PASS  Categories endpoint
  PASS  Customer can log in (JWT issued)
  PASS  Admin route rejects anonymous
  PASS  Admin can load dashboard (RBAC)
  PASS  Storefront renders
  PASS  Products page renders
All smoke tests passed
```

---

## 7. Day-to-day commands

```bash
docker compose ps                       # status + health
docker compose logs -f server           # follow API logs
docker compose exec server sh           # shell inside the API container
docker compose run --rm migrate         # re-run schema sync + seed (idempotent)
docker compose up -d --build client     # rebuild one tier (e.g. after changing NEXT_PUBLIC_API_URL)
docker compose down                     # stop, keep data
docker compose down -v                  # stop and wipe the database volume
docker stats                            # live CPU / memory per container
```
