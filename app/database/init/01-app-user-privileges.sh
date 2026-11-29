#!/bin/bash
# Runs once on first start (empty volume), after the official entrypoint has
# created MYSQL_DATABASE and MYSQL_USER.
#
# The entrypoint grants MYSQL_USER "ALL PRIVILEGES" on the app database. Narrow
# that to what the API and Prisma schema sync actually need. Notably no GRANT
# OPTION and nothing outside the app schema.
set -euo pipefail

mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
REVOKE ALL PRIVILEGES ON \`${MYSQL_DATABASE}\`.* FROM '${MYSQL_USER}'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, DROP, INDEX, REFERENCES
  ON \`${MYSQL_DATABASE}\`.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL

echo "[init] Least-privilege grants applied to '${MYSQL_USER}' on '${MYSQL_DATABASE}'"
