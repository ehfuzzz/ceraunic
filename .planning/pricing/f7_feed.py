# F7: compare POWER, demo ERA5-based tables, and GHCN stations on overlapping days. Only daily data, no prices or contracts.
import sys, os, json, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
rows = []; yr = {}
for c in CITIES:
    cid = c[0]
    if cid not in DEMO16: continue
    p = load_power(cid); d = load_demo(cid); off = (d["start"] - p["start"]).days; n = d["n"]
    row = dict(city=cid)
    for f in ("tmax", "tmin", "rain", "wind"):
        a = p[f][off:off + n]; b = d[f]; ok = np.isfinite(a) & np.isfinite(b)
        row[f + "_corr"] = float(np.corrcoef(a[ok], b[ok])[0, 1]); row[f + "_gap"] = float(np.mean(a[ok] - b[ok]))
        years = np.array([(d["start"] + dt.timedelta(days=i)).year for i in range(n)])
        for y in range(2015, 2026):
            m = ok & (years == y); yr.setdefault(f, {}).setdefault(y, []).append(float(np.mean(a[m] - b[m])))
    # agreement at each source's own 90th pct (daily heat day and heavy rain day)
    for f in ("tmax", "rain"):
        a = p[f][off:off + n]; b = d[f]; ok = np.isfinite(a) & np.isfinite(b)
        qa, qb = np.quantile(a[ok], .9), np.quantile(b[ok], .9); A_, B_ = a[ok] >= qa, b[ok] >= qb
        row[f + "_agree90"] = float((A_ & B_).sum() / max(1, B_.sum()))
    rows.append(row)
df = pd.DataFrame(rows); out = dict(power_vs_demo_mean=df.drop(columns="city").mean().round(3).to_dict(), by_city=rows, yearly_gap={f: {y: round(float(np.mean(v)), 3) for y, v in q.items()} for f, q in yr.items()})
# POWER vs GHCN by era, cities where station exists: tmax and rain
gy = {}; sta = []
for c in CITIES:
    cid = c[0]; fg = f"{ROOT}/ghcn/{cid}.npz"
    if not os.path.exists(fg): continue
    g = load_ghcn(cid); p = load_power(cid); off = (p["start"] - g["start"]).days; n = p["n"]
    dates = [p["start"] + dt.timedelta(days=i) for i in range(n)]; years = np.array([x.year for x in dates])
    z = np.load(fg); r = dict(city=cid, st=str(z["st"]), sp=str(z["sp"]), dt=round(float(z["dt"]), 1), dp=round(float(z["dp"]), 1))
    for f in ("tmax", "rain"):
        a = p[f]; b = g[f][off:off + n]; ok = np.isfinite(a) & np.isfinite(b); r[f + "_days"] = int(ok.sum())
        if ok.sum() > 3000:
            r[f + "_corr"] = float(np.corrcoef(a[ok], b[ok])[0, 1]); r[f + "_gap"] = float(np.mean(a[ok] - b[ok]))
            for y in range(1981, 2027):
                m = ok & (years == y)
                if m.sum() > 200: gy.setdefault(f, {}).setdefault(y, []).append(float(np.mean(a[m] - b[m])))
    sta.append(r)
sd = pd.DataFrame(sta); out["power_vs_ghcn"] = sd.drop(columns=["city", "st", "sp"]).mean().round(3).to_dict(); out["stations"] = sta
out["ghcn_yearly_gap"] = {f: {y: round(float(np.median(v)), 3) for y, v in sorted(q.items())} for f, q in gy.items()}
# Demo tables: is there a break? Warm-season mean tmax/rain vs POWER by year above; annual gust level by year in the demo tables
gl = {}
for cid in DEMO16:
    d = load_demo(cid); yrs = np.array([(d["start"] + dt.timedelta(days=i)).year for i in range(d["n"])])
    for f in ("gust", "r1h", "wind", "rain"):
        for y in range(2015, 2025):
            gl.setdefault(f, {}).setdefault(y, []).append(float(np.nanmean(d[f][yrs == y])))
out["demo_annual_level"] = {f: {y: round(float(np.mean(v)), 3) for y, v in q.items()} for f, q in gl.items()}
json.dump(out, open(f"{HERE}/results/f7.json", "w"), indent=1, default=float)
print(json.dumps(out["power_vs_demo_mean"])); print(json.dumps(out["yearly_gap"])); print(json.dumps(out["power_vs_ghcn"])); print(json.dumps(out["ghcn_yearly_gap"])[:1400]); print(json.dumps(out["demo_annual_level"]))
