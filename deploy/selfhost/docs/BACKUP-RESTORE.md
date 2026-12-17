# Backup and restore

Backups are written to `BACKUP_DIR` (default `/opt/roadsource/backups`) and pruned after
`BACKUP_RETENTION_DAYS` (default 14). A backup holds **all data and all secrets** of the
installation: keep the folder private and copy every backup to another machine. A backup that
only exists on the server it protects is not a backup.

## Two kinds

| | Online (`backup.sh`) | Cold (`backup.sh --cold`) |
| --- | --- | --- |
| Downtime | none | a few minutes (everything is stopped during the copy) |
| Database | `database-data.dump` (data of the `public`, `auth`, `storage` schemas) and `database-full.dump` (complete dump, for inspection or a move elsewhere) | raw database folder |
| Uploaded files | `storage-files.tar.gz` | included in `data-folders.tar.gz` |
| Settings and secrets | `settings.tar.gz` | `settings.tar.gz` |
| Restores onto | an installation of the **same package version** (same migrations) | the **same database image version** |
| Use for | daily schedule | before risky maintenance; simplest full restore |

Each backup folder also has `BACKUP-INFO` (kind, date, release) and `SHA256SUMS`;
`restore.sh` refuses a backup whose checksums do not match.

## Schedule

```cron
# /etc/cron.d/roadsource-backup — every night at 02:30
30 2 * * * root /opt/roadsource/releases/roadsource-production-package/deploy/selfhost/bin/backup.sh >> /var/log/roadsource-backup.log 2>&1
```

Add your own step to copy the newest folder off the server (rsync, object storage, …), ideally
encrypted, and check the log.

## Restore on the same server

```bash
sudo deploy/selfhost/bin/restore.sh /opt/roadsource/backups/roadsource-online-<date>
```

The script verifies the checksums, asks you to type `RESTORE`, and then:

- **online backup:** saves the current state as a new backup, stops the app and the API
  services, empties the three data schemas, loads `database-data.dump` in one transaction,
  swaps the uploaded files, restarts and runs the health check;
- **cold backup:** stops everything, swaps the raw data folders and the database key volume,
  restarts and runs the health check.

The replaced data is kept next to the live folders as `*.before-restore-<date>`. Delete those
once you have checked the result.

## Restore on a new server (disaster recovery)

1. Install Docker and unzip the **same package version** that made the backup
   (`release=` in `BACKUP-INFO`).
2. Restore the settings first, so the new installation uses the same secrets (user sessions,
   stored passwords and file records depend on them):

   ```bash
   sudo mkdir -p /opt/roadsource && sudo tar -C /opt/roadsource -xzpf <backup>/settings.tar.gz
   ```

3. Start it: `sudo deploy/selfhost/bin/start.sh --first-run` (creates an empty database with all
   migrations and builds the app image).
4. Load the data: `sudo deploy/selfhost/bin/restore.sh <backup>`.
5. Install the Nginx files and certificates, then `healthcheck.sh --public`.

## Rehearse it

Restore procedures that were never tried tend to fail when needed. The data-only
dump → empty → load cycle was rehearsed on a scratch database when this package was built; the
container-level steps were not (see README section 11). Rehearse one full restore on a staging
server, and repeat it from time to time.
