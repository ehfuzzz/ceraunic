#!/bin/bash
# Arm EP, unattended, under the laptop gate. Pull waits for the 11-05 reset, then 33 paired cities, scores them, pulls the other 31, scores all. Relaunch with ep_launch.py after any kill or reboot: finished cities and steps are skipped. No login item or scheduled entry.
cd "$(dirname "$0")"
P=/opt/anaconda3/bin/python3; LOG=results/arm_ep.log; LAPGOV=~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; LIMIT=1400; D=results/ep; mkdir -p $D; export OMP_NUM_THREADS=1 AWS_PROFILE=cc-agents AWS_DEFAULT_REGION=us-east-2
stamp() { echo "$(date -u +%FT%TZ) $*" >> $LOG; }
# Scoring waits on the gate for at most 30 minutes, then gets skipped so a stuck gate can't waste the day's units. The pull has its own gate inside.
gate() { local t0=$(date +%s); until $LAPGOV > /dev/null; do [ $(( $(date +%s) - t0 )) -gt 1800 ] && { stamp "EP-SCORE-STALL gate blocked 30 min before $1"; return 1; }; stamp "lapgov wait before $1"; sleep 60; done; }
step() { n=$1; o=$2; shift 2; [ -f $D/$n.ok ] && return 0; gate "$n" || return 1; stamp "START $n"; $P rsswatch.py $LIMIT "$@" >> "$o" 2>&1; rc=$?; stamp "END $n rc=$rc $(grep PEAK-RSS "$o" | tail -1)"
  if [ $rc -eq 77 ]; then stamp "EP-MEM-STOP $n: a process passed ${LIMIT} MB. Nothing raised; needs a decision."; return 1; fi; if [ $rc -ne 0 ]; then stamp "EP-STEP-FAILED $n rc=$rc"; return 1; fi; touch $D/$n.ok; }
score() { t=$1; [ -f $D/score-$t.ok ] && return 0
  N_JOBS=1 step book-$t $D/book.log $P run_book_ep.py EP || return 1
  PRICE_SHIFT=21 step book21-$t $D/book.log $P run_book_ep.py EP21 || return 1
  [ -f $D/sn.ok ] || { aws s3 sync --quiet s3://hlmm-use2-5325/autoresearch/wxprice/sn/book ~/Desktop/weather-insurance/data/cache/wxprice/book --exclude '*' --include 'SN_*' && touch $D/sn.ok; }
  step q1-$t $D/q1_EP_$t.txt $P q1.py EP || return 1; cp results/q1_EP.json $D/q1_EP_$t.json
  step patch-$t $D/q_patch_EP_$t.txt $P q_e21.py EP EP21 || return 1; cp results/q_patch_EP.json $D/q_patch_EP_$t.json
  step read-$t $D/ep_read_$t.txt $P ep_read.py $t || return 1; touch $D/score-$t.ok; stamp "EP-SCORED $t"; }
stamp "driver up pid $$"
until $P pull_era5p.py 33 >> $D/pull.log 2>&1; do stamp "pull 33 not complete, retry in 5 min"; sleep 300; done; stamp "EP-PULL33-DONE"
score 33 && stamp EP33-DONE
until $P pull_era5p.py 64 >> $D/pull.log 2>&1; do stamp "pull 64 not complete, retry in 5 min"; sleep 300; done; stamp "EP-PULL64-DONE"
score 33; score 64 && stamp EP-DONE || stamp EP-PULL-DONE-SCORE-PENDING
