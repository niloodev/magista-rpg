#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
require_env
umask 077

if ! compose ps --status running --services | grep -qx db; then
  echo "Sem backup: a produção está desligada (npm run prod:up)." >&2
  exit 1
fi

target="${BACKUP_TARGET:-$BACKUP_DIR/$(date +%Y-%m-%d_%H%M%S)}"
partial="$(dirname "$target")/.incompleto-$(basename "$target")"
mkdir -p "$partial"
trap 'rm -rf -- "$partial"' EXIT
compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$partial/db.dump"
mkdir -p "$partial/storage"
"$ROOT/scripts/prod/cli.sh" storage:dump "$partial/storage"
mv -- "$partial" "$target"
echo "Backup em $target"

if [[ -n "${BACKUP_TARGET:-}" ]]; then
  exit 0
fi
mapfile -t old < <(find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*' | sort | head -n "-${BACKUP_KEEP}")
for dir in "${old[@]}"; do rm -rf -- "$dir"; done
