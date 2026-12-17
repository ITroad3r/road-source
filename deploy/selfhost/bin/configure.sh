#!/usr/bin/env bash
# Re-applies config.env after you edit it (email server, OpenAI key, ports) and restarts what changed.
# Generated secrets are kept. Changing APP_DOMAIN or API_DOMAIN also needs: bin/upgrade.sh --rebuild
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
. "$DEPLOY_DIR/lib/configure.sh"
require_root; need_cmd docker
load_config; require_installed
apply_config
log "Settings written. Restarting services so they take effect."
backend_compose up -d
wait_healthy 300 "${BACKEND_CORE[@]}"
if [ -f "$APP_STATE_DIR/image-tag" ]; then app_compose up -d --force-recreate; wait_healthy 120 "$APP_CONTAINER"; fi
"$DEPLOY_DIR/bin/healthcheck.sh"
