# client — Presentation tier (Next.js)

Next.js 15 App Router storefront and admin panel, in TypeScript and Tailwind CSS with a neobrutalist design system.

```
client/
├── Dockerfile         # deps → builder → standalone runtime
├── next.config.mjs    # output: 'standalone', image domains
├── app/               # routes: /, /products, /cart, /checkout, /track, /account/*, /admin/*
├── components/        # Header, Footer, ProductCard, HeroSlider, admin forms, UI kit
├── context/           # AuthContext, CartContext, ToastContext
├── lib/api.ts         # fetch wrapper: adds Bearer JWT + x-session-id
└── tailwind.config.ts # design tokens
```

| Item | Value |
| --- | --- |
| Port | `3000` (host port `${WEB_HOST_PORT:-3000}` in dev only) |
| Networks | `frontend` only. It has no route to the database |
| Healthcheck | `GET /` |
| Runs as | `node` |
| Build arg | `NEXT_PUBLIC_API_URL`, inlined into the JS bundle at **build** time |

The browser calls the API directly, so `NEXT_PUBLIC_API_URL` must be reachable from the user's machine:

- dev: `http://localhost:4000/api`
- prod: `${PUBLIC_URL}/api` (same origin, through the gateway)

Changing it requires rebuilding the image: `docker compose up -d --build client`.
