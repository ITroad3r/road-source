#!/usr/bin/env bash
# Creates a backup under BACKUP_DIR and removes backups older than BACKUP_RETENTION_DAYS.
#   bin/backup.sh          online backup: database dump + uploaded files + settings (no downtime)
#   bin/backup.sh --cold   offline backup: stops everything, copies the raw data folders, restarts
# A backup contains every secret of this installation: keep it private and copy it off this server.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
KIND="online"; [ "${1:-}" = "--cold" ] && KIND="cold"
require_root; need_cmd docker; need_cmd tar; need_cmd sha256sum
load_config; require_installed

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="$BACKUP_DIR/roadsource-$KIND-$stamp"
work="$target.partial"
mkdir -p "$work"
chmod 700 "$BACKUP_DIR" "$work"
log "Creating $KIND backup in $target"

tar -C "$ROADSOURCE_HOME" -czf "$work/settings.tar.gz" config.env backend/.env secrets app installed-release

if [ "$KIND" = "online" ]; then
  [ "$(container_state "$DB_CONTAINER")" = "healthy" ] || die "The database is not running; an online backup needs it."
  db_psql postgres -At -c "select name from roadsource_deploy.applied_migrations order by name" > "$work/migrations.txt"
  # Complete dump: every schema, for inspection or a move to another system.
  docker exec "$DB_CONTAINER" pg_dump -U supabase_admin -d postgres -Fc > "$work/database-full.dump"
  # Data-only dump of the three schemas that hold RoadSource data; this is what bin/restore.sh loads.
  docker exec "$DB_CONTAINER" pg_dump -U supabase_admin -d postgres -Fc --data-only \
    -n public -n auth -n storage --exclude-table=auth.schema_migrations --exclude-table=storage.migrations \
    > "$work/database-data.dump"
  tar -C "$BACKEND_DIR/volumes" --numeric-owner -czf "$work/storage-files.tar.gz" storage
else
  db_image="$(docker inspect --format '{{.Config.Image}}' "$DB_CONTAINER")"
  "$DEPLOY_DIR/bin/stop.sh"
  restart() { "$DEPLOY_DIR/bin/start.sh" || warn "Restart failed: run bin/start.sh"; }
  trap restart EXIT
  tar -C "$BACKEND_DIR/volumes" --numeric-owner -czf "$work/data-folders.tar.gz" db/data storage
  # Named volume with the database's encryption key file.
  docker run --rm -v supabase_db-config:/from:ro "$db_image" tar -C /from -czf - . > "$work/db-config.tar.gz"
  printf '%s\n' "$db_image" > "$work/database-image.txt"
  trap - EXIT
  restart
fi

{
  printf 'kind=%s\ncreated=%s\nrelease=%s\n' "$KIND" "$stamp" "$(cat "$ROADSOURCE_HOME/installed-release")"
} > "$work/BACKUP-INFO"
(cd "$work" && sha256sum -- * > SHA256SUMS)
mv "$work" "$target"
log "Backup complete: $target ($(du -sh "$target" | cut -f1))"

if [ "$BACKUP_RETENTION_DAYS" -gt 0 ]; then
  find "$BACKUP_DIR" -maxdepth 1 -type d -name 'roadsource-*-*Z' -mtime "+$BACKUP_RETENTION_DAYS" -print -exec rm -rf {} + | sed 's/^/[roadsource] removed old backup /'
fi
