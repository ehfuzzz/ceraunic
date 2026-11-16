#!/usr/bin/env bash
# Ops jobs for the Ceraunic public testnet, run by systemd timers as root (deploy/ops/README.md).
#   ceraunic-ops.sh backup   copy the state file (and the makers file) to a dated copy, and to S3 if BACKUP_S3 is set
#   ceraunic-ops.sh health   check /healthz; on failure, post one line to ALERT_URL if set (at most once an hour)
# Settings come from /etc/ceraunic/ops.env (optional): BACKUP_S3=s3://bucket/prefix  ALERT_URL=https://...  KEEP_DAYS=30
# It reads the state, never writes it, and touches only /var/lib/ceraunic-testnet/ops and the S3 prefix it is given.
set -euo pipefail

STATE_DIR=/var/lib/ceraunic-testnet
OPS_DIR=/var/lib/ceraunic-testnet/ops
HEALTH=http://127.0.0.1:8796/healthz
[ -f /etc/ceraunic/ops.env ] && . /etc/ceraunic/ops.env
KEEP_DAYS=${KEEP_DAYS:-30}
mkdir -p "$OPS_DIR/backups"
chmod 700 "$OPS_DIR"

say() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }

alert() {
  local text="Ceraunic testnet: $1"
  say "ALERT $text"
  [ -n "${ALERT_URL:-}" ] || return 0
  local stamp="$OPS_DIR/last-alert"
  if [ -f "$stamp" ] && [ $(( $(date +%s) - $(stat -c %Y "$stamp") )) -lt 3600 ]; then return 0; fi
  touch "$stamp"
  # A plain JSON body works for Slack and Discord webhooks; ntfy takes the text field as the message.
  curl -fsS --max-time 10 -H 'content-type: application/json' \
    -d "{\"text\":\"$text\",\"content\":\"$text\"}" "$ALERT_URL" >/dev/null || say "alert post failed"
}

backup() {
  local day; day=$(date -u +%F)
  local out="$OPS_DIR/backups/state-$day.json.gz"
  [ -f "$STATE_DIR/live-state.json" ] || { alert "backup: no state file at $STATE_DIR/live-state.json"; exit 1; }
  # The server writes the state by rename, so a copy never sees half a file.
  gzip -c "$STATE_DIR/live-state.json" > "$out.tmp" && mv "$out.tmp" "$out"
  gzip -t "$out"
  [ -f "$STATE_DIR/makers.json" ] && cp "$STATE_DIR/makers.json" "$OPS_DIR/backups/makers-$day.json"
  say "backup $out $(stat -c %s "$out") bytes"
  # One line a day of usage counts (no account data), the record of how the testnet was used.
  curl -fsS --max-time 10 "$HEALTH" | sed "s/^{/{\"at\":\"$(date -u +%FT%TZ)\",/" >> "$OPS_DIR/usage.jsonl" || say "usage line not written"
  if [ -n "${BACKUP_S3:-}" ]; then
    command -v aws >/dev/null || { alert "backup: BACKUP_S3 is set but the aws tool is missing"; exit 1; }
    aws s3 cp --only-show-errors "$out" "${BACKUP_S3%/}/state-$day.json.gz" || { alert "backup: S3 copy failed"; exit 1; }
    say "copied to ${BACKUP_S3%/}/state-$day.json.gz"
  fi
  find "$OPS_DIR/backups" -type f -mtime +"$KEEP_DAYS" -delete
}

health() {
  local body
  if ! body=$(curl -fsS --max-time 10 "$HEALTH"); then alert "health: $HEALTH did not answer"; exit 1; fi
  case "$body" in *'"ok":true'*) ;; *) alert "health: not ok: $body"; exit 1 ;; esac
  # A source error stays until the next good fetch; report it, but the service is up.
  case "$body" in *'"lastSourceError":null'*|*'"lastSourceError":""'*) ;; *'"lastSourceError"'*) say "source error noted: $body" ;; esac
  say "health ok"
}

case "${1:-}" in
  backup) backup ;;
  health) health ;;
  *) echo "usage: ceraunic-ops.sh backup|health" >&2; exit 2 ;;
esac
