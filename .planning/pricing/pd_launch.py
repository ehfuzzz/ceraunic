#!/usr/bin/env python3
"""Detached A12 run under the gate and a 1,000 MB limit. No login item or schedule. Usage: pd_launch.py <tag> <arms>. Rerun resumes by block."""
import os, signal, sys
HERE = os.path.dirname(os.path.abspath(__file__)); tag, arms = sys.argv[1], sys.argv[2]; PID = f"{HERE}/results/pd_{tag}.pid"
if os.path.exists(PID):
    try: os.kill(int(open(PID).read()), 0); print("already running"); sys.exit()
    except (OSError, ValueError): pass
if os.fork(): os._exit(0)
os.setsid(); signal.signal(signal.SIGHUP, signal.SIG_IGN)
if os.fork(): os._exit(0)
os.chdir(HERE); fd = os.open(f"results/pd_{tag}.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0); open(PID, "w").write(str(os.getpid()))
P = "/opt/anaconda3/bin/python3"; os.environ["OMP_NUM_THREADS"] = "1"; g = "until ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh >/dev/null; do sleep 60; done"
s = f'{g}; {P} rsswatch.py 1000 {P} pd_check.py {tag} && {P} rsswatch.py 1000 {P} pd_run.py {tag} {arms} && {P} pd_table.py {tag} > results/pd_{tag}.txt && echo PD-TABLE-DONE'
os.execv("/bin/bash", ["/bin/bash", "-c", s])
