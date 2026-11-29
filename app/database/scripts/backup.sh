#!/usr/bin/env sh
# Dump the NeoStore database to ./backups/neostore-<timestamp>.sql.gz
#
#   cd app && sh database/scripts/backup.sh
#   (prod) COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml" sh database/scripts/backup.sh
set -eu

COMPOSE="${COMPOSE:-docker compose}"
OUT_DIR="${OUT_DIR:-./backups}"
STAMP=$(date +%Y%m%d-%H%M%S)
FILE="$OUT_DIR/neostore-$STAMP.sql.gz"

mkdir -p "$OUT_DIR"
$COMPOSE exec -T database sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --routines --triggers "$MYSQL_DATABASE"' \
  | gzip > "$FILE"

echo "Backup written: $FILE ($(du -h "$FILE" | cut -f1))"
