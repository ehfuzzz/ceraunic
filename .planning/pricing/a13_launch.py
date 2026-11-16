#!/opt/anaconda3/bin/python3
"""Detached start for the A13 pull or driver. No login item or schedule. Usage: a13_launch.py pull | driver (part 1) | driver2 (part 2). Safe to run again: a live process is left alone."""
import os, signal, sys
HERE = os.path.dirname(os.path.abspath(__file__)); what = sys.argv[1]; C = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a13"); os.makedirs(C, exist_ok=True); os.makedirs(f"{HERE}/results", exist_ok=True)
PID, LOG, CMD = {"pull": (f"{C}/pull.pid", f"{C}/pull.log", ["/opt/anaconda3/bin/python3", f"{HERE}/a13_pull.py", "run"]), "driver": (f"{HERE}/results/a13.pid", f"{HERE}/results/a13_driver.out", ["/bin/bash", f"{HERE}/a13_driver.sh"]), "driver2": (f"{HERE}/results/a13_part2.pid", f"{HERE}/results/a13_part2_driver.out", ["/bin/bash", f"{HERE}/a13_driver.sh"])}[what]
if what == "driver2": os.environ["A13_PART"] = "2"
elif what == "driver": os.environ["A13_PART"] = "1"
if os.path.exists(PID):
    try: os.kill(int(open(PID).read()), 0); print("already running", open(PID).read()); sys.exit()
    except (OSError, ValueError): pass
if os.fork(): os._exit(0)
os.setsid(); signal.signal(signal.SIGHUP, signal.SIG_IGN)
if os.fork(): os._exit(0)
os.chdir(HERE); fd = os.open(LOG, os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0); open(PID, "w").write(str(os.getpid())); os.environ["OMP_NUM_THREADS"] = "1"
os.execv(CMD[0], CMD)
