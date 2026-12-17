#!/usr/bin/env bash
# Checks every part of the running system. Exit code 0 = all checks passed (usable from cron/monitoring).
#   bin/healthcheck.sh            local checks (containers, private endpoints, database, storage)
#   bin/healthcheck.sh --public   also checks the public HTTPS addresses through Nginx
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
trap - ERR
set +e
PUBLIC=0; [ "${1:-}" = "--public" ] && PUBLIC=1
require_root; need_cmd docker; need_cmd curl
load_config; require_installed

FAILED=0
pass() { printf '  ok    %s\n' "$1"; }
fail() { printf '  FAIL  %s\n' "$1"; FAILED=$((FAILED + 1)); }
check() { local label="$1"; shift; if "$@" >/dev/null 2>&1; then pass "$label"; else fail "$label"; fi; }

anon="$(env_get "$BACKEND_ENV" ANON_KEY)"
api="http://127.0.0.1:$API_HOST_PORT"

log "Containers"
for name in "${BACKEND_CORE[@]}" supabase-pooler supabase-meta supabase-studio supabase-imgproxy supabase-edge-functions "$APP_CONTAINER"; do
  state="$(container_state "$name")"
  if [ "$state" = "healthy" ]; then pass "$name"; else fail "$name is $state"; fi
done

log "Private endpoints (loopback)"
check "sign-in service" curl -fsS -m 10 -H "apikey: $anon" "$api/auth/v1/health"
check "data API" curl -fsS -m 10 -H "apikey: $anon" "$api/rest/v1/job_openings?select=id&limit=1"
check "file storage" curl -fsS -m 10 "$api/storage/v1/status"
check "app" curl -fsS -m 10 "http://127.0.0.1:$APP_HOST_PORT/api/public/health"

log "Database and files"
if status="$("$DEPLOY_DIR/bin/migrate.sh" --status 2>/dev/null)"; then
  pending="$(printf '%s\n' "$status" | grep -c '^PENDING')"
  if [ "$pending" = "0" ]; then pass "all migrations applied"; else fail "$pending migration(s) pending"; fi
else
  fail "could not read the migration status from the database"
fi
if "$DEPLOY_DIR/bin/migrate.sh" --verify >/dev/null 2>&1; then pass "structure matches the reference"; else fail "structure differs from the reference (bin/migrate.sh --verify shows the details)"; fi
buckets="$(db_psql postgres -At -c "select count(*) from storage.buckets where id in ('cvs','candidate-tests','demand-specs','job-applications') and not public" 2>/dev/null)"
if [ "$buckets" = "4" ]; then pass "4 private file buckets"; else fail "expected 4 private file buckets, found ${buckets:-none}"; fi
admins="$(db_psql postgres -At -c "select count(*) from public.user_roles where role = 'admin'" 2>/dev/null)"
if [ "${admins:-0}" -ge 1 ] 2>/dev/null; then pass "an Admin account exists"; else printf '  note  no Admin account yet: run bin/create-admin.sh\n'; fi

log "Network exposure"
exposed="$(docker ps --format '{{.Names}} {{.Ports}}' | grep -E '(^| )(0\.0\.0\.0|\[?::\]?):[0-9]+->' | grep -E '^(supabase-|realtime-dev|roadsource-)' || true)"
if [ -z "$exposed" ]; then pass "no container port is published on a public interface"; else fail "published on all interfaces: $exposed"; fi

log "App to public API address (used when pages are rendered on the server)"
if docker exec "$APP_CONTAINER" node -e "fetch('https://$API_DOMAIN/auth/v1/health',{headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY},signal:AbortSignal.timeout(8000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
  pass "app container reaches https://$API_DOMAIN"
elif [ "$PUBLIC" -eq 1 ]; then
  fail "app container cannot reach https://$API_DOMAIN (set APP_API_VIA_HOST_GATEWAY='true', allow the Docker network to reach port 443 in the firewall, then bin/configure.sh)"
else
  printf '  note  app container cannot reach https://%s yet (expected before Nginx and DNS are in place)\n' "$API_DOMAIN"
fi

if [ "$PUBLIC" -eq 1 ]; then
  log "Public HTTPS addresses"
  check "https://$APP_DOMAIN" curl -fsS -m 15 "https://$APP_DOMAIN/api/public/health"
  check "https://$API_DOMAIN sign-in service" curl -fsS -m 15 -H "apikey: $anon" "https://$API_DOMAIN/auth/v1/health"
  code="$(curl -s -o /dev/null -m 15 -w '%{http_code}' "https://$API_DOMAIN/")"
  if [ "$code" = "404" ]; then pass "database dashboard is not reachable from the internet"; else fail "https://$API_DOMAIN/ answered $code instead of 404: the dashboard may be exposed"; fi
fi

log "Disk"
df -h "$ROADSOURCE_HOME" | tail -n 1 | awk '{ printf "  info  %s used of %s (%s) on %s\n", $3, $2, $5, $6 }'

if [ "$FAILED" -eq 0 ]; then log "All checks passed."; exit 0; fi
log "$FAILED check(s) failed."
exit 1
