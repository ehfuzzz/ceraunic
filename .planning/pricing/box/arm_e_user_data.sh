#!/bin/bash
# wxprice-e: arm E's remaining steps, moved off the laptop only when its gate stalls. Same frozen code, same 1,400 MB limit, same N_JOBS. Self-shutdown 180 min, terminates on shutdown. Book and results checkpoint to S3 every 2 min; a relaunch resumes.
shutdown -h +180
export HOME=/root AWS_DEFAULT_REGION=us-east-2 OMP_NUM_THREADS=1
S3=s3://hlmm-use2-5325/autoresearch/wxprice/e; W=$HOME/Desktop/weather-insurance; H=$W/.planning/pricing; R=$W/data/cache/wxprice; P=python3.11; LIMIT=1400
sync_up() { aws s3 sync --quiet $R/book $S3/book --exclude '*' --include 'E_*' --include 'E21_*'; aws s3 sync --quiet $H/results $S3/results; }
log() { echo "$(date -u +%FT%TZ) $*" >> /root/box.log; aws s3 cp --quiet /root/box.log $S3/box.log; }
aws s3 cp --quiet $S3/box.log /root/box.log 2>/dev/null
trap 'log BOX-EXIT rc=$?; sync_up; aws s3 cp --quiet /root/box.log $S3/box.log; shutdown -h now' EXIT
log up $(curl -s -m 2 http://169.254.169.254/latest/meta-data/instance-id)
dnf install -y python3.11 python3.11-pip procps-ng tar gzip >/dev/null 2>&1
$P -m pip install --quiet numpy==1.26.4 pandas==2.2.2 scipy==1.13.1 pyarrow==14.0.2 2>&1 | tail -1
aws s3 cp --quiet $S3/input.tgz /root/input.tgz && tar xzf /root/input.tgz -C $HOME; mkdir -p $R/book $H/results ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03
printf '#!/bin/bash\nexit 0\n' > ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; chmod +x ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh
aws s3 sync --quiet $S3/book $R/book; aws s3 sync --quiet $S3/results $H/results; cd $H
# A kill can leave a half-written parquet, because run_book.py does not write atomically. Drop any unreadable one so it gets rebuilt.
$P -c "
import glob, os, pyarrow.parquet as pq
for f in glob.glob(os.path.expanduser('$R/book/E*.parquet')):
    try: pq.read_metadata(f)
    except Exception: os.remove(f); print('dropped', f)
" >> results/arm_e_book.log 2>&1
( while sleep 120; do sync_up; done ) & SY=$!
step() { n=$1; o=$2; shift 2; [ -f results/$n.ok ] && return 0; log "START $n"; $P rsswatch.py $LIMIT "$@" >> "$o" 2>&1; rc=$?; log "END $n rc=$rc $(grep PEAK-RSS "$o" | tail -1)"
  if [ $rc -eq 77 ]; then log "ARM-E-MEM-STOP $n: a process passed ${LIMIT} MB. Nothing raised; needs a decision."; kill $SY; exit 77; fi
  if [ $rc -ne 0 ]; then log "ARM-E-FAILED $n rc=$rc"; kill $SY; exit $rc; fi; touch results/$n.ok; sync_up; }
N_JOBS=2 step book-E results/arm_e_book.log $P run_book.py E
PRICE_SHIFT=21 N_JOBS=2 step book-E21 results/arm_e_book.log $P run_book.py E21
[ -f results/q1-E.ok ] || : > results/q1_E.txt; step q1-E results/q1_E.txt $P q1.py E
[ -f results/cmp-read.ok ] || : > results/cmp_E.txt; step cmp-read results/cmp_E.txt $P q_cmp.py
[ -f results/patch-E.ok ] || : > results/q_patch_E.txt; step patch-E results/q_patch_E.txt $P q_e21.py E E21
kill $SY; log ARM-E-DONE
