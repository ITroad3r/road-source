#!/usr/bin/env bash
# Secret generation and settings rendering. Sourced by bin/install.sh, bin/configure.sh and bin/upgrade.sh.

# Keys whose upstream example values are public defaults and must never reach a running server.
GENERATED_SECRET_KEYS=(POSTGRES_PASSWORD JWT_SECRET ANON_KEY SERVICE_ROLE_KEY DASHBOARD_USERNAME DASHBOARD_PASSWORD
  SECRET_KEY_BASE REALTIME_DB_ENC_KEY VAULT_ENC_KEY PG_META_CRYPTO_KEY LOGFLARE_PUBLIC_ACCESS_TOKEN
  LOGFLARE_PRIVATE_ACCESS_TOKEN S3_PROTOCOL_ACCESS_KEY_ID S3_PROTOCOL_ACCESS_KEY_SECRET MINIO_ROOT_PASSWORD POOLER_TENANT_ID)

base64url() { openssl enc -base64 -A | tr '+/' '-_' | tr -d '='; }

# make_jwt <role> <secret> <issued-at> <expires-at>: HS256 API key, same shape as upstream's generator.
make_jwt() {
  local role="$1" secret="$2" iat="$3" exp="$4" head body sig
  head="$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | base64url)"
  body="$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$role" "$iat" "$exp" | base64url)"
  sig="$(printf '%s' "$head.$body" | openssl dgst -binary -sha256 -hmac "$secret" | base64url)"
  printf '%s.%s.%s' "$head" "$body" "$sig"
}

# Creates backend/.env from the upstream template with secrets unique to this server.
# Values are written to the file only; nothing is printed.
generate_backend_secrets() {
  [ ! -e "$BACKEND_ENV" ] || die "$BACKEND_ENV already exists: secrets are generated once and never replaced."
  install -m 600 "$BACKEND_DIR/.env.example" "$BACKEND_ENV"
  local jwt iat exp
  jwt="$(openssl rand -hex 32)"
  iat="$(date +%s)"
  exp=$((iat + 10 * 365 * 24 * 3600))
  env_set "$BACKEND_ENV" POSTGRES_PASSWORD "$(openssl rand -hex 24)"
  env_set "$BACKEND_ENV" JWT_SECRET "$jwt"
  env_set "$BACKEND_ENV" ANON_KEY "$(make_jwt anon "$jwt" "$iat" "$exp")"
  env_set "$BACKEND_ENV" SERVICE_ROLE_KEY "$(make_jwt service_role "$jwt" "$iat" "$exp")"
  env_set "$BACKEND_ENV" DASHBOARD_USERNAME "admin-$(openssl rand -hex 4)"
  env_set "$BACKEND_ENV" DASHBOARD_PASSWORD "$(openssl rand -hex 24)"
  env_set "$BACKEND_ENV" SECRET_KEY_BASE "$(openssl rand -hex 48)"
  env_set "$BACKEND_ENV" REALTIME_DB_ENC_KEY "$(openssl rand -hex 8)"
  env_set "$BACKEND_ENV" VAULT_ENC_KEY "$(openssl rand -hex 16)"
  env_set "$BACKEND_ENV" PG_META_CRYPTO_KEY "$(openssl rand -hex 24)"
  env_set "$BACKEND_ENV" LOGFLARE_PUBLIC_ACCESS_TOKEN "$(openssl rand -hex 24)"
  env_set "$BACKEND_ENV" LOGFLARE_PRIVATE_ACCESS_TOKEN "$(openssl rand -hex 24)"
  env_set "$BACKEND_ENV" S3_PROTOCOL_ACCESS_KEY_ID "$(openssl rand -hex 16)"
  env_set "$BACKEND_ENV" S3_PROTOCOL_ACCESS_KEY_SECRET "$(openssl rand -hex 32)"
  env_set "$BACKEND_ENV" MINIO_ROOT_PASSWORD "$(openssl rand -hex 16)"
  env_set "$BACKEND_ENV" POOLER_TENANT_ID "roadsource-$(openssl rand -hex 6)"
  env_set "$BACKEND_ENV" OPENAI_API_KEY ""   # Studio's optional assistant stays off
  env_set "$BACKEND_ENV" ROADSOURCE_API_KEYS_EXPIRE_AT "$(date -u -d "@$exp" +%Y-%m-%d 2>/dev/null || printf '%s' "$exp")"
  assert_no_default_secrets
}

assert_no_default_secrets() {
  local key ours theirs
  for key in "${GENERATED_SECRET_KEYS[@]}"; do
    ours="$(env_get "$BACKEND_ENV" "$key")"
    theirs="$(env_get "$BACKEND_DIR/.env.example" "$key")"
    [ -n "$ours" ] || die "Secret $key is empty in $BACKEND_ENV."
    [ "$ours" != "$theirs" ] || die "Secret $key still has the upstream default value. Refusing to continue."
  done
}

assert_no_placeholders() {
  if grep -v '^[[:space:]]*#' "$BACKEND_ENV" | grep -Eq 'your-super-secret|this_password_is_insecure|your-32-character|your-encryption-key|your-tenant-id|fake_mail|fake_sender|supabase-mail|sk-proj-xxxx|localhost'; then
    die "$BACKEND_ENV still contains an upstream placeholder value. Refusing to continue."
  fi
}

# Writes every operator setting from config.env into backend/.env and secrets/app.env.
# Safe to repeat: generated secrets are read back, never regenerated.
apply_config() {
  local e="$BACKEND_ENV"
  env_set "$e" COMPOSE_FILE "docker-compose.yml:docker-compose.roadsource.yml"
  env_set "$e" SUPABASE_PUBLIC_URL "https://$API_DOMAIN"
  env_set "$e" API_EXTERNAL_URL "https://$API_DOMAIN/auth/v1"
  env_set "$e" SITE_URL "https://$APP_DOMAIN"
  env_set "$e" ADDITIONAL_REDIRECT_URLS "https://$APP_DOMAIN/**"
  # Gateway and pooler are published on loopback only (see docker-compose.roadsource.yml).
  env_set "$e" API_GW_HTTP_PORT "127.0.0.1:$API_HOST_PORT"
  env_set "$e" KONG_HTTP_PORT "127.0.0.1:$API_HOST_PORT"
  env_set "$e" POOLER_HOST_PORT_SESSION "$POOLER_HOST_PORT_SESSION"
  env_set "$e" POOLER_HOST_PORT_TRANSACTION "$POOLER_HOST_PORT_TRANSACTION"
  # Accounts are created by invitation only; no public sign-up, phone or anonymous sign-in.
  env_set "$e" DISABLE_SIGNUP "true"
  env_set "$e" ENABLE_EMAIL_SIGNUP "true"
  env_set "$e" ENABLE_EMAIL_AUTOCONFIRM "false"
  env_set "$e" ENABLE_PHONE_SIGNUP "false"
  env_set "$e" ENABLE_PHONE_AUTOCONFIRM "false"
  env_set "$e" ENABLE_ANONYMOUS_USERS "false"
  env_set "$e" SMTP_HOST "$(quoted "$SMTP_HOST")"
  env_set "$e" SMTP_PORT "$SMTP_PORT"
  env_set "$e" SMTP_USER "$(quoted "$SMTP_USER")"
  env_set "$e" SMTP_PASS "$(quoted "$SMTP_PASS")"
  env_set "$e" SMTP_ADMIN_EMAIL "$(quoted "$SMTP_ADMIN_EMAIL")"
  env_set "$e" SMTP_SENDER_NAME "$(quoted "$SMTP_SENDER_NAME")"
  env_set "$e" STUDIO_DEFAULT_ORGANIZATION "RoadSource"
  env_set "$e" STUDIO_DEFAULT_PROJECT "RoadSource"
  assert_no_default_secrets
  assert_no_placeholders

  mkdir -p "$SECRETS_DIR"
  local tmp
  tmp="$(mktemp "$SECRETS_DIR/app.env.XXXXXX")"
  {
    printf 'NODE_ENV=production\n'
    # Server code reaches the backend privately over the Docker network.
    printf 'SUPABASE_URL=http://kong:8000\n'
    printf 'SUPABASE_PUBLISHABLE_KEY=%s\n' "$(env_get "$e" ANON_KEY)"
    printf 'SUPABASE_SERVICE_ROLE_KEY=%s\n' "$(env_get "$e" SERVICE_ROLE_KEY)"
    printf 'SITE_URL=https://%s\n' "$APP_DOMAIN"
    printf 'AI_PROVIDER=openai\n'
    printf 'OPENAI_API_KEY=%s\n' "$OPENAI_API_KEY"
    [ -z "$OPENAI_MODEL" ] || printf 'OPENAI_MODEL=%s\n' "$OPENAI_MODEL"
    [ -z "$OPENAI_BASE_URL" ] || printf 'OPENAI_BASE_URL=%s\n' "$OPENAI_BASE_URL"
  } > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$APP_ENV_FILE"

  mkdir -p "$APP_STATE_DIR" "$ROADSOURCE_HOME/nginx"
  install -m 644 "$DEPLOY_DIR/app/docker-compose.yml" "$DEPLOY_DIR/app/docker-compose.host-gateway.yml" "$APP_STATE_DIR/"
  local name
  for name in roadsource-app.conf roadsource-api.conf; do
    sed -e "s|__APP_DOMAIN__|$APP_DOMAIN|g" -e "s|__API_DOMAIN__|$API_DOMAIN|g" \
        -e "s|__APP_HOST_PORT__|$APP_HOST_PORT|g" -e "s|__API_HOST_PORT__|$API_HOST_PORT|g" \
        -e "s|__TLS_CERT_DIR_APP__|$TLS_CERT_DIR_APP|g" -e "s|__TLS_CERT_DIR_API__|$TLS_CERT_DIR_API|g" \
        "$DEPLOY_DIR/nginx/$name.template" > "$ROADSOURCE_HOME/nginx/$name"
    chmod 644 "$ROADSOURCE_HOME/nginx/$name"
  done
}

# Builds the app image for this package's commit and records it as the one to run.
build_app_image() {
  local tag
  tag="$(release_id)"
  log "Building app image roadsource-app:$tag (several minutes on first build)"
  docker build -f "$DEPLOY_DIR/app/Dockerfile" \
    --build-arg "VITE_SUPABASE_URL=https://$API_DOMAIN" \
    --build-arg "VITE_SUPABASE_PUBLISHABLE_KEY=$(env_get "$BACKEND_ENV" ANON_KEY)" \
    -t "roadsource-app:$tag" "$SOURCE_DIR"
  printf '%s\n' "$tag" > "$APP_STATE_DIR/image-tag"
  chmod 644 "$APP_STATE_DIR/image-tag"
}
