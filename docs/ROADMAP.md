# Roadmap

Where this project goes next. Each step builds on the containerized foundation and adds one more layer of production DevOps practice.

```mermaid
timeline
    title NeoStore DevOps roadmap
    Done : Three-tier app : Docker multi-stage images : Compose + Nginx gateway : CI (build, lint, E2E, Trivy) : CD to GHCR + SSH deploy
    Next : HTTPS (Let's Encrypt) : Automated DB backups : Observability stack
    Then : Kubernetes (Helm) : Terraform on AWS : GitOps with Argo CD
    Later : Autoscaling + Redis cache : Blue/green deploys : Payment gateway + notifications
```

---

## ✅ Done

- [x] Three-tier e-commerce app (Next.js · Express · MySQL)
- [x] Hardened multi-stage Docker images (non-root, standalone, lockfile builds, healthchecks)
- [x] Docker Compose with health-gated startup, one-shot migrate job, segmented networks
- [x] Production overlay with Nginx reverse proxy as the single entrypoint
- [x] CI: build, type-check, Hadolint, npm audit, full-stack E2E smoke tests, Trivy scanning
- [x] CD: multi-arch GHCR images with SBOM and provenance, opt-in SSH deploy with health check
- [x] Dependabot, PR template, automated screenshot generation

## 🔜 Phase 1 — Production essentials

- [ ] **HTTPS** with Let's Encrypt (Certbot sidecar or Caddy) and an HTTP→HTTPS redirect
- [ ] **Docker secrets** / SOPS-encrypted env files instead of a plain `.env`
- [ ] **Versioned Prisma migrations** (`prisma migrate deploy`) instead of `db push`
- [ ] **Automated backups**: a nightly `mysqldump` container → S3 with retention, plus a restore drill
- [ ] **Observability**: Prometheus metrics endpoint (`prom-client`), Grafana dashboards, Loki for logs, alerting on error rate and latency
- [ ] Structured JSON logging (pino) with request IDs passed through Nginx → API
- [ ] Unit tests (Vitest) for pricing/coupon services and Playwright E2E tests in CI

## 🧭 Phase 2 — Cloud native

- [ ] **Kubernetes manifests → Helm chart** (Deployments, Services, Ingress, HPA, a `migrate` Job as a pre-install/upgrade hook, a StatefulSet or managed DB)
- [ ] Local cluster with **kind / minikube** in CI to test the chart
- [ ] **Terraform** for AWS: VPC, EKS (or ECS Fargate), RDS MySQL, ECR, ALB, Route 53, ACM
- [ ] **GitOps with Argo CD**: CD bumps the image tag in a config repo, and Argo CD syncs the cluster
- [ ] Secrets from **AWS Secrets Manager** through External Secrets Operator

## 🚀 Phase 3 — Scale and resilience

- [ ] **Redis** for catalog caching, rate-limit storage, and sessions (makes the API fully stateless across replicas)
- [ ] Horizontal autoscaling of API and web tiers, plus a load test (k6) in CI with performance budgets
- [ ] **Blue/green or canary** deploys (Argo Rollouts) with automatic rollback on failed health metrics
- [ ] CDN for static assets and product images, plus an image upload service (S3 + presigned URLs)
- [ ] MySQL read replica for reporting queries

## 🛍️ Product features

- [ ] Online payment gateway alongside COD (Stripe / SSLCommerz)
- [ ] Email/SMS notifications for order status changes (queue + worker container)
- [ ] PDF invoices, XLSX import/export, flash-sale entities
- [ ] Courier API integration for live tracking
