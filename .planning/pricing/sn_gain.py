# Station-days each city gains after 2025-02, overlap check against the old cache, and a break check against POWER. Daily data only, no prices.
import datetime as dt, json, os, sys
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sn_common import *
from core import load_power, CITIES
D0 = dt.date(1951, 1, 1); cut = (dt.date(2025, 3, 1) - D0).days; rows = []; gap = {"tmax": {}, "rain": {}}
for cid in sorted(f[:-4] for f in os.listdir(OUT) if f.endswith(".npz") and ".tmp" not in f):
    a, b = np.load(f"{OLD}/{cid}.npz"), np.load(f"{OUT}/{cid}.npz"); r = dict(city=cid, st=str(b["st"]), sp=str(b["sp"]))
    for k in ("tmax", "tmin", "rain", "snow"):
        o, n = a[k].astype(float), b[k].astype(float); fo, fn = np.isfinite(o), np.isfinite(n)
        r[k + "_old"] = int(fo[cut:].sum()); r[k + "_new"] = int(fn[cut:].sum()); r[k + "_gain"] = r[k + "_new"] - r[k + "_old"]
        r[k + "_last_old"] = str(D0 + dt.timedelta(days=int(np.where(fo)[0][-1]))) if fo.any() else ""; r[k + "_last_new"] = str(D0 + dt.timedelta(days=int(np.where(fn)[0][-1]))) if fn.any() else ""
        both = fo[:cut] & fn[:cut]; r[k + "_overlap"] = int(both.sum()); r[k + "_overlap_diff"] = int((np.abs(o[:cut][both] - n[:cut][both]) > .051).sum()); r[k + "_lost"] = int((fo[:cut] & ~fn[:cut]).sum()); r[k + "_added_before"] = int((~fo[:cut] & fn[:cut]).sum())
    rows.append(r)
    p = load_power(cid); off = (p["start"] - D0).days; yrs = np.array([(p["start"] + dt.timedelta(days=i)).year for i in range(p["n"])])
    for k in gap:
        s = np.round(b[k].astype(float)[off:off + p["n"]], 1); ok = np.isfinite(s) & np.isfinite(p[k])
        for y in range(2021, 2027):
            m = ok & (yrs == y)
            if m.sum() > 150: gap[k].setdefault(y, []).append(float(np.mean(p[k][m] - s[m])))
T = pd.DataFrame(rows); T.to_csv(f"{os.path.dirname(os.path.abspath(__file__))}/results/ghcn_gain.tsv", sep="\t", index=False)
sm = dict(cities=len(T), **{f"{k}_gain_total": int(T[k + "_gain"].sum()) for k in ("tmax", "tmin", "rain", "snow")}, **{f"{k}_cities_no_gain": int((T[k + "_gain"] == 0).sum()) for k in ("tmax", "rain")}, **{f"{k}_overlap_days": int(T[k + "_overlap"].sum()) for k in ("tmax", "rain")}, **{f"{k}_overlap_changed": int(T[k + "_overlap_diff"].sum()) for k in ("tmax", "rain")}, **{f"{k}_lost_before_cut": int(T[k + "_lost"].sum()) for k in ("tmax", "rain")}, **{f"{k}_added_before_cut": int(T[k + "_added_before"].sum()) for k in ("tmax", "rain")}, max_old_last=T.tmax_last_old.max(), max_new_last=T.tmax_last_new.max(), new_last_before_2026=int((T.tmax_last_new.replace("", "0") < "2026").sum()), rain_new_last_before_2026=int((T.rain_last_new.replace("", "0") < "2026").sum()), power_minus_station_median={k: {y: round(float(np.median(v)), 3) for y, v in sorted(q.items())} for k, q in gap.items()}, power_minus_station_cities={k: {y: len(v) for y, v in sorted(q.items())} for k, q in gap.items()})
json.dump(sm, open(f"{os.path.dirname(os.path.abspath(__file__))}/results/ghcn_gain_summary.json", "w"), indent=1); print(json.dumps(sm)); print(T[["city", "tmax_old", "tmax_new", "rain_old", "rain_new", "tmax_last_old", "tmax_last_new", "rain_last_new"]].to_string())
