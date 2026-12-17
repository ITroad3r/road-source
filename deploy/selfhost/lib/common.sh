#!/usr/bin/env bash
# Shared helpers for the RoadSource self-hosting scripts. Sourced by bin/*.sh, never run directly.
set -Eeuo pipefail
umask 077

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE_DIR="$(cd "$DEPLOY_DIR/../.." && pwd)"
ROADSOURCE_HOME="${ROADSOURCE_HOME:-/opt/roadsource}"
CONFIG_FILE="$ROADSOURCE_HOME/config.env"
BACKEND_DIR="$ROADSOURCE_HOME/backend"
BACKEND_ENV="$BACKEND_DIR/.env"
SECRETS_DIR="$ROADSOURCE_HOME/secrets"
APP_STATE_DIR="$ROADSOURCE_HOME/app"
APP_ENV_FILE="$SECRETS_DIR/app.env"
DB_CONTAINER="supabase-db"
APP_CONTAINER="roadsource-app"
BACKEND_NETWORK="roadsource_backend"
# Containers that must report healthy before the backend is considered up.
BACKEND_CORE=(supabase-db supabase-auth supabase-rest supabase-storage realtime-dev.supabase-realtime supabase-envoy)

log()  { printf '[roadsource] %s\n' "$*"; }
warn() { printf '[roadsource] WARNING: %s\n' "$*" >&2; }
die()  { printf '[roadsource] ERROR: %s\n' "$*" >&2; exit 1; }
trap 'die "command failed at ${BASH_SOURCE[0]##*/}:${LINENO} (nothing after this line ran)"' ERR

need_cmd() { command -v "$1" >/dev/null 2>&1 || die "'$1' is required but not installed."; }

require_root() {
  [ "${ROADSOURCE_ALLOW_NON_ROOT:-0}" = "1" ] && return 0
  [ "$(id -u)" -eq 0 ] || die "Run this script as root (sudo): it manages Docker and files under $ROADSOURCE_HOME."
}

require_installed() {
  [ -f "$BACKEND_ENV" ] && [ -f "$APP_ENV_FILE" ] || die "RoadSource is not installed in $ROADSOURCE_HOME. Run bin/install.sh first."
}

# Value of KEY in an env file, with one pair of surrounding quotes removed.
env_get() {
  local file="$1" key="$2" line
  line="$(grep -m1 "^${key}=" "$file" || true)"
  line="${line#*=}"
  case "$line" in
    \'*\') line="${line#\'}"; line="${line%\'}" ;;
    \"*\") line="${line#\"}"; line="${line%\"}" ;;
  esac
  printf '%s' "$line"
}

# Replace (or append) KEY=VALUE in an env file without interpreting the value.
env_set() {
  local file="$1" key="$2" value="$3" tmp
  tmp="$(mktemp "${file}.XXXXXX")"
  KEY="$key" VALUE="$value" awk '
    BEGIN { k = ENVIRON["KEY"]; v = ENVIRON["VALUE"]; done = 0 }
    index($0, k "=") == 1 { if (!done) { print k "=" v; done = 1 } next }
    { print }
    END { if (!done) print k "=" v }
  ' "$file" > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}

# Single-quote an operator-supplied value for an env file.
quoted() {
  case "$1" in *"'"*|*$'\n'*) die "A setting contains a single quote or a line break, which is not supported: change that value in $CONFIG_FILE." ;; esac
  printf "'%s'" "$1"
}

is_port() { [[ "$1" =~ ^[0-9]{1,5}$ ]] && [ "$1" -ge 1 ] && [ "$1" -le 65535 ]; }
is_domain() { [[ "$1" =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$ ]]; }

load_config() {
  [ -f "$CONFIG_FILE" ] || die "Missing $CONFIG_FILE. Run bin/install.sh once to create it, then edit it."
  chmod 600 "$CONFIG_FILE"
  set -a
  # shellcheck disable=SC1090
  . "$CONFIG_FILE"
  set +a
  : "${ROADSOURCE_ENV:=production}" "${APP_HOST_PORT:=3000}" "${API_HOST_PORT:=8000}"
  : "${POOLER_HOST_PORT_SESSION:=5432}" "${POOLER_HOST_PORT_TRANSACTION:=6543}"
  : "${APP_API_VIA_HOST_GATEWAY:=false}" "${SMTP_PORT:=587}" "${SMTP_SENDER_NAME:=RoadSource}"
  : "${OPENAI_API_KEY:=}" "${OPENAI_MODEL:=}" "${OPENAI_BASE_URL:=}" "${BACKUP_RETENTION_DAYS:=14}"
  : "${APP_DOMAIN:=}" "${API_DOMAIN:=}" "${SMTP_HOST:=}" "${SMTP_USER:=}" "${SMTP_PASS:=}" "${SMTP_ADMIN_EMAIL:=}"
  [ -n "${BACKUP_DIR:-}" ] || BACKUP_DIR="$ROADSOURCE_HOME/backups"
  [ -n "${TLS_CERT_DIR_APP:-}" ] || TLS_CERT_DIR_APP="/etc/letsencrypt/live/$APP_DOMAIN"
  [ -n "${TLS_CERT_DIR_API:-}" ] || TLS_CERT_DIR_API="/etc/letsencrypt/live/$API_DOMAIN"

  case "$ROADSOURCE_ENV" in production|development) ;; *) die "ROADSOURCE_ENV must be 'production' or 'development'." ;; esac
  is_domain "$APP_DOMAIN" || die "APP_DOMAIN is not a valid host name: '$APP_DOMAIN'."
  is_domain "$API_DOMAIN" || die "API_DOMAIN is not a valid host name: '$API_DOMAIN'."
  [ "$APP_DOMAIN" != "$API_DOMAIN" ] || die "APP_DOMAIN and API_DOMAIN must be two different host names."
  case "$APP_DOMAIN$API_DOMAIN" in *example.com*) die "Replace the example.com host names in $CONFIG_FILE with your own." ;; esac
  local port
  for port in "$APP_HOST_PORT" "$API_HOST_PORT" "$POOLER_HOST_PORT_SESSION" "$POOLER_HOST_PORT_TRANSACTION" "$SMTP_PORT"; do
    is_port "$port" || die "Not a valid port number in $CONFIG_FILE: '$port'."
  done
  [ -n "$SMTP_HOST" ] && [ -n "$SMTP_ADMIN_EMAIL" ] || die "SMTP_HOST and SMTP_ADMIN_EMAIL are required: invitations and password resets are sent by email."
  [[ "$BACKUP_RETENTION_DAYS" =~ ^[0-9]+$ ]] || die "BACKUP_RETENTION_DAYS must be a whole number."
  case "$OPENAI_API_KEY$OPENAI_MODEL$OPENAI_BASE_URL" in *[[:space:]\'\"]*) die "The OPENAI_* settings must not contain spaces or quotes." ;; esac
  [ -n "$OPENAI_API_KEY" ] || warn "OPENAI_API_KEY is empty: CV reading, branded CV and Align CV will not work until it is set."
}

# Identifier of the packaged source: the commit recorded in RELEASE, else the git checkout.
release_id() {
  local id=""
  if [ -f "$SOURCE_DIR/RELEASE" ]; then id="$(env_get "$SOURCE_DIR/RELEASE" commit)"; fi
  if [ -z "$id" ] && command -v git >/dev/null 2>&1; then id="$(git -C "$SOURCE_DIR" rev-parse HEAD 2>/dev/null || true)"; fi
  [[ "$id" =~ ^[0-9a-f]{7,40}$ ]] || die "Cannot identify this package's source commit (RELEASE file missing or invalid)."
  printf '%s' "$id"
}

backend_compose() { (cd "$BACKEND_DIR" && docker compose "$@"); }

app_compose() {
  local files=(-f "$APP_STATE_DIR/docker-compose.yml")
  [ "${APP_API_VIA_HOST_GATEWAY:-false}" = "true" ] && files+=(-f "$APP_STATE_DIR/docker-compose.host-gateway.yml")
  APP_IMAGE_TAG="$(cat "$APP_STATE_DIR/image-tag")" APP_ENV_FILE="$APP_ENV_FILE" APP_HOST_PORT="$APP_HOST_PORT" API_DOMAIN="$API_DOMAIN" \
    docker compose "${files[@]}" "$@"
}

# db_psql <role> [psql arguments]; SQL comes from stdin unless -c/-f is given.
# ROADSOURCE_TEST_PSQL replaces the container call when rehearsing against a scratch database.
db_psql() {
  local role="$1"; shift
  if [ -n "${ROADSOURCE_TEST_PSQL:-}" ]; then
    # shellcheck disable=SC2086
    $ROADSOURCE_TEST_PSQL -X -q -v ON_ERROR_STOP=1 -U "$role" "$@"
  else
    docker exec -i "$DB_CONTAINER" psql -X -q -v ON_ERROR_STOP=1 -U "$role" -d postgres "$@"
  fi
}

container_state() {
  docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$1" 2>/dev/null || printf 'missing'
}

# wait_healthy <seconds> <container>...
wait_healthy() {
  local timeout="$1" waited=0 pending name; shift
  while :; do
    pending=""
    for name in "$@"; do [ "$(container_state "$name")" = "healthy" ] || pending="$pending $name"; done
    [ -z "$pending" ] && return 0
    [ "$waited" -ge "$timeout" ] && die "Not healthy after ${timeout}s:$pending. Inspect with: docker logs <container>"
    sleep 5; waited=$((waited + 5))
  done
}

# The Storage and Realtime services create their own tables on first start; the app's
# migrations add access rules to them, so they must exist first.
wait_managed_tables() {
  local waited=0 missing
  while :; do
    missing="$(db_psql postgres -At -c "select coalesce(string_agg(t, ', '), '') from unnest(array['auth.users','storage.buckets','storage.objects','realtime.messages']) t where to_regclass(t) is null")"
    [ -z "$missing" ] && return 0
    [ "$waited" -ge 300 ] && die "Backend tables still missing after 300s: $missing. Check: docker logs supabase-storage / realtime-dev.supabase-realtime"
    sleep 5; waited=$((waited + 5))
  done
}

confirm_phrase() {
  local phrase="$1" reply
  [ -t 0 ] || die "This action needs confirmation on an interactive terminal."
  printf 'Type %s to continue: ' "$phrase"
  read -r reply
  [ "$reply" = "$phrase" ] || die "Not confirmed. Nothing was changed."
}
