#!/usr/bin/env python3
"""Detached A11 run under the gate and a 1,000 MB limit. No login item or schedule. Usage: dm_launch.py <tag> <arms>. Optional third arg ep33: runs the A10 rerun first if it hasn't run, and A12 after A11. Rerun resumes by block."""
import os, signal, sys
HERE = os.path.dirname(os.path.abspath(__file__)); tag, arms = sys.argv[1], sys.argv[2]; PID = f"{HERE}/results/dm_{tag}.pid"
if os.path.exists(PID):
    try: os.kill(int(open(PID).read()), 0); print("already running"); sys.exit()
    except (OSError, ValueError): pass
if os.fork(): os._exit(0)
os.setsid(); signal.signal(signal.SIGHUP, signal.SIG_IGN)
if os.fork(): os._exit(0)
os.chdir(HERE); fd = os.open(f"results/dm_{tag}.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0); open(PID, "w").write(str(os.getpid()))
P = "/opt/anaconda3/bin/python3"; os.environ["OMP_NUM_THREADS"] = "1"; g = "until ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh >/dev/null; do sleep 60; done"
pre = f'{g}; {P} rsswatch.py 1000 {P} mt_check.py && {P} rsswatch.py 1000 {P} mt_run.py ep33 E,P,EP && {P} mt_table.py ep33 > results/mt_ep33.txt && echo MT-TABLE-DONE; ' if len(sys.argv) > 3 and not os.path.exists(f"{HERE}/results/mt_ep33/all.json") else ""
s = f'{pre}{g}; {P} rsswatch.py 1000 {P} mt_check.py accounting && {P} rsswatch.py 1000 {P} dm_check.py && {P} rsswatch.py 1000 {P} dm_run.py {tag} {arms} && {P} dm_table.py {tag} > results/dm_{tag}.txt && echo DM-TABLE-DONE'
if len(sys.argv) > 3: s += f' && {P} rsswatch.py 1000 {P} pd_check.py {tag} && {P} rsswatch.py 1000 {P} pd_run.py {tag} {arms} && {P} pd_table.py {tag} > results/pd_{tag}.txt && echo PD-TABLE-DONE'  # A12, chained on the EP33 rerun only
os.execv("/bin/bash", ["/bin/bash", "-c", s])
