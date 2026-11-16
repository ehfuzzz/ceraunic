import sys, os, datetime as dt, time, multiprocessing as mp
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import core
from core import *
OUT = f"{ROOT}/book"; os.makedirs(OUT, exist_ok=True)
HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"]
def job(a):
    arm, cid = a; f = f"{OUT}/{arm}_{cid}.parquet"
    if os.path.exists(f): return cid
    t0 = time.time()
    if arm in ("P", "P21"):
        t = load_power(cid); nb = [load_power(cid, c) for c in "nsew"]
        df = run_city(cid, t, nb, HP, 1981, range(1991, 2027), t["n"], freeze=(2015, dt.date(2025, 10, 31)))
    elif arm in ("D", "D21"):
        t = load_demo(cid); df = run_city(cid, t, [], HP + ["burst1h", "burst3h"], 2015, range(2020, 2026), t["n"])
    elif arm in ("E", "E21"):
        t = load_era5(cid); df = run_city(cid, t, [], HP + ["burst1h", "burst3h"], 2000, range(2010, 2027), t["n"])
    elif arm == "Dp":  # diagnostic: POWER seen exactly as arm D sees its table, same cities, years and short history
        full = load_power(cid); d0 = (dt.date(2015, 1, 1) - full["start"]).days; d1 = (dt.date(2025, 10, 31) - full["start"]).days + 1
        t = {k: (v[d0:d1] if isinstance(v, np.ndarray) else v) for k, v in full.items()}; t["start"] = dt.date(2015, 1, 1); t["n"] = d1 - d0
        df = run_city(cid, t, [], HP, 2015, range(2020, 2026), t["n"])
    elif arm in ("S", "S21"):
        t = load_ghcn(cid); df = run_city(cid, t, [], ["heat", "cold", "rain", "dry", "snow", "monsoon", "drought"], 1951, range(1961, 2027), t["n"])
    for c in df.select_dtypes("float64").columns: df[c] = df[c].astype("float32")
    df.to_parquet(f); print(arm, cid, len(df), int(time.time() - t0), "s", flush=True); return cid
if __name__ == "__main__":
    arm = sys.argv[1]; ids = sys.argv[2].split(",") if len(sys.argv) > 2 else [c[0] for c in CITIES]
    if arm in ("D", "Dp", "D21"): ids = [c for c in ids if c in DEMO16]
    if arm in ("E", "E21"): ids = [c for c in ids if os.path.exists(f"{ROOT}/era5/{c}_2000.npz")]
    if arm in ("S", "S21"): ids = [c for c in ids if os.path.exists(f"{ROOT}/ghcn/{c}.npz")]
    with mp.Pool(int(os.environ.get("N_JOBS", "5"))) as p:
        for _ in p.imap_unordered(job, [(arm, c) for c in ids]): pass
    print("BOOK-DONE", arm, flush=True)
