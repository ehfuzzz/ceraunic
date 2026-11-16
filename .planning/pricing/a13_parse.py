#!/opt/anaconda3/bin/python3
"""A13 parser: raw cached answers -> one compact table set per station. No fitting, no scoring, prints no outcome value.
Usage: a13_parse.py [station ...]   (default: all 20). Skips a station whose tables are newer than its raw files unless A13_FORCE=1."""
import csv, glob, gzip, io, json, os, sys, datetime as dt
import numpy as np, pandas as pd
from a13_lib import *
RAW = f"{ROOT}/raw"; TAB = f"{WORK}/tab"
def num(x):
    """CLI text value -> float. 'M' or blank = missing, 'T' = trace = 0."""
    if x is None: return np.nan
    x = str(x).strip()
    if x in ("", "M", "None", "nan", "null"): return np.nan
    if x == "T": return 0.0
    try: return float(x)
    except ValueError: return np.nan
def read_cli(st):
    rows = {}; dups = 0; files = sorted(glob.glob(f"{RAW}/cli/{st}_*.csv.gz") + glob.glob(f"{RAW}/cli/{st}_*.json.gz"))
    if PART == 1: files = [f for f in files if int(os.path.basename(f).split("_")[1][:4]) >= 2009]  # A13b section 1: part 1 reads outcomes 2009-2026 only, whatever else the pull has fetched since
    for f in files:
        if f.endswith(".json.gz"): recs = json.load(gzip.open(f, "rt")).get("results", [])
        else: recs = list(csv.DictReader(io.StringIO(gzip.open(f, "rt").read())))
        for r in recs:
            d = dt.date.fromisoformat(str(r["valid"])[:10])
            if d in rows: dups += 1; continue
            rows[d] = (num(r.get("high")), num(r.get("low")), num(r.get("precip")))
    return rows, dups, len(files)
def read_ghcn(st):
    f = f"{RAW}/ghcn/{st}.csv.gz"
    if PART == 1 or not os.path.exists(f): return None  # GHCN early history is a part-2 input only (A13b section 6)
    d = pd.read_csv(f); d["DATE"] = pd.to_datetime(d.DATE).dt.date; return {r.DATE: (getattr(r, "TMAX", np.nan), getattr(r, "TMIN", np.nan), getattr(r, "PRCP", np.nan)) for r in d.itertuples()}
def build_cli(st):
    rows, dups, nfiles = read_cli(st)
    if not rows: return None
    d0, d1 = min(rows), max(rows); n = (d1 - T0).days + 1; hi = np.full(n, np.nan); lo = hi.copy(); pr = hi.copy()
    for d, (a, b, c) in rows.items():
        i = (d - T0).days
        if 0 <= i < n: hi[i], lo[i], pr[i] = a, b, c
    tmax, tmin, rain = f2c(hi), f2c(lo), in2mm(pr); src = np.where(np.isfinite(hi) | np.isfinite(lo) | np.isfinite(pr), 1, 0).astype(np.int8)
    meta = dict(station=st, cli_first=str(d0), cli_last=str(d1), cli_days=len(rows), cli_dups=dups, cli_files=nfiles, cli_missing_high=int(np.isnan(hi[(d0 - T0).days:]).sum()), cli_missing_low=int(np.isnan(lo[(d0 - T0).days:]).sum()), cli_missing_precip=int(np.isnan(pr[(d0 - T0).days:]).sum()), ghcn="none")
    g = read_ghcn(st)
    if g is not None:
        # Clean-match rule (A13-NOTES.md): first two CLI years, 95% of shared days within 0.6 C, 0.6 C, 0.3 mm.
        a = (d0 - T0).days; b = min(n, a + 730); ok = []
        for j, (arr, tol) in enumerate(((tmax, .6), (tmin, .6), (rain, .3))):
            gv = np.array([g.get(T0 + dt.timedelta(days=i), (np.nan,) * 3)[j] for i in range(a, b)], dtype=np.float64); both = np.isfinite(gv) & np.isfinite(arr[a:b])
            ok.append(float((np.abs(gv[both] - arr[a:b][both]) <= tol + 1e-9).mean()) if both.sum() >= 200 else 0.0)
        meta["ghcn_agree"] = ok
        if min(ok) >= .95:
            for i in range(0, a):
                v = g.get(T0 + dt.timedelta(days=i))
                if v is not None: tmax[i], tmin[i], rain[i] = np.round(v[0], 1), np.round(v[1], 1), np.round(v[2], 1); src[i] = 2
            meta["ghcn"] = "used"
        else: meta["ghcn"] = "no clean match"
    has = np.isfinite(tmax) | np.isfinite(tmin) | np.isfinite(rain); first = int(np.argmax(has)); fl = (T0 + dt.timedelta(days=first)); meta["table_first"] = str(fl); meta["first_label"] = fl.year
    os.makedirs(TAB, exist_ok=True); tmp = f"{TAB}/{st}_cli.tmp.npz"
    np.savez_compressed(tmp, start=str(T0), last=n, first_label=fl.year, tmax=tmax, tmin=tmin, rain=rain, hi_f=hi.astype(np.float32), lo_f=lo.astype(np.float32), pr_in=pr.astype(np.float32), src=src); os.replace(tmp, f"{TAB}/{st}_cli.npz")
    return meta
def parse_mos_text(g, frames):
    """frames: list of DataFrames straight from the archive CSV, oldest year first. Returns compact arrays and counts."""
    cnt = dict(rows=0, dropped_other_run_hours=0, dups_in_file=0, boundary_dups=0, boundary_conflicts=0); keep = []
    tcol = "txn" if g == "NBE" else "n_x"
    for d in frames:
        if len(d) == 0: continue
        cnt["rows"] += len(d); cnt["files_without_q12"] = cnt.get("files_without_q12", 0) + int("q12" not in d);  # A13f.md: a yearly file with no rain-amount column gives missing rain, as a missing XND column already did
        cnt["dups_in_file"] += int(d.duplicated(["station", "runtime", "ftime"]).sum())
        rt = pd.to_datetime(d.runtime, format="ISO8601"); ft = pd.to_datetime(d.ftime, format="ISO8601");  # A13f.md: some yearly files write midnight as a bare date; ISO parsing reads both forms, a bare date as 00:00
        m = rt.dt.hour.isin(RUN_HOURS[g]) & ft.dt.hour.isin((0, 12)) & (ft.dt.minute == 0); cnt["dropped_other_run_hours"] += int((~rt.dt.hour.isin(RUN_HOURS[g])).sum())
        x = pd.DataFrame(dict(run_h=((rt - pd.Timestamp(EPOCH)).dt.total_seconds() // 3600).astype(np.int64), fd=(ft.dt.normalize() - pd.Timestamp(EPOCH)).dt.days.astype(np.int64), fh=ft.dt.hour.astype(np.int64), t=pd.to_numeric(d[tcol], errors="coerce"), q=pd.to_numeric(d["q12"], errors="coerce") if "q12" in d else np.nan, s=pd.to_numeric(d["xnd"], errors="coerce") if "xnd" in d else np.nan))[m]
        cnt["dups_used_rows"] = cnt.get("dups_used_rows", 0) + int(x.duplicated(["run_h", "fd", "fh"]).sum()); cnt["dups_used_conflicts"] = cnt.get("dups_used_conflicts", 0) + int(len(x.drop_duplicates()) - len(x.drop_duplicates(["run_h", "fd", "fh"])))  # repeats among the rows this test reads, and how many of them disagree on the max/min, rain or spread
        keep.append(x.drop_duplicates(["run_h", "fd", "fh"]))
    if not keep: return dict(run_h=np.zeros(0, np.int64)), cnt
    x = pd.concat(keep, ignore_index=True); dup = x.duplicated(["run_h", "fd", "fh"], keep=False)
    if dup.any():
        # A run at 00Z on 1 January is in two yearly files because the archive's end time is inclusive. Same rows = dropped; different = counted as a conflict.
        y = x[dup]; cnt["boundary_dups"] = int(y.duplicated(["run_h", "fd", "fh"]).sum()); cnt["boundary_conflicts"] = int(len(y.drop_duplicates()) - len(y.drop_duplicates(["run_h", "fd", "fh"])))
        x = x.drop_duplicates(["run_h", "fd", "fh"]).reset_index(drop=True)
    rh = np.sort(x.run_h.unique()); ri = np.searchsorted(rh, x.run_h.values); rd = x.run_h.values // 24; nr = len(rh)
    H = np.full((nr, K + 1), np.nan, np.float32); L = H.copy(); Ra = H.copy(); Rb = H.copy(); SH = H.copy(); SL = H.copy()
    amt = (x.q.values / 100.0) if g == "NBE" else np.array([QMID_IN.get(int(v), np.nan) if np.isfinite(v) else np.nan for v in x.q.values])
    z = x.fh.values == 0; k = x.fd.values - 1 - rd; ok = z & (k >= 0) & (k <= K)
    H[ri[ok], k[ok]] = f2c(x.t.values[ok]); SH[ri[ok], k[ok]] = np.round(x.s.values[ok] * 5 / 9, 2); Ra[ri[ok], k[ok]] = amt[ok]
    z = x.fh.values == 12; k = x.fd.values - rd; ok = z & (k >= 0) & (k <= K); L[ri[ok], k[ok]] = f2c(x.t.values[ok]); SL[ri[ok], k[ok]] = np.round(x.s.values[ok] * 5 / 9, 2)
    k = x.fd.values - 1 - rd; ok = z & (k >= 0) & (k <= K); Rb[ri[ok], k[ok]] = amt[ok]
    R = in2mm(Ra.astype(np.float64) + Rb.astype(np.float64)).astype(np.float32)
    out = dict(run_h=rh.astype(np.int64), H=H, L=L, R=R)
    if g == "NBE": out.update(SH=SH, SL=SL)
    cnt.update(runs=int(nr), first_run=str(pd.Timestamp(EPOCH) + pd.Timedelta(hours=int(rh[0]))), last_run=str(pd.Timestamp(EPOCH) + pd.Timedelta(hours=int(rh[-1]))), missing_runs=int((rh[-1] - rh[0]) // 12 + 1 - nr), q12_values=sorted(set(np.unique(x.q.values[np.isfinite(x.q.values)]).tolist()))[:40])
    return out, cnt
def build_mos(st, g):
    files = sorted(glob.glob(f"{RAW}/mos/{IEM_MODEL[g]}/{st}_*.csv.gz"))
    if not files: return None
    frames = []
    for f in files:
        try: frames.append(pd.read_csv(f, low_memory=False))
        except pd.errors.EmptyDataError: pass
    out, cnt = parse_mos_text(g, frames); cnt["files"] = len(files)
    tmp = f"{TAB}/{st}_{g}.tmp.npz"; np.savez_compressed(tmp, **out); os.replace(tmp, f"{TAB}/{st}_{g}.npz"); return cnt
if __name__ == "__main__":
    os.makedirs(TAB, exist_ok=True)
    for st in (sys.argv[1:] or STATIONS):
        meta = build_cli(st)
        if meta is None: say("no CLI files", st); continue
        for g in ("MAV", "MEX", "NBE"):
            if g in scope(): meta[g] = build_mos(st, g)
            elif os.path.exists(f"{TAB}/{st}_{g}.npz"): os.remove(f"{TAB}/{st}_{g}.npz")
        json.dump(meta, open(f"{TAB}/meta_{st}.json", "w"), indent=1); say("parsed", st, {k: meta[k] for k in ("cli_first", "cli_last", "cli_days", "ghcn")}, {g: (meta.get(g) or {}).get("first_run") for g in ("MAV", "MEX", "NBE")})
    print("A13-PARSE-DONE", flush=True)
