#!/bin/bash
# A15, unattended, under the laptop gate and the 1,400 MB memory guard, one heavy process at a time (same rules as a14_driver.sh).
# Steps: a15_check pre, a15_fit (B6 fit, fresh and stale M4, B5, B7), a15_check post; then, only if A15_SCORE=1 and the fake rehearsal passed
# (results/a15_fake/NOEDGE-OK and PLANT-OK), the scorer once and the tables. Fail closed: a failed check stops the run; nothing is scored.
# A15_FROM=score skips the steps before the scorer (their outputs on disk are the checked ones). A15_RESCORE=1 allows a second real scorer run (A15: the scorer runs once).
cd "$(dirname "$0")"
P=/opt/anaconda3/bin/python3; LAPGOV=~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; LIMIT=1400
R=results/a15; LOG=${A15_LOG:-results/a15.log}; mkdir -p $R ~/Desktop/weather-insurance/data/cache/wxprice/a15
export OMP_NUM_THREADS=1 A13_PART=2 A13_GUIDANCE=MAV,MEX,NBE A13B_NBE_RAIN_NO_SPREAD=1 A13D_DROP_IDENTICAL_REPEATS=1 A14_F4_FILL=feature A13_RES=$PWD/$R A14_RES=$PWD/$R A15_RES=$PWD/$R A15_LOG=$LOG
unset A15_PLANT A14_PLANT A13_FAKE
echo $$ > results/a15.pid; rm -f $R/A15-FINISHED
stamp() { echo "$(date -u +%FT%TZ) $*" >> $LOG; }
halt() { stamp "A15-STOPPED: $*"; $P a15_table.py stopped "$*" >> $LOG 2>&1; echo STOPPED > $R/A15-FINISHED; exit 1; }
gate() { local t0=$(date +%s); until $LAPGOV > /dev/null; do [ $(( $(date +%s) - t0 )) -gt 1800 ] && { stamp "A15-STALL gate blocked 30 min before $1"; return 1; }; stamp "lapgov wait before $1"; sleep 60; done; }
step() { n=$1; shift; gate "$n" || return 1; stamp "START $n"; $P rsswatch.py $LIMIT "$@" >> $LOG 2>&1; rc=$?; stamp "END $n rc=$rc $(grep PEAK-RSS $LOG | tail -1)"
  if [ $rc -eq 77 ]; then stamp "A15-MEM-STOP $n: a process passed ${LIMIT} MB. Nothing raised; needs a decision."; return 1; fi; [ $rc -eq 0 ]; }
stamp "driver up pid $$ (A15_SCORE=${A15_SCORE:-0} A15_FROM=${A15_FROM:-start})"
n0=$(cat $R/SCORER-RUNS 2>/dev/null || echo 0)
if [ "$n0" -ge 1 ] && [ "${A15_RESCORE:-0}" != 1 ]; then stamp "A15-STOPPED: the scorer already ran $n0 time(s) on real data; a new driver run would overwrite its outputs. Nothing done (A15_RESCORE=1 only on the seat's written decision)."; echo STOPPED > $R/A15-FINISHED; exit 1; fi
if [ "${A15_FROM:-start}" != score ]; then
  rm -f $R/score.json $R/cost.json $R/trials.json $R/control.json
  step check-pre $P a15_check.py pre || halt "a check failed before the A15 fit (see the CHECK-FAIL line). Nothing fitted, nothing scored, nothing read."
  step fit $P a15_fit.py || halt "the A15 fit failed (a CHECK-FAIL line there is the parity or key check). Nothing scored."
  step check-post $P a15_check.py post || halt "a check failed after the A15 fit (see the CHECK-FAIL line). Nothing scored, nothing read."
fi
if [ "${A15_SCORE:-0}" != 1 ]; then
  stamp "A15-CHECKS-DONE: every fail-closed check passed; stopped before scoring because A15_SCORE is not 1."
  $P a15_table.py stopped "Every fail-closed check on real data passed, then the run stopped before scoring on purpose (A15_SCORE was not 1). Nothing was scored." >> $LOG 2>&1
  echo CHECKED > $R/A15-FINISHED; exit 0
fi
n=$(cat $R/SCORER-RUNS 2>/dev/null || echo 0)
# A second run is refused without touching the first run's report.
if [ "$n" -ge 1 ] && [ "${A15_RESCORE:-0}" != 1 ]; then stamp "A15-STOPPED: the scorer already ran $n time(s) on real data; A15 allows one run (A15_RESCORE=1 only on the seat's written decision). Report left as it was."; echo STOPPED > $R/A15-FINISHED; exit 1; fi
[ -f results/a15_fake/NOEDGE-OK ] && [ -f results/a15_fake/PLANT-OK ] || halt "the fake rehearsal has not passed (results/a15_fake/NOEDGE-OK and PLANT-OK missing). Run a15_fake.py all first. Nothing scored."
echo $((n + 1)) > $R/SCORER-RUNS
step score $P a15_score.py || halt "scorer failed after the checks passed. No table written."
step table $P a15_table.py || halt "table writer failed."
stamp "A15-DONE. Results in $R (REPORT-A15.md, TABLES-A15.md, summary.json). All numbers simulated."
echo DONE > $R/A15-FINISHED
