"""Fake-data checks F1, F2, F3, F5. Synthetic weather with known properties goes through the same run_city code as the real data."""
import sys, os, json, datetime as dt
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"]
def synth(seed, trend_per_decade=0.0, shared=None, lat=40.0, y0=1981, y1=2026):
    r = np.random.default_rng(seed); start = dt.date(y0, 1, 1); n = (dt.date(y1, 10, 31) - start).days + 1
    dates = [start + dt.timedelta(days=i) for i in range(n)]; doy = np.array([d.timetuple().tm_yday for d in dates]); yr = np.array([d.year + (d.timetuple().tm_yday - 1) / 365.25 for d in dates])
    season = 12 * np.cos(2 * np.pi * (doy - 200) / 365.25); e = np.zeros(n); w = r.normal(0, 3, n)
    for i in range(1, n): e[i] = .7 * e[i - 1] + w[i]
    year_eff = np.zeros(n)
    if shared is not None: year_eff = shared[np.array([d.year for d in dates]) - y0]
    tr = trend_per_decade * (yr - y0) / 10
    tmax = 18 + season + e + year_eff + tr; tmin = tmax - 8 - r.normal(0, 1, n)
    wet = r.random(n) < .3; rain = np.where(wet, r.gamma(.8, 9, n), 0.0); wind = r.gamma(6, 5, n)
    snow = np.where(tmax < 2, rain, 0.0)
    t = dict(tmax=np.round(tmax, 1), tmin=np.round(tmin, 1), rain=np.round(rain, 1), snow=np.round(snow, 1), wind=np.round(wind, 1)); t["gust"] = t["wind"]
    t["swing"] = np.r_[np.nan, np.round(np.abs(np.diff(t["tmax"])), 1)]; t["start"] = start; t["n"] = n
    return t
def ask(df): return quote(df.E0.values, df.n.values, 30, 10000, df.hazard.values)
def lr(df):
    a = ask(df); return float(df.hit.sum() / a.sum()), float(df.hit.mean()), float(df.E0.mean()), float(a.mean())
out = {}
# F1: iid years, 12 cities, no trend, no shared year effect
rows = [run_city(f"f{i}", synth(100 + i), [], HP, 1981, range(1991, 2027), synth(100 + i)["n"]) for i in range(12)]
F1 = pd.concat(rows); f = F1[(F1.ti == 0) & F1.hit.notna()]
out["F1"] = {"lr_hit_E0_ask": lr(f), "by_hazard": {h: [round(x, 4) for x in lr(g)] for h, g in f.groupby("hazard")}, "n": len(f)}
fy = f.groupby("label").apply(lambda g: g.hit.mean() - g.E0.mean()); out["F1"]["trend_slope_per_year"] = float(np.polyfit(fy.index, fy.values, 1)[0]); out["F1"]["gap"] = float(fy.mean()); out["F1"]["gap_se_years"] = float(fy.std() / np.sqrt(len(fy)))
# F2: +0.5 C per decade
rows = [run_city(f"t{i}", synth(100 + i, trend_per_decade=.5), [], HP, 1981, range(1991, 2027), synth(100 + i)["n"]) for i in range(12)]
F2 = pd.concat(rows); g2 = F2[(F2.ti == 0) & F2.hit.notna()]
res = {}
for h in ["heat", "cold"]:
    a = g2[g2.hazard == h]; b = f[f.hazard == h]
    res[h] = dict(hit_trend=float(a.hit.mean()), E0=float(a.E0.mean()), E2=float(a.E2.mean()), E5=float(a.E5.mean()), E6=float(a.E6.mean()), bias_E0=float((a.hit - a.E0).mean()), bias_E2=float((a.hit - a.E2).mean()), bias_E5=float((a.hit - a.E5).mean()), bias_E6=float((a.hit - a.E6).mean()), base_bias_E0=float((b.hit - b.E0).mean()))
out["F2"] = res
# F5: shared year effect; capital check on shared vs independent year draws
shared = np.random.default_rng(7).normal(0, 1.5, 60)
rows = [run_city(f"s{i}", synth(300 + i, shared=shared), [], ["heat", "cold"], 1981, range(1991, 2027), synth(300 + i)["n"]) for i in range(12)]
S5 = pd.concat(rows); s = S5[(S5.ti == 0) & S5.hit.notna()].copy(); s["pnl"] = ask(s) - s.hit
M = s.pivot_table(index="city", columns="label", values="pnl", aggfunc="sum").fillna(0).values; rng = np.random.default_rng(1)
def worst(indep, B=4000):
    ny = M.shape[1]; nc = M.shape[0]
    if indep: draws = np.stack([M[i, rng.integers(0, ny, B)] for i in range(nc)]).sum(0)
    else: draws = M[:, rng.integers(0, ny, B)].sum(0)
    return float(-np.quantile(draws, .01))
out["F5"] = dict(k1pct_shared=worst(False), k1pct_indep=worst(True))
# Shuffled years on planted trend: trend signal vanishes
tt = synth(100, trend_per_decade=1.0); rs = np.random.default_rng(3); years = np.arange(1981, 2027)
def shuffle_table(t, perm):
    out_ = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in t.items()}
    for y, y2 in zip(years, perm):
        if (y % 4 == 0) != (y2 % 4 == 0) or y == 2026 or y2 == 2026: continue
        a = (dt.date(y, 1, 1) - t["start"]).days; b = (dt.date(y2, 1, 1) - t["start"]).days; L = 366 if y % 4 == 0 else 365
        for k in ("tmax", "tmin", "rain", "snow", "wind", "gust", "swing"): out_[k][a:a + L] = t[k][b:b + L]
    return out_
perm = rs.permutation(years); ts = shuffle_table(tt, perm)
a = run_city("tt", tt, [], ["heat"], 1981, range(1991, 2026), tt["n"]); b = run_city("ts", ts, [], ["heat"], 1981, range(1991, 2026), ts["n"])
a0 = a[(a.ti == 0) & a.hit.notna()]; b0 = b[(b.ti == 0) & b.hit.notna()]
sl = lambda d: float(np.polyfit(*(lambda s: (s.index.values, s.values))(d.groupby("label").apply(lambda g: g.val.mean())), 1)[0] * 10)
out["F5_trend"] = dict(true_per_decade=1.0, real_value_trend=sl(a0), shuffled_value_trend=sl(b0), real_bias=float((a0.hit - a0.E0).mean()), shuffled_bias=float((b0.hit - b0.E0).mean()))
json.dump(out, open(f"{HERE}/results/fake.json", "w"), indent=1); print(json.dumps(out, indent=0)[:2500])
# F3: no look-ahead by mutation. Random contracts; everything on or after the sale date becomes wild.
rs = np.random.default_rng(11); bad = 0; tested = 0; cols = ["line", "E0", "n", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8"]; nbad_detail = []
cids = [c[0] for c in CITIES if os.path.exists(f"{ROOT}/power/{c[0]}_c.npz")]
for k in range(int(os.environ.get("F3N", "240"))):
    cid = cids[rs.integers(len(cids))]; hid = HP[rs.integers(len(HP))]; Y = int(rs.integers(1995, 2026)); st = int(rs.integers(24)); lead = int(rs.choice([7, 30, 90]))
    t = load_power(cid); nb = [load_power(cid, c) for c in "nsew"]; m, d = STARTS[st]
    base = run_city(cid, t, nb, [hid], 1981, [Y], t["n"], want={(hid, Y, st)})
    if base.empty: continue
    cut = ord_idx(t, Y, m, d) - lead
    def wild(tb):
        tb2 = {k_: (v.copy() if isinstance(v, np.ndarray) else v) for k_, v in tb.items()}
        for k_ in ("tmax", "tmin", "rain", "snow", "wind", "swing"): tb2[k_][cut:] = 999.0 if k_ != "rain" else 0.0
        tb2["gust"] = tb2["wind"]; return tb2
    mut = run_city(cid, wild(t), [wild(x) for x in nb], [hid], 1981, [Y], t["n"], want={(hid, Y, st)})
    chk = cols + (["z7", "z30"] if lead == 7 else (["z30"] if lead == 30 else []))
    tested += 1
    # rows that exist only because of the in-sample arm (line chosen with the outcome known) are not priced rows: keep rows with a walk-forward line
    bj = base[base.line.notna()].set_index("ti"); mj = mut[mut.line.notna()].set_index("ti") if "line" in mut else mut.iloc[0:0]
    if list(bj.index) != list(mj.index): bad += 1; nbad_detail.append((cid, hid, Y, st, lead, "rows")); continue
    for c in chk:
        if c in bj and not np.allclose(bj[c].values.astype(float), mj[c].values.astype(float), equal_nan=True, rtol=0, atol=1e-12):
            bad += 1; nbad_detail.append((cid, hid, Y, st, lead, c, bj[c].values[:2].tolist(), mj[c].values[:2].tolist())); break
out["F3"] = dict(tested=tested, bad=bad, detail=nbad_detail[:8])
json.dump(out, open(f"{HERE}/results/fake.json", "w"), indent=1); print("F3", out["F3"], flush=True); print("FAKE-DONE")
