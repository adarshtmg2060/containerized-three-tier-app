# nginx — Gateway (reverse proxy)

The single public entrypoint in production (`docker-compose.prod.yml`). The browser only ever talks to one origin, so CORS never comes into play.

```
nginx/
├── Dockerfile          # FROM nginx:1.27-alpine + config, runs as non-root
├── nginx.conf          # http-level: JSON access logs, gzip, rate-limit zone, temp paths
└── conf.d/default.conf # virtual host: routing, security headers, static caching
```

| Route | Upstream |
| --- | --- |
| `/` | `client:3000` (Next.js) |
| `/api/*` | `server:4000` (Express), rate-limited at 20 r/s per IP with a burst of 40 |
| `/health` | `server:4000/health` |
| `/nginx-health` | answered by Nginx itself (container healthcheck) |
| `/_next/static/*` | `client:3000`, `Cache-Control: immutable` (1 year) |

| Item | Value |
| --- | --- |
| Container port | `8080` (non-root can't bind to 80) |
| Host port | `${GATEWAY_HOST_PORT:-80}` |
| Networks | `frontend` only. It can't reach the database |

