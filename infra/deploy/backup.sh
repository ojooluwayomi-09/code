#!/usr/bin/env sh
# Nightly database backup to Cloudflare R2. Run from cron on the VPS:
#   15 2 * * * /opt/r2t/infra/deploy/backup.sh >> /var/log/r2t-backup.log 2>&1
# Needs: rclone configured with an "r2" remote, and BACKUP_PASSPHRASE set.
set -eu
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
docker compose -f /opt/r2t/infra/deploy/compose.prod.yml exec -T postgres \
  pg_dump -U r2t -Fc r2t \
  | gpg --batch --symmetric --cipher-algo AES256 --passphrase "$BACKUP_PASSPHRASE" \
  | rclone rcat "r2:r2t-backups/db/r2t-$STAMP.dump.gpg"
rclone delete --min-age 30d r2:r2t-backups/db
echo "backup ok $STAMP"
