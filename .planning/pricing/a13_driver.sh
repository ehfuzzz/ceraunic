#!/bin/bash
# A13, unattended, under the laptop gate. A13_PART=1 (default): outcomes plus MEX, block X, buyers B0-B2 (A13b). A13_PART=2: block S and buyer B3 on the full pull (A13c).
# Waits for its data marker, then: parser, book, first checks, fit, second checks, scorer, tables and report draft.
# Fail closed: if any check fails, nothing is scored and nothing is read. Start with: /opt/anaconda3/bin/python3 a13_launch.py driver   (or driver2)
# Safe to start again after a kill or reboot. No login item or scheduled entry. Final log line is A13-DONE or A13-STOPPED; the FINISHED marker file holds the same word.
cd "$(dirname "$0")"
export A13_PART=${A13_PART:-1}
P=/opt/anaconda3/bin/python3; LAPGOV=~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; LIMIT=1400
if [ "$A13_PART" = 2 ]; then DLOG=results/a13_part2.log; DR=results/a13_part2; DPID=results/a13_part2.pid; REP=REPORT-A13-PART2.md; FIN=A13-PART2-FINISHED; WAITFOR=PULL-DONE
else DLOG=results/a13.log; DR=results/a13_current; DPID=results/a13.pid; REP=REPORT-A13.md; FIN=A13-PART1-FINISHED; WAITFOR=COMPLETE-MEX; fi
# A13_ROOT, A13_RES, A13_LOG, A13_PIDF are only set by the fake-data rehearsal. A real run sets none of them.
LOG=${A13_LOG:-$DLOG}; C=${A13_ROOT:-~/Desktop/weather-insurance/data/cache/wxprice/a13}; R=${A13_RES:-$DR}
if [ -n "$A13_ROOT" ]; then W=$C; else W=$C; [ "$A13_PART" = 2 ] && W=$C/part2; fi
mkdir -p $R $C $W; export OMP_NUM_THREADS=1 A13_LOG=$LOG; rm -f $R/$FIN
echo $$ > ${A13_PIDF:-$DPID}
stamp() { echo "$(date -u +%FT%TZ) $*" >> $LOG; }
halt() { stamp "A13-STOPPED part $A13_PART: $*"; echo STOPPED > $R/$FIN; exit 1; }
# Each heavy step waits on the gate for at most 30 minutes, then gives up and says so.
gate() { local t0=$(date +%s); until $LAPGOV > /dev/null; do [ $(( $(date +%s) - t0 )) -gt 1800 ] && { stamp "A13-STALL gate blocked 30 min before $1"; return 1; }; stamp "lapgov wait before $1"; sleep 60; done; }
step() { n=$1; shift; gate "$n" || return 1; stamp "START $n"; $P rsswatch.py $LIMIT "$@" >> $LOG 2>&1; rc=$?; stamp "END $n rc=$rc $(grep PEAK-RSS $LOG | tail -1)"
  if [ $rc -eq 77 ]; then stamp "A13-MEM-STOP $n: a process passed ${LIMIT} MB. Nothing raised; needs a decision."; return 1; fi; [ $rc -eq 0 ]; }
stamp "driver up pid $$ part $A13_PART, waiting for $C/$WAITFOR"
# 1. Wait for the data. If the pull died without finishing, start it again (it skips finished files), at most 5 times.
tries=0
while [ ! -f $C/$WAITFOR ] && [ ! -f $C/PULL-DONE ]; do
  [ -f $C/PULL-STOPPED ] && halt "the pull stopped before $WAITFOR: $(cat $C/PULL-STOPPED). Nothing scored, nothing read."
  if ! kill -0 "$(cat $C/pull.pid 2>/dev/null)" 2>/dev/null; then
    sleep 20; [ -f $C/$WAITFOR ] || [ -f $C/PULL-DONE ] || [ -f $C/PULL-STOPPED ] && continue
    tries=$((tries + 1)); [ $tries -gt 5 ] && halt "the pull died 5 times; see $C/pull.log. Nothing scored, nothing read."
    stamp "pull not running, starting it again (try $tries)"; $P a13_launch.py pull >> $LOG 2>&1
  fi
  sleep 60
done
# 2. Scope is fixed by the part, not by anything seen in a result.
if [ "$A13_PART" = 2 ]; then export A13_GUIDANCE=MAV,MEX,NBE A13B_NBE_RAIN_NO_SPREAD=1 A13D_DROP_IDENTICAL_REPEATS=1;  # A13d.md, frozen 2026-11-10: identical repeats dropped and counted
  NOTE="part 2: block S and buyer B3, full pull (A13c)"
else export A13_GUIDANCE=MEX; NOTE="part 1: outcomes 2009-2026 plus MEX, block X, buyers B0 B1 B2. P1 and P2 are read on B1 alone (A13b section 1)"; fi
stamp "scope $A13_GUIDANCE. $NOTE"
# 3. Tables and book, one station at a time inside each step. Old outputs are rebuilt so nothing from a development run is reused.
rm -rf $W/chance $W/fit; rm -f $R/score_*.json $R/skill_*.json $R/control.json $R/trials.json $R/summary.json $R/TABLES-A13.md $R/$REP
step parse $P a13_parse.py || halt "parser failed. Nothing scored, nothing read."
A13_FORCE=1 step book $P a13_book.py || halt "book failed. Nothing scored, nothing read."
# 4. Fail-closed checks before any fit.
step check-pre $P a13_check.py pre || halt "a check failed before the fit (see the CHECK-FAIL line above). Nothing fitted, nothing scored, nothing read."
# 5. Model F, then the checks that need it. Still nothing scored.
step fit $P a13_fit.py || halt "fit failed. Nothing scored, nothing read."
step check-post $P a13_check.py post || halt "a check failed after the fit (see the CHECK-FAIL line above). Nothing scored, nothing read. The cause must be written up first."
# 6. Only now: scores, tables, report draft.
step score $P a13_score.py || halt "scorer failed after the checks passed. No table written."
step table $P a13_table.py || halt "table writer failed. Scores are in $R but no table or report was written."
rm -f $R/REPORT-A13-PENDING.md
stamp "A13-DONE $NOTE. Results in $R ($REP, TABLES-A13.md). All numbers simulated."
echo DONE > $R/$FIN
