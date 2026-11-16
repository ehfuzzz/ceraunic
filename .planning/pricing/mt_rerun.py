#!/usr/bin/env python3
"""One command after EP33-DONE: python3 mt_rerun.py. Same frozen plan (A10) with the pinned arm added. Refuses until EP's 33 books and scoring exist. Detached, gate-limited, memory-limited. Result: results/mt_ep33/ and results/mt_ep33.txt. Reads EP's outputs only."""
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/book"); os.chdir(HERE); ok = f"{HERE}/results/ep/score-33.ok"
n = sum(f.startswith("EP_") for f in os.listdir(R)); t = sum(f.startswith("EP21_") for f in os.listdir(R))
if not os.path.exists(ok) or n < 33 or t < 33: print(f"NOT READY: EP books {n}, EP21 books {t}, scoring done {os.path.exists(ok)}. Wait for EP33-DONE."); sys.exit(2)
subprocess.check_call(["/opt/anaconda3/bin/python3", "mt_launch.py", "ep33", "E,P,EP"]); print("launched; watch results/mt_ep33.log for MT-DONE")
