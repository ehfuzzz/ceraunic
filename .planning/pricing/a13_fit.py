#!/opt/anaconda3/bin/python3
"""A13 model F, walk-forward. This is the only code that fits anything, and the driver runs it only after the first checks pass.
One model per guidance x hazard x window length x label year. Usage: a13_fit.py. Writes chance/{g}_{hazard}_{w}.parquet and fit/models.json."""
import json, os, sys
import numpy as np, pandas as pd
from a13_lib import *
KEYS = ["station", "hazard", "w", "start"]
def guidance_present():
    out = []
    for g in scope():
        if any(os.path.exists(f"{WORK}/tab/{st}_{g}.npz") for st in STATIONS): out.append(g)
    return out
def load_rows(g, h, w, stations=None):
    """Contracts x leads for one guidance, hazard and window length, with that guidance's feature columns."""
    ds = []; roles = ROLES[g]
    for st in (stations or STATIONS):
        fb, ff = f"{WORK}/book/{st}.parquet", f"{WORK}/feat/{st}.parquet"
        if not os.path.exists(fb): continue
        import pyarrow.parquet as pq
        cols = [c for c in pq.read_schema(ff).names if c.startswith(g + "_")]
        if not cols: continue
        c = pd.read_parquet(fb, filters=[("hazard", "==", h), ("w", "==", w)]); f = pd.read_parquet(ff, columns=KEYS + ["lead"] + cols, filters=[("hazard", "==", h), ("w", "==", w)])
        f = f[f.lead.isin(GRID[g]["leads"]) & (f[f"{g}_{FIT_ROLE[g]}_run"] >= 0)]
        if len(f): ds.append(c.merge(f, on=KEYS))
    if not ds: return None
    d = pd.concat(ds, ignore_index=True); d["held"] = d.station.map(held).astype(bool); return d
def fit_group(d, g, hit=None):
    """Adds F_<role> columns. Returns (d, models). hit: optional replacement outcome column (used by the look-ahead check)."""
    y = d.hit.values.astype(np.float64) if hit is None else hit; fr = FIT_ROLE[g]; nbe = g == "NBE"; end = d.start.values.astype(np.int64) + d.w.values - 1; lab = d.label.values
    def X(role, fill=None, add=0.0):
        spr = d[f"{g}_{role}_spr"].values.astype(np.float64) if nbe else None
        if spr is not None and fill is not None: spr = np.where(np.isfinite(spr), spr, fill)
        return xmat(d[f"{g}_{role}_stat"].values, d.line.values, d[f"{g}_{role}_cov"].values, d.E0.values, d.lead.values + add, spr)
    Xf = X(fr); base = (~d.held.values) & (d[f"{g}_{fr}_cov"].values > 0) & np.isfinite(y) & np.isfinite(Xf[:, :4]).all(1); models = {}
    for role in ROLES[g]: d[f"F_{role}"] = np.float32(np.nan)
    QR = [r for r in ROLES[g] if r[0] == "m" and r != "m0"]  # sensitivity: the stale run scored with the lead it had when it was fresh (lead + staleness in days)
    for role in QR: d[f"F_{role}q"] = np.float32(np.nan)
    for Y in sorted(np.unique(lab)):
        fm = base & (lab < Y) & (end < first_sale_day(int(Y)))
        if nbe: fm_s = fm & np.isfinite(Xf[:, 4]); fill = float(Xf[fm_s, 4].mean()) if fm_s.any() else 0.0; Xfit = np.where(np.isfinite(Xf), Xf, fill)
        else: fill = None; Xfit = Xf
        years = np.unique(lab[fm])
        if len(years) < 3: continue
        m = fit_logit(Xfit[fm], y[fm]); m["years"] = [int(v) for v in years]; m["fill"] = fill; models[int(Y)] = m; rows = lab == Y
        for role in ROLES[g]:
            Xr = X(role, fill)[rows]; cov = d[f"{g}_{role}_cov"].values[rows]; e0 = d.E0.values[rows].astype(np.float64); okr = (cov > 0) & np.isfinite(Xr).all(1)
            p = e0.copy(); p[okr] = predict(m, Xr[okr]); d.loc[rows, f"F_{role}"] = p.astype(np.float32)
            if role in QR:
                Xq = X(role, fill, int(role[1:]) / 24.0)[rows]; p = e0.copy(); p[okr] = predict(m, Xq[okr]); d.loc[rows, f"F_{role}q"] = p.astype(np.float32)
    return d, models
OUTCOLS = ["station", "held", "hazard", "w", "start", "label", "month", "ti", "lead", "line", "E0", "n", "E3", "hit"]
if __name__ == "__main__":
    os.makedirs(f"{WORK}/chance", exist_ok=True); os.makedirs(f"{WORK}/fit", exist_ok=True); M = {}
    for g in guidance_present():
        for h in HZ3:
            if g == "NBE" and h == "rain" and os.environ.get("A13B_NBE_RAIN_NO_SPREAD") != "1":
                say("NOT BUILT: NBE rain model. NBE has no rain spread column, so A13's rule cannot be met as written. See A13b-PROPOSED.md 1.2"); continue
            for w in GRID[g]["wd"]:
                d = load_rows(g, h, w)
                if d is None: continue
                d, models = fit_group(d, g); M[f"{g}_{h}_{w}"] = models; keep = d[f"F_{FIT_ROLE[g]}"].notna().values
                out = d.loc[keep, OUTCOLS + [f"F_{r}" for r in ROLES[g]] + [c for c in d.columns if c.startswith("F_") and c.endswith("q")] + [f"{g}_{r}_cov" for r in ROLES[g]]].rename(columns={f"{g}_{r}_cov": f"cov_{r}" for r in ROLES[g]})
                f = f"{WORK}/chance/{g}_{h}_{w}.parquet"; out.to_parquet(f + ".tmp"); os.replace(f + ".tmp", f); say("fit", g, h, w, "rows", len(d), "scored rows", int(keep.sum()), "label years with a model", sorted(models)); del d, out
    json.dump(M, open(f"{WORK}/fit/models.json", "w")); print("A13-FIT-DONE", flush=True)
