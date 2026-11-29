# database — Data tier (MySQL 8)

Custom MySQL 8 image with NeoStore's server configuration and first-run setup.

```
database/
├── Dockerfile                     # FROM mysql:8.0 + config + init + healthcheck
├── conf/my.cnf                    # utf8mb4, UTC, connection/buffer sizing, slow-query log
├── init/01-app-user-privileges.sh # least-privilege grants for the app user (first run only)
└── scripts/
    ├── backup.sh                  # gzip'd mysqldump → app/backups/
    └── restore.sh                 # restore a backup into the running container
```

| Item | Value |
| --- | --- |
| Compose service / DNS name | `database` (port `3306`, internal) |
| Host port (dev only) | `${MYSQL_HOST_PORT:-3307}` |
| Data volume | `mysql_data` → `/var/lib/mysql` |
| Networks | `backend` only |
| App credentials | `MYSQL_USER` / `MYSQL_PASSWORD` (the API never uses root) |
| Healthcheck | `mysqladmin ping` as root |

The schema itself is owned by Prisma (`server/prisma/schema.prisma`) and applied by the `migrate` job, not by SQL files here.

> `init/` scripts and the `MYSQL_USER` account only run when the volume is **empty**. After changing them, recreate the volume with `docker compose down -v`.
