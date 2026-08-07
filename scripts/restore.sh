#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 || "${2}" != "--yes" ]]; then
  printf 'Usage: %s data/backups/YYYYMMDD-HHMMSS --yes\n' "${0}" >&2
  exit 2
fi

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="$(realpath "${PROJECT_ROOT}/data/backups")"
BACKUP_DIR="$(realpath "${1}")"

case "${BACKUP_DIR}" in
  "${BACKUP_ROOT}"/*) ;;
  *)
    printf 'Refusing to restore from outside %s\n' "${BACKUP_ROOT}" >&2
    exit 2
    ;;
esac

for required in database.dump flyers.tar.gz SHA256SUMS; do
  [[ -f "${BACKUP_DIR}/${required}" ]] || {
    printf 'Missing backup file: %s\n' "${required}" >&2
    exit 2
  }
done

(
  cd "${BACKUP_DIR}"
  sha256sum --check SHA256SUMS
)

while IFS= read -r entry; do
  case "${entry}" in
    flyers | flyers/*) ;;
    *)
      printf 'Unsafe path in flyers archive: %s\n' "${entry}" >&2
      exit 2
      ;;
  esac
done < <(tar -tzf "${BACKUP_DIR}/flyers.tar.gz")

cd "${PROJECT_ROOT}"
docker compose stop api web
trap 'docker compose up -d api web' EXIT

docker compose exec -T postgres sh -c \
  'exec pg_restore --clean --if-exists --no-owner --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' \
  < "${BACKUP_DIR}/database.dump"

if [[ -d "${PROJECT_ROOT}/data/flyers" ]]; then
  mv \
    "${PROJECT_ROOT}/data/flyers" \
    "${PROJECT_ROOT}/data/flyers.before-restore.$(date -u +%Y%m%d-%H%M%S)"
fi

tar -C "${PROJECT_ROOT}/data" -xzf "${BACKUP_DIR}/flyers.tar.gz"
docker compose up -d api web
trap - EXIT
printf 'Restore completed from %s\n' "${BACKUP_DIR}"
