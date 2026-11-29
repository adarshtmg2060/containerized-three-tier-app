# CI/CD Pipeline

Two GitHub Actions workflows: **CI** proves every change works as a running three-tier system, and **CD** turns `main` into versioned, signed container images and can roll them out to a server.

```mermaid
flowchart LR
    dev([git push / PR]) --> CI

    subgraph CI["CI — .github/workflows/ci.yml"]
        direction TB
        b["Build & type-check<br/>npm ci · prisma validate/generate<br/>node --check · next build"]
        l["Lint Dockerfiles<br/>hadolint (matrix)"]
        a["npm audit<br/>prod deps, fail on critical"]
        e["Docker Compose E2E<br/>dev + prod topology up --wait<br/>smoke tests ×2 · idempotent migrate<br/>network isolation · non-root · least-privilege DB"]
        s["Trivy image scan<br/>fail on fixable CRITICAL<br/>SARIF → Security tab"]
        b --> e
        l --> e
        b --> s
    end

    CI -->|merge to main / tag v*| CD

    subgraph CD["CD — .github/workflows/cd.yml"]
        direction TB
        p["Publish images (matrix ×5)<br/>buildx multi-arch amd64+arm64<br/>SBOM + provenance + attestation"]
        r[("GHCR<br/>ghcr.io/&lt;owner&gt;/neostore-*")]
        d["Deploy (opt-in)<br/>scp compose bundle → ssh<br/>pull · up --wait · prune"]
        h["Post-deploy<br/>health check"]
        p --> r --> d --> h
    end
```

---

## CI — `ci.yml`

Runs on every push and pull request to `main` (doc-only changes are skipped).

| Job | What it proves |
| --- | --- |
| **Build & type-check** | Dependencies install from the lockfile, the Prisma schema is valid, every API file parses, and the Next.js app compiles with no TypeScript errors |
| **Lint Dockerfiles** | All four Dockerfiles follow [hadolint](https://github.com/hadolint/hadolint) best practices (config: `.hadolint.yaml`) |
| **npm audit** | No critical known vulnerabilities in production dependencies |
| **Docker Compose E2E** | The real stack (database → migrate → API → web) builds and reaches **healthy**, first in dev topology, then in the production topology behind Nginx. [`scripts/smoke-test.sh`](../scripts/smoke-test.sh) passes (health, catalog, login, RBAC deny/allow, pages render). The migrate job is **idempotent** (it runs a second time). The web tier **cannot reach the DB**. Containers **don't run as root**, the API **doesn't use the DB root account**, and in prod **only the gateway publishes a port**. Logs are dumped on failure |
| **Trivy image scan** | The `server` and `client` runtime images have no *fixable* CRITICAL CVEs. The full HIGH+CRITICAL report is uploaded to **Security → Code scanning** |

Concurrency is set so a newer push cancels the older run on the same branch. Buildx layer caches are stored in the GitHub Actions cache (`type=gha`).

## CD — `cd.yml`

Runs on push to `main`, on tags `v*.*.*`, or manually.

### Publish

Builds five images in parallel:

| Image | Source |
| --- | --- |
| `ghcr.io/<owner>/neostore-server` | `server/Dockerfile` target `runtime` |
| `ghcr.io/<owner>/neostore-migrate` | `server/Dockerfile` target `migrate` |
| `ghcr.io/<owner>/neostore-client` | `client/Dockerfile` target `runtime` |
| `ghcr.io/<owner>/neostore-gateway` | `nginx/Dockerfile` |
| `ghcr.io/<owner>/neostore-database` | `database/Dockerfile` |

Tags come from `docker/metadata-action`:

| Trigger | Tags |
| --- | --- |
| push to `main` | `sha-a1b2c3d`, `main`, `latest` |
| tag `v1.4.0` | `1.4.0`, `1.4`, `sha-…` |

Each image is built for **linux/amd64 and linux/arm64** (so it runs on Graviton or a Raspberry Pi). Each one ships an **SBOM** and **SLSA provenance**, and gets a signed **build attestation** (`gh attestation verify oci://ghcr.io/<owner>/neostore-server:latest -o <owner>`).

### Deploy (opt-in)

Skipped unless the repository variable `DEPLOY_ENABLED` is `true`. When enabled, it:

1. copies `docker-compose.yml` and `docker-compose.prod.yml` to the server (all config is baked into the images)
2. logs in to GHCR with the short-lived `GITHUB_TOKEN`
3. runs `docker compose pull` and `up -d --no-build --wait`, pinned to the **immutable `sha-` tag** of this commit
4. prunes old images, then checks `${PUBLIC_URL}/health` from the runner

It uses a GitHub **Environment** called `production`, so you can add required reviewers (a manual approval gate) in repository settings.

**Rollback** means re-running the deploy job of an older successful workflow run, or on the host:

```bash
IMAGE_TAG=sha-<previous> docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --no-build --wait
```

---

## Setup checklist (GitHub)

| Where | Name | Value |
| --- | --- | --- |
| Settings → Actions → General | Workflow permissions | *Read and write* (needed to push to GHCR) |
| Settings → Variables | `PUBLIC_URL` | e.g. `http://203.0.113.10` or `https://shop.example.com` (baked into the client image) |
| Settings → Variables | `DEPLOY_ENABLED` | `true` to turn on the deploy job |
| Settings → Variables | `DEPLOY_PATH` | *(optional)* default `/opt/neostore` |
| Settings → Secrets | `DEPLOY_HOST` | server IP / hostname |
| Settings → Secrets | `DEPLOY_USER` | SSH user (member of the `docker` group) |
| Settings → Secrets | `DEPLOY_SSH_KEY` | private key for that user |
| Settings → Environments | `production` | *(optional)* required reviewers |

The server also needs `DEPLOY_PATH/.env` with real secrets. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Supporting automation

| File | Purpose |
| --- | --- |
| `.github/dependabot.yml` | Weekly PRs for npm (grouped: Prisma, Next/React, dev tooling), Docker base images of all four Dockerfiles, and GitHub Actions |
| `.github/pull_request_template.md` | Tier checklist + "stack starts, smoke test passes, no secrets" |
| `.hadolint.yaml` | Dockerfile lint policy |
| `scripts/smoke-test.sh` | Same E2E checks locally and in CI |
| `scripts/screenshots/` | Playwright scripts that regenerate the UI screenshots and the `docker` output screenshots from a running stack |

## Run the pipeline checks locally

```bash
cd app
docker compose up -d --build --wait
sh ../scripts/smoke-test.sh
docker compose run --rm migrate           # idempotency
docker compose down -v
```
