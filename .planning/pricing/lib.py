import sys, os, json
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
CM = {c[0]: dict(region=c[4], climate=c[5], lat=c[2]) for c in CITIES}
def load(arm, cols=None):
    """Lighter than a plain read: only asked-for columns that exist, small int types, one copy freed as it goes."""
    import pyarrow.parquet as pq
    ds = []
    for c in CITIES:
        f = f"{ROOT}/book/{arm}_{c[0]}.parquet"
        if not os.path.exists(f): continue
        use = None if cols is None else [x for x in cols if x in pq.read_schema(f).names]
        d = pd.read_parquet(f, columns=use)
        for k, t in (("ti", "int8"), ("month", "int8"), ("st", "int8"), ("label", "int32"), ("end_i", "int32")):
            if k in d: d[k] = d[k].astype(t)
        ds.append(d)
    d = pd.concat(ds, ignore_index=True, copy=False); del ds
    return d
RAINFAM = ["rain", "dry", "monsoon", "drought", "snow"]
def a1_filter(d):
    """A1: POWER source breaks. Rain family out from 2026-01-01, everything out from 2026-10-01."""
    e = pd.to_datetime("1981-01-01") + pd.to_timedelta(d.end_i, unit="D")
    return d[~(d.hazard.isin(RAINFAM) & (e >= "2026-01-01")) & (e < "2026-10-01")].copy()
def lr_boot(pay, prem, labels, cities=None, B=2000, seed=1, two_way=True):
    """pay, prem per row. Returns LR, year-block CI, one-sided p (LR>100 vs <100), and optional cities+years CI."""
    tab = pd.DataFrame(dict(pay=pay, prem=prem, label=labels))
    if cities is not None: tab["city"] = cities
    y = tab.groupby("label")[["pay", "prem"]].sum().values; rs = np.random.default_rng(seed)
    ix = rs.integers(0, len(y), (B, len(y))); s = y[ix].sum(1); lrb = s[:, 0] / s[:, 1]
    lr = y[:, 0].sum() / y[:, 1].sum(); res = dict(lr=float(lr), lo=float(np.quantile(lrb, .025)), hi=float(np.quantile(lrb, .975)), p_gt100=float((lrb <= 1).mean()), p_lt100=float((lrb >= 1).mean()), n=int(len(tab)), years=int(len(y)))
    if cities is not None and two_way:
        P = tab.pivot_table(index="city", columns="label", values="pay", aggfunc="sum").fillna(0).values; Q = tab.pivot_table(index="city", columns="label", values="prem", aggfunc="sum").fillna(0).values
        nc, ny = P.shape; b2 = np.zeros(B)
        for i in range(B):
            ci = rs.integers(0, nc, nc); yi = rs.integers(0, ny, ny); b2[i] = P[ci][:, yi].sum() / Q[ci][:, yi].sum()
        res["lo2"] = float(np.quantile(b2, .025)); res["hi2"] = float(np.quantile(b2, .975))
    return res
def gap_boot(x, labels, B=2000, seed=2):
    t = pd.DataFrame(dict(x=x, label=labels)).groupby("label").x.agg(["sum", "count"]).values; rs = np.random.default_rng(seed)
    ix = rs.integers(0, len(t), (B, len(t))); s = t[ix].sum(1); g = s[:, 0] / s[:, 1]
    return dict(mean=float(t[:, 0].sum() / t[:, 1].sum()), lo=float(np.quantile(g, .025)), hi=float(np.quantile(g, .975)))
def word(r): return "maker lost" if r["lo"] > 1 else ("maker made a margin" if r["hi"] < 1 else "can't tell")
def bh(ps, q=.05):
    ps = np.asarray(ps); o = np.argsort(ps); m = len(ps); ok = np.zeros(m, bool); k = -1
    for i, j in enumerate(o):
        if ps[j] <= q * (i + 1) / m: k = i
    if k >= 0: ok[o[:k + 1]] = True
    return ok
def fmt(x, d=1): return "n/a" if x is None or (isinstance(x, float) and not np.isfinite(x)) else f"{x:.{d}f}"
def lr_row(name, d, ask, extra=None, two=True):
    r = lr_boot(d.hit.values, ask, d.label.values, d.city.values if two else None, two_way=two)
    return dict(cell=name, contracts=len(d), hit=float(d.hit.mean()), chance=float(d.E0.mean()), ask=float(ask.mean()), **r, verdict=word(r), **(extra or {}))
def md(rows, cols, heads=None):
    heads = heads or cols; s = "| " + " | ".join(heads) + " |\n|" + "---|" * len(cols) + "\n"
    for r in rows: s += "| " + " | ".join(str(r.get(c, "")) for c in cols) + " |\n"
    return s
