#!/bin/bash
# A14, unattended, under the laptop gate and the 1,400 MB memory guard, one heavy process at a time (same rules as a13_driver.sh).
# Steps: A14 features, pre checks, F4 fit, post checks, then (only if A14_SCORE=1) scorer and tables. Fail closed: a failed check stops the run; nothing is scored.
# A14_SCORE unset: stops after the checks and writes the "stopped before scoring" report (A14b-PROPOSED.md waits for the seat).
# A14_SCORE=1 with A14B_NBE_LIVE=1: scores the A14b rows; A14_SCORE=1 alone: scores A14 as written. Start with: /opt/anaconda3/bin/python3 a14_launch.py
# A14_FROM=score skips the steps before the scorer (their outputs on disk are the checked ones).
cd "$(dirname "$0")"
P=/opt/anaconda3/bin/python3; LAPGOV=~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; LIMIT=1400
R=results/a14; LOG=${A14_LOG:-results/a14.log}; mkdir -p $R ~/Desktop/weather-insurance/data/cache/wxprice/a14
export OMP_NUM_THREADS=1 A13_PART=2 A13_GUIDANCE=MAV,MEX,NBE A13B_NBE_RAIN_NO_SPREAD=1 A13D_DROP_IDENTICAL_REPEATS=1 A13_RES=$PWD/$R A14_LOG=$LOG
echo $$ > results/a14.pid; rm -f $R/A14-FINISHED
stamp() { echo "$(date -u +%FT%TZ) $*" >> $LOG; }
halt() { stamp "A14-STOPPED: $*"; $P a14_table.py stopped "$*" >> $LOG 2>&1; echo STOPPED > $R/A14-FINISHED; exit 1; }
gate() { local t0=$(date +%s); until $LAPGOV > /dev/null; do [ $(( $(date +%s) - t0 )) -gt 1800 ] && { stamp "A14-STALL gate blocked 30 min before $1"; return 1; }; stamp "lapgov wait before $1"; sleep 60; done; }
step() { n=$1; shift; gate "$n" || return 1; stamp "START $n"; $P rsswatch.py $LIMIT "$@" >> $LOG 2>&1; rc=$?; stamp "END $n rc=$rc $(grep PEAK-RSS $LOG | tail -1)"
  if [ $rc -eq 77 ]; then stamp "A14-MEM-STOP $n: a process passed ${LIMIT} MB. Nothing raised; needs a decision."; return 1; fi; [ $rc -eq 0 ]; }
stamp "driver up pid $$ (A14_SCORE=${A14_SCORE:-0} A14B_NBE_LIVE=${A14B_NBE_LIVE:-0} A14_FROM=${A14_FROM:-start})"
if [ "${A14_FROM:-start}" != score ]; then
  rm -f $R/score.json $R/cost.json $R/trials.json $R/control.json
  step feat $P a14_feat.py || halt "A14 feature build failed. Nothing fitted, nothing scored."
  step check-pre $P a14_check.py pre || halt "a check failed before the F4 fit (see the CHECK-FAIL line). Nothing fitted, nothing scored, nothing read."
  step fit $P a14_fit.py || halt "F4 fit failed. Nothing scored."
  step check-post $P a14_check.py post || halt "a check failed after the F4 fit (see the CHECK-FAIL line). Nothing scored, nothing read."
fi
if [ "${A14_SCORE:-0}" != 1 ]; then
  stamp "A14-CHECKS-DONE: every fail-closed check passed; stopped before scoring because A14b-PROPOSED.md waits for the seat."
  $P a14_table.py stopped "Every fail-closed check on real data passed (F4 fitted with the A14-NOTES fill reading), then the run stopped before scoring on purpose: A14b-PROPOSED.md needs the seat's decision first (1: rows sold after the National Blend archive ends on 2026-05-05; 2: the no-edge fake rehearsal failed for B4 against M3e at lead 7). Nothing was scored." >> $LOG 2>&1
  echo CHECKED > $R/A14-FINISHED; exit 0
fi
n=$(cat $R/SCORER-RUNS 2>/dev/null || echo 0); echo $((n + 1)) > $R/SCORER-RUNS
step score $P a14_score.py || halt "scorer failed after the checks passed. No table written."
step table $P a14_table.py || halt "table writer failed."
stamp "A14-DONE. Results in $R (REPORT-A14.md, TABLES-A14.md, summary.json). All numbers simulated."
echo DONE > $R/A14-FINISHED
