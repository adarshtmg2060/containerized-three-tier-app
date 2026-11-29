# Architecture

NeoStore is a classic **three-tier architecture**. Each tier runs in its own container, can be built and scaled on its own, and only talks to the tier directly next to it.

| Tier | Container | Responsibility | Tech |
| --- | --- | --- | --- |
| **Presentation** | `client` | UI, routing, client state (auth, cart, toasts) | Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS |
| **Application** | `server` | REST API, business rules, auth/RBAC, validation | Node.js 20, Express 4, Zod, JWT, bcrypt |
| **Data** | `database` | Durable storage, relational integrity | MySQL 8, Prisma ORM |
| *Gateway (prod)* | `gateway` | Single public entrypoint, routing, edge rate-limit, gzip | Nginx 1.27 |
| *Job* | `migrate` | Schema sync + optional demo seed, runs once per deploy | Prisma CLI |

---

## 1. System overview

```mermaid
flowchart LR
    user([👤 Browser])

    subgraph host["Docker host"]
        direction LR
        subgraph fe["frontend network"]
            gw["gateway<br/>Nginx :8080<br/><i>prod only, published :80</i>"]
            client["client<br/>Next.js :3000"]
        end
        subgraph be["backend network"]
            database[("database<br/>MySQL 8 :3306")]
            migrate["migrate<br/>one-shot job"]
        end
        server["server<br/>Express API :4000"]
        vol[("neostore_mysql_data<br/>named volume")]
    end

    user -- "HTTP /" --> gw
    user -- "HTTP /api (REST + JWT)" --> gw
    gw -- "/" --> client
    gw -- "/api, /health" --> server
    server -- "Prisma (TCP 3306)" --> database
    migrate -- "prisma db push + seed" --> database
    database --- vol

    server -.member of.- fe
    server -.member of.- be
```

Key points:

- **The server is the only container on both networks.** The `client` (web tier) has no route to `database`. CI checks this on every run (`nc -z database 3306` from the client must fail).
- **The browser calls the API directly.** Most pages are client components, and `NEXT_PUBLIC_API_URL` is compiled into the JS bundle. In development the API URL is `http://localhost:4000/api`. In production it is the same origin (`https://shop.example.com/api`) through the Nginx gateway, so CORS never comes into play.
- **Startup is ordered by health, not by sleep timers:** `database (healthy)` → `migrate (exited 0)` → `server (healthy)` → `client (healthy)` → `gateway`.

---

## 2. Container startup and dependency graph

```mermaid
flowchart TD
    A["database<br/>healthcheck: mysqladmin ping"] -->|service_healthy| B["migrate<br/>prisma db push → seed"]
    B -->|service_completed_successfully| C["server<br/>healthcheck: GET /health"]
    A -->|service_healthy| C
    C -->|service_healthy| D["client<br/>healthcheck: GET /"]
    C -->|service_healthy| E["gateway (prod)<br/>healthcheck: /nginx-health"]
    D -->|service_healthy| E
```

`docker compose up -d --build --wait` returns only after every service reports **healthy**, which makes it usable in CI and deploy scripts.

---

## 3. Request lifecycle (checkout example)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (Next.js app)
    participant N as Nginx gateway
    participant A as Express API
    participant DB as MySQL

    B->>N: POST /api/orders/checkout<br/>Authorization: Bearer JWT<br/>x-session-id: uuid
    N->>N: edge rate-limit (20 r/s per IP)
    N->>A: proxy_pass + X-Forwarded-For
    A->>A: helmet → CORS → JSON parser → express-rate-limit
    A->>A: protect() verifies JWT · Zod validates body
    A->>DB: BEGIN TRANSACTION
    A->>DB: re-check stock · price cart · apply coupon
    A->>DB: create Order + OrderItems + StatusHistory
    A->>DB: decrement Variant.stock · write StockMovement
    A->>DB: COMMIT
    A-->>N: 201 { success, data: order }
    N-->>B: 201
```

Inside the API, each request follows the same layered path:

```
routes/        →  HTTP concerns (paths, status codes)
validators/    →  Zod schemas — reject bad input before any logic runs
middlewares/   →  auth (JWT, adminGuard), validate, error → JSON
services/      →  business rules: cart, pricing (tax/shipping/coupons), order
lib/prisma.js  →  single PrismaClient → MySQL (parameterised queries)
```

---

## 4. Data model (core entities)

The full schema has **24 models and 8 enums** (`app/server/prisma/schema.prisma`). The core relationships:

```mermaid
erDiagram
    User ||--o{ Address : has
    User ||--o{ Order : places
    User ||--o{ Review : writes
    User ||--o{ WishlistItem : saves
    User ||--o{ Cart : owns
    User ||--o{ AuditLog : "acts in"

    Category ||--o{ Category : "parent of"
    Category ||--o{ Product : contains
    Brand ||--o{ Product : makes

    Product ||--o{ Variant : "sold as"
    Product ||--o{ ProductImage : shows
    Product ||--o{ Review : receives

    Variant ||--o{ VariantAttributeValue : "described by"
    AttributeValue ||--o{ VariantAttributeValue : ""
    Attribute ||--o{ AttributeValue : defines
    Variant ||--o{ StockMovement : tracks

    Cart ||--o{ CartItem : holds
    CartItem }o--|| Variant : references

    Order ||--o{ OrderItem : contains
    Order ||--o{ OrderStatusHistory : logs
    OrderItem }o--|| Variant : references

    Coupon }o--o| Product : "targets"
    Coupon }o--o| Category : "targets"
```

Design decisions:

- **Variant is the sellable unit.** Price, SKU, and stock live on `Variant`, and `Product` is the catalog entry. Color and size are modelled generically through `Attribute` / `AttributeValue`.
- **Orders snapshot data.** `OrderItem` stores the name, SKU, and price at purchase time, so later catalog edits don't rewrite order history.
- **Stock is auditable.** Every stock change writes a `StockMovement`, and every admin mutation writes an `AuditLog` row with secrets stripped.
- **Order state machine.** `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED` plus `CANCELLED`, `RETURNED`, and `REFUNDED`, with every transition stored in `OrderStatusHistory`.

---

## 5. Security architecture

| Layer | Control |
| --- | --- |
| Network | Separate `frontend` / `backend` Docker networks. In prod only port 80 is published; DB and API stay internal |
| Edge | Nginx: `server_tokens off`, security headers, 2 MB body cap, per-IP rate limit |
| Container | Non-root users (`node`, `nginx`), minimal Alpine images, no secrets baked into images, `.dockerignore` excludes `.env` |
| Database | Dedicated least-privilege `MYSQL_USER` for the API; root is used only for admin tasks and backups |
| API | Helmet headers, CORS allowlist, global + auth-route rate limiting, Zod validation on every input |
| AuthN / AuthZ | bcrypt password hashes, signed JWT (Bearer), `USER` / `ADMIN` roles, `adminGuard` on `/api/admin/*` |
| Data | Prisma parameterised queries (no SQL injection), DB credentials only through env vars |
| Supply chain | Lockfile-based `npm ci`, Dependabot, `npm audit`, Trivy image scan, SBOM + provenance attestations on published images |
| Audit | Admin create, update, and delete actions recorded in `AuditLog` |

CSRF protection isn't needed because auth uses an `Authorization` header, not cookies.

---

## 6. Environments

| | Local dev (no Docker) | Docker dev (`docker-compose.yml`) | Production (`+ docker-compose.prod.yml`) |
| --- | --- | --- | --- |
| Entry | `npm run dev` | `localhost:3000` / `:4000` | `http(s)://<host>/` via Nginx |
| Published ports | — | 3000, 4000, 3307 | **80 only** |
| Images | — | built locally | pulled from GHCR (`IMAGE_TAG=sha-xxxxxxx`) |
| Schema / seed | `npm run setup:db` | `migrate` job, seed **on** | `migrate` job, seed **off** |
| Secrets | `server/.env` | `app/.env` (defaults for local) | `app/.env` on host (never in git) |
