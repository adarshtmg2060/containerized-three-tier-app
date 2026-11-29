## What does this PR change?

<!-- Short description of the change and why it's needed -->

## Tier(s) affected

- [ ] Presentation (`app/client`)
- [ ] Application (`app/server`)
- [ ] Data (`app/server/prisma`)
- [ ] Infrastructure (Dockerfiles, Compose, Nginx, CI/CD)

## Checklist

- [ ] `docker compose up -d --build --wait` starts cleanly
- [ ] `sh scripts/smoke-test.sh` passes
- [ ] No secrets committed (`.env` files stay local)
- [ ] Docs updated if behaviour or configuration changed
