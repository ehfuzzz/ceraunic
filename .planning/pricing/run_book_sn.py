# Arm SN book: the arm S recipe from run_book.py unchanged (hazards, 1951 start, labels 1961-2026), reading ghcn_ncei. One process, one city at a time, atomic per-city files, skips what is done.
import sys, os, time
import numpy as np, pandas as pd, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import core
from core import *
from sn_common import gate, OUT as NC, OLD
def load_sn(cid):
    z = np.load(f"{NC}/{cid}.npz")
    t = {k: np.round(z[k].astype(np.float64), 1) for k in ("tmax", "tmin", "rain", "snow")}
    t["swing"] = np.r_[np.nan, np.round(np.abs(np.diff(t["tmax"])), 1)]
    t["start"] = dt.date(1951, 1, 1); t["n"] = len(t["tmax"]); return t
def same_as_old(cid):
    a, b = np.load(f"{OLD}/{cid}.npz"), np.load(f"{NC}/{cid}.npz")
    return all(np.array_equal(np.round(a[k].astype(np.float64), 1), np.round(b[k].astype(np.float64), 1), equal_nan=True) for k in ("tmax", "tmin", "rain", "snow"))
if __name__ == "__main__":
    arm = sys.argv[1]; assert arm in ("SN", "SN21") and (arm == "SN21") == (os.environ.get("PRICE_SHIFT") == "21")
    for c in CITIES:
        cid = c[0]; f = f"{ROOT}/book/{arm}_{cid}.parquet"
        if os.path.exists(f) or not os.path.exists(f"{NC}/{cid}.npz"): continue
        gate(); t0 = time.time(); t = load_sn(cid)
        df = run_city(cid, t, [], ["heat", "cold", "rain", "dry", "snow", "monsoon", "drought"], 1951, range(1961, 2027), t["n"])
        for k in df.select_dtypes("float64").columns: df[k] = df[k].astype("float32")
        tmp = f + ".tmp"; df.to_parquet(tmp); os.replace(tmp, f); print(arm, cid, len(df), int(time.time() - t0), "s", flush=True); del df, t
    print("BOOK-DONE", arm, flush=True)
