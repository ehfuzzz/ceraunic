"""A14 shared rules. Simulation only. A14.md is the frozen rule text; A14-NOTES.md says how each open detail became code.
Reads A13 part 2's work folder (tables, book, part 2's model F, saved chances) read-only through a13_lib, and writes only to the A14 folders."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("A13_PART", "2")  # part 2's work folder holds the NBE tables and model F that A14 reuses
A14_RES = os.path.expanduser(os.environ.get("A14_RES", f"{HERE}/results/a14"))
os.environ.setdefault("A13_RES", A14_RES)  # anything an a13 module might write lands in A14's results, never in A13's
sys.path.insert(0, HERE)
from a13_lib import *  # noqa: F401,F403  (WORK = A13 part 2's work folder, or the fake folder in the rehearsal)
import numpy as np, pandas as pd
A14_WORK = os.path.expanduser(os.environ.get("A14_WORK", "~/Desktop/weather-insurance/data/cache/wxprice/a14"))
SRC = WORK  # A13 part 2 (read-only)
NS = [0, 12, 24, 36, 48, 60]; S4 = [0, 12, 24, 48]
# Role -> (product, hours the cut-off sits before the sale). A14: M3 reads run + 2 h at or before the sale; staleness moves it back; n6 = A13's 6-hour rule; nb, xb = buyer B4 (run at or before the sale).
ROLE14 = {**{f"n{s}": ("NBE", 2 + s) for s in NS}, "n6": ("NBE", 6), "nb": ("NBE", 0), "xb": ("MEX", 0)}
F4_FILL = os.environ.get("A14_F4_FILL", "stat")  # "stat" = A14-NOTES reading (fill the statistic); "feature" = A14b-PROPOSED.md section 2 alternative
PLANT = os.environ.get("A14_PLANT", "")  # fake rehearsal only: "clock" lets n0 read a run 12 h after the sale, so the checks must stop
if PLANT == "clock": ROLE14["n0"] = ("NBE", -12)
KW = ["station", "hazard", "w", "start", "lead"]; K5 = ["station", "start", "ti", "lead"]
def features14(G, hid, start, w, lead, back_h):
    """a13_lib.features with one change: the cut-off is the latest run at or before (sale - back_h). Day and window rules are A13's."""
    start = np.asarray(start, np.int64); m = len(start); v, sv, how = VAR[hid]; rh = G["run_h"]
    if len(rh) == 0: return np.full(m, np.nan, np.float32), np.zeros(m, np.float32), np.full(m, np.nan, np.float32), np.full(m, -1, np.int64)
    cut = (start - lead) * 24 + 18 - back_h
    r = np.searchsorted(rh, cut, "right") - 1; ok = r >= 0; rr = np.clip(r, 0, None)
    ks = (start - rh[rr] // 24)[:, None] + np.arange(w)[None, :]; inr = (ks >= 0) & (ks <= K) & ok[:, None]; kc = np.clip(ks, 0, K)
    M = np.where(inr, G[v][rr[:, None], kc], np.nan).astype(np.float64); fin = np.isfinite(M); cov = fin.mean(1)
    with np.errstate(all="ignore"):
        stat = np.max(np.where(fin, M, -np.inf), 1) if how == "max" else np.min(np.where(fin, M, np.inf), 1) if how == "min" else np.sum(np.where(fin, M, 0.0), 1)
    stat = np.where(cov > 0, stat, np.nan); spr = np.full(m, np.nan)
    if sv is not None and sv in G:
        Sv = np.where(fin, G[sv][rr[:, None], kc], np.nan).astype(np.float64); c = np.isfinite(Sv).sum(1)
        with np.errstate(all="ignore"): spr = np.where(c > 0, np.nansum(Sv, 1) / np.maximum(c, 1), np.nan)
    return stat.astype(np.float32), cov.astype(np.float32), spr.astype(np.float32), np.where(ok, rh[rr], -1)
def feat_rows(G, h, w, starts, lead):
    """All A14 role columns for windows `starts` at one lead."""
    f = {}
    for role, (g, back) in ROLE14.items():
        if g not in G: continue
        stat, cov, spr, run = features14(G[g], h, starts, w, lead, back); f[f"{role}_stat"] = stat; f[f"{role}_cov"] = cov; f[f"{role}_run"] = run
        if g == "NBE": f[f"{role}_spr"] = spr
    return f
def keep_rows(F):
    return (F["nb_run"] >= 0) | (F["xb_run"] >= 0)
# ---------- chances ----------
def modelF(m, stat, line, cov, e0, lead, spr, shift=0.0):
    """Part 2's NBE model F on one role, as a13_fit.fit_group builds it: missing spread = the model's stored fill. Rows with no cover get E0.
    shift: added to the statistic (piece (d))."""
    spr = np.where(np.isfinite(spr), spr, m["fill"]); X = xmat(np.asarray(stat, np.float64) + shift, line, cov, e0, lead, spr); ok = (np.asarray(cov) > 0) & np.isfinite(X).all(1)
    p = np.asarray(e0, np.float64).copy(); p[ok] = predict(m, X[ok]); return p, ok
def nbe_pieces(d, M, h, w):
    """M3 chances at every NBE role and the (d) pieces. d: frame with label, line, E0, lead and the role columns. Returns dict of arrays."""
    out = {}; lab = d.label.values; key = f"NBE_{h}_{w}"; line = d.line.values.astype(np.float64); e0 = d.E0.values.astype(np.float64); lead = d.lead.values.astype(np.float64)
    names = [f"P{s}" for s in NS] + ["P6"] + [f"Du{s}" for s in S4] + [f"Dd{s}" for s in S4]
    for nm in names: out[nm] = np.full(len(d), np.nan)
    for nm in [f"ok{s}" for s in NS] + ["ok6"]: out[nm] = np.zeros(len(d), bool)
    for Y in np.unique(lab):
        m = M.get(key, {}).get(str(int(Y)))
        if m is None: continue
        r = lab == Y
        for s in NS + [6]:
            role = f"n{s}"; ld = lead[r] + (0 if s == 6 else s / 24.0)
            p, ok = modelF(m, d[f"{role}_stat"].values[r], line[r], d[f"{role}_cov"].values[r], e0[r], ld, d[f"{role}_spr"].values[r])
            out[f"P{s}"][r] = p; out[f"ok{s}"][r] = ok
            if s in S4 and h in ("heat", "cold"):
                sp = d[f"{role}_spr"].values[r].astype(np.float64); sg = 1.0 if h == "heat" else -1.0
                for nm, sign in ((f"Du{s}", sg), (f"Dd{s}", -sg)):
                    q, okq = modelF(m, d[f"{role}_stat"].values[r], line[r], d[f"{role}_cov"].values[r], e0[r], ld, sp, shift=np.where(np.isfinite(sp), sign * sp, np.nan))
                    out[nm][r] = np.where(okq & np.isfinite(sp), q, np.nan)
    return out
def envelope(pc, mex, mexok, e0, s):
    """M3e at staleness s. pc: nbe_pieces output. mex, mexok: M2's chance at staleness s and whether its run covers a day. Returns (yes chance, no chance), clipped."""
    a = np.where(pc[f"ok{s}"], pc[f"P{s}"], np.nan); b = np.where(pc[f"ok{s + 12}"], pc[f"P{s + 12}"], np.nan); c = np.where(mexok, mex, np.nan)
    Y = np.column_stack([a, b, c, pc[f"Du{s}"]]); N = np.column_stack([a, b, c, pc[f"Dd{s}"]])
    with np.errstate(all="ignore"):
        hi = np.where(np.isfinite(Y).any(1), np.nanmax(np.where(np.isfinite(Y), Y, -np.inf), 1), e0); lo = np.where(np.isfinite(N).any(1), np.nanmin(np.where(np.isfinite(N), N, np.inf), 1), e0)
    return np.clip(hi, .01, .99), np.clip(lo, .01, .99)
def f4_X(d, h, fills=None):
    """B4 feature matrix (A14 order) and the cover masks. fills: dict(nbe=, mex=, spr=) or None (raw, NaN where missing)."""
    nc = d.nb_cov.values.astype(np.float64); xc = d.xb_cov.values.astype(np.float64); ns = d.nb_stat.values.astype(np.float64); xs = d.xb_stat.values.astype(np.float64); line = d.line.values.astype(np.float64)
    if fills is not None and fills.get("mode", "stat") == "feature":
        # Alternative reading, rehearsal only unless the seat accepts it (A14b-PROPOSED.md section 2): the missing guidance's feature (statistic minus line) takes its fitting mean.
        a = np.where(nc > 0, ns - line, fills["nbe"]); b = np.where(xc > 0, xs - line, fills["mex"]); nc = np.where(nc > 0, nc, 0.0); xc = np.where(xc > 0, xc, 0.0)
        cols = [a, nc, b, xc, logit(d.E0.values), d.lead.values.astype(np.float64)]
    else:
        if fills is not None:
            ns = np.where(nc > 0, ns, fills["nbe"]); xs = np.where(xc > 0, xs, fills["mex"]); nc = np.where(nc > 0, nc, 0.0); xc = np.where(xc > 0, xc, 0.0)
        cols = [ns - line, nc, xs - line, xc, logit(d.E0.values), d.lead.values.astype(np.float64)]
    if h in ("heat", "cold"):
        sp = d.nb_spr.values.astype(np.float64)
        if fills is not None: sp = np.where(np.isfinite(sp), sp, fills["spr"])
        cols.append(sp)
    return np.column_stack(cols), (d.nb_cov.values > 0) | (d.xb_cov.values > 0)
def load_models(): return json.load(open(f"{SRC}/fit/models.json"))
def sale_h(start, lead): return (np.asarray(start, np.int64) - np.asarray(lead, np.int64)) * 24 + 18
def nbe_last_run(st):
    z = np.load(f"{SRC}/tab/{st}_NBE.npz"); return int(z["run_h"][-1])
