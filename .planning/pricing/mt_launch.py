#!/usr/bin/env python3
"""Detached run of mt_check + mt_run + mt_table under the gate and a memory limit. No login item or schedule. Usage: mt_launch.py <tag> <arms>. Refuses to run twice; rerun resumes block by block."""
import os, signal, sys
HERE = os.path.dirname(os.path.abspath(__file__)); tag, arms = sys.argv[1], sys.argv[2]; PID = f"{HERE}/results/mt_{tag}.pid"
if os.path.exists(PID):
    try: os.kill(int(open(PID).read()), 0); print("already running"); sys.exit()
    except (OSError, ValueError): pass
if os.fork(): os._exit(0)
os.setsid(); signal.signal(signal.SIGHUP, signal.SIG_IGN)
if os.fork(): os._exit(0)
os.chdir(HERE); fd = os.open(f"results/mt_{tag}.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0); open(PID, "w").write(str(os.getpid()))
P = "/opt/anaconda3/bin/python3"; os.environ["OMP_NUM_THREADS"] = "1"
s = f'until ~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh >/dev/null; do sleep 60; done; {P} rsswatch.py 1000 {P} mt_check.py && {P} rsswatch.py 1000 {P} mt_run.py {tag} {arms} && {P} mt_table.py {tag} > results/mt_{tag}.txt && echo MT-TABLE-DONE'
os.execv("/bin/bash", ["/bin/bash", "-c", s])
