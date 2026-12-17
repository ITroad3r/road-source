#!/usr/bin/env bash
# Stops the app and the backend. Data, settings and images are kept; bin/start.sh brings everything back.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
require_root; need_cmd docker
load_config; require_installed
if [ -f "$APP_STATE_DIR/image-tag" ]; then app_compose stop || warn "The app container was not running."; fi
backend_compose stop
log "Stopped."
