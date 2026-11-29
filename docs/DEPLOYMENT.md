# Deployment Guide

Three ways to run NeoStore, from a laptop to a public server.

---

## 1. Local — Docker (recommended)

```bash
git clone https://github.com/<you>/containerized-three-tier-app.git
cd containerized-three-tier-app/app
cp .env.example .env              # optional for local use
docker compose up -d --build --wait
```

| What | URL |
| --- | --- |
| Storefront | http://localhost:3000 |
| Admin panel | http://localhost:3000/admin |
| API | http://localhost:4000/api |
| Health | http://localhost:4000/health |

Demo logins: `admin@neostore.test` / `admin123` and `customer@neostore.test` / `customer123`.

## 2. Local — production mode behind Nginx

```bash
cd app
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
# open http://localhost  (only port 80 is published)
```

If port 80 is already in use:

```bash
GATEWAY_HOST_PORT=8080 PUBLIC_URL=http://localhost:8080 \
  docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
```

> Add `SEED_DEMO_DATA=true` to get demo products and logins in this mode.

## 3. Cloud VM (AWS EC2 / DigitalOcean / Azure / any Linux host)

### 3.1 Provision the host (one time)

Any Ubuntu 22.04/24.04 VM with **2 vCPU / 2 GB RAM** or more (for example an AWS `t3.small`).

Open inbound **22** (SSH, restricted to your IP) and **80** (and **443** later for HTTPS) in the security group or firewall.

```bash
# on the VM
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker
sudo mkdir -p /opt/neostore && sudo chown $USER /opt/neostore
```

### 3.2 Create the production `.env` on the host

```bash
cat > /opt/neostore/.env <<'EOF'
MYSQL_ROOT_PASSWORD=<long random string>
MYSQL_DATABASE=neostore
MYSQL_USER=neostore
MYSQL_PASSWORD=<another long random string>   # API's least-privilege DB account
JWT_SECRET=<64+ char random string>     # openssl rand -hex 32
PUBLIC_URL=http://<server-ip-or-domain>
SEED_DEMO_DATA=true                     # true for a demo site, false for a real store
EOF
chmod 600 /opt/neostore/.env
```

### 3.3 Option A — automatic (GitHub Actions CD)

Configure the variables and secrets listed in [CI-CD.md → Setup checklist](CI-CD.md#setup-checklist-github). After that, every merge to `main`:

1. builds and publishes images to GHCR
2. copies the compose files and DB backup scripts to `/opt/neostore` (all service config is baked into the images)
3. pulls the images for that exact commit (`sha-xxxxxxx`) and restarts with zero manual steps
4. checks `PUBLIC_URL/health`

> Make sure `PUBLIC_URL` matches between the GitHub variable (baked into the client image) and the host `.env` (used for API CORS).

### 3.4 Option B — manual

```bash
# on the VM
git clone https://github.com/<you>/containerized-three-tier-app.git /opt/neostore-src
cp /opt/neostore/.env /opt/neostore-src/app/.env
cd /opt/neostore-src/app
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
```

### 3.5 Add HTTPS (recommended)

The quickest path is to put **Cloudflare** (proxy mode) or **Caddy** in front of port 80. The alternative is to add a Certbot sidecar and a `listen 8443 ssl` server block to `app/nginx/conf.d/default.conf`.

---

## Operations

| Task | Command (run in the compose directory) |
| --- | --- |
| Status / health | `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps` |
| Logs | `docker compose … logs -f --tail=100 server` |
| Roll back | `IMAGE_TAG=sha-<previous> docker compose … up -d --no-build --wait` |
| DB backup | `COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml" sh database/scripts/backup.sh` → `backups/*.sql.gz` |
| DB restore | `COMPOSE="…" sh database/scripts/restore.sh backups/neostore-<timestamp>.sql.gz` |
| Nginx access logs (JSON) | `docker compose … logs -f gateway` |
| Re-run schema sync | `docker compose … run --rm migrate` |
| Shell in a container | `docker compose … exec server sh` |
| Rebuild one tier | `docker compose up -d --build client` (needed after changing `NEXT_PUBLIC_API_URL`) |
| Stop / wipe data | `docker compose … down` / `down -v` |
| Resource usage | `docker stats` |

## Production hardening checklist

- [ ] Strong `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` and `JWT_SECRET` in a `chmod 600` `.env`
- [ ] `SEED_DEMO_DATA=false` for a real store (or change the demo passwords)
- [ ] HTTPS in front of the gateway
- [ ] SSH restricted to your IP, key-only auth
- [ ] Cron `database/scripts/backup.sh` and copy dumps off-host (S3 / Backblaze)
- [ ] `production` environment protection rule (manual approval) in GitHub
