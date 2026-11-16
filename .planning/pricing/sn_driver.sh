#!/bin/bash
# Arm SN, unattended and resumable: relaunch with sn_launch.py after any kill; finished files are skipped.
cd "$(dirname "$0")"
P=/opt/anaconda3/bin/python3; LOG=results/arm_sn.log; LAPGOV=~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; LIMIT=1400
stamp() { echo "$(date -u +%FT%TZ) $*" >> $LOG; }
gate() { while ! $LAPGOV || pgrep -f "run_book.py E|q1.py E|q_cmp.py|q_e21.py E" > /dev/null; do stamp "wait before $1"; sleep 60; done; }
step() { n=$1; o=$2; shift 2; gate "$n"; stamp "START $n"; $P rsswatch.py $LIMIT "$@" >> "$o" 2>&1; rc=$?; stamp "END $n rc=$rc $(grep PEAK-RSS "$o" | tail -1)"
  if [ $rc -eq 77 ]; then stamp "ARM-SN-MEM-STOP $n"; exit 77; fi; if [ $rc -ne 0 ]; then stamp "ARM-SN-FAILED $n rc=$rc"; exit $rc; fi; }
stamp "driver up pid $$"; export OMP_NUM_THREADS=1
step pull results/arm_sn_pull.log $P pull_ghcn_ncei.py
step gain results/ghcn_gain.txt $P sn_gain.py
step book-SN results/arm_sn_book.log $P run_book_sn.py SN
PRICE_SHIFT=21 step book-SN21 results/arm_sn_book.log $P run_book_sn.py SN21
if [ -f sn_score.sh ]; then source ./sn_score.sh; fi
stamp ARM-SN-DONE
