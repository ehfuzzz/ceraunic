#!/bin/bash
# wxprice-sn: re-score arm S on the NCEI copy. Self-shutdown 120 min, terminates on shutdown. Writes only under autoresearch/wxprice/sn. Resumable: finished steps come back from S3.
shutdown -h +120
export HOME=/root AWS_DEFAULT_REGION=us-east-2 OMP_NUM_THREADS=1
S3=s3://hlmm-use2-5325/autoresearch/wxprice/sn; W=$HOME/Desktop/weather-insurance; H=$W/.planning/pricing; R=$W/data/cache/wxprice; P=python3.11
log() { echo "$(date -u +%FT%TZ) $*" >> /root/box.log; aws s3 cp --quiet /root/box.log $S3/box.log; }
trap 'log BOX-EXIT rc=$?; aws s3 sync --quiet $H/results $S3/results; aws s3 cp --quiet /root/box.log $S3/box.log; shutdown -h now' EXIT
log up $(curl -s -m 2 http://169.254.169.254/latest/meta-data/instance-id)
dnf install -y python3.11 python3.11-pip procps-ng tar gzip >/dev/null 2>&1
$P -m pip install --quiet numpy==1.26.4 pandas==2.2.2 scipy==1.13.1 pyarrow==14.0.2 2>&1 | tail -1; log deps $($P -c "import numpy,pandas,scipy,pyarrow;print(numpy.__version__,pandas.__version__,scipy.__version__,pyarrow.__version__)")
aws s3 cp --quiet $S3/input.tgz /root/input.tgz && tar xzf /root/input.tgz -C $HOME; mkdir -p $R/book $H/results ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03
printf '#!/bin/bash\nexit 0\n' > ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh; chmod +x ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh
cp $H/results/q1_S.json $H/results/q1_S.laptop.json
aws s3 sync --quiet $S3/book $R/book; aws s3 sync --quiet $S3/results $H/results; cd $H
if [ ! -f results/books.ok ]; then
  ( N_JOBS=1 $P rsswatch.py 12000 $P run_book.py S >> results/box_book.log 2>&1 ) &
  ( PRICE_SHIFT=21 N_JOBS=1 $P rsswatch.py 12000 $P run_book.py S21 >> results/box_book.log 2>&1 ) &
  ( $P rsswatch.py 12000 $P run_book_sn.py SN >> results/box_book.log 2>&1 ) &
  ( PRICE_SHIFT=21 $P rsswatch.py 12000 $P run_book_sn.py SN21 >> results/box_book.log 2>&1 ) &
  wait; n=$(ls $R/book | grep -c parquet); log books files=$n; aws s3 sync --quiet $R/book $S3/book; [ "$n" -eq 232 ] && touch results/books.ok
fi
step() { n=$1; o=$2; shift 2; [ -f results/$n.ok ] && return; log START $n; : > "$o"; $P rsswatch.py 12000 "$@" >> "$o" 2>&1; rc=$?; log "END $n rc=$rc $(grep PEAK-RSS "$o" | tail -1)"; [ $rc -eq 0 ] && touch results/$n.ok; aws s3 sync --quiet results $S3/results; }
step q1-SN results/q1_SN.txt $P sn_wrap.py q1 SN
step patch-SN results/q_patch_SN.txt $P q_e21.py SN SN21
step compare results/sn_compare.txt $P sn_compare.py
step q3-SN results/q3_SN.txt $P sn_wrap.py q3 SN
PRICE_SHIFT=21 step q3-SN21 results/q3_SN21.txt $P sn_wrap.py q3 SN21
step q1-S results/q1_S.box.txt $P q1.py S
step check results/box_check.txt $P box_check.py
log WXPRICE-SN-DONE
