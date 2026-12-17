#!/usr/bin/env bash
# Applies the app's database migrations that are not yet applied, then the storage bucket settings,
# then compares the resulting structure with the reference taken from the source system.
#   bin/migrate.sh            apply and verify
#   bin/migrate.sh --status   list applied / pending, change nothing
#   bin/migrate.sh --verify   only compare the structure with the reference
#   bin/migrate.sh --repair-grants   re-apply the reference table/function permissions, then verify
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
MODE="${1:-apply}"
case "$MODE" in apply|--status|--verify|--repair-grants) ;; *) die "Unknown option: $MODE" ;; esac
[ -n "${ROADSOURCE_TEST_PSQL:-}" ] || { require_root; need_cmd docker; }
need_cmd sha256sum

# Order matters: the supabase/ folder holds the original schema, drizzle/ every later change.
list_migrations() {
  local dir
  for dir in supabase/migrations drizzle/migrations; do
    find "$SOURCE_DIR/$dir" -maxdepth 1 -type f -name '*.sql' | sort
  done
}

verify() {
  local actual
  actual="$(mktemp)"
  db_psql postgres -At -f - < "$DEPLOY_DIR/sql/fingerprint.sql" > "$actual"
  if diff -q "$DEPLOY_DIR/sql/expected-fingerprint.txt" "$actual" >/dev/null; then
    log "Structure check passed: tables, access rules, functions, triggers and permissions match the reference ($(wc -l < "$actual") items)."
    rm -f "$actual"
    return 0
  fi
  warn "Structure differs from the reference. Lines starting with < are expected, > are found here:"
  diff "$DEPLOY_DIR/sql/expected-fingerprint.txt" "$actual" | grep '^[<>]' | head -n 40 >&2 || true
  rm -f "$actual"
  return 1
}

if [ "$MODE" = "--verify" ]; then verify || die "Structure check failed."; exit 0; fi
if [ "$MODE" = "--repair-grants" ]; then
  db_psql postgres --single-transaction -f - < "$DEPLOY_DIR/sql/grants.sql"
  verify || die "Structure check still fails after re-applying permissions."
  exit 0
fi

# Bookkeeping lives in its own schema, outside the API. The schema is created by the database
# superuser and handed to postgres, the role that owns the app schema and runs the migrations.
db_psql supabase_admin -c "set client_min_messages = warning" -c "create schema if not exists roadsource_deploy authorization postgres" >/dev/null
db_psql postgres -f - <<'SQL'
set client_min_messages = warning;
revoke all on schema roadsource_deploy from public;
create table if not exists roadsource_deploy.applied_migrations (
  name text primary key,
  sha256 text not null,
  applied_at timestamptz not null default now()
);
SQL

pending=0
while IFS= read -r file; do
  name="${file#"$SOURCE_DIR"/}"
  sum="$(sha256sum "$file" | cut -d' ' -f1)"
  recorded="$(db_psql postgres -At -v name="$name" -f - <<'SQL'
select sha256 from roadsource_deploy.applied_migrations where name = :'name';
SQL
)"
  if [ -n "$recorded" ]; then
    [ "$recorded" = "$sum" ] || die "Migration $name was changed after it was applied. Applied migrations must never be edited."
    [ "$MODE" = "--status" ] && printf 'applied  %s\n' "$name"
    continue
  fi
  pending=$((pending + 1))
  if [ "$MODE" = "--status" ]; then printf 'PENDING  %s\n' "$name"; continue; fi
  log "Applying $name"
  # One transaction per file: the migration and its bookkeeping row land together or not at all.
  {
    cat "$file"
    printf '\n;\ninsert into roadsource_deploy.applied_migrations (name, sha256) values (:'"'"'name'"'"', :'"'"'sum'"'"');\n'
  } | db_psql postgres --single-transaction -v name="$name" -v sum="$sum" -f - >/dev/null \
    || die "Migration $name failed and was rolled back. Nothing after it was applied."
done < <(list_migrations)

if [ "$MODE" = "--status" ]; then log "$pending pending migration(s)."; exit 0; fi
log "$pending migration(s) applied."
db_psql postgres --single-transaction -f - < "$DEPLOY_DIR/sql/storage-buckets.sql"
db_psql postgres -c "notify pgrst, 'reload schema'" >/dev/null
verify || die "Migrations applied, but the structure check failed. Try: bin/migrate.sh --repair-grants. Do not open the system to users until it passes."
