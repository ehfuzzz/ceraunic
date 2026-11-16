#!/bin/bash
# usage: run_bookh.sh <engine> <tag>
cd /Users/ehfuzzz/Desktop/weather-insurance/.planning/pricing
ENGINE=$1; TAG=$2
ALL=$(ls /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/json | sed 's/.json//' | tr '\n' ' ')
i=0; for c in $ALL; do g=$((i % 5)); eval "G$g=\"\$G$g,$c\""; i=$((i+1)); done
for g in 0 1 2 3 4; do eval "L=\$G$g"; L=${L#,}; node bookh.mjs $ENGINE /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/json /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/bookh/${TAG}_P_$g.csv 2006 2025 $L > /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/bookh/${TAG}_P_$g.log 2>&1 & done
wait
D16=london,paris,madrid,tokyo,seoul,singapore,mumbai,delhi,dubai,lagos,saopaulo,mexicocity,sydney,toronto,newyork,miami
node bookh.mjs $ENGINE ~/Desktop/weather-insurance/apps/demo/data /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/bookh/${TAG}_D.csv 2021 2025 $D16 > /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/bookh/${TAG}_D.log 2>&1
echo BOOKH-ALL-DONE $TAG
