#!/usr/bin/env bash
# Installs the app version of THIS package over an existing installation:
# backup, new database migrations, new app image, restart, health check.
#   bin/upgrade.sh             upgrade to this package's version
#   bin/upgrade.sh --rebuild   rebuild the current version (needed after changing APP_DOMAIN/API_DOMAIN)
# The backend images are not changed by an upgrade (see backend/UPSTREAM.md).
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
. "$DEPLOY_DIR/lib/configure.sh"
require_root; need_cmd docker
load_config; require_installed

new="$(release_id)"; old="$(cat "$ROADSOURCE_HOME/installed-release" 2>/dev/null || printf 'unknown')"
if [ "$new" = "$old" ] && [ "${1:-}" != "--rebuild" ]; then log "Release $new is already installed."; exit 0; fi
log "Upgrading $old -> $new"
wait_healthy 60 "${BACKEND_CORE[@]}"
"$DEPLOY_DIR/bin/backup.sh"
apply_config
"$DEPLOY_DIR/bin/migrate.sh"
previous_tag="$(cat "$APP_STATE_DIR/image-tag" 2>/dev/null || true)"
build_app_image
app_compose up -d --force-recreate
wait_healthy 120 "$APP_CONTAINER"
printf '%s\n' "$new" > "$ROADSOURCE_HOME/installed-release"
"$DEPLOY_DIR/bin/healthcheck.sh"
log "Upgrade complete. Previous app image kept: roadsource-app:${previous_tag:-none}"
