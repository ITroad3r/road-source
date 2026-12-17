#!/usr/bin/env bash
# First installation of RoadSource on this server.
#   sudo deploy/selfhost/bin/install.sh                  full installation
#   sudo deploy/selfhost/bin/install.sh --prepare-only   only generate secrets and settings files
# State lives in ROADSOURCE_HOME (default /opt/roadsource). See deploy/selfhost/README.md.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
. "$DEPLOY_DIR/lib/configure.sh"

PREPARE_ONLY=0
for arg in "$@"; do
  case "$arg" in
    --prepare-only) PREPARE_ONLY=1 ;;
    *) die "Unknown option: $arg" ;;
  esac
done

require_root
need_cmd openssl; need_cmd awk; need_cmd sed
mkdir -p "$ROADSOURCE_HOME"
chmod 700 "$ROADSOURCE_HOME"

if [ ! -f "$CONFIG_FILE" ]; then
  install -m 600 "$DEPLOY_DIR/config.example.env" "$CONFIG_FILE"
  log "Created $CONFIG_FILE."
  log "Edit it (domains, email server, OpenAI key), then run this script again."
  exit 2
fi
load_config
[ ! -e "$BACKEND_ENV" ] || die "RoadSource is already installed in $ROADSOURCE_HOME. Use bin/upgrade.sh for a new version, or bin/configure.sh after editing settings."

if [ "$PREPARE_ONLY" -eq 0 ]; then
  need_cmd docker; need_cmd curl
  docker info >/dev/null 2>&1 || die "The Docker daemon is not running or not reachable."
  compose_version="$(docker compose version --short 2>/dev/null || true)"
  [ -n "$compose_version" ] || die "The Docker Compose plugin (docker compose) is required."
  lowest="$(printf '%s\n%s\n' "2.24.6" "${compose_version#v}" | sort -V | head -n1)"
  [ "$lowest" = "2.24.6" ] || die "Docker Compose 2.24.6 or newer is required (found $compose_version)."
  for name in "$DB_CONTAINER" supabase-envoy "$APP_CONTAINER"; do
    [ "$(container_state "$name")" = "missing" ] || die "A container named '$name' already exists on this server. Remove it or use another server: this installer never overwrites an existing stack."
  done
  ! docker network inspect "$BACKEND_NETWORK" >/dev/null 2>&1 || die "Docker network '$BACKEND_NETWORK' already exists."
fi

log "Preparing backend files in $BACKEND_DIR"
mkdir -p "$BACKEND_DIR"
cp -a "$DEPLOY_DIR/backend/supabase/." "$BACKEND_DIR/"
install -m 644 "$DEPLOY_DIR/backend/docker-compose.roadsource.yml" "$BACKEND_DIR/"
log "Generating secrets unique to this server (written to $BACKEND_ENV, not displayed)"
# A failure before the settings are complete must not leave a half-written secrets file behind.
trap 'rm -f "$BACKEND_ENV"' EXIT
generate_backend_secrets
apply_config
trap - EXIT
release_id > "$ROADSOURCE_HOME/installed-release"

if [ "$PREPARE_ONLY" -eq 1 ]; then
  log "Prepared only. Nothing was started. Review $ROADSOURCE_HOME, then run bin/start.sh --first-run."
  exit 0
fi
exec "$DEPLOY_DIR/bin/start.sh" --first-run
