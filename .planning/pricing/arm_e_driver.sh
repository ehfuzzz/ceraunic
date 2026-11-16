#!/bin/bash
# Arm E, unattended. Waits for 2026-11-04 00:01Z, gates each heavy step on lapgov, stops any process near 1.5 GB and says so. Safe to relaunch: finished files are skipped.
cd "$(dirname "$0")"
P=/opt/anaconda3/bin/python3; LOG=results/arm_e.log; LAPGOV=~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; LIMIT=1400; START=1793750460
stamp() { echo "$(date -u +%FT%TZ) $*" >> $LOG; }
gate() { [ -n "$NOGATE" ] && return; until $LAPGOV; do stamp "lapgov wait before $1"; sleep 60; done; }
step() { # name, output file, command...
  n=$1; o=$2; shift 2; gate "$n"; stamp "START $n"; $P rsswatch.py $LIMIT "$@" >> "$o" 2>&1; rc=$?; stamp "END $n rc=$rc $(grep PEAK-RSS "$o" | tail -1)"
  if [ $rc -eq 77 ]; then stamp "ARM-E-MEM-STOP $n: a process passed ${LIMIT} MB. Nothing raised; needs a decision."; exit 77; fi
  if [ $rc -ne 0 ]; then stamp "ARM-E-FAILED $n rc=$rc"; exit $rc; fi
}
stamp "driver up pid $$, waiting for start epoch $START"
while [ "$(date +%s)" -lt $START ]; do sleep 30; done
NOGATE=1 step pull ~/Desktop/weather-insurance/data/cache/wxprice/era5/pull.log $P -I pull_era5.py
export OMP_NUM_THREADS=1
N_JOBS=2 step book-E results/arm_e_book.log $P run_book.py E
PRICE_SHIFT=21 N_JOBS=2 step book-E21 results/arm_e_book.log $P run_book.py E21
: > results/q1_E.txt; step q1-E results/q1_E.txt $P q1.py E
: > results/cmp_E.txt; step cmp-read results/cmp_E.txt $P q_cmp.py
: > results/q_patch_E.txt; step patch-E results/q_patch_E.txt $P q_e21.py E E21
stamp ARM-E-DONE
