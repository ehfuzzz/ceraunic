# Ops kit for the public testnet: backups and a health check

Shipped in the release tarball. `deploy/install.sh` installs and starts both timers on every upgrade, so `deploy/remote-install.sh` is all it takes. The steps below are only for a box upgraded by hand.

- `ceraunic-ops.sh backup`, daily at 03:17 UTC: a gzipped dated copy of `live-state.json` (and `makers.json`) in `/var/lib/ceraunic-testnet/ops/backups`, kept 30 days, and copied to S3 when `BACKUP_S3` is set.
- `ceraunic-ops.sh health`, every 5 minutes: checks `/healthz`. On failure it posts one line to `ALERT_URL` when set (a Slack, Discord or ntfy webhook), at most once an hour.

Settings are in `/etc/ceraunic/ops.env`, all optional:

```
BACKUP_S3=s3://<bucket>/ceraunic-testnet/state
ALERT_URL=https://<your webhook>
KEEP_DAYS=30
```

## Install

```bash
sudo install -m 644 ceraunic-backup.service ceraunic-backup.timer ceraunic-health.service ceraunic-health.timer /etc/systemd/system/
sudo mkdir -p /etc/ceraunic && sudo touch /etc/ceraunic/ops.env && sudo chmod 600 /etc/ceraunic/ops.env
sudo systemctl daemon-reload
sudo systemctl enable --now ceraunic-backup.timer ceraunic-health.timer
sudo /opt/ceraunic/current/deploy/ops/ceraunic-ops.sh backup && sudo /opt/ceraunic/current/deploy/ops/ceraunic-ops.sh health   # try both once
```

## Restore

```bash
sudo systemctl stop ceraunic-testnet
sudo sh -c 'gunzip -c /var/lib/ceraunic-testnet/ops/backups/state-<day>.json.gz > /var/lib/ceraunic-testnet/live-state.json'
sudo chown ceraunic:ceraunic /var/lib/ceraunic-testnet/live-state.json
sudo systemctl start ceraunic-testnet
```

## Before turning on BACKUP_S3

- The box is shared. Use a prefix of its own, and keep it apart from the recorder's prefixes.
- The state file holds account token hashes and balances, with no personal data. Keep the bucket private anyway.
- S3 storage for a few MB a day costs well under a dollar a month. No new AWS resource is needed if an existing bucket is used.
