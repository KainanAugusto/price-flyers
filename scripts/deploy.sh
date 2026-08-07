#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || ! "${1}" =~ ^[0-9a-f]{40}$ ]]; then
  printf 'Usage: %s <40-character-commit-sha>\n' "${0}" >&2
  exit 2
fi

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_SHA="${1}"
LOCK_FILE="${PROJECT_ROOT}/data/deploy.lock"

mkdir -p "${PROJECT_ROOT}/data/flyers" "${PROJECT_ROOT}/data/backups"
exec 9>"${LOCK_FILE}"
flock -n 9 || {
  printf 'Another deploy is already running.\n' >&2
  exit 1
}

cd "${PROJECT_ROOT}"

if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  printf 'Tracked deployment files have local changes; refusing to overwrite them.\n' >&2
  exit 1
fi

POSTGRES_RUNNING=false
while IFS= read -r service; do
  if [[ "${service}" == 'postgres' ]]; then
    POSTGRES_RUNNING=true
    break
  fi
done < <(docker compose ps --status running --services)

if [[ "${POSTGRES_RUNNING}" == true ]]; then
  ./scripts/backup.sh
else
  printf 'Initial deploy: no running database to back up.\n'
fi
git fetch --no-tags origin "${TARGET_SHA}"
git checkout --detach "${TARGET_SHA}"

docker compose config --quiet
docker compose build --pull api web
docker compose run --rm api node dist/database/migrate.js
docker compose up -d --remove-orphans

for attempt in $(seq 1 24); do
  if docker compose exec -T api node -e \
    "fetch('http://127.0.0.1:3001/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
    printf 'Deploy %s is healthy.\n' "${TARGET_SHA}"
    docker compose ps
    exit 0
  fi

  sleep 5
done

docker compose logs --tail=200 api web
printf 'Deploy failed health verification. Database backup is available in data/backups.\n' >&2
exit 1
