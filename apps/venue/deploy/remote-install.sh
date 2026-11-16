#!/usr/bin/env bash
# Run on the laptop: ships a packed release to the testnet's box and runs deploy/install.sh there through AWS
# Systems Manager (no SSH, no inbound port). Usage:
#   deploy/remote-install.sh <release tarball> [instance id] [region] [staging bucket]
# It stages the tarball as a short-lived S3 object, hands the box a 30-minute download link, runs the install,
# prints what the box said, and deletes the staged object. On the box it touches only /opt/ceraunic,
# /var/lib/ceraunic-testnet, the `ceraunic` user and its own systemd unit.
set -euo pipefail

TARBALL=${1:?usage: remote-install.sh <release tarball> [instance id] [region] [staging bucket]}
INSTANCE=${2:-i-0f508e144c5c06b09}   # the shared Tokyo box (recorder box); the testnet moved here 2026-11-12 11:48Z
REGION=${3:-ap-northeast-1}
BUCKET=${4:-hlmm-apne1-research}
KEY=scratch/ceraunic-testnet/$(basename "$TARBALL")

[ -f "$TARBALL" ] || { echo "no such file: $TARBALL" >&2; exit 1; }
SHA=$(shasum -a 256 "$TARBALL" | cut -d' ' -f1)
echo "release $(basename "$TARBALL") sha256 $SHA -> $INSTANCE ($REGION)"

aws s3api put-object --region "$REGION" --bucket "$BUCKET" --key "$KEY" --body "$TARBALL" \
  --tagging "project=ceraunic-testnet&Name=ceraunic-testnet-release" >/dev/null
trap 'aws s3api delete-object --region "$REGION" --bucket "$BUCKET" --key "$KEY" >/dev/null && echo "staged object deleted"' EXIT
URL=$(aws s3 presign --region "$REGION" "s3://$BUCKET/$KEY" --expires-in 1800)

PARAMS=$(mktemp)
python3 - "$URL" "$SHA" > "$PARAMS" <<'EOF'
import json, sys
url, sha = sys.argv[1], sys.argv[2]
print(json.dumps({"executionTimeout": ["600"], "commands": [
    "set -euo pipefail",
    "echo PRECHECK; if ss -ltnH | grep -q ':8796 ' && ! systemctl is-active -q ceraunic-testnet.service; then echo 'port 8796 is taken by something else'; exit 1; fi; echo 'port ok'",
    "mkdir -p /opt/ceraunic/tmp && cd /opt/ceraunic/tmp",
    f"curl -fsSL --proto '=https' '{url}' -o release.tar.gz",
    f"echo '{sha}  release.tar.gz' | sha256sum -c -",
    "tar -xzf release.tar.gz -O venue/deploy/install.sh > install.sh",
    f"bash install.sh /opt/ceraunic/tmp/release.tar.gz {sha}",
    "echo POSTCHECK; systemctl is-active ceraunic-testnet.service; systemctl show ceraunic-testnet.service -p MemoryCurrent -p MemoryMax -p User; free -m | sed -n 2p",
    "echo NEIGHBOURS; systemctl is-active cloudflared.service analogmcp-api.service || true; systemctl --failed --no-legend | wc -l",
]}))
EOF
CID=$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE" --document-name AWS-RunShellScript \
  --comment "ceraunic-testnet install" --parameters "file://$PARAMS" --query Command.CommandId --output text)
rm -f "$PARAMS"
echo "command $CID sent; waiting"
aws ssm wait command-executed --region "$REGION" --command-id "$CID" --instance-id "$INSTANCE" || true
aws ssm get-command-invocation --region "$REGION" --command-id "$CID" --instance-id "$INSTANCE" \
  --query '[Status,StandardOutputContent,StandardErrorContent]' --output text
