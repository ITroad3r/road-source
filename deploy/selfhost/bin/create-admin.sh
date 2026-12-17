#!/usr/bin/env bash
# Creates a real Admin account on a production system (no test accounts are ever created).
#   bin/create-admin.sh admin@your-company.com            asks for a password
#   bin/create-admin.sh admin@your-company.com --invite   sends an invitation email instead
# The Admin role is technical only: it manages users and roles inside the app (Admin > Users),
# from where the business roles (Sourceur, HRBP, Operations, CEO) are invited.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"
require_root; need_cmd docker
load_config; require_installed

EMAIL="${1:-}"; MODE="password"
[ "${2:-}" = "--invite" ] && MODE="invite"
[[ "$EMAIL" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || die "Usage: bin/create-admin.sh <email> [--invite]"
[ "$(container_state "$APP_CONTAINER")" = "healthy" ] || die "The app is not running. Start it with bin/start.sh."

PASSWORD=""
if [ "$MODE" = "password" ]; then
  [ -t 0 ] || die "Run this on an interactive terminal so the password is not stored anywhere."
  printf 'Password for %s (at least 12 characters): ' "$EMAIL"; read -rs PASSWORD; printf '\n'
  printf 'Repeat the password: '; read -rs repeat; printf '\n'
  [ "$PASSWORD" = "$repeat" ] || die "The two passwords differ."
  [ "${#PASSWORD}" -ge 12 ] || die "The password is shorter than 12 characters."
fi

# The request runs inside the app container, which already holds the service key and reaches the
# sign-in service privately. Email and password travel on stdin, never on a command line.
user_id="$(printf '%s\n%s\n%s\n' "$MODE" "$EMAIL" "$PASSWORD" | docker exec -i "$APP_CONTAINER" node --input-type=module -e '
import { text } from "node:stream/consumers";
const [mode, email, password] = (await text(process.stdin)).split("\n");
const base = process.env.SUPABASE_URL + "/auth/v1";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers = { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + key };
const url = mode === "invite"
  ? base + "/invite?redirect_to=" + encodeURIComponent(process.env.SITE_URL + "/set-password")
  : base + "/admin/users";
const body = mode === "invite"
  ? { email, data: { full_name: email } }
  : { email, password, email_confirm: true, user_metadata: { full_name: email } };
const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
const json = await res.json().catch(() => ({}));
if (!res.ok || !json.id) { console.error("Sign-in service answered " + res.status + ": " + (json.msg || json.message || json.error_description || "unknown error")); process.exit(1); }
console.log(json.id);
')" || die "The account could not be created (see the message above)."
[[ "$user_id" =~ ^[0-9a-f-]{36}$ ]] || die "Unexpected answer from the sign-in service."

db_psql postgres -v uid="$user_id" -f - >/dev/null <<'SQL'
insert into public.user_roles (user_id, role)
select :'uid'::uuid, 'admin'::public.app_role
where not exists (select 1 from public.user_roles where user_id = :'uid'::uuid and role = 'admin');
SQL
if [ "$MODE" = "invite" ]; then log "Invitation sent to $EMAIL with the Admin role."; else log "Admin account $EMAIL created. Sign in at https://$APP_DOMAIN/auth"; fi
