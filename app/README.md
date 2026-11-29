# NeoStore — single-vendor e-commerce platform

A working foundation for a single-vendor store: **Express + Prisma + MySQL** REST API and a **Next.js** storefront + admin panel styled with a neobrutalist theme.

> Note on `mysqli`: `mysqli` is a PHP MySQL extension. In a Node.js backend the equivalent is a MySQL driver — this project uses **Prisma ORM** with its MySQL connector (`mysql2` under the hood), which is the Node-native replacement.

---

## 1. Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS |
| Backend | Node.js 20, Express 4, Zod validation |
| Database | MySQL 8 via Prisma ORM |
| Auth | JWT (Bearer), bcrypt password hashing, role-based access (`USER` / `ADMIN`) |
| Payments | Cash on Delivery (COD) |
| Deployment | Docker Compose (database + migrate + server + client, Nginx gateway in production), GitHub Actions CI/CD |

---

## 2. Quick start (local)

Requirements: Node 20+, MySQL 8+.

```powershell
# 1. Install dependencies (from the project root — npm workspaces)
npm install

# 2. Create the API env file
Copy-Item server\.env.example server\.env
# Edit server/.env and set DATABASE_URL + a strong JWT_SECRET

# 3. Create the frontend env file
Copy-Item client\.env.example client\.env.local

# 4. Migrate, generate the Prisma client and seed demo data
npm run setup:db

# 5. Run both apps
npm run dev
```

- Storefront: http://localhost:3000
- API: http://localhost:4000/api (health: http://localhost:4000/health)

### Demo accounts (created by the seed)

| Role | Email | Password |
| --- | --- | --- |
| Customer | `customer@neostore.test` | `customer123` |
| Admin | `admin@neostore.test` | `admin123` |

Seed data includes 5 categories with subcategories, 4 brands, 12 products with variants, coupons (`WELCOME10`, `SAVE100`, `FREESHIP`, `FLASH20`), a review, addresses and 3 sample orders.

---

## 3. Quick start (Docker)

```powershell
docker compose up -d --build --wait
```

The one-shot `migrate` service creates the tables and loads the demo data before the API starts. Then open http://localhost:3000. The browser talks to the API at `http://localhost:4000/api` (set with `NEXT_PUBLIC_API_URL` at build time).

For the production overlay (Nginx gateway), CI/CD and deployment, see the [root README](../README.md) and [`docs/`](../docs).

---

## 4. Project structure

```
app/
├── docker-compose.yml              # dev stack
├── docker-compose.prod.yml         # production overlay (+ gateway)
├── database/                       # MySQL image: my.cnf, init grants, backup/restore scripts
├── nginx/                          # Gateway image: nginx.conf + conf.d/default.conf
├── server/
│   ├── prisma/schema.prisma        # All models & enums
│   ├── prisma/seed.js              # Idempotent demo data
│   └── src/
│       ├── app.js                  # Express app, middleware, routes
│       ├── config/env.js
│       ├── lib/                    # prisma, errors, serialize, utils, csv
│       ├── middlewares/            # auth, validate, error handling
│       ├── services/               # cart, pricing, order
│       ├── validators/             # Zod schemas
│       └── routes/
│           ├── auth.js  catalog.js  cart.js  orders.js  account.js
│           └── admin/ (dashboard, products, catalog, orders, promotions, users, reviews, reports)
└── client/
    ├── app/                        # App Router pages (store + admin)
    ├── components/                 # Header, Footer, ProductCard, HeroSlider, admin forms
    ├── context/                    # Auth, Cart, Toast providers
    ├── lib/                        # API client, types, formatting
    └── tailwind.config.ts          # Neobrutalism design tokens
```

---

## 5. API surface

Public
- `GET /api/catalog/products` — search, category, brand, price, color/size/attribute filters, sorting, pagination, filter metadata
- `GET /api/catalog/products/home` — featured / latest / best-selling / trending / categories / brands
- `GET /api/catalog/products/:slug`, `/categories`, `/categories/:slug`, `/brands`, `/attributes`
- `POST /api/auth/register`, `/login`, `/change-password`, `GET /me`, `POST /logout`
- `GET /api/cart`, `/cart/summary`, `POST /cart/items`, `PUT|DELETE /cart/items/:id`, `POST /cart/coupon`
- `POST /api/orders/checkout`, `GET /orders/track/:number`

Authenticated customer (`Bearer` token)
- `GET|PUT|DELETE /api/account/profile`
- `GET|POST|PUT|DELETE /api/account/addresses`
- `GET|POST /api/account/wishlist`, `DELETE /wishlist/:productId`
- `POST /api/account/reviews`
- `GET /api/orders`, `/orders/:id`, `POST /orders/:id/cancel`

Admin (`USER` with `role = ADMIN`)
- `GET /admin/dashboard`
- `GET|POST|PUT|PATCH|DELETE /admin/products` (+ toggle, variants, stock, inventory)
- `GET|POST|PUT|DELETE /admin/categories`, `/admin/brands`
- `GET /admin/orders`, `PATCH /orders/:id/status`, `POST /orders/bulk-status`, `PATCH /orders/:id/assign`, invoice/packing-slip data
- `GET|POST|PUT|DELETE /admin/coupons`
- `GET|PATCH /admin/users`, `GET /admin/audit-logs`
- `GET|PATCH|DELETE /admin/reviews`
- `GET /admin/reports/{sales,products,inventory,customers,tax-shipping,coupons,export}`

All list endpoints support `page` and `limit`; CSV export supports `?type=orders|products|customers`.

---

## 6. Implemented feature coverage

### Storefront
- Hero slider, featured/latest/best-selling/trending sections, category & brand sections, promotional strips, newsletter UI, recently viewed (localStorage), recommended/related products
- Product listing with category/brand/price/attribute filters, search, sorting (price, newest, popularity, rating), pagination
- Product detail: gallery + zoom, variants, SKU, pricing, stock, specs, ratings breakdown, reviews + submission, add to cart/wishlist, share, delivery checker, frequently bought together, related products
- Cart: add/remove/update, variant selection, subtotal, coupon, shipping, tax, grand total, stock validation, persistent server-side cart (session id for guests, merged into user cart on login)
- Checkout: guest & logged-in, shipping/billing addresses, shipping method, delivery instructions, coupon, order summary, confirmation, COD
- Auth: registration, login/logout, profile, change password, addresses (default billing/shipping), order history, order tracking, wishlist, account deactivation
- Responsive neobrutalist design system

### Admin
- Dashboard: revenue, orders, customers, products, pending/completed/cancelled, today/monthly sales, AOV, best sellers, recent orders, sales chart, low-stock alerts
- Products: full CRUD, images, variants, attributes, SKU, barcode field, pricing/discount, stock, status, featured toggle, SEO fields, inventory adjustments + stock movement history
- Categories/brands: CRUD with parent/child categories, image/description/SEO fields
- Orders: search/filter, details, 8 statuses + history, bulk status, assign delivery personnel, printable invoice & packing slip data
- Coupons: percentage/fixed, product/category targeting, minimum order, max discount, expiry, usage limits, first-order, free shipping, active toggle
- Reviews moderation, user role management, audit logs, reports (sales/revenue/orders/product/inventory/customer/tax/shipping/coupon) with CSV export

### Security
- Password hashing (bcrypt), JWT auth, role-based access control
- Zod input validation, Prisma parameterized queries (SQL-injection safe)
- React output escaping (XSS-safe), CORS allowlist, Helmet security headers
- Rate limiting (global + auth routes), audit log of admin mutations
- CSRF: not applicable — authentication uses `Authorization: Bearer` headers, not cookies

---

## 7. Known gaps / not built in this foundation

These items from the brief are intentionally not implemented yet (the data model leaves room for most):

- **Payment gateways** other than COD (only COD requested in the brief)
- **Product videos**, image upload endpoint (images are managed by URL)
- **PDF invoice download** (invoices/packing slips are printable from the admin UI; no PDF generator wired in)
- **Excel (XLSX) import/export** — CSV export is implemented
- **Flash sales / scheduled promotions** as dedicated entities — coupons with `expiresAt` cover time-limited discounts
- **Automated database backups**, email/SMS notifications, real courier integration
- **Unit test suite** (CI runs build, lint and Docker-based E2E smoke tests), Redis caching, multi-currency

---

## 8. Useful commands

```powershell
npm run dev                 # API + web together
npm run build               # production Next.js build
npm run setup:db            # prisma generate + migrate + seed
npm run prisma:generate -w server
npm run prisma:migrate -w server
npm run seed -w server
npx prisma studio --schema server/prisma/schema.prisma
```
