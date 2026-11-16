# Reads each station's csv.gz as a stream, one line at a time, keeps nothing raw. Station ids come from the old cache, so the stations do not change. One file per city, written atomically.
import datetime as dt, gzip, os, sys, time, urllib.request
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sn_common import *
D0 = dt.date(1951, 1, 1); N = (dt.date(2026, 10, 31) - D0).days + 1
URL = "https://www.ncei.noaa.gov/pub/data/ghcn/daily/by_station/{}.csv.gz"
def station(sid, want):
    out = {e: np.full(N, np.nan, dtype=np.float32) for e in want}
    for a in range(4):
        try:
            with urllib.request.urlopen(URL.format(sid), timeout=180) as r, gzip.open(r, "rt") as g:
                for line in g:
                    f = line.split(",")
                    if len(f) < 6 or f[2] not in out or f[5].strip(): continue
                    d = f[1].replace("-", "")
                    if not d.isdigit() or d < "19510101" or d > "20261031": continue
                    i = (dt.date(int(d[:4]), int(d[4:6]), int(d[6:8])) - D0).days
                    out[f[2]][i] = float(f[3])
            return out
        except Exception as e:
            print("retry", sid, repr(e)[:80], flush=True); time.sleep(15 * (a + 1)); out = {e_: np.full(N, np.nan, dtype=np.float32) for e_ in want}
    return None
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); only = sys.argv[1:] 
    cities = sorted(f[:-4] for f in os.listdir(OLD) if f.endswith(".npz"))
    for c in cities:
        f = f"{OUT}/{c}.npz"
        if os.path.exists(f) or (only and c not in only): continue
        gate(); z = np.load(f"{OLD}/{c}.npz"); st, sp = str(z["st"]), str(z["sp"]); cols = {}
        ok = True
        for sid, els in ((st, ["TMAX", "TMIN"]), (sp, ["PRCP", "SNOW"])):
            if not sid: continue
            r = station(sid, els)
            if r is None: ok = False; break
            cols.update(r)
        if not ok: print("FAIL", c, flush=True); continue
        nan = np.full(N, np.nan, dtype=np.float32); get = lambda e: cols.get(e, nan) * .1
        tmp = f"{OUT}/{c}.tmp.npz"; np.savez_compressed(tmp, start="19510101", tmax=get("TMAX"), tmin=get("TMIN"), rain=get("PRCP"), snow=get("SNOW"), st=st, sp=sp, dt=z["dt"], dp=z["dp"]); os.replace(tmp, f); print("ok", c, st, sp, flush=True)
    print("NCEI-PULL-DONE", flush=True)
