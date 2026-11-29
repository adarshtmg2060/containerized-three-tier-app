<div align="center">

# 🛒 NeoStore — Containerized Three-Tier E-Commerce Platform

**A full-stack e-commerce app packaged as a production-style, fully containerized three-tier system with an automated CI/CD pipeline.**

[![CI](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/ci.yml)
[![CD](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/cd.yml/badge.svg)](https://github.com/OWNER/containerized-three-tier-app/actions/workflows/cd.yml)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-Gateway-009639?logo=nginx&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)

![NeoStore storefront](docs/screenshots/storefront-home.png)

</div>

---

## 📌 Highlights

- **Three isolated tiers.** Next.js web, Express API, and MySQL each run in their own container. The web tier **can't reach the database** (verified in CI).
- **One-command startup.** `docker compose up --wait` brings up MySQL, runs the schema migration and seed job, then starts the API and web tiers, each gated on the previous one being **healthy**.
- **Hardened images.** Multi-stage builds, lockfile installs, Next.js standalone output, non-root user, healthchecks, and no secrets baked in.
- **Production overlay.** An **Nginx reverse proxy** is the single public entrypoint (port 80) with edge rate-limiting, gzip, security headers, and static asset caching.
- **CI pipeline.** Build and type-check, Hadolint, `npm audit`, a **full-stack E2E test inside Docker Compose**, and **Trivy** CVE scanning that reports to the GitHub Security tab.
- **CD pipeline.** Multi-arch (amd64/arm64) images pushed to **GHCR** with SBOM, provenance, and attestations, plus an opt-in **zero-touch SSH deploy** with health check and rollback.
- **A real workload.** Storefront and admin panel with variants, cart, coupons, checkout, orders, RBAC, audit log, and reports. 24 data models.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    user([👤 Browser])
    subgraph docker["🐳 Docker host"]
        gw["Nginx gateway<br/>:80"]
        subgraph frontend["frontend network"]
            client["Presentation tier<br/>Next.js 15 · :3000"]
        end
        server["Application tier<br/>Express API · :4000"]
        subgraph backend["backend network"]
            db[("Data tier<br/>MySQL 8 · :3306")]
            migrate["migrate job<br/>Prisma db push + seed"]
        end
        vol[("mysql_data volume")]
    end
    user --> gw
    gw -- "/" --> client
    gw -- "/api" --> server
    server -- Prisma --> db
    migrate --> db
    db --- vol
```

| Tier | Container | Technology | Key responsibilities |
| --- | --- | --- | --- |
| Presentation | `client` | Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS | Storefront + admin UI, auth/cart state |
| Application | `server` | Node.js 20, Express 4, Zod, JWT, bcrypt | REST API, pricing/coupons/stock rules, RBAC, audit log |
| Data | `mysql` | MySQL 8 + Prisma ORM | 24 relational models, transactional checkout |
| Edge | `gateway` | Nginx 1.27 | Routing, rate-limit, gzip, headers, caching |
| Job | `migrate` | Prisma CLI | Schema sync + idempotent seed before the API starts |

📖 **Deep dive:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) covers the system, startup graph, request sequence, ER diagram, and security layers.

---

## 🚀 Quick start

> Requires [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Compose v2.24+).

```bash
git clone https://github.com/OWNER/containerized-three-tier-app.git
cd containerized-three-tier-app/app
docker compose up -d --build --wait
```

That's all. Tables are created and demo data is loaded automatically.

| | URL | Login |
| --- | --- | --- |
| 🛍️ Storefront | http://localhost:3000 | `customer@neostore.test` / `customer123` |
| 🔧 Admin panel | http://localhost:3000/admin | `admin@neostore.test` / `admin123` |
| 🔌 API | http://localhost:4000/api | — |
| ❤️ Health | http://localhost:4000/health | — |

**Production mode** (Nginx gateway, only port 80 exposed):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
```

**Verify it works:** `sh ../scripts/smoke-test.sh` · **Stop:** `docker compose down` (add `-v` to wipe data)

---

## 📸 Screenshots

> Every screenshot below is generated automatically from a running stack by [`scripts/screenshots/capture.mjs`](scripts/screenshots/capture.mjs) (Playwright).

### Storefront

| Home | Product listing |
| --- | --- |
| ![Home](docs/screenshots/storefront-home.png) | ![Products](docs/screenshots/storefront-products.png) |
| **Product detail** | **Login** |
| ![Product detail](docs/screenshots/storefront-product-detail.png) | ![Login](docs/screenshots/storefront-login.png) |

### Customer

| Cart (coupon, tax, shipping) | Checkout (COD) | Order history |
| --- | --- | --- |
| ![Cart](docs/screenshots/customer-cart.png) | ![Checkout](docs/screenshots/customer-checkout.png) | ![Orders](docs/screenshots/customer-orders.png) |

### Admin panel

| Dashboard | Products |
| --- | --- |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) | ![Admin products](docs/screenshots/admin-products.png) |
| **Orders** | **Reports + CSV export** |
| ![Admin orders](docs/screenshots/admin-orders.png) | ![Admin reports](docs/screenshots/admin-reports.png) |

---

## 🐳 Containerization

| Image | Strategy | Size | User |
| --- | --- | --- | --- |
| `neostore-client` | 3-stage: `deps → builder → runtime` (Next.js standalone) | ~278 MB | `node` |
| `neostore-server` | `deps → prod-deps → runtime` (no dev deps, no Prisma CLI) | ~322 MB | `node` |
| `neostore-migrate` | Same Dockerfile, `migrate` target (one-shot job) | ~423 MB | `node` |

Health-gated startup chain:

```
mysql (healthy) ─► migrate (exit 0) ─► server (healthy) ─► client (healthy) ─► gateway
```

📖 Details and design decisions: [docs/CONTAINERIZATION.md](docs/CONTAINERIZATION.md)

---

## ⚙️ CI/CD

```mermaid
flowchart LR
    push([push / PR]) --> build[Build & type-check]
    push --> lint[Hadolint]
    push --> audit[npm audit]
    build --> e2e[Compose E2E<br/>smoke tests]
    lint --> e2e
    build --> trivy[Trivy scan]
    e2e -->|main / v* tag| publish[Publish to GHCR<br/>multi-arch + SBOM]
    publish --> deploy[SSH deploy<br/>+ health check]
```

| Workflow | Trigger | Does |
| --- | --- | --- |
| [`ci.yml`](.github/workflows/ci.yml) | every push / PR | build, type-check, lint Dockerfiles, audit deps, **run the whole stack and smoke-test it**, check network isolation and non-root, scan images for CVEs |
| [`cd.yml`](.github/workflows/cd.yml) | push to `main`, tags `v*` | build and push 3 images to GHCR (`sha-…`, `latest`, semver), attest provenance, optionally deploy to a VM |
| [`dependabot.yml`](.github/dependabot.yml) | weekly | update npm, Docker base images, and Actions |

📖 Pipeline details and setup: [docs/CI-CD.md](docs/CI-CD.md) · Deploying to a cloud VM: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

---

## ✨ Application features

<details>
<summary><b>Storefront</b></summary>

- Hero slider, featured, latest, best-selling, and trending sections, category and brand sections
- Listing with category, brand, price, and attribute filters, search, sorting, and pagination
- Product detail: gallery with zoom, color/size variants, SKU, stock, ratings, reviews, related products
- Server-side persistent cart (guest session → merged on login), coupons, 5% tax, shipping rules
- Guest and logged-in checkout with Cash on Delivery, order confirmation, order tracking
- Account: profile, password change, address book, order history, wishlist
</details>

<details>
<summary><b>Admin panel</b></summary>

- Dashboard: revenue, orders, customers, AOV, sales chart, best sellers, low-stock alerts
- Products: CRUD, variants, attributes, inventory adjustments with stock movement history
- Categories (nested) and brands, coupons (percent/fixed, targeting, limits, expiry)
- Orders: 8-state lifecycle with history, bulk status updates, invoice and packing slip data
- Users and roles, review moderation, audit log, reports with CSV export
</details>

<details>
<summary><b>Security</b></summary>

bcrypt · JWT · role-based access control · Zod validation · Prisma parameterised queries · Helmet · CORS allowlist · API and edge rate limiting · audit log · non-root containers · segmented networks · image CVE scanning
</details>

Full API surface and feature list: [app/README.md](app/README.md)

---

## 📂 Repository structure

```
containerized-three-tier-app/
├── .github/
│   ├── workflows/ci.yml          # build · lint · audit · compose E2E · Trivy
│   ├── workflows/cd.yml          # GHCR publish (multi-arch, SBOM) · SSH deploy
│   ├── dependabot.yml
│   └── pull_request_template.md
├── app/                          # npm workspaces root
│   ├── docker-compose.yml        # dev stack: mysql · migrate · server · client
│   ├── docker-compose.prod.yml   # prod overlay: + nginx gateway, internal-only tiers
│   ├── .env.example              # all configurable values
│   ├── nginx/nginx.conf          # reverse proxy config
│   ├── server/                   # Application tier (Express + Prisma)
│   │   ├── Dockerfile            # targets: migrate, runtime
│   │   ├── prisma/               # schema.prisma (24 models) + seed.js
│   │   └── src/                  # routes · validators · middlewares · services
│   └── client/                   # Presentation tier (Next.js)
│       ├── Dockerfile            # deps → builder → standalone runtime
│       └── app/ components/ context/ lib/
├── docs/                         # architecture, containerization, CI/CD, deployment, roadmap
│   └── screenshots/
├── scripts/
│   ├── smoke-test.sh             # E2E checks (local + CI)
│   └── screenshots/              # Playwright screenshot generator
└── .hadolint.yaml
```

---

## 🧑‍💻 Local development (without Docker)

```bash
cd app
npm install                                   # npm workspaces: server + client
cp server/.env.example server/.env            # set DATABASE_URL + JWT_SECRET
cp client/.env.example client/.env.local
npm run setup:db                              # prisma generate + migrate + seed
npm run dev                                   # API :4000 + web :3000 with hot reload
```

---

## 📚 Documentation

| Doc | What's inside |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Diagrams: system, startup graph, request sequence, ERD, security layers |
| [Containerization](docs/CONTAINERIZATION.md) | Dockerfile design, Compose features, Nginx, verified behaviour |
| [CI/CD](docs/CI-CD.md) | Pipeline jobs, image tagging, deploy and rollback, GitHub setup checklist |
| [Deployment](docs/DEPLOYMENT.md) | Local, prod mode, cloud VM, operations runbook, hardening checklist |
| [Build journey](docs/BUILD-JOURNEY.md) | How it was built phase by phase, problems and fixes, skills demonstrated |
| [Roadmap](docs/ROADMAP.md) | HTTPS, observability, Kubernetes/Helm, Terraform, GitOps, scaling |

---

## 🗺️ Roadmap

- [x] Three-tier app · hardened Docker images · Compose orchestration · Nginx gateway
- [x] CI (build, lint, audit, E2E, Trivy) · CD (GHCR, multi-arch, SBOM, SSH deploy)
- [ ] HTTPS · automated DB backups · Prometheus/Grafana/Loki observability
- [ ] Kubernetes + Helm · Terraform on AWS (EKS/RDS) · GitOps with Argo CD
- [ ] Redis cache · autoscaling · blue/green deploys · payment gateway

See [docs/ROADMAP.md](docs/ROADMAP.md).

---

## 🛠️ Troubleshooting

| Problem | Fix |
| --- | --- |
| `failed to connect to the docker API` | Start Docker Desktop and wait for "Engine running" |
| Port already allocated | Change `WEB_HOST_PORT`, `API_HOST_PORT`, `MYSQL_HOST_PORT`, or `GATEWAY_HOST_PORT` in `app/.env` |
| Frontend can't reach the API after changing its URL | `NEXT_PUBLIC_API_URL` is baked in at build time, so rebuild: `docker compose up -d --build client` |
| Browser CORS errors | Add the page origin to `CLIENT_URL` |
| `429 Too many requests` | Raise `RATE_LIMIT_MAX` in `app/.env` |
| Data looks stale after a DB reset | Clear the site's `localStorage` (`neostore_token`, `neostore_session`) |
| `migrate` exited non-zero | `docker compose logs migrate` |

---

<div align="center">

Built by **[OWNER](https://github.com/OWNER)** · ⭐ Star the repo if you find it useful

</div>
