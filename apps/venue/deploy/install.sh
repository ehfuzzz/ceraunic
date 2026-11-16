#!/usr/bin/env bash
# Install or upgrade the Ceraunic public testnet on this machine. Amazon Linux 2023, arm64, run as root.
#   install.sh <release tarball> <expected sha256 of the tarball>
# Safe to run again: every step checks what is already there. It touches /opt/ceraunic, /var/lib/ceraunic-testnet,
# the `ceraunic` system user and /etc/systemd/system/ceraunic-testnet.service, and nothing else. It opens no port:
# the service listens on 127.0.0.1:8796 and a tunnel (set up separately) carries the public name to it.
# On a failed start it points `current` back at the release that ran before and restarts that.
set -euo pipefail

TARBALL=${1:-}
EXPECTED=${2:-}
ROOT=/opt/ceraunic
STATE=/var/lib/ceraunic-testnet
UNIT=ceraunic-testnet.service
UNIT_FILE=/etc/systemd/system/$UNIT
HEALTH=http://127.0.0.1:8796/healthz
NODE_DIST=${NODE_DIST:-https://nodejs.org/dist/latest-v22.x} # Node 22 LTS; set NODE_DIST to pin one version's folder

say() { printf '%s\n' "install: $*"; }
die() { printf '%s\n' "install: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "run as root"
[ -n "$TARBALL" ] && [ -n "$EXPECTED" ] || die "usage: install.sh <release tarball> <expected sha256>"
[ -f "$TARBALL" ] || die "no such file: $TARBALL"
[ "$(uname -m)" = aarch64 ] || die "this machine is $(uname -m); the script is for arm64"
for tool in curl tar sha256sum systemctl useradd; do command -v "$tool" >/dev/null || die "missing tool: $tool"; done

# 1. The release tarball is the one that was built, before anything is changed.
ACTUAL=$(sha256sum "$TARBALL" | cut -d' ' -f1)
[ "$ACTUAL" = "$EXPECTED" ] || die "sha256 of $TARBALL is $ACTUAL, expected $EXPECTED"
RELEASE=$ROOT/releases/$ACTUAL

# 2. The user and the folders.
id ceraunic >/dev/null 2>&1 || useradd --system --home-dir "$STATE" --no-create-home --shell /sbin/nologin ceraunic
mkdir -p "$ROOT/releases" "$ROOT/tmp" "$STATE/cache"
chown -R ceraunic:ceraunic "$STATE"
chmod 750 "$STATE"

# 3. Node 22 from nodejs.org, checked against the published sums.
if ! "$ROOT/node/bin/node" --version 2>/dev/null | grep -q '^v22\.'; then
  say "installing Node 22 from $NODE_DIST"
  curl -fsSL --proto '=https' --tlsv1.2 "$NODE_DIST/SHASUMS256.txt" -o "$ROOT/tmp/SHASUMS256.txt"
  NODE_LINE=$(grep -E ' node-v22\.[0-9]+\.[0-9]+-linux-arm64\.tar\.gz$' "$ROOT/tmp/SHASUMS256.txt" | head -n 1)
  [ -n "$NODE_LINE" ] || die "no linux-arm64 Node 22 tarball is listed at $NODE_DIST"
  NODE_SUM=${NODE_LINE%% *}
  NODE_FILE=${NODE_LINE##* }
  curl -fsSL --proto '=https' --tlsv1.2 "$NODE_DIST/$NODE_FILE" -o "$ROOT/tmp/$NODE_FILE"
  [ "$(sha256sum "$ROOT/tmp/$NODE_FILE" | cut -d' ' -f1)" = "$NODE_SUM" ] || die "sha256 of $NODE_FILE does not match SHASUMS256.txt"
  rm -rf "$ROOT/node.new"
  mkdir -p "$ROOT/node.new"
  tar -xzf "$ROOT/tmp/$NODE_FILE" -C "$ROOT/node.new" --strip-components=1 --no-same-owner
  rm -rf "$ROOT/node"
  mv "$ROOT/node.new" "$ROOT/node"
  rm -f "$ROOT/tmp/$NODE_FILE" "$ROOT/tmp/SHASUMS256.txt"
fi
say "node $("$ROOT/node/bin/node" --version)"

# 4. Unpack the release (once: the folder is named by the tarball's sha256, so the same name is the same files).
if [ ! -f "$RELEASE/venue/server.js" ]; then
  rm -rf "$RELEASE.new" "$RELEASE"
  mkdir -p "$RELEASE.new"
  tar -xzf "$TARBALL" -C "$RELEASE.new" --no-same-owner
  [ -f "$RELEASE.new/venue/server.js" ] || die "the tarball holds no venue/server.js"
  chown -R root:root "$RELEASE.new"
  chmod -R go-w "$RELEASE.new"
  mv "$RELEASE.new" "$RELEASE"
fi

# 5. Point `current` at it (in one step), install the unit, restart.
PREVIOUS=$(readlink "$ROOT/current" 2>/dev/null || true)
point() { ln -sfn "$1" "$ROOT/current.new"; mv -T "$ROOT/current.new" "$ROOT/current"; }
healthy() {
  local i
  for i in $(seq 1 30); do
    if OUT=$(curl -fsS --max-time 3 "$HEALTH" 2>/dev/null) && printf '%s' "$OUT" | grep -q '"ok":true'; then return 0; fi
    sleep 2
  done
  return 1
}
point "$RELEASE/venue"
install -m 644 "$RELEASE/venue/deploy/$UNIT" "$UNIT_FILE"
systemctl daemon-reload
systemctl enable "$UNIT" >/dev/null 2>&1 || true
systemctl restart "$UNIT"

# 5b. The ops timers (deploy/ops/README.md): a daily state backup and a 5-minute health check. Optional settings in
# ops.env (see deploy/ops/README.md), which this script never writes.
for OPS_UNIT in ceraunic-backup.service ceraunic-backup.timer ceraunic-health.service ceraunic-health.timer; do
  [ -f "$RELEASE/venue/deploy/ops/$OPS_UNIT" ] && install -m 644 "$RELEASE/venue/deploy/ops/$OPS_UNIT" "/etc/systemd/system/$OPS_UNIT"
done
if [ -f "$RELEASE/venue/deploy/ops/ceraunic-ops.sh" ]; then
  chmod 755 "$RELEASE/venue/deploy/ops/ceraunic-ops.sh"
  systemctl daemon-reload
  systemctl enable --now ceraunic-backup.timer ceraunic-health.timer >/dev/null 2>&1 || say "could not start the ops timers"
fi

# 6. Wait for it to answer; go back to the release before on failure.
if healthy; then
  say "running: $RELEASE"
  printf '%s\n' "$OUT"
  exit 0
fi
say "the new release did not answer $HEALTH within 60 seconds"
systemctl status "$UNIT" --no-pager --lines 20 || true
if [ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$RELEASE/venue" ] && [ -f "$PREVIOUS/server.js" ]; then
  say "going back to $PREVIOUS"
  point "$PREVIOUS"
  [ -f "$PREVIOUS/deploy/$UNIT" ] && install -m 644 "$PREVIOUS/deploy/$UNIT" "$UNIT_FILE" && systemctl daemon-reload
  systemctl restart "$UNIT"
  if healthy; then say "the release before is running again"; printf '%s\n' "$OUT"; else say "the release before did not answer either"; fi
else
  say "there is no release before this one to go back to; stopping the unit"
  systemctl stop "$UNIT" || true
fi
exit 1
