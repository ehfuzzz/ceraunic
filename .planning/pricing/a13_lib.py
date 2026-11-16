"""A13 shared rules. Climate line, chance and quote come from core.py (agg_array, S, pick, quote); nothing here re-writes them.
Simulation only. A13.md is the frozen rule text; A13-NOTES.md says how each open detail was fixed before any fit."""
import datetime as dt, hashlib, json, os, re, sys
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from core import agg_array, S, pick, quote, held_out_place, HAZ, TARGETS
ROOT = os.path.expanduser(os.environ.get("A13_ROOT", "~/Desktop/weather-insurance/data/cache/wxprice/a13"))
PART = int(os.environ.get("A13_PART", "1"))  # 1 = outcomes plus MEX (A13b section 1). 2 = block S and buyer B3 (A13c).
WORK = os.path.expanduser(os.environ.get("A13_WORK", ROOT + ("/part2" if PART == 2 and "A13_ROOT" not in os.environ else "")))  # tables, book, features, fits. Raw answers stay under ROOT/raw.
RES = os.path.expanduser(os.environ.get("A13_RES", f"{HERE}/results/" + ("a13_part2" if PART == 2 else "a13_current")))
STATIONS = os.environ.get("A13_STATIONS", "KNYC KMDW KMIA KAUS KDEN KPHL KLAX KIAH KPHX KSEA KBOS KATL KDFW KMSP KDCA KLAS KSFO KDTW KMSY KSLC").split()
HZ3 = ["heat", "cold", "rain"]; WD = [1, 3, 7]; LEADS = [1, 2, 3, 5, 7, 10, 14]; TI = [0, 2, 5]; STALE = [0, 12, 24, 48]
EPOCH = dt.date(2000, 1, 1); T0 = dt.date(1990, 1, 1); K = 17; SIZE = 1000.0
RUN_HOURS = {"MAV": (0, 12), "MEX": (0, 12), "NBE": (1, 13)}; IEM_MODEL = {"MAV": "GFS", "MEX": "MEX", "NBE": "NBE"}
GRID = {"MAV": dict(wd=[1, 3], leads=[1, 2, 3]), "MEX": dict(wd=WD, leads=LEADS), "NBE": dict(wd=WD, leads=LEADS)}
BLOCKS = {"S": dict(g="MAV", wd=[1, 3], leads=[1, 2, 3]), "X": dict(g="MEX", wd=WD, leads=LEADS)}
FIT_ROLE = {"MAV": "m0", "MEX": "m0", "NBE": "b"}; ROLES = {"MAV": ["m0", "m12", "m24", "m48"], "MEX": ["m0", "m12", "m24", "m48"], "NBE": ["b"]}
QMID_IN = {0: 0.0, 1: 0.05, 2: 0.17, 3: 0.37, 4: 0.745, 5: 1.495, 6: 2.5}
FEE = float(re.search(r"export const FEE = ([0-9.]+)", open(os.path.expanduser("~/Desktop/weather-insurance/apps/demo-next/engine.js")).read()).group(1)); assert FEE == .01, FEE
def f2c(f): return np.round((np.asarray(f, np.float64) - 32.0) * 5.0 / 9.0, 1)
def in2mm(x): return np.round(np.asarray(x, np.float64) * 25.4, 1)
def day(d): return (d - EPOCH).days
def date_of(i): return EPOCH + dt.timedelta(days=int(i))
def roll(y, m, d):
    """Same month and day in year y; 29 February rolls to 1 March, as Date.UTC does in the engine."""
    try: return dt.date(y, m, d)
    except ValueError: return dt.date(y, 3, 1)
def held(st): return held_out_place(st)
def scope():
    """Guidance products in this run. The driver sets A13_GUIDANCE to the products whose pull is complete."""
    g = os.environ.get("A13_GUIDANCE"); return [x for x in g.split(",") if x] if g else ["MAV", "MEX", "NBE"]
def grid_of(hid):
    hz = HAZ[hid]; return np.array([round(hz["min"] + i * hz["step"], 3) for i in range(int(round((hz["max"] - hz["min"]) / hz["step"])) + 1)])
def window_starts(w, d0, d1):
    """Window first days between two dates. 1 day: every day. 3 and 7 days: day index a multiple of the length, so windows never overlap."""
    a, b = day(d0), day(d1); return [date_of(i) for i in range(a, b + 1) if i % w == 0]
def climate_rows(st, t, hid, w, starts, first_label, last_data, targets=TI):
    """Line (betterLine rule), E0 (contractClimate rule, trailing 10 labels, +/-7 days), n, E3 (+/-21) and the outcome, for each window start.
    t: table dict as core's (field arrays in demo units, start date, n). Uses core.agg_array, core.S and core.pick only."""
    hz = HAZ[hid]; ge = hz["op"] == ">="; SH = 21; pad = 2 * SH
    A = agg_array(np.r_[np.full(pad, np.nan), t[hz["field"]]], w, hz["agg"]); n = len(A); g = grid_of(hid); sh = np.arange(-SH, SH + 1); rows = []; miss = 0
    for d in starts:
        Y = d.year; start_i = (d - t["start"]).days; end_i = start_i + w - 1
        if end_i >= last_data or start_i < 0 or Y - 1 < first_label: continue
        base = np.array([(roll(y, d.month, d.day) - t["start"]).days for y in range(max(first_label, Y - 10), Y)])
        idx = base[:, None] + sh[None, :] + pad; V = np.where((idx >= 0) & (idx < n), A[np.clip(idx, 0, n - 1)], np.nan)
        s10 = S(V[:, SH - 7:SH + 8].ravel(), ge)
        if s10.n == 0: continue
        pg = s10.grid(g); s3 = S(V.ravel(), ge); out_v = A[start_i + pad]; void = not np.isfinite(out_v)
        for ti in targets:
            tg, lo, hi, side = TARGETS[ti]; k = pick(g, pg, tg, lo, hi, side)
            if k is None: miss += 1; continue
            ln = float(g[k]); rows.append((st, hid, w, day(d), Y, d.month, ti, ln, float(pg[k]), s10.n, s3.p(ln), np.nan if void else float(out_v >= ln if ge else out_v <= ln), float(out_v)))
    df = pd.DataFrame(rows, columns=["station", "hazard", "w", "start", "label", "month", "ti", "line", "E0", "n", "E3", "hit", "val"])
    return df, miss
VAR = {"heat": ("H", "SH", "max"), "cold": ("L", "SL", "min"), "rain": ("R", None, "sum")}
def cutoff(start, lead, role):
    """Latest allowed run time in hours since the epoch. Sale = 18Z on (first day - lead). Maker: run + 6 h + staleness <= sale. Buyer: run <= sale."""
    sale = (np.asarray(start, np.int64) - lead) * 24 + 18
    return sale if role == "b" else sale - 6 - int(role[1:])
def features(G, hid, start, w, lead, role):
    """Guidance window statistic for windows starting on `start` (day index array), from the latest run allowed for this role.
    Returns stat (deg C or mm), cov (share of window days the run covers), spr (mean spread, NaN if none), run (hours since epoch, -1 = no run)."""
    start = np.asarray(start, np.int64); m = len(start); v, sv, how = VAR[hid]; rh = G["run_h"]
    if len(rh) == 0: return np.full(m, np.nan, np.float32), np.zeros(m, np.float32), np.full(m, np.nan, np.float32), np.full(m, -1, np.int64)
    r = np.searchsorted(rh, cutoff(start, lead, role), "right") - 1; ok = r >= 0; rr = np.clip(r, 0, None)
    ks = (start - rh[rr] // 24)[:, None] + np.arange(w)[None, :]; inr = (ks >= 0) & (ks <= K) & ok[:, None]; kc = np.clip(ks, 0, K)
    M = np.where(inr, G[v][rr[:, None], kc], np.nan).astype(np.float64); fin = np.isfinite(M); cov = fin.mean(1)
    with np.errstate(all="ignore"):
        stat = np.max(np.where(fin, M, -np.inf), 1) if how == "max" else np.min(np.where(fin, M, np.inf), 1) if how == "min" else np.sum(np.where(fin, M, 0.0), 1)
    stat = np.where(cov > 0, stat, np.nan); spr = np.full(m, np.nan)
    if sv is not None and sv in G:
        Sv = np.where(fin, G[sv][rr[:, None], kc], np.nan).astype(np.float64); c = np.isfinite(Sv).sum(1)
        with np.errstate(all="ignore"): spr = np.where(c > 0, np.nansum(Sv, 1) / np.maximum(c, 1), np.nan)
    return stat.astype(np.float32), cov.astype(np.float32), spr.astype(np.float32), np.where(ok, rh[rr], -1)
def load_cli(st):
    z = np.load(f"{WORK}/tab/{st}_cli.npz"); t = {k: z[k].astype(np.float64) for k in ("tmax", "tmin", "rain")}
    t["start"] = dt.date.fromisoformat(str(z["start"])); t["n"] = len(t["tmax"]); t["last"] = int(z["last"]); t["first_label"] = int(z["first_label"]); return t
def load_g(st, g):
    f = f"{WORK}/tab/{st}_{g}.npz"
    if not os.path.exists(f): return dict(run_h=np.zeros(0, np.int64))
    z = np.load(f); return {k: z[k] for k in z.files}
def fit_logit(X, y, iters=60):
    """Plain logistic regression, Newton steps, no penalty. Features standardised on these rows. A constant feature is dropped (weight 0).
    Where the best fit is not unique (share covered is an exact straight line in lead for some hazard-window pairs) the least-norm one is taken."""
    X = np.asarray(X, np.float64); y = np.asarray(y, np.float64); mu = X.mean(0); sd = X.std(0); keep = sd > 1e-9; sd = np.where(keep, sd, 1.0)
    Z = np.c_[np.ones(len(X)), ((X - mu) / sd)[:, keep]]; b = np.zeros(Z.shape[1]); b[0] = np.log(max(y.mean(), 1e-6) / max(1 - y.mean(), 1e-6))
    for _ in range(iters):
        p = 1 / (1 + np.exp(-np.clip(Z @ b, -30, 30))); W = p * (1 - p) + 1e-12; step = np.linalg.lstsq((Z * W[:, None]).T @ Z / len(y), Z.T @ (y - p) / len(y), rcond=1e-9)[0]  # least-norm step: if two features are exactly collinear the weight is split evenly, never arbitrary
        b += step
        if np.abs(step).max() < 1e-9: break
    full = np.zeros(X.shape[1] + 1); full[0] = b[0]; full[1:][keep] = b[1:]
    return dict(mu=mu.tolist(), sd=sd.tolist(), b=full.tolist(), n=int(len(y)), rate=float(y.mean()))
def predict(m, X):
    X = np.asarray(X, np.float64); Z = (X - np.array(m["mu"])) / np.array(m["sd"]); b = np.array(m["b"])
    return 1 / (1 + np.exp(-np.clip(b[0] + Z @ b[1:], -30, 30)))
def logit(p): p = np.clip(np.asarray(p, np.float64), 1e-3, 1 - 1e-3); return np.log(p / (1 - p))
def xmat(stat, line, cov, e0, lead, spr=None):
    c = [np.asarray(stat, np.float64) - np.asarray(line, np.float64), np.asarray(cov, np.float64), logit(e0), np.asarray(lead, np.float64)]
    if spr is not None: c.append(np.asarray(spr, np.float64))
    return np.column_stack(c)
def first_sale_day(Y): return day(dt.date(Y, 1, 1)) - max(LEADS)
def say(*a):
    import time
    print(time.strftime("%FT%TZ", time.gmtime()), *a, flush=True)
def stop(*a):
    print("CHECK-FAIL", *a, flush=True); sys.exit(4)
