#!/opt/anaconda3/bin/python3
"""Detached start for the A14 driver (as a13_launch.py). No login item or schedule. Safe to run again: a live driver is left alone.
Usage: a14_launch.py   (environment passes through: A14_SCORE, A14B_NBE_LIVE, A14_FROM)"""
import os, signal, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(f"{HERE}/results", exist_ok=True)
PID, LOG, CMD = f"{HERE}/results/a14.pid", f"{HERE}/results/a14_driver.out", ["/bin/bash", f"{HERE}/a14_driver.sh"]
if os.path.exists(PID):
    try: os.kill(int(open(PID).read()), 0); print("already running", open(PID).read()); sys.exit()
    except (OSError, ValueError): pass
if os.fork(): os._exit(0)
os.setsid(); signal.signal(signal.SIGHUP, signal.SIG_IGN)
if os.fork(): os._exit(0)
os.chdir(HERE); fd = os.open(LOG, os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0); open(PID, "w").write(str(os.getpid())); os.environ["OMP_NUM_THREADS"] = "1"
os.execv(CMD[0], CMD)
