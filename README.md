<div align="center">

# 🛒 NeoStore — Containerized Three-Tier E-Commerce Platform

**A full-stack e-commerce application, fully containerized as a three-tier architecture with Docker, Nginx, and a GitHub Actions CI/CD pipeline.**

[![CI](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/ci.yml)
[![CD](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/cd.yml/badge.svg)](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/cd.yml)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-Gateway-009639?logo=nginx&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

![NeoStore storefront](docs/screenshots/storefront-home.png)

</div>

## 📑 Table of contents

1. [Project overview](#-project-overview)
2. [Features](#-features)
3. [Architecture diagram](#-architecture-diagram)
4. [Technology stack](#-technology-stack)
5. [Prerequisites](#-prerequisites)
6. [Quick start](#-quick-start)
7. [Environment configuration](#-environment-configuration)
8. [API documentation](#-api-documentation)
9. [Docker architecture and networking](#-docker-architecture-and-networking)
10. [Persistent storage](#-persistent-storage)
11. [Healthchecks and startup dependencies](#-healthchecks-and-startup-dependencies)
12. [Testing](#-testing)
13. [Screenshots](#-screenshots)
14. [Troubleshooting](#-troubleshooting)
15. [What I learned](#-what-i-learned)
16. [Future improvements](#-future-improvements)
17. [License](#-license)

---

## 📌 Project overview

**NeoStore** is a single-vendor online store (storefront + admin panel) built to show how a real application is **containerized, wired together, tested, and shipped** as a classic three-tier system.

| Tier | Service | Folder | Role |
| --- | --- | --- | --- |
| Gateway | `gateway` | [`app/nginx/`](app/nginx) | Nginx reverse proxy, the single public entrypoint (production) |
| Presentation | `client` | [`app/client/`](app/client) | Next.js storefront and admin UI |
| Application | `server` | [`app/server/`](app/server) | Express REST API with all business logic |
| Data | `database` | [`app/database/`](app/database) | MySQL 8 with tuned config and least-privilege app user |
| Job | `migrate` | [`app/server/`](app/server) | One-shot Prisma schema sync + demo seed |

Each service has **its own folder, Dockerfile, and README**, and is wired together by Docker Compose.

**DevOps highlights**

- **One command** (`docker compose up --wait`) builds the images, creates the schema, seeds data, and starts every tier in health-checked order.
- **Network segmentation.** The web tier can't reach the database.
- **Hardened images.** Multi-stage builds, lockfile installs, non-root users, healthchecks in every image, and no secrets baked in.
- **Production overlay.** Only Nginx is exposed. It provides JSON access logs, gzip, rate limiting, security headers, and static caching.
- **CI.** Build, type-check, Hadolint, `npm audit`, full-stack E2E tests in dev and prod topology, and Trivy CVE scanning.
- **CD.** Multi-arch images published to GHCR with SBOM and provenance, plus an opt-in SSH deploy with health check and rollback.

---

## ✨ Features

**Storefront**

- Home page with hero slider and featured, latest, best-selling, and trending sections
- Product listing with search, category/brand/price/attribute filters, sorting, and pagination
- Product detail with gallery and zoom, color/size variants, stock, ratings, and reviews
- Server-side persistent cart: guest carts are merged on login, with coupons, 5% tax, and shipping rules
- Guest or logged-in checkout with Cash on Delivery, plus order tracking by number
- Account area: profile, password, address book, order history, and wishlist

**Admin panel**

- Dashboard KPIs, a 7-day revenue chart, best sellers, and low-stock alerts
- Product, variant, and attribute CRUD, inventory adjustments, and stock movement history
- Nested categories, brands, and coupons (percent/fixed, targeting, limits, expiry)
- Orders with an 8-state lifecycle, history, bulk status changes, invoices, and packing slips
- User role management, review moderation, audit log, and reports with CSV export

**Security**

bcrypt · JWT · role-based access control · Zod validation · Prisma parameterised queries · Helmet · CORS allowlist · API and edge rate limiting · audit log · non-root containers · least-privilege DB user · segmented networks

---

## 🏗️ Architecture diagram

```mermaid
flowchart LR
    user([👤 Browser])

    subgraph host["🐳 Docker host — project: neostore"]
        gw["gateway<br/>Nginx · :8080<br/><i>published :80</i>"]

        subgraph fe["neostore_frontend network"]
            client["client<br/>Next.js 15 · :3000"]
        end

        server["server<br/>Express API · :4000<br/><i>on both networks</i>"]

        subgraph be["neostore_backend network"]
            db[("database<br/>MySQL 8 · :3306")]
            migrate["migrate<br/>one-shot job"]
        end

        vol[("neostore_mysql_data<br/>volume")]
    end

    user -- "HTTP :80" --> gw
    gw -- "/" --> client
    gw -- "/api, /health" --> server
    server -- "Prisma · TCP 3306" --> db
    migrate -- "db push + seed" --> db
    db --- vol
```

Request flow: **Browser → Nginx → Next.js (pages) / Express (`/api`) → Prisma → MySQL**. Deeper diagrams (startup graph, checkout sequence, ER diagram, security layers) are in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

---

## 🧰 Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS, lucide-react |
| Backend | Node.js 20, Express 4, Zod, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit |
| Database | MySQL 8.0, Prisma ORM 5 |
| Gateway | Nginx 1.27 (Alpine) |
| Containers | Docker (multi-stage, BuildKit cache mounts), Docker Compose v2 (overlay files, healthchecks, named networks and volumes) |
| CI/CD | GitHub Actions, GitHub Container Registry (GHCR), Docker Buildx (multi-arch), Hadolint, Trivy, npm audit, Dependabot |
| Testing & tooling | POSIX shell smoke tests, Playwright (screenshot automation), npm workspaces |

---

## ✅ Prerequisites

| Tool | Version | Needed for |
| --- | --- | --- |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) / Docker Engine | 24+ with **Compose v2.24+** | Running the stack |
| Git | any | Cloning |
| Free ports | `3000`, `4000`, `3307` (dev) or `80` (prod) | All configurable in `.env` |
| *Optional:* Node.js | 20+ | Running without Docker, screenshot scripts |

---

## 🚀 Quick start

```bash
git clone https://github.com/OWNER/containerized-three-tier-app.git
cd containerized-three-tier-app/app
cp .env.example .env               # optional for local use; defaults work
docker compose up -d --build --wait
```

Tables are created and demo data is loaded automatically.

| What | URL | Login |
| --- | --- | --- |
| 🛍️ Storefront | http://localhost:3000 | `customer@neostore.test` / `customer123` |
| 🔧 Admin panel | http://localhost:3000/admin | `admin@neostore.test` / `admin123` |
| 🔌 API | http://localhost:4000/api | — |
| ❤️ Health | http://localhost:4000/health | — |

**Production topology** (only Nginx is exposed):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
# → http://localhost  (set GATEWAY_HOST_PORT / PUBLIC_URL if port 80 is taken)
```

**Stop:** `docker compose down` · **Stop and wipe data:** `docker compose down -v`

Deploying to a cloud VM or through the CD pipeline is covered in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

---

## ⚙️ Environment configuration

All configuration goes through **`app/.env`** (template: [`app/.env.example`](app/.env.example)). Every variable has a safe local default, so `.env` is optional for development and **required with strong values in production**.

| Variable | Default | Used by | Description |
| --- | --- | --- | --- |
| `MYSQL_ROOT_PASSWORD` | `password` | database | Root password (admin tasks, backups only) |
| `MYSQL_DATABASE` | `neostore` | database, server | Database name |
| `MYSQL_USER` / `MYSQL_PASSWORD` | `neostore` / `neostore` | database, server, migrate | Least-privilege account the API connects with |
| `JWT_SECRET` | dev placeholder | server | Token signing key. **Use 64+ random chars in production** |
| `JWT_EXPIRES_IN` | `7d` | server | Token lifetime |
| `CLIENT_URL` | `http://localhost:3000` | server | CORS allowlist (comma-separated) |
| `RATE_LIMIT_MAX` | `300` | server | Requests per IP per 15 min on `/api` |
| `SEED_DEMO_DATA` | `true` (dev) / `false` (prod) | migrate | Load demo users, products, and orders |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api` | client (**build time**) | API URL compiled into the browser bundle |
| `PUBLIC_URL` | `http://localhost` | prod overlay | Public origin; sets the client API URL and the server CORS origin |
| `WEB_HOST_PORT` / `API_HOST_PORT` / `MYSQL_HOST_PORT` | `3000` / `4000` / `3307` | dev | Host port mappings |
| `GATEWAY_HOST_PORT` | `80` | prod overlay | Public port of Nginx |
| `IMAGE_REGISTRY` / `IMAGE_TAG` | `neostore` / `local` | all images | Image naming; CD sets `ghcr.io/<owner>` and `sha-xxxxxxx` |

> `.env` files are git-ignored and excluded from Docker build contexts, so secrets never end up in git or in an image.

---

## 📖 API documentation

REST/JSON API under `/api`, with Bearer JWT auth and three access levels (public, user, admin).

| Area | Base path | Examples |
| --- | --- | --- |
| Health | `/health` | `GET /health` |
| Auth | `/api/auth` | `POST /register`, `POST /login`, `GET /me`, `POST /change-password` |
| Catalog | `/api/catalog` | `GET /products?search=&category=&sort=`, `GET /products/:slug`, `GET /categories` |
| Cart | `/api/cart` | `GET /`, `POST /items`, `PUT /items/:id`, `POST /coupon` |
| Orders | `/api/orders` | `POST /checkout`, `GET /track/:number`, `GET /`, `POST /:id/cancel` |
| Account | `/api/account` | `/profile`, `/addresses`, `/wishlist`, `POST /reviews` |
| Admin | `/api/admin` | `/dashboard`, `/products`, `/orders`, `/coupons`, `/users`, `/reports/export?type=orders` |

```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@neostore.test","password":"admin123"}'
```

📄 **Full endpoint reference** (all 80+ routes, request bodies, response and error format, status codes): **[docs/API.md](docs/API.md)**

---

## 🐳 Docker architecture and networking

### One folder, one Dockerfile per service

| Service | Dockerfile | Build strategy | Image size\* | Runs as |
| --- | --- | --- | --- | --- |
| `client` | `client/Dockerfile` | `deps → builder → runtime` (Next.js standalone) | 278 MB | `node` |
| `server` | `server/Dockerfile` → `runtime` | `manifests → prod-deps → runtime` (no dev deps) | 322 MB | `node` |
| `migrate` | `server/Dockerfile` → `migrate` | `deps → prisma → migrate` (has Prisma CLI) | 423 MB | `node` |
| `database` | `database/Dockerfile` | `mysql:8.0` + `my.cnf` + init script | 1.09 GB | `mysql` |
| `gateway` | `nginx/Dockerfile` | `nginx:1.27-alpine` + config, port 8080 | 74 MB | `nginx` |

\* Measured locally with `docker images`.

### Networks

| Network | Members | Purpose |
| --- | --- | --- |
| `neostore_frontend` | gateway, client, server | Web traffic |
| `neostore_backend` | server, database, migrate | Database traffic |

The **server is the only container on both networks**. The client can't even resolve the `database` hostname (`nc: bad address 'database'`), and CI asserts this on every run.

### Ports

| Service | Container port | Dev (`docker-compose.yml`) | Prod (`+ docker-compose.prod.yml`) |
| --- | --- | --- | --- |
| gateway | 8080 | — | **`80`** (the only published port) |
| client | 3000 | `3000` | internal |
| server | 4000 | `4000` | internal |
| database | 3306 | `3307` (avoids a local MySQL on 3306) | internal |

Every service also has **resource limits** (CPU/memory), **log rotation** (10 MB × 3), and a **restart policy**. Design decisions for each image are in **[docs/CONTAINERIZATION.md](docs/CONTAINERIZATION.md)**.

---

## 💾 Persistent storage

| Volume | Mounted at | Contents | Lifecycle |
| --- | --- | --- | --- |
| `neostore_mysql_data` | `database:/var/lib/mysql` | All tables, InnoDB logs, slow-query log | Survives `down`, rebuilds, and image upgrades. Removed only by `down -v` |

All other containers are **stateless**: they can be rebuilt, replaced, or scaled without losing data.

**Backup and restore** ([`app/database/scripts/`](app/database/scripts)):

```bash
cd app
sh database/scripts/backup.sh                                      # → backups/neostore-<timestamp>.sql.gz
sh database/scripts/restore.sh backups/neostore-<timestamp>.sql.gz
```

> First-run only: the `MYSQL_USER` account and `database/init/` scripts are applied when the volume is **empty**. After changing them, run `docker compose down -v`.

---

## ❤️ Healthchecks and startup dependencies

Each image defines its own `HEALTHCHECK`, so it is self-describing under any orchestrator:

| Service | Check | Healthy when |
| --- | --- | --- |
| database | `mysqladmin ping -h 127.0.0.1` | MySQL accepts TCP connections (not just the init-time socket) |
| server | `wget /health` | Express is serving and returns `{"status":"ok"}` |
| client | `wget /` | Next.js renders the home page |
| gateway | `wget /nginx-health` | Nginx is up |
| migrate | exit code | `prisma db push` (+ seed) finished with `0` |

Compose uses these checks to **start each tier only when its dependency is ready**, instead of guessing with sleep timers:

```mermaid
flowchart LR
    db["database<br/>healthy"] --> mig["migrate<br/>exit 0"]
    mig --> api["server<br/>healthy"]
    db --> api
    api --> web["client<br/>healthy"]
    api --> gw["gateway<br/>healthy"]
    web --> gw
```

`docker compose up --wait` blocks until the whole chain is healthy, so the same command works in CI and deploy scripts.

---

## 🧪 Testing

| Layer | What | How |
| --- | --- | --- |
| Static | Prisma schema validation, JS syntax check, TypeScript type-check via `next build` | CI `build` job |
| Dockerfiles | Best-practice lint for all 4 Dockerfiles | Hadolint (CI) |
| Dependencies | Known-vulnerability audit of production deps | `npm audit` (CI) |
| Images | OS and library CVE scan (fails on fixable critical) | Trivy → GitHub Security tab |
| End-to-end | 8 smoke tests: health, catalog, categories, login, RBAC deny/allow, page rendering | [`scripts/smoke-test.sh`](scripts/smoke-test.sh) |
| Infrastructure | Idempotent migration, network isolation, non-root users, least-privilege DB user, only gateway published | CI `compose-e2e` job |

The smoke tests run **twice in CI**: against the dev stack and through the Nginx gateway in the production topology.

```bash
cd app
docker compose up -d --build --wait
sh ../scripts/smoke-test.sh                    # dev stack
docker compose run --rm migrate                # idempotency check
```

The CI/CD pipeline is documented in **[docs/CI-CD.md](docs/CI-CD.md)**:

```mermaid
flowchart LR
    push([push / PR]) --> build[Build & type-check] & lint[Hadolint] & audit[npm audit]
    build --> e2e[Compose E2E<br/>dev + prod topology]
    lint --> e2e
    build --> trivy[Trivy scan]
    e2e -->|main / v* tag| publish[Publish 5 images<br/>to GHCR]
    publish --> deploy[SSH deploy<br/>+ health check]
```

---

## 📸 Screenshots

> Every screenshot is generated from a running stack by [`scripts/screenshots/`](scripts/screenshots): `npm run capture` for the UI, `npm run capture:docker` for real `docker` command output.

### Docker and infrastructure

**All five services healthy (production topology)**
![docker compose ps](docs/screenshots/docker-compose-ps.png)

**Images: one Dockerfile per service**
![docker images](docs/screenshots/docker-images.png)

**Network segmentation: the web tier can't reach the database**
![docker networks](docs/screenshots/docker-networks.png)

**Persistent storage: named volume for MySQL**
![docker volume](docs/screenshots/docker-volume.png)

**Healthchecks and migrate job result**
![docker health](docs/screenshots/docker-health.png)

**Non-root containers and least-privilege database grants**
![docker security](docs/screenshots/docker-security.png)

**Resource usage**
![docker stats](docs/screenshots/docker-stats.png)

**End-to-end smoke tests through the Nginx gateway**
![smoke tests](docs/screenshots/smoke-test.png)

### Storefront

| Home | Product listing |
| --- | --- |
| ![Home](docs/screenshots/storefront-home.png) | ![Products](docs/screenshots/storefront-products.png) |
| **Product detail** | **Login** |
| ![Product detail](docs/screenshots/storefront-product-detail.png) | ![Login](docs/screenshots/storefront-login.png) |

### Customer

| Cart | Checkout | Order history |
| --- | --- | --- |
| ![Cart](docs/screenshots/customer-cart.png) | ![Checkout](docs/screenshots/customer-checkout.png) | ![Orders](docs/screenshots/customer-orders.png) |

### Admin panel

| Dashboard | Products |
| --- | --- |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) | ![Admin products](docs/screenshots/admin-products.png) |
| **Orders** | **Reports + CSV export** |
| ![Admin orders](docs/screenshots/admin-orders.png) | ![Admin reports](docs/screenshots/admin-reports.png) |

---

## 🛠️ Troubleshooting

| Problem | Cause | Fix |
| --- | --- | --- |
| `failed to connect to the docker API` | Docker Desktop isn't running | Start it and wait for "Engine running" |
| `port is already allocated` | Another process uses the port | Change `WEB_HOST_PORT`, `API_HOST_PORT`, `MYSQL_HOST_PORT`, or `GATEWAY_HOST_PORT` in `app/.env` |
| `service "migrate" didn't complete successfully: exit 1` | Schema sync or seed failed | `docker compose logs migrate` |
| `Access denied for user 'neostore'` | The volume was created before `MYSQL_USER` existed, or the password changed | `docker compose down -v` then `up` again (wipes data; back up first) |
| Frontend can't reach the API | `NEXT_PUBLIC_API_URL` is baked in at **build** time | Fix the value, then `docker compose up -d --build client` |
| Browser CORS errors | Page origin not in `CLIENT_URL` | Add it (prod: set `PUBLIC_URL`) |
| `429 Too many requests` | Rate limit hit | Raise `RATE_LIMIT_MAX` |
| Logged in but data looks wrong after a DB reset | Stale token in the browser | Clear `localStorage` (`neostore_token`, `neostore_session`) |
| A container is `unhealthy` | Its healthcheck is failing | `docker inspect --format '{{json .State.Health}}' neostore-<service>-1` |

---

## 🎓 What I learned

- **Three-tier design in practice.** Keeping presentation, logic, and data in separate containers forces clear contracts (REST + JSON, a single DB client) and lets each tier be rebuilt or scaled on its own.
- **Build time vs. run time config.** `NEXT_PUBLIC_*` variables are compiled into the browser bundle, so the API URL is a Docker **build arg** and has to be reachable from the *user's browser*, not from inside the Docker network.
- **`depends_on` alone isn't enough.** A started container isn't a ready one. Healthchecks plus `condition: service_healthy` / `service_completed_successfully` give deterministic startup.
- **Migrations are a separate job.** Running schema changes in a one-shot container keeps the API image lean, and a failed migration can't leave a half-started API.
- **Small, safe images.** Multi-stage builds, Next.js standalone output, `npm ci` from a lockfile, non-root users, and no secrets in layers.
- **Network segmentation and least privilege.** Separate frontend and backend networks, a single published port, and a DB user with only the grants the app needs.
- **Reverse proxy.** Nginx as one origin removes CORS, adds edge rate limiting, caching, and security headers, and gives structured access logs.
- **Idempotency matters once things are automated.** Making the seed part of startup exposed a crash on a second run, which manual runs had hidden. CI now runs it twice.
- **CI/CD that tests the real thing.** Spinning up the whole stack in CI and smoke-testing it catches problems that unit tests can't. Immutable `sha-` image tags make deploys and rollbacks predictable.
- **Platform quirks.** Prisma needs OpenSSL on Alpine, non-root Nginx can't bind port 80, and a local MySQL on Windows already holds port 3306.

---

## 🔭 Future improvements

- [ ] HTTPS with Let's Encrypt (Certbot/Caddy) and an HTTP→HTTPS redirect
- [ ] Versioned Prisma migrations (`prisma migrate deploy`) instead of `db push`
- [ ] Scheduled off-site database backups (S3) with a restore drill
- [ ] Observability: Prometheus metrics, Grafana dashboards, and Loki for the JSON logs
- [ ] Unit tests (Vitest) and Playwright E2E user journeys in CI
- [ ] Kubernetes manifests / Helm chart, and Terraform for AWS (EKS/ECS + RDS)
- [ ] Redis caching, horizontal scaling, and blue/green deployments
- [ ] Online payment gateway and email/SMS order notifications

---

## 📄 License

Released under the [MIT License](LICENSE).

<div align="center">

Built by **[OWNER](https://github.com/OWNER)** · ⭐ Star the repo if you found it useful

</div>
