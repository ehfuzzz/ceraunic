#!/bin/bash
# wxprice-eread: A8 reads on arm E. Self-shutdown 60 min, terminates on shutdown. Reruns if e_read.py changes in S3; stops at ctl/STOP or the timer.
shutdown -h +60
export HOME=/root AWS_DEFAULT_REGION=us-east-2 OMP_NUM_THREADS=1
S3=s3://hlmm-use2-5325/autoresearch/wxprice/eread; W=$HOME/Desktop/weather-insurance; H=$W/.planning/pricing; R=$W/data/cache/wxprice; P=python3.11
log() { echo "$(date -u +%FT%TZ) $*" >> /root/box.log; aws s3 cp --quiet /root/box.log $S3/box.log; }
trap 'log BOX-EXIT; shutdown -h now' EXIT
log up; dnf install -y python3.11 python3.11-pip tar >/dev/null 2>&1; $P -m pip install --quiet numpy==1.26.4 pandas==2.2.2 scipy==1.13.1 pyarrow==14.0.2 2>&1 | tail -1
aws s3 cp --quiet $S3/input.tar /root/i.tar && tar xf /root/i.tar -C $HOME; mkdir -p $H/results; aws s3 sync --quiet s3://hlmm-use2-5325/autoresearch/wxprice/sn/book $R/book --exclude '*' --include 'SN_*'; log ready $(ls $R/book | wc -l) books; cd $H; last=
while true; do
  aws s3 cp --quiet $S3/e_read.py e_read.py; m=$(md5sum e_read.py | cut -c1-12)
  if [ "$m" != "$last" ]; then log run $m; $P e_read.py > results/e_read.txt 2>&1; aws s3 cp --quiet results/e_read.txt $S3/e_read.txt; aws s3 cp --quiet results/e_read.json $S3/e_read.json; last=$m; log done $m; fi
  aws s3 ls $S3/ctl/STOP >/dev/null 2>&1 && exit 0; sleep 20
done
