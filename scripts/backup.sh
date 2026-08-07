#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="${PROJECT_ROOT}/data/backups"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP_DIR="${BACKUP_ROOT}/${TIMESTAMP}"

mkdir -p "${BACKUP_DIR}"
cd "${PROJECT_ROOT}"

docker compose exec -T postgres sh -c \
  'exec pg_dump --format=custom --no-owner --username="$POSTGRES_USER" "$POSTGRES_DB"' \
  > "${BACKUP_DIR}/database.dump"

if [[ -d "${PROJECT_ROOT}/data/flyers" ]]; then
  tar -C "${PROJECT_ROOT}/data" -czf "${BACKUP_DIR}/flyers.tar.gz" flyers
else
  mkdir -p "${PROJECT_ROOT}/data/flyers"
  tar -C "${PROJECT_ROOT}/data" -czf "${BACKUP_DIR}/flyers.tar.gz" flyers
fi

(
  cd "${BACKUP_DIR}"
  sha256sum database.dump flyers.tar.gz > SHA256SUMS
)

printf 'Backup created at %s\n' "${BACKUP_DIR}"

RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
if [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]] && (( RETENTION_DAYS > 0 )); then
  find "${BACKUP_ROOT}" \
    -mindepth 1 \
    -maxdepth 1 \
    -type d \
    -mtime "+${RETENTION_DAYS}" \
    -exec rm -rf -- {} +
fi
