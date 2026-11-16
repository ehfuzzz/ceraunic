# GHCN-Daily by-station CSV from NOAA's public bucket, no account. Nearest station within 100 km with long records.
# Temperature and precipitation can come from different stations. Raw CSV is parsed in memory and not kept.
import io, json, math, os, sys, time, urllib.request
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from cities import CITIES
ROOT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice")
def hav(a, b, c, d):
    r = math.pi / 180; x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(x))
inv = pd.read_fwf(f"{ROOT}/raw/ghcnd-inventory.txt", widths=[11, 9, 10, 5, 5, 5], names=["id", "lat", "lon", "el", "y0", "y1"])
inv = inv[inv.el.isin(["TMAX", "TMIN", "PRCP"])]
piv = inv.pivot_table(index=["id", "lat", "lon"], columns="el", values=["y0", "y1"], aggfunc="first")
piv.columns = [f"{a}_{b}" for a, b in piv.columns]; piv = piv.reset_index()
T0, T1 = 1985, 2025
ok_t = piv[(piv.y0_TMAX <= T0) & (piv.y1_TMAX >= T1) & (piv.y0_TMIN <= T0) & (piv.y1_TMIN >= T1)]
ok_p = piv[(piv.y0_PRCP <= T0) & (piv.y1_PRCP >= T1)]
def nearest(df, lat, lon, cap=100.0):
    best = None
    for r in df[(abs(df.lat - lat) < 2) & (abs(df.lon - lon) < 3)].itertuples():
        d = hav(lat, lon, r.lat, r.lon)
        if d <= cap and (best is None or d < best[0]): best = (d, r.id)
    return best
def fetch(sid):
    for a in range(4):
        try:
            with urllib.request.urlopen(f"https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/{sid}.csv", timeout=180) as r:
                df = pd.read_csv(io.BytesIO(r.read()), usecols=["DATE", "ELEMENT", "DATA_VALUE", "Q_FLAG"], dtype={"DATE": str, "Q_FLAG": str})
            df = df[df.ELEMENT.isin(["TMAX", "TMIN", "PRCP", "SNOW"]) & df.Q_FLAG.isna()]
            return df
        except Exception as e:
            print("retry", sid, repr(e)[:80], flush=True); time.sleep(15 * (a + 1))
    return None
idx = pd.date_range("1951-01-01", "2026-10-31", freq="D")
meta = {}
for cid, name, lat, lon, reg, clim in CITIES:
    out = f"{ROOT}/ghcn/{cid}.npz"
    if os.path.exists(out): continue
    nt, np_ = nearest(ok_t, lat, lon), nearest(ok_p, lat, lon)
    if nt is None and np_ is None: print("none", cid, flush=True); meta[cid] = None; continue
    cols = {}
    for tag, st, els in (("t", nt, ["TMAX", "TMIN"]), ("p", np_, ["PRCP", "SNOW"])):
        if st is None: continue
        df = fetch(st[1])
        if df is None: continue
        df = df[df.ELEMENT.isin(els)]
        wide = df.pivot_table(index="DATE", columns="ELEMENT", values="DATA_VALUE", aggfunc="first")
        wide.index = pd.to_datetime(wide.index, format="%Y-%m-%d", errors="coerce") if wide.index.astype(str).str.contains("-").any() else pd.to_datetime(wide.index, format="%Y%m%d")
        wide = wide.reindex(idx)
        for e in els:
            if e in wide: cols[e] = wide[e].to_numpy(dtype=np.float32)
    n = len(idx); nan = np.full(n, np.nan, dtype=np.float32)
    get = lambda e, sc: cols.get(e, nan) * sc
    np.savez_compressed(out, start="19510101", tmax=get("TMAX", .1), tmin=get("TMIN", .1), rain=get("PRCP", .1), snow=get("SNOW", .1), st=(nt[1] if nt else ""), sp=(np_[1] if np_ else ""), dt=(nt[0] if nt else -1), dp=(np_[0] if np_ else -1))
    print("ok", cid, nt, np_, int(np.isfinite(get('TMAX', 1)).sum()), int(np.isfinite(get('PRCP', 1)).sum()), flush=True)
    time.sleep(0.5)
print("GHCN-DONE", flush=True)
