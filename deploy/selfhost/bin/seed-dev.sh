#!/usr/bin/env bash
# DEVELOPMENT ONLY. Loads db/seed.sql: synthetic test accounts with a shared, publicly known password.
# Refuses to run unless config.env says ROADSOURCE_ENV='development'. Never use on a production system.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
require_root; need_cmd docker
load_config; require_installed
[ "$ROADSOURCE_ENV" = "development" ] || die "Refused: this installation is marked '$ROADSOURCE_ENV'. Test accounts are only loaded when ROADSOURCE_ENV='development'."
users="$(db_psql postgres -At -c "select count(*) from public.profiles")"
[ "$users" = "0" ] || die "Refused: this database already has $users account(s). Seed data is only loaded into an empty system."
warn "This creates test accounts with a known password on $APP_DOMAIN."
confirm_phrase "SEED-DEVELOPMENT-DATA"
db_psql supabase_admin --single-transaction -f - < "$SOURCE_DIR/db/seed.sql" >/dev/null
log "Development seed data loaded (accounts and password are listed at the top of db/seed.sql)."
