#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
require_env

source_dir="${1:-}"
if [[ -z "$source_dir" || ! -f "$source_dir/db.dump" || ! -d "$source_dir/storage" ]]; then
  echo "Uso: npm run prod:restore -- <pasta do backup com db.dump e storage/>" >&2
  exit 1
fi
source_dir="$(cd "$source_dir" && pwd)"

read -r -p "Isso substitui TODOS os dados da produção pelos de $source_dir. Digite RESTAURAR para seguir: " answer
if [[ "$answer" != "RESTAURAR" ]]; then
  echo "Cancelado."
  exit 1
fi

restored_db="${POSTGRES_DB}_restore"
safety="$BACKUP_DIR/$(date +%Y-%m-%d_%H%M%S)_antes-do-restore"
was_running=false
stage="untouched"

admin_sql() {
  compose exec -T -e PGOPTIONS="-c client_min_messages=warning" db psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres "$@"
}

on_exit() {
  local code=$?
  if [[ $code -eq 0 ]]; then return; fi
  if [[ "$stage" == "swapped" ]]; then
    echo "O backup foi restaurado, mas a mesa não subiu. Veja: npm run prod:logs" >&2
    echo "Para voltar ao que estava antes: npm run prod:restore -- $safety" >&2
    return
  fi
  echo "A restauração falhou. O banco da produção não foi alterado." >&2
  admin_sql -c "DROP DATABASE IF EXISTS \"$restored_db\" WITH (FORCE)" || true
  if [[ "$stage" == "stopped" && "$was_running" == true ]]; then
    echo "Religando a mesa como estava..." >&2
    compose up -d || true
  fi
}
trap on_exit EXIT

if compose ps --status running --services | grep -qx api; then was_running=true; fi
compose up -d --wait db storage
wait_storage

contents="$(compose exec -T db pg_restore --list < "$source_dir/db.dump")"
if ! grep "TABLE DATA public accounts " <<< "$contents" >/dev/null; then
  echo "$source_dir/db.dump não é um backup do Magista." >&2
  exit 1
fi

stage="stopped"
compose stop caddy web api
echo "Guardando os dados atuais antes de trocar..."
BACKUP_TARGET="$safety" "$ROOT/scripts/prod/backup.sh"

admin_sql -c "DROP DATABASE IF EXISTS \"$restored_db\" WITH (FORCE)"
admin_sql -c "CREATE DATABASE \"$restored_db\" TEMPLATE template0"
compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$restored_db" --no-owner --exit-on-error --single-transaction < "$source_dir/db.dump"
compose exec -T -e PGOPTIONS="-c client_min_messages=warning" db psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$restored_db" <<SQL
UPDATE "accounts" SET "sessionVersion" = extract(epoch FROM now())::int;
DO \$\$ BEGIN
  IF to_regclass('account_tokens') IS NOT NULL THEN DELETE FROM "account_tokens"; END IF;
END \$\$;
SQL
"$ROOT/scripts/prod/cli.sh" storage:restore "$source_dir/storage"

replaced_db="${POSTGRES_DB}_replaced"
admin_sql -c "DROP DATABASE IF EXISTS \"$replaced_db\" WITH (FORCE)"
admin_sql --single-transaction <<SQL
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$POSTGRES_DB' \g /dev/null
ALTER DATABASE "$POSTGRES_DB" RENAME TO "$replaced_db";
ALTER DATABASE "$restored_db" RENAME TO "$POSTGRES_DB";
SQL
stage="swapped"

compose up -d
wait_healthy
admin_sql -c "DROP DATABASE \"$replaced_db\" WITH (FORCE)" ||
  echo "Sobrou o banco antigo $replaced_db: a próxima restauração o remove." >&2
echo "Os dados de antes estão em $safety"
