#!/usr/bin/env bash
# Restores a backup made by bin/backup.sh. Replaces ALL current data.
#   bin/restore.sh /opt/roadsource/backups/roadsource-online-<date>
#   bin/restore.sh /opt/roadsource/backups/roadsource-cold-<date>
# Settings are not replaced: on a new server, first extract settings.tar.gz from the backup into
# ROADSOURCE_HOME (it holds the secrets the data depends on), then install the same package version.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
SRC="${1:-}"
[ -n "$SRC" ] && [ -f "$SRC/BACKUP-INFO" ] || die "Usage: bin/restore.sh <backup folder>"
require_root; need_cmd docker; need_cmd tar; need_cmd sha256sum
load_config; require_installed
SRC="$(cd "$SRC" && pwd)"
(cd "$SRC" && sha256sum --quiet -c SHA256SUMS) || die "The backup is damaged: a checksum does not match."
kind="$(env_get "$SRC/BACKUP-INFO" kind)"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"

log "About to replace all current data with the $kind backup from $(env_get "$SRC/BACKUP-INFO" created)."
confirm_phrase RESTORE

if [ "$kind" = "online" ]; then
  [ "$(container_state "$DB_CONTAINER")" = "healthy" ] || die "Start the system first (bin/start.sh): an online restore loads into the running database."
  applied="$(db_psql postgres -At -c "select name from roadsource_deploy.applied_migrations order by name")"
  [ "$applied" = "$(cat "$SRC/migrations.txt")" ] || die "This installation's database version differs from the backup's. Install the package version the backup was made with (release $(env_get "$SRC/BACKUP-INFO" release)), then restore."
  log "Saving the current state first"
  "$DEPLOY_DIR/bin/backup.sh"
  log "Stopping the app and the API services (the database keeps running)"
  app_compose stop || true
  backend_compose stop api-gw auth rest realtime storage functions studio meta supavisor imgproxy
  log "Emptying current data"
  db_psql supabase_admin -f - >/dev/null <<'SQL'
do $$
declare stmt text;
begin
  select 'truncate table ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' cascade'
    into stmt
    from pg_tables
   where schemaname in ('public', 'auth', 'storage')
     and (schemaname, tablename) not in (('auth', 'schema_migrations'), ('storage', 'migrations'));
  execute stmt;
end $$;
SQL
  log "Loading the database"
  docker exec -i "$DB_CONTAINER" pg_restore -U supabase_admin -d postgres --data-only --disable-triggers --single-transaction < "$SRC/database-data.dump"
  log "Restoring uploaded files"
  mv "$BACKEND_DIR/volumes/storage" "$BACKEND_DIR/volumes/storage.before-restore-$stamp"
  tar -C "$BACKEND_DIR/volumes" --numeric-owner -xzpf "$SRC/storage-files.tar.gz"
else
  db_image="$(cat "$SRC/database-image.txt")"
  current_image="$(docker inspect --format '{{.Config.Image}}' "$DB_CONTAINER")"
  [ "$db_image" = "$current_image" ] || die "The backup was made with database image $db_image but this installation runs $current_image. A cold backup only restores onto the same version."
  "$DEPLOY_DIR/bin/stop.sh"
  log "Moving the current data folders aside"
  mv "$BACKEND_DIR/volumes/db/data" "$BACKEND_DIR/volumes/db/data.before-restore-$stamp"
  mv "$BACKEND_DIR/volumes/storage" "$BACKEND_DIR/volumes/storage.before-restore-$stamp"
  tar -C "$BACKEND_DIR/volumes" --numeric-owner -xzpf "$SRC/data-folders.tar.gz"
  docker run --rm -i -v supabase_db-config:/to "$db_image" sh -c 'rm -rf /to/* && tar -C /to -xzpf -' < "$SRC/db-config.tar.gz"
fi

"$DEPLOY_DIR/bin/start.sh"
log "Restore complete. The previous data was kept in $BACKEND_DIR/volumes/*.before-restore-$stamp; delete those folders once you have checked the result."
