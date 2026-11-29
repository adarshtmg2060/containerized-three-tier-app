# API Reference

Base URL:

- dev: `http://localhost:4000/api`
- through the gateway: `http://<host>/api`

All bodies are JSON.

## Conventions

| Topic | Detail |
| --- | --- |
| Auth | `Authorization: Bearer <JWT>` from `POST /auth/login`. Tokens last `JWT_EXPIRES_IN` (default `7d`) |
| Guest cart | `x-session-id: <uuid>` header identifies a guest cart. It's merged into the user cart on login |
| Roles | 🔓 public · 🔒 logged-in user · 🛡️ `ADMIN` only |
| Pagination | `?page=1&limit=12` (max 100). Responses include `pagination: { page, limit, total, totalPages, hasNext, hasPrev }` |
| Rate limits | `RATE_LIMIT_MAX` requests per 15 min per IP on `/api`, a stricter limit on register/login, and 20 r/s at the Nginx gateway |

**Success**

```json
{ "success": true, "data": { … }, "pagination": { … } }
```

**Error**

```json
{ "success": false, "message": "Validation failed",
  "errors": { "fieldErrors": { "email": ["Invalid email"] } } }
```

| Status | Meaning |
| --- | --- |
| `400` | Zod validation failed |
| `401` | Missing or invalid token |
| `403` | Not an admin |
| `404` | Not found |
| `409` | Unique conflict (e.g. email taken) |
| `429` | Rate limited |

---

## Health

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` *(outside `/api`)* | 🔓 | `{ status: "ok", uptime }`, used by container healthchecks |

## Auth — `/api/auth`

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/register` | 🔓 | Create an account `{ name, email, password, phone? }` |
| POST | `/login` | 🔓 | `{ email, password }` → `{ token, user }` |
| GET | `/me` | 🔒 | Current user |
| POST | `/change-password` | 🔒 | `{ currentPassword, newPassword }` |
| POST | `/logout` | 🔓 | Stateless logout (client discards the token) |

## Catalog — `/api/catalog`

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/products` | 🔓 | List and filter: `search, category, brand, minPrice, maxPrice, color, size, attribute, featured, sort=newest\|price-asc\|price-desc\|popularity\|rating` |
| GET | `/products/home` | 🔓 | Home page sections (featured, latest, best-selling, trending, categories, brands) |
| GET | `/products/:slug` | 🔓 | Product detail with variants, images, reviews, related products |
| GET | `/categories` | 🔓 | Category tree |
| GET | `/categories/:slug` | 🔓 | Single category |
| GET | `/brands` | 🔓 | Brands |
| GET | `/attributes` | 🔓 | Attributes and values (color, size, …) |

## Cart — `/api/cart`

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | 🔓 | Current cart (by token or `x-session-id`) |
| GET | `/summary` | 🔓 | Totals: subtotal, discount, shipping, tax, total |
| POST | `/items` | 🔓 | Add `{ variantId, quantity }` |
| PUT | `/items/:id` | 🔓 | Update `{ quantity }` |
| DELETE | `/items/:id` | 🔓 | Remove an item |
| DELETE | `/` | 🔓 | Clear the cart |
| POST | `/coupon` | 🔓 | Apply a coupon `{ code }` |

## Orders — `/api/orders`

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/checkout` | 🔓 / 🔒 | Place a COD order (guest or logged-in). Runs in a DB transaction |
| GET | `/track/:number` | 🔓 | Track by order number |
| GET | `/` | 🔒 | My orders |
| GET | `/:id` | 🔒 | Order detail |
| POST | `/:id/cancel` | 🔒 | Cancel (while still cancellable) |

## Account — `/api/account` (all 🔒)

| Method | Path | Description |
| --- | --- | --- |
| GET · PUT · DELETE | `/profile` | View, update, or deactivate my profile |
| GET · POST | `/addresses` | List or add addresses |
| PUT · DELETE | `/addresses/:id` | Update or delete an address |
| GET · POST | `/wishlist` | List or add `{ productId }` |
| DELETE | `/wishlist/:productId` | Remove from wishlist |
| POST | `/reviews` | Review a product `{ productId, rating, title, body }` |

## Admin — `/api/admin` (all 🛡️, every mutation is audit-logged)

| Area | Endpoints |
| --- | --- |
| Dashboard | `GET /dashboard` |
| Products | `GET /products` · `GET /products/:id` · `POST /products` · `PUT /products/:id` · `PATCH /products/:id/toggle` · `DELETE /products/:id` |
| Inventory | `POST /variants/:id/stock` · `GET /inventory` · `GET /inventory/history` |
| Attributes | `GET /attributes` · `POST /attributes` · `POST /attributes/:id/values` |
| Categories | `GET · POST /categories` · `PUT · DELETE /categories/:id` |
| Brands | `GET · POST /brands` · `PUT · DELETE /brands/:id` |
| Orders | `GET /orders` · `GET /orders/:id` · `PATCH /orders/:id/status` · `POST /orders/bulk-status` · `PATCH /orders/:id/assign` · `GET /orders/:id/invoice` · `GET /orders/:id/packing-slip` |
| Coupons | `GET · POST /coupons` · `PUT · DELETE /coupons/:id` |
| Reviews | `GET /reviews` · `PATCH /reviews/:id/status` · `DELETE /reviews/:id` |
| Users | `GET /users` · `GET /users/:id` · `PATCH /users/:id` (role / active) · `GET /audit-logs` |
| Reports | `GET /reports/{sales,products,inventory,customers,tax-shipping,coupons}` · `GET /reports/export?type=orders\|products\|customers` (CSV) |

---

## Try it

```bash
API=http://localhost:4000

# health
curl $API/health

# browse
curl "$API/api/catalog/products?search=mouse&sort=price-asc&limit=5"

# log in and call an admin endpoint
TOKEN=$(curl -s -X POST $API/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@neostore.test","password":"admin123"}' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
curl -H "Authorization: Bearer $TOKEN" $API/api/admin/dashboard

# CSV export
curl -H "Authorization: Bearer $TOKEN" "$API/api/admin/reports/export?type=orders" -o orders.csv
```
