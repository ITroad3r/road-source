# RoadSource — self-hosted production deployment

This folder turns the RoadSource source code into a complete installation on your own server:
the app, plus the official self-hosted Supabase backend (database, sign-in, file storage, live
updates), behind your existing Nginx with HTTPS.

Nothing here deploys by itself. Every step below is run by you on the server.

## 1. What is in the package

| Path | Content |
| --- | --- |
| `RELEASE`, `MANIFEST.txt`, `SHA256SUMS` | Exact Git commit of the source, file list, checksums (in the zip only) |
| `src/`, `package.json`, `bun.lock`, … | The application source at that commit |
| `supabase/migrations/`, `drizzle/migrations/` | All 53 database migrations: tables, access rules (RLS), functions, triggers |
| `db/seed.sql` | Development-only test accounts. Never loaded on production (section 9) |
| `deploy/selfhost/bin/` | Install, start, stop, configure, migrate, create-admin, healthcheck, backup, restore, upgrade |
| `deploy/selfhost/backend/` | Official Supabase Docker distribution, pinned (`UPSTREAM.md`), plus the RoadSource override |
| `deploy/selfhost/app/` | Dockerfile and Compose file of the app container, bundled logo files |
| `deploy/selfhost/sql/` | Storage bucket settings, reference permissions, structure fingerprint |
| `deploy/selfhost/nginx/` | Nginx server blocks for the two public addresses |
| `deploy/selfhost/docs/` | Backup and restore, external services |

## 2. How it fits together

```text
            Internet (HTTPS only)
                    |
          your existing Nginx :443
          /                       \
 app.your-domain              api.your-domain
          |                        |  only /auth/v1 /rest/v1 /storage/v1 /realtime/v1
 127.0.0.1:3000               127.0.0.1:8000
 [ roadsource-app ] ---------> [ API gateway ]---> sign-in, data API, storage, live updates
        private Docker network "roadsource_backend"            |
                                                         [ PostgreSQL ]
```

- **Browser-accessible backend address:** `https://API_DOMAIN`, compiled into the app's browser code.
- **Internal backend address:** `http://kong:8000` on the private Docker network, used by the app's
  server code. It never leaves the machine and never needs TLS.
- Only Nginx listens publicly. The app (3000), the gateway (8000) and the database pooler
  (5432, 6543) are bound to `127.0.0.1`. PostgreSQL itself has no host port at all.
- The database dashboard (Studio) is not forwarded by Nginx. Reach it through an SSH tunnel
  (see the comment at the top of `nginx/roadsource-api.conf.template`).

## 3. Requirements

- A Linux server (x86_64 or arm64), 4 GB RAM minimum, 8 GB recommended, 20 GB free disk.
- Docker Engine with the Compose plugin **2.24.6 or newer**; `openssl`, `curl`, `tar`.
- Your existing Nginx on the same server, and TLS certificates for both host names.
- Two DNS records pointing to the server: one for the app, one for the API.
- An SMTP account (invitations and password resets are emails).
- An OpenAI API key for the CV features (optional at install time, see `docs/EXTERNAL-SERVICES.md`).
- Outgoing internet access from the server (image downloads, package downloads during the app
  build, OpenAI, exchange rates).

## 4. Install

```bash
sudo mkdir -p /opt/roadsource/releases && cd /opt/roadsource/releases
sudo unzip roadsource-production-package.zip
cd roadsource-production-package
sha256sum --quiet -c SHA256SUMS            # no output = the package is intact

sudo deploy/selfhost/bin/install.sh         # first run only creates /opt/roadsource/config.env
sudo nano /opt/roadsource/config.env        # domains, email server, OpenAI key
sudo deploy/selfhost/bin/install.sh         # the real installation
```

The second run:

1. checks Docker and refuses to touch a server that already runs a Supabase stack;
2. copies the backend files to `/opt/roadsource/backend`;
3. **generates every secret on this server** (database password, JWT secret, the two API keys,
   dashboard login, encryption keys) into `/opt/roadsource/backend/.env`, mode 600. None is
   displayed, none ships in this package, and the installer aborts if any upstream default
   value is still present;
4. starts the backend and waits until it is healthy;
5. applies the 53 migrations (one transaction each), creates the 4 private file buckets, and
   compares the result with the structure of the source system (852 items: columns, access
   rules, functions, triggers, permissions). A difference stops the installation;
6. builds the app image for this commit and starts it;
7. runs the health check.

To use another location than `/opt/roadsource`, set `ROADSOURCE_HOME` for every command.

## 5. After the installation

1. **Nginx.** Review and install the two generated files, then reload:

   ```bash
   sudo cp /opt/roadsource/nginx/roadsource-*.conf /etc/nginx/sites-available/
   sudo ln -s /etc/nginx/sites-available/roadsource-app.conf /etc/nginx/sites-enabled/
   sudo ln -s /etc/nginx/sites-available/roadsource-api.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```

   The files expect certificates in `/etc/letsencrypt/live/<domain>/` (change with
   `TLS_CERT_DIR_APP` / `TLS_CERT_DIR_API`). Obtain them first, for example with
   `certbot certonly --webroot -w /var/www/html -d <domain>`.

2. **First Admin account** (a real person; no test account exists on production):

   ```bash
   sudo deploy/selfhost/bin/create-admin.sh admin@your-company.com
   ```

   Sign in, open Admin > Users and invite the Sourceur, HRBP, Operations and CEO users.
   Public sign-up is switched off: accounts exist only by invitation.

3. **Full check, including the public addresses:**

   ```bash
   sudo deploy/selfhost/bin/healthcheck.sh --public
   ```

   If it reports that the app container cannot reach `https://API_DOMAIN`, set
   `APP_API_VIA_HOST_GATEWAY='true'` in `config.env`, allow the Docker network to reach port 443
   in the server firewall, and run `bin/configure.sh`.

## 6. Daily operation

| Task | Command (`sudo deploy/selfhost/bin/…`) |
| --- | --- |
| Health check (exit code 0 = healthy; usable in cron or monitoring) | `healthcheck.sh` / `healthcheck.sh --public` |
| Stop / start everything (data is kept) | `stop.sh` / `start.sh` |
| Apply edits made in `config.env` | `configure.sh` |
| Backup / restore | `backup.sh` / `restore.sh <folder>` — see `docs/BACKUP-RESTORE.md` |
| Install a newer package version | from the new package: `upgrade.sh` |
| Migration status | `migrate.sh --status` |
| Logs | `docker logs roadsource-app`, `docker logs supabase-auth`, … |

Every container also has its own Docker health check and restarts automatically
(`restart: unless-stopped`), including after a server reboot.

## 7. Secrets

| File (all mode 600, root only) | Holds |
| --- | --- |
| `/opt/roadsource/config.env` | Your settings, including the SMTP password and the OpenAI key |
| `/opt/roadsource/backend/.env` | Generated backend secrets |
| `/opt/roadsource/secrets/app.env` | What the app container receives at start (never baked into the image) |

- The only key compiled into the app image is the anonymous API key, which is public by design
  (every browser receives it). Access is enforced by the database access rules.
- The two generated API keys are valid for 10 years; the date is recorded as
  `ROADSOURCE_API_KEYS_EXPIRE_AT` in `backend/.env`.
- Backups contain all of these secrets. Treat them accordingly.

## 8. Upgrades

Unzip the new package next to the old one and run its `bin/upgrade.sh`. It backs up, applies
only the new migrations, builds the new image, restarts the app and runs the health check.
Migrations are not reversible: to go back, restore the backup taken by the upgrade. The backend
images change only when you deliberately replace the pinned distribution (`backend/UPSTREAM.md`).

## 9. Production data and development data are separate

- A production installation starts **empty**: no users, no clients, no demands, no demo rows.
  The migrations contain structure and rules only.
- `bin/create-admin.sh` is the production bootstrap: one real Admin, with a password you type
  or an invitation email.
- `bin/seed-dev.sh` loads `db/seed.sql` (test accounts with a shared, publicly known password).
  It refuses to run unless `ROADSOURCE_ENV='development'`, refuses on a non-empty database, and
  asks for a typed confirmation. Do not set `development` on a server reachable by real users.

## 10. Limits you should know

- **Your current data is not included.** This package installs a new, empty system. Moving the
  records and uploaded files that live in the Lovable-hosted backend today is a separate
  operation that is not part of this package.
- **Email wording.** Invitation and password-reset emails use the backend's built-in English
  templates.
- **Link previews.** The share-preview image address in the page header still names the
  Lovable-hosted site (`src/routes/__root.tsx`); it does not affect how the app works.
- **Lovable AI is not available outside Lovable.** The self-hosted app uses your OpenAI key
  (`docs/EXTERNAL-SERVICES.md`).

## 11. What was verified before delivery, and what was not

Verified:

- The app builds as a standalone Node server with the exact commands of the Dockerfile, starts,
  serves its pages, the health endpoint and the bundled logos, with no Lovable backend address
  in the output.
- All 53 migrations were applied by `bin/migrate.sh` to an empty PostgreSQL 17 scratch database
  with stand-ins for the Supabase-managed schemas. The resulting structure matched the live
  system on all 852 fingerprint items. Re-running, tamper detection and `--repair-grants` were
  exercised.
- Secret generation, the settings files, their permissions, API key signatures, and the
  data-only backup → empty → restore cycle used by `bin/restore.sh` (on the scratch database).

Not verified, because no Docker engine was available where the package was built:

- Starting the pinned backend containers, the image build inside Docker, the Compose files in
  a real engine, the Nginx files against a real Nginx, and the container-level parts of
  backup, restore and upgrade.

Do the first installation on a staging server (or a snapshot of the target), run
`healthcheck.sh --public`, sign in with each role, and rehearse one backup and restore before
real users arrive.
