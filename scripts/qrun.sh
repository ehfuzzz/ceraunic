#!/bin/bash
# qrun.sh <name> <model: opus|sonnet> <effort: low|medium|high> <cwd> <brief-file>
# Headless Claude Code worker on the CLI login (Qasim Omer's account), detached, log in $S/q/<name>.log, marker QRUN-DONE.
set -u
N=$1; M=$2; E=$3; C=$4; B=$5
S=${QRUN_SCRATCH:-/private/tmp/claude-501/-Users-ehfuzzz-Desktop/3d1b2c1a-109a-4e15-ac7d-cc9a751b3b52/scratchpad}
mkdir -p $S/q
# Preflight (owner rule 2026-09-30): the CLI login must be PLAN usage (claude.ai / firstParty), never API billing.
AUTH=$(env -u ANTHROPIC_API_KEY -u CLAUDE_CODE_OAUTH_TOKEN ~/.local/bin/claude auth status 2>/dev/null)
echo "$AUTH" | grep -q '"authMethod": "claude.ai"' && echo "$AUTH" | grep -q '"apiProvider": "firstParty"' || { echo "qrun: CLI login is not plan usage (claude.ai/firstParty); refusing to dispatch" >&2; exit 2; }
case $M in opus) MODEL=claude-opus-5-5;; sonnet) MODEL=sonnet;; *) MODEL=$M;; esac
cd "$C" || exit 1
nohup env -u CLAUDE_CODE_OAUTH_TOKEN -u ANTHROPIC_API_KEY claude -p "$(cat "$B")" --model "$MODEL" --effort "$E" \
  --dangerously-skip-permissions --no-session-persistence --output-format text \
  --append-system-prompt "You are a headless worker. Never commit. Never print secrets. Bash is zsh. Reply tersely at the end with: files changed, test counts, verdicts, anything unbooked." \
  < /dev/null > "$S/q/$N.log" 2>&1 &
echo "$! $N" >> $S/q/pids.txt
( P=$!; while kill -0 $P 2>/dev/null; do sleep 15; done; echo "QRUN-DONE $(date -u +%T)Z rc=$?" >> "$S/q/$N.log" ) > /dev/null 2>&1 &
echo "qrun $N pid $! -> $S/q/$N.log"
