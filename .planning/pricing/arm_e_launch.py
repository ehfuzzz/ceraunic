#!/usr/bin/env python3
"""Detach the driver fully (double fork, new session, parent = launchd) so an app restart can't take it down. Refuses to start twice."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); PID = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/era5/driver.pid")
if os.path.exists(PID):
    try: os.kill(int(open(PID).read()), 0); print("already running", open(PID).read()); sys.exit(0)
    except (ProcessLookupError, ValueError): pass
if os.fork(): os._exit(0)
os.setsid(); signal = __import__("signal"); signal.signal(signal.SIGHUP, signal.SIG_IGN)
if os.fork(): os._exit(0)
fd = os.open(f"{HERE}/results/arm_e_driver.out", os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0)
open(PID, "w").write(str(os.getpid())); os.execv("/bin/bash", ["/bin/bash", f"{HERE}/arm_e_driver.sh"])
