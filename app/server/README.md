# server — Application tier (Express REST API)

Node.js 20 + Express 4 API with Prisma ORM. Holds every business rule: auth, RBAC, pricing, coupons, stock, and orders.

```
server/
├── Dockerfile        # targets: migrate (schema sync + seed job) · runtime (API)
├── .env.example      # for running without Docker
├── prisma/
│   ├── schema.prisma # 24 models, 8 enums (source of truth for the DB schema)
│   └── seed.js       # idempotent demo data
└── src/
    ├── index.js      # HTTP server + graceful SIGTERM shutdown
    ├── app.js        # helmet → CORS → JSON → rate limit → routes → error handler
    ├── config/       # env parsing
    ├── routes/       # auth, catalog, cart, orders, account, admin/*
    ├── validators/   # Zod schemas
    ├── middlewares/  # protect / adminGuard (JWT), validate, errors
    ├── services/     # cart, pricing, order (transactional checkout)
    └── lib/          # prisma client, errors, serializers, csv
```

| Item | Value |
| --- | --- |
| Compose services | `server` (API) and `migrate` (one-shot job), both built from this Dockerfile |
| Port | `4000` (host port `${API_HOST_PORT:-4000}` in dev only) |
| Networks | `backend` (to reach the database) and `frontend` (to be reached by client/gateway) |
| Healthcheck | `GET /health` |
| Runs as | `node` |
| DB account | `MYSQL_USER` (least-privilege), never root |

Endpoint reference: [docs/API.md](../../docs/API.md)

Without Docker: `cp .env.example .env`, then from `app/` run `npm run setup:db && npm run dev`.
