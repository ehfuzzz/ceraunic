#!/usr/bin/env python3
"""Run one command in its own process group; stop it if any process in the group nears the limit. Exit 77 = stopped for memory. Prints peak RSS."""
import os, signal, subprocess, sys, time
limit_mb = float(sys.argv[1]); cmd = sys.argv[2:]
p = subprocess.Popen(cmd, start_new_session=True); peak = 0.0; hit = False
while p.poll() is None:
    out = subprocess.run(["ps", "-A", "-o", "pgid=,rss="], capture_output=True, text=True).stdout
    rs = [int(l.split()[1]) / 1024 for l in out.splitlines() if l.split() and int(l.split()[0]) == p.pid]
    if rs: peak = max(peak, max(rs))
    if rs and max(rs) > limit_mb:
        hit = True; os.killpg(p.pid, signal.SIGTERM); time.sleep(3)
        try: os.killpg(p.pid, signal.SIGKILL)
        except OSError: pass
        break
    time.sleep(1)
p.wait(); print(f"PEAK-RSS-MB {peak:.0f} limit {limit_mb:.0f} rc {p.returncode}", flush=True); sys.exit(77 if hit else p.returncode)
