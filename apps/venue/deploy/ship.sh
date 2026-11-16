#!/usr/bin/env bash
# One command for the owner, on the laptop, from apps/venue: run the tests, pack the release, install it on the
# testnet box (deploy/remote-install.sh, through AWS Systems Manager), then check the public address.
#   deploy/ship.sh            the default box, region and staging bucket of remote-install.sh
#   SKIP_TESTS=1 deploy/ship.sh
set -euo pipefail
cd "$(dirname "$0")/.."
[ -n "${SKIP_TESTS:-}" ] || node --test
[ -z "$(git status --porcelain -- .)" ] || echo "ship: note, apps/venue has uncommitted changes; the tarball name will end in -dirty"
TARBALL=$(node deploy/pack.mjs | head -n 1)
deploy/remote-install.sh "$TARBALL"
curl -fsS --max-time 15 https://testnet.ceraunic.com/healthz && echo && echo "ship: done"
