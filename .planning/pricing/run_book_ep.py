# Arm EP book: arm E's run_city call unchanged, reading era5p. One process, atomic per city, skips what is done. Arms EP and EP21 (PRICE_SHIFT=21); EPT is the parity test arm.
import sys, os, time
import numpy as np, pandas as pd, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import core
from core import *
ED = os.environ.get("EP_DIR", f"{ROOT}/era5p"); HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"]
def load_ep(cid):
    z = np.load(f"{ED}/{cid}_2000.npz"); t = {k: np.round(np.asarray(z[k], dtype=np.float64), 1) for k in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h")}
    t["swing"] = np.r_[np.nan, np.round(np.abs(np.diff(t["tmax"])), 1)]; t["start"] = dt.date(2000, 1, 1); t["n"] = len(t["tmax"]); assert str(z["start"]) == "2000-01-01" and t["n"] == 9795, cid; return t
if __name__ == "__main__":
    arm = sys.argv[1]; assert arm in ("EP", "EP21", "EPT") and (arm == "EP21") == (os.environ.get("PRICE_SHIFT") == "21")
    for c in CITIES:
        cid = c[0]; f = f"{ROOT}/book/{arm}_{cid}.parquet"
        if os.path.exists(f) or not os.path.exists(f"{ED}/{cid}_2000.npz"): continue
        t0 = time.time(); t = load_ep(cid); df = run_city(cid, t, [], HP + ["burst1h", "burst3h"], 2000, range(2010, 2027), t["n"])
        for k in df.select_dtypes("float64").columns: df[k] = df[k].astype("float32")
        tmp = f + ".tmp"; df.to_parquet(tmp); os.replace(tmp, f); print(arm, cid, len(df), int(time.time() - t0), "s", flush=True); del df, t
    print("BOOK-DONE", arm, flush=True)
