#!/usr/bin/env sh
# Restore a backup created by backup.sh (overwrites existing tables).
#
#   cd app && sh database/scripts/restore.sh backups/neostore-20260101-120000.sql.gz
set -eu

FILE="${1:?usage: restore.sh <backup.sql.gz>}"
COMPOSE="${COMPOSE:-docker compose}"

gunzip -c "$FILE" | $COMPOSE exec -T database sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot "$MYSQL_DATABASE"'

echo "Restored $FILE"
