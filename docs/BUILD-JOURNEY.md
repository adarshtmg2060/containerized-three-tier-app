# Build Journey — How This Project Was Built

How NeoStore went from an idea to a containerized, CI/CD-driven three-tier system, including the problems along the way and how they were solved.

---

## Phase 1 — Domain and data model

**Goal:** a realistic single-vendor store, not a to-do app, so the infrastructure work has a real workload to carry.

- Modelled the domain first in Prisma: **24 models, 8 enums**. It covers users and roles, a category tree, brands, products with **variants** (SKU, price, and stock per color/size), carts, coupons, orders with an 8-state lifecycle, reviews, wishlist, stock movements, and an audit log.
- Picked **MySQL 8** for strong relational integrity (orders → items → variants) and **Prisma** for type-safe, parameterised queries.
- Wrote an idempotent **seed** (categories, brands, 12 products, 4 coupons, demo users, and sample orders) so any environment can be demo-ready in seconds.

## Phase 2 — Application tier (Express API)

- Layered structure: `routes → validators (Zod) → middlewares → services → Prisma`.
- Business logic lives in **services**: cart merge (guest → user on login), pricing (subtotal − coupon → 5% tax → shipping rules), and checkout inside a **DB transaction** that re-checks stock, decrements it, and writes stock-movement and status-history rows.
- Security built in from the start: bcrypt, JWT, `USER`/`ADMIN` RBAC, Helmet, CORS allowlist, global and auth-specific rate limiting, and an audit log of every admin mutation with secrets stripped.
- A `/health` endpoint and graceful `SIGTERM` shutdown, written with containers in mind.

## Phase 3 — Presentation tier (Next.js)

- **Next.js 15 App Router + TypeScript + Tailwind**, with a custom *neobrutalist* design system (bold borders, hard shadows, flat color blocks).
- Storefront: home with a hero slider and sections, filterable listing, product detail with variants and reviews, cart, checkout (COD), order tracking, account area, and wishlist.
- Admin panel: dashboard KPIs and chart, product/variant/inventory management, categories and brands, orders with bulk status, coupons, users, review moderation, and reports with CSV export.
- A single `lib/api.ts` fetch wrapper adds the JWT and a guest `x-session-id` to every request.

## Phase 4 — Containerization

First version: three Dockerfiles and a Compose file that started `mysql`, `server`, and `client`. It worked, but needed manual steps (`exec prisma db push`, `exec seed`), had credentials baked into an image, and shipped large images with devDependencies.

Hardening pass:

| Before | After |
| --- | --- |
| `npm install` without lockfile | `npm ci` against the workspace lockfile (reproducible) |
| Client image copied full `node_modules` | Next.js **standalone** output, so only traced files ship |
| API image contained the Prisma CLI and dev deps | Separate `migrate` target; runtime has prod deps only |
| `ENV DATABASE_URL=...password...` in Dockerfile | No secrets in images; everything comes from `.env` |
| Containers ran as `root` | `USER node` in every app image |
| Manual DB setup after `up` | **`migrate` one-shot job**, health-gated startup chain |
| One flat network | `frontend` / `backend` networks; web tier can't reach DB |
| No healthchecks on app tiers | Healthchecks on all services, so `up --wait` works |
| Hard-coded passwords and ports | `${VAR:-default}` everywhere + `.env.example` |
| Every tier exposed on the host | Prod overlay: **Nginx gateway**, only port 80 published |

## Phase 5 — CI/CD and automation

- **CI:** build and type-check, Dockerfile lint, `npm audit`, a **full Docker Compose E2E** run with smoke tests, and **Trivy** image scanning with results in GitHub's Security tab.
- **CD:** multi-arch images to **GHCR** with SBOM, provenance, and attestations, plus an opt-in SSH deploy pinned to immutable `sha-` tags with a post-deploy health check.
- **Dependabot** for npm, Docker, Compose, and Actions, plus a PR template.
- A **Playwright** script regenerates every screenshot in this repo from a live stack, so the docs never drift from the product.

---

## Problems and how they were solved

| # | Problem | Root cause | Fix |
| --- | --- | --- | --- |
| 1 | Frontend in Docker must reach the API from the *browser* | Next.js inlines `NEXT_PUBLIC_*` at **build time**, and the internal hostname `server:4000` means nothing to the user's browser | Pass the URL as a Docker **build ARG** that is reachable from the browser (`localhost:4000` in dev, same origin `/api` behind Nginx in prod) |
| 2 | Prisma crashed in the Alpine container | Prisma's query engine needs OpenSSL, which `node:alpine` doesn't ship | `apk add --no-cache openssl` in the base stage |
| 3 | `Bind for 0.0.0.0:3306 failed: port is already allocated` | A local MySQL Windows service already used 3306 | Host port moved to **3307** (configurable with `MYSQL_HOST_PORT`); containers still use `mysql:3306` internally |
| 4 | API started before MySQL accepted connections | `depends_on` only waits for the container to *start*, not to be *ready* | MySQL healthcheck + `condition: service_healthy` |
| 5 | Browser CORS errors | The API's allowlist didn't include the page origin | `CLIENT_URL` env (comma-separated); in prod the gateway makes it same-origin |
| 6 | Re-running the seed crashed with `Unique constraint failed on variants_sku_key` | Variants referenced by orders/carts survive the cleanup step, then the seed tried to recreate them | Skip variants whose SKU already exists. Found **because** the seed became part of automated startup; CI now re-runs `migrate` to guard against this coming back |
| 7 | Standalone Next.js output inside an npm workspace | Dependencies are hoisted above `client/`, so tracing from `client/` alone can miss them | `outputFileTracingRoot` set to the workspace root |
| 8 | Standalone server must accept traffic from other containers | It binds to the container hostname unless told otherwise | `ENV HOSTNAME=0.0.0.0` |

---

## Skills demonstrated

**DevOps:** Docker multi-stage builds · image hardening · Docker Compose orchestration · health-gated startup · network segmentation · reverse proxy (Nginx) · 12-factor config · GitHub Actions CI/CD · container registry (GHCR) · multi-arch builds · supply-chain security (SBOM, provenance, Trivy, Dependabot) · E2E smoke testing · zero-touch deploy over SSH · rollback strategy · runbooks and documentation

**Development:** Node.js/Express REST API design · Prisma/MySQL data modelling · JWT/RBAC security · transactional business logic · Next.js 15/React/TypeScript · Tailwind design system
