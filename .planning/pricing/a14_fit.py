#!/opt/anaconda3/bin/python3
"""A14: fit model F4 (buyer B4) walk-forward, and compute every M3, M3e and B4 chance on the scored rows. Model F is part 2's, loaded, never refitted.
Run by the driver only after the pre-fit checks pass. Usage: a14_fit.py   -> A14 chance/{hazard}_{w}.parquet and fit/models14.json"""
import gc, json, os, sys
from a14_lib import *
BOOKC = ["station", "hazard", "w", "start", "label", "month", "ti", "line", "E0", "n", "E3", "hit"]
FB4 = ["nb_stat", "nb_cov", "nb_spr", "nb_run", "xb_stat", "xb_cov", "xb_run"]
def load_f4_rows(h, w, stations=None):
    """Every contract x lead with an NBE or MEX buyer run (F4's universe), with B4's feature columns."""
    ds = []
    for st in (stations or STATIONS):
        fb, ff = f"{SRC}/book/{st}.parquet", f"{A14_WORK}/feat/{st}.parquet"
        if not (os.path.exists(fb) and os.path.exists(ff)): continue
        c = pd.read_parquet(fb, columns=BOOKC, filters=[("hazard", "==", h), ("w", "==", w)]); f = pd.read_parquet(ff, columns=["start", "lead"] + FB4, filters=[("hazard", "==", h), ("w", "==", w)])
        if len(f): ds.append(c.merge(f, on="start"))
    if not ds: return None
    d = pd.concat(ds, ignore_index=True); d["held"] = d.station.map(held).astype(bool); return d
def fit_f4(d, h, hit=None):
    """Walk-forward F4 (A14-NOTES). Returns (chance array, NaN where the label has no model; models dict)."""
    y = d.hit.values.astype(np.float64) if hit is None else hit; lab = d.label.values; end = d.start.values.astype(np.int64) + d.w.values - 1
    Xraw, anycov = f4_X(d, h); base = (~d.held.values) & anycov & np.isfinite(y); nc = d.nb_cov.values > 0; xc = d.xb_cov.values > 0
    out = np.full(len(d), np.nan); models = {}
    for Y in sorted(np.unique(lab)):
        fm = base & (lab < Y) & (end < first_sale_day(int(Y))); years = np.unique(lab[fm])
        if len(years) < 3: continue
        if F4_FILL == "feature": ln = d.line.values.astype(np.float64); fills = dict(mode="feature", nbe=float((d.nb_stat.values - ln)[fm & nc].mean()) if (fm & nc).any() else 0.0, mex=float((d.xb_stat.values - ln)[fm & xc].mean()) if (fm & xc).any() else 0.0)
        else: fills = dict(nbe=float(d.nb_stat.values[fm & nc].mean()) if (fm & nc).any() else 0.0, mex=float(d.xb_stat.values[fm & xc].mean()) if (fm & xc).any() else 0.0)
        if h in ("heat", "cold"):
            sp = d.nb_spr.values.astype(np.float64); fs = fm & np.isfinite(sp); fills["spr"] = float(sp[fs].mean()) if fs.any() else 0.0
        Xf, _ = f4_X(d, h, fills); m = fit_logit(Xf[fm], y[fm]); m.update(years=[int(v) for v in years], fills=fills); models[int(Y)] = m
        r = lab == Y; p = d.E0.values[r].astype(np.float64).copy(); ok = anycov[r]; p[ok] = predict(m, Xf[r][ok]); out[r] = p
    return out, models
def chance_group(h, w, M, M4f=None):
    """Scored rows (part 2's NBE chance rows) with every A14 chance. M4f: F4 chance frame on K5 (from fit_f4)."""
    nb = pd.read_parquet(f"{SRC}/chance/NBE_{h}_{w}.parquet", columns=["station", "held", "hazard", "w", "start", "label", "month", "ti", "lead", "line", "E0", "n", "E3", "hit", "F_b", "cov_b"])
    cols = ["start", "lead"] + [f"{r}_{k}" for r in [f"n{s}" for s in NS] + ["n6"] for k in ("stat", "cov", "spr", "run")]
    fs = []
    for st in nb.station.unique():
        f = pd.read_parquet(f"{A14_WORK}/feat/{st}.parquet", columns=cols, filters=[("hazard", "==", h), ("w", "==", w)]); f["station"] = st; fs.append(f)
    d = nb.merge(pd.concat(fs, ignore_index=True), on=["station", "start", "lead"], how="left"); del fs, nb; gc.collect()
    mx = f"{SRC}/chance/MEX_{h}_{w}.parquet"; mcols = ["F_m0", "F_m12q", "F_m24q", "F_m48q", "cov_m0", "cov_m12", "cov_m24", "cov_m48"]
    d = d.merge(pd.read_parquet(mx, columns=K5 + mcols), on=K5, how="left") if os.path.exists(mx) else d.assign(**{c: np.nan for c in mcols})
    if M4f is not None: d = d.merge(M4f, on=K5, how="left")
    pc = nbe_pieces(d, M, h, w); e0 = d.E0.values.astype(np.float64)
    for s in NS + [6]: d[f"P{s}"] = pc[f"P{s}"].astype(np.float32); d[f"ok{s}"] = pc[f"ok{s}"]
    for s in S4:
        mex = d[f"F_m{s}q" if s else "F_m0"].values.astype(np.float64); mok = np.nan_to_num(d[f"cov_m{s}"].values.astype(np.float64)) > 0
        ey, en = envelope(pc, mex, mok, e0, s); d[f"EY{s}"] = ey.astype(np.float32); d[f"EN{s}"] = en.astype(np.float32); d[f"Du{s}"] = pc[f"Du{s}"].astype(np.float32); d[f"Dd{s}"] = pc[f"Dd{s}"].astype(np.float32)
    d["sale_h"] = sale_h(d.start.values, d.lead.values)
    drop = [c for c in d.columns if c.endswith(("_stat", "_spr"))]; return d.drop(columns=drop)
if __name__ == "__main__":
    os.makedirs(f"{A14_WORK}/chance", exist_ok=True); os.makedirs(f"{A14_WORK}/fit", exist_ok=True); M = load_models(); M4 = {}
    for h in HZ3:
        for w in WD:
            d = load_f4_rows(h, w)
            if d is None: continue
            p, models = fit_f4(d, h); M4[f"{h}_{w}"] = models; d["F4"] = p.astype(np.float32); f4 = d.loc[np.isfinite(p), K5 + ["F4"]].copy(); n4 = len(d); del d; gc.collect()
            x = chance_group(h, w, M, f4); del f4; gc.collect()
            f = f"{A14_WORK}/chance/{h}_{w}.parquet"; x.to_parquet(f + ".tmp"); os.replace(f + ".tmp", f)
            say("a14 fit", h, w, "F4 rows", n4, "label years with an F4 model", sorted(models), "scored rows", len(x), "rows with no F4", int(x.F4.isna().sum())); del x; gc.collect()
    json.dump(M4, open(f"{A14_WORK}/fit/models14.json", "w")); print("A14-FIT-DONE", flush=True)
