#!/opt/anaconda3/bin/python3
"""A15: fit buyer B6 (per-lead refit of F4's features), and compute fresh and stale M4 chances (A14's F4 as stored, nothing refitted), B5 and B7 on A14's scored rows.
Run by the driver only after `a15_check.py pre` passes. Usage: a15_fit.py -> A15 chance/{hazard}_{w}.parquet and fit/models15.json"""
import gc, json, os, sys
from a15_lib import *
A14C = ["station", "held", "hazard", "w", "start", "label", "month", "ti", "lead", "line", "E0", "n", "E3", "hit", "F_b", "cov_b", "F4", "P0", "EY0", "F_m0", "cov_m0", "sale_h"] + [f"n{s}_{k}" for s in S4 for k in ("cov", "run")]
def per_station(path, sts, h, w, cols, ren=None):
    fs = []
    for st in sts:
        f = f"{path}/{st}.parquet"
        if not os.path.exists(f): continue
        x = pd.read_parquet(f, columns=["start", "lead"] + cols, filters=[("hazard", "==", h), ("w", "==", w)]); x["station"] = st; fs.append(x)
    x = pd.concat(fs, ignore_index=True) if fs else pd.DataFrame(columns=["station", "start", "lead"] + cols)
    return x.rename(columns=ren or {})
def chance_group(h, w, M4g, b6):
    """A14's scored rows for one hazard x window, with every A15 chance. b6: frame K5 + B6."""
    d = pd.read_parquet(f"{A14_WORK}/chance/{h}_{w}.parquet", columns=A14C); n14 = len(d); sts = sorted(d.station.unique()); KS = ["station", "start", "lead"]
    d = d.merge(per_station(f"{A14_WORK}/feat", sts, h, w, [f"n{s}_{k}" for s in S4 for k in ("stat", "spr")] + ["nb_run", "xb_run"]), on=KS, how="left")
    mx = [f"MEX_m{s}_{k}" for s in S4 for k in ("stat", "cov", "run")]; ren = {f"MEX_m{s}_{k}": f"mx{s}_{k}" for s in S4 for k in ("stat", "cov", "run")}
    import pyarrow.parquet as pq
    has_mav = "MAV_m0_run" in pq.read_schema(f"{SRC}/feat/{sts[0]}.parquet").names
    p2 = per_station(f"{SRC}/feat", sts, h, w, mx + (["MAV_m0_run"] if has_mav else []), {**ren, "MAV_m0_run": "mav_run"}); d = d.merge(p2, on=KS, how="left"); del p2
    if "mav_run" not in d: d["mav_run"] = -1
    mav = f"{SRC}/chance/MAV_{h}_{w}.parquet"
    if os.path.exists(mav): d = d.merge(pd.read_parquet(mav, columns=K5 + ["F_m0", "cov_m0"]).rename(columns={"F_m0": "B7raw", "cov_m0": "mav_cov"}), on=K5, how="left")
    else: d["B7raw"] = np.nan; d["mav_cov"] = np.nan
    if len(d) != n14: stop("keys: a feature join changed the number of scored rows", h, w, n14, len(d))
    for c in ["mx0_run", "mx12_run", "mx24_run", "mx48_run", "mav_run", "nb_run", "xb_run"]: d[c] = d[c].fillna(-1).astype(np.int64)
    # Fresh M4, recomputed from the maker's own runs (n0: Blend run + 2 h; MEX m0: run + 6 h), must equal A14's saved F4.
    d["M4r"] = f4_apply(M4g, d, h, "n0", "mx0").astype(np.float32); dif = np.abs(d.M4r.values.astype(np.float64) - d.F4.values.astype(np.float64))
    if d.F4.isna().any() or d.M4r.isna().any() or dif.max() > 2e-6: stop("parity: fresh M4 differs from A14's saved F4", h, w, "rows", int((~(dif <= 2e-6)).sum()), "largest", float(np.nanmax(dif)) if len(dif) else None)
    for s in SST: d[f"M4s{s}"] = f4_apply(M4g, d, h, f"n{s}", f"mx{s}", s / 24.0).astype(np.float32)
    d["B5"] = np.where(np.nan_to_num(d.cov_m0.values.astype(np.float64)) > 0, d.F_m0.values, np.nan).astype(np.float32)
    d["B7"] = np.where(np.nan_to_num(d.mav_cov.values.astype(np.float64)) > 0, d.B7raw.values, np.nan).astype(np.float32)
    d = d.merge(b6, on=K5, how="left")
    if len(d) != n14: stop("keys: the B6 join changed the number of scored rows", h, w)
    drop = [c for c in d.columns if c.endswith(("_stat", "_spr"))] + ["B7raw"]; return d.drop(columns=drop)
if __name__ == "__main__":
    os.makedirs(f"{A15_WORK}/chance", exist_ok=True); os.makedirs(f"{A15_WORK}/fit", exist_ok=True); M4 = load_m4(); M6 = {}
    for h in HZ3:
        for w in WD:
            if not os.path.exists(f"{A14_WORK}/chance/{h}_{w}.parquet"): continue
            d = a14_fit.load_f4_rows(h, w)
            if d is None: stop("no F4 rows for a group A14 scored", h, w)
            p, models = fit_b6(d, h); M6[f"{h}_{w}"] = {str(L): {str(Y): m for Y, m in mm.items()} for L, mm in models.items()}
            d["B6"] = p.astype(np.float32); b6 = d.loc[np.isfinite(p), K5 + ["B6"]].copy(); n4 = len(d); del d; gc.collect()
            x = chance_group(h, w, M4[f"{h}_{w}"], b6); del b6; gc.collect()
            f = f"{A15_WORK}/chance/{h}_{w}.parquet"; x.to_parquet(f + ".tmp"); os.replace(f + ".tmp", f)
            say("a15 fit", h, w, "F4-universe rows", n4, "B6 models per lead", {L: sorted(int(Y) for Y in mm) for L, mm in models.items()}, "scored rows", len(x), "rows with B6", int(x.B6.notna().sum()), "with B5", int(x.B5.notna().sum()), "with B7", int(x.B7.notna().sum()))
            del x; gc.collect()
    json.dump(M6, open(f"{A15_WORK}/fit/models15.json", "w")); print("A15-FIT-DONE", flush=True)
