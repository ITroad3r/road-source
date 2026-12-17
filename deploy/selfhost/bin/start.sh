#!/usr/bin/env bash
# Starts the backend stack and the app. --first-run also applies the database setup and builds the app image.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
. "$DEPLOY_DIR/lib/configure.sh"
FIRST_RUN=0
[ "${1:-}" = "--first-run" ] && FIRST_RUN=1
require_root; need_cmd docker
load_config; require_installed

log "Starting the backend stack (first start downloads the images)"
backend_compose up -d --wait --wait-timeout 600 || warn "Some backend containers are still starting; checking the core services."
wait_healthy 300 "${BACKEND_CORE[@]}"

if [ "$FIRST_RUN" -eq 1 ]; then
  wait_managed_tables
  "$DEPLOY_DIR/bin/migrate.sh"
  [ -f "$APP_STATE_DIR/image-tag" ] || build_app_image
fi
[ -f "$APP_STATE_DIR/image-tag" ] || die "No app image has been built yet. Run bin/start.sh --first-run."

log "Starting the app"
app_compose up -d
wait_healthy 120 "$APP_CONTAINER"
"$DEPLOY_DIR/bin/healthcheck.sh"
if [ "$FIRST_RUN" -eq 1 ]; then
  log "Installed. Next: 1) install the Nginx files from $ROADSOURCE_HOME/nginx/  2) run bin/create-admin.sh <email>"
fi
