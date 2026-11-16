#!/bin/bash
cd /Users/ehfuzzz/Desktop/weather-insurance/.planning/pricing
ALL=$(ls /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/json | sed 's/.json//' | tr '\n' ' ')
i=0; for c in $ALL; do g=$((i % 5)); eval "G$g=\"\$G$g,$c\""; i=$((i+1)); done
for w in 0 0.25 0.5 1 1.5; do
  sed -e "s/__PDW__/$w/" proposal/engine.tmpl.js > proposal/engine_$w.js
  for g in 0 1 2 3 4; do eval "L=\$G$g"; L=${L#,}; NODE_NO_WARNINGS=1 node bookh.mjs proposal/engine_$w.js /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/json /Users/ehfuzzz/Desktop/weather-insurance/data/cache/wxprice/bookh/grid${w}_P_$g.csv 2006 2014 $L > /dev/null 2>&1 & done
  wait; echo done $w
done
echo GRID-DONE
