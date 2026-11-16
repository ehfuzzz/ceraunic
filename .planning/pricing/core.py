"""Walk-forward contract table for Book W. One row per city x hazard x label x start x target. Reads data only up to each sale date."""
import json, os, sys, datetime as dt, hashlib
import numpy as np, pandas as pd
from numpy.lib.stride_tricks import sliding_window_view as swv
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from cities import CITIES, DEMO16
ROOT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice")
DEMO = os.path.expanduser("~/Desktop/weather-insurance/apps/demo/data")
HAZ = {h["id"]: h for h in json.load(open(f"{HERE}/hazards.json"))}
TARGETS = [(0.15, .05, .6, "yes"), (.03, .02, .8, "yes"), (.05, .02, .8, "yes"), (.10, .02, .8, "yes"), (.25, .02, .8, "yes"), (.40, .02, .8, "yes"), (.15, .05, .6, "no")]
STARTS = [(m, d) for m in range(1, 13) for d in (1, 15)]
SH = 21  # stored shift reach; demo's is 7
PRICE_SHIFT = int(os.environ.get("PRICE_SHIFT", "7"))  # 21 only for the patched-engine arm P21
def r1(a): return np.round(a.astype(np.float64), 1)
def load_power(cid, cell="c"):
    z = np.load(f"{ROOT}/power/{cid}_{cell}.npz"); n = len(z["tmax"])
    t = {k: r1(z[k]) for k in ("tmax", "tmin", "rain", "snow", "wind")}; t["gust"] = t["wind"]
    t["swing"] = np.r_[np.nan, np.round(np.abs(np.diff(t["tmax"])), 1)]
    t["start"] = dt.date(1981, 1, 1); t["n"] = n; return t
def load_demo(cid):
    d = json.load(open(f"{DEMO}/{cid}.json"))
    t = {k: np.array([np.nan if v is None else v for v in d[k]], dtype=np.float64) for k in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h", "swing")}
    t["start"] = dt.date.fromisoformat(d["start"]); t["n"] = d["n"]; return t
def load_ghcn(cid):
    z = np.load(f"{ROOT}/ghcn/{cid}.npz")
    t = {k: np.round(z[k].astype(np.float64), 1) for k in ("tmax", "tmin", "rain", "snow")}
    t["swing"] = np.r_[np.nan, np.round(np.abs(np.diff(t["tmax"])), 1)]
    t["start"] = dt.date(1951, 1, 1); t["n"] = len(t["tmax"]); return t
def load_era5(cid):
    """Arm E: 2000-2026 same-request Open-Meteo. Demo cities join the pulled years with the demo's own table."""
    import glob
    start = dt.date(2000, 1, 1); end = dt.date(2026, 10, 25); n = (end - start).days + 1
    t = {k: np.full(n, np.nan) for k in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h")}
    def put(d0, cols):
        off = (d0 - start).days
        for k in t:
            a = np.round(np.asarray(cols[k], dtype=np.float64), 1); m = min(len(a), n - off); t[k][off:off + m] = a[:m]
    for f in sorted(glob.glob(f"{ROOT}/era5/{cid}_*.npz")):
        z = np.load(f); put(dt.date.fromisoformat(str(z["start"])), {k: z[k] for k in t})
    if cid in DEMO16:
        d = load_demo(cid); put(d["start"], d)
    t["swing"] = np.r_[np.nan, np.round(np.abs(np.diff(t["tmax"])), 1)]; t["start"] = start; t["n"] = n; return t
def agg_array(x, L, agg):
    n = len(x); w = swv(np.r_[x, np.full(L, np.nan)], L)[:n]
    fin = np.isfinite(w); pres = fin.sum(1); bad = (L - pres) * 5 > L
    with np.errstate(all="ignore"):
        if agg == "max": v = np.max(np.where(fin, w, -np.inf), axis=1)
        elif agg == "min": v = np.min(np.where(fin, w, np.inf), axis=1)
        else:
            s = np.sum(np.where(fin, w, 0.0), axis=1)
            v = s / pres if agg == "mean" else s * L / pres
    v = np.round(v, 6); v[bad | (pres == 0)] = np.nan
    return v
def ord_idx(t, y, m, d): return (dt.date(y, m, d) - t["start"]).days
def build_V(t, hz, labels):
    """V[label, start, shift+SH] window values; NaN when invalid or off the table."""
    pad = 2 * SH  # days before the series count as missing, as in the engine, so a window can start just before the first day
    A = agg_array(np.r_[np.full(pad, np.nan), t[hz["field"]]], hz["days"], hz["agg"]); n = len(A)
    base = np.array([[ord_idx(t, y, m, d) for (m, d) in STARTS] for y in labels])
    idx = base[:, :, None] + np.arange(-SH, SH + 1)[None, None, :] + pad
    V = np.where((idx >= 0) & (idx < n), A[np.clip(idx, 0, n - 1)], np.nan)
    return V, base
class S:
    """Event-side share over a value sample."""
    __slots__ = ("a", "n", "ge")
    def __init__(self, vals, ge):
        v = vals[np.isfinite(vals)]; v.sort(); self.a = v; self.n = len(v); self.ge = ge
    def p(self, t):
        if self.n == 0: return np.nan
        c = self.n - np.searchsorted(self.a, t, "left") if self.ge else np.searchsorted(self.a, t, "right")
        return c / self.n
    def grid(self, g):
        if self.n == 0: return np.full(len(g), np.nan)
        c = self.n - np.searchsorted(self.a, g, "left") if self.ge else np.searchsorted(self.a, g, "right")
        return np.round(c / self.n, 6)
    def line_at_rarity(self, r):
        if self.n == 0: return np.nan
        k = min(self.n - 1, max(0, int(np.ceil(r * self.n)) - 1))
        return self.a[self.n - 1 - k] if self.ge else self.a[k]
def pick(g, pg, target, lo, hi, side):
    pays = pg if side == "yes" else 1 - pg
    ok = (pays >= lo) & (pays <= hi)
    if not ok.any(): return None
    d = np.abs(np.round(pays, 6) - target); d[~ok] = np.inf
    return int(np.argmin(d))
def gpd_p(vals, t, ge):
    x = vals[np.isfinite(vals)] if ge else -vals[np.isfinite(vals)]; tt = t if ge else -t
    if len(x) < 40: return np.nan
    u = np.quantile(x, .8)
    if tt <= u: return np.nan
    e = np.sort(x[x > u] - u); m = len(e)
    if m < 10: return np.nan
    b0 = e.mean(); b1 = np.mean(e * (1 - (np.arange(1, m + 1) - .35) / m)); den = b0 - 2 * b1
    if den <= 1e-12 or b0 <= 0: return np.nan
    xi = float(np.clip(2 - b0 / den, -.5, .5)); sig = 2 * b0 * b1 / den
    if sig <= 0: return np.nan
    z = (tt - u) / sig; zeta = m / len(x)
    if abs(xi) < 1e-6: return zeta * np.exp(-z)
    arg = 1 + xi * z
    return 0.0 if arg <= 0 else zeta * arg ** (-1 / xi)
def anomaly_field(hz):
    return {"heat": "tmax", "cold": "tmin", "swing": "tmax", "wind": "wind", "calm": "wind"}.get(hz["id"], "rain")
def run_city(cid, t, nbrs, hazards, first_label, test_labels, last_data, freeze=None, want=None):
    """t table; nbrs list of neighbour tables or []; test_labels iterable. Returns DataFrame. want: optional set of (hazard,label,start_i) to limit rows."""
    labels = np.arange(first_label, max(test_labels) + 1); rows = []
    for hid in hazards:
        hz = HAZ[hid]; ge = hz["op"] == ">="
        if np.isfinite(t.get(hz["field"], np.array([np.nan]))).sum() < 365: continue
        V, base = build_V(t, hz, labels)
        g = np.array([round(hz["min"] + i * hz["step"], 3) for i in range(int(round((hz["max"] - hz["min"]) / hz["step"])) + 1)])
        Vn = [build_V(nb, hz, labels)[0] for nb in nbrs]
        add = hid in ("heat", "cold")
        M = np.nanmean(V[:, :, SH], axis=1) if np.isfinite(V[:, :, SH]).any() else np.full(len(labels), np.nan)
        F = t[anomaly_field(hz)]; cF = np.r_[0.0, np.cumsum(np.where(np.isfinite(F), F, 0.0))]; cN = np.r_[0, np.cumsum(np.isfinite(F))]
        def zscore(yi, st, lead, span):
            def win(i):
                b = base[i, st] - lead; a = b - span
                if a < 0 or b > len(F): return np.nan
                c = cN[b] - cN[a]
                return (cF[b] - cF[a]) / c if c >= span * .8 else np.nan
            hist = np.array([win(i) for i in range(max(0, yi - 10), yi)]); now = win(yi); s = np.nanstd(hist) if np.isfinite(hist).sum() >= 3 else np.nan
            return (now - np.nanmean(hist)) / s if s and s > 1e-9 and np.isfinite(now) else np.nan
        Vfz = None
        if freeze:
            tf = dict(t); fi0 = ord_idx(t, freeze[0], 1, 1); fi1 = (freeze[1] - t["start"]).days
            Fz = np.full(t["n"], np.nan); Fz[fi0:fi1 + 1] = t[hz["field"]][fi0:fi1 + 1]; tf[hz["field"]] = Fz
            Vfz, _ = build_V(tf, hz, labels)
        for Y in test_labels:
            yi = Y - first_label
            if yi < 1: continue
            hist_lo = max(0, yi - 10); h30 = max(0, yi - 30); y30 = labels[h30:yi]
            # slope from labels Y-31..Y-2, whole city+hazard, all starts
            s_lo = max(0, yi - 31); xs = labels[s_lo:yi - 1]; ms = M[s_lo:yi - 1]; slope = 0.0
            if len(xs) >= 10 and np.isfinite(ms).sum() >= 10:
                keep = np.isfinite(ms) & (ms > 0 if not add else True)
                if keep.sum() >= 10: slope = np.polyfit(xs[keep], ms[keep] if add else np.log(ms[keep]), 1)[0]
            # pooled trend delta per target, E6
            delta = {}
            for ti, (tg, lo, hi, side) in enumerate(TARGETS):
                ds = []
                yd = yi - 1; hd = max(0, yd - 30)  # labels up to Y-2 only: a window of label Y-1 can end after an early sale in label Y (found by F3)
                if yd - hd >= 20:
                    rar = tg if side == "yes" else 1 - tg
                    for st in range(len(STARTS)):
                        a30 = V[hd:yd, st, SH - 7:SH + 8]; s30 = S(a30.ravel(), ge)
                        if s30.n < 100: continue
                        q = s30.line_at_rarity(rar)
                        last = S(V[max(hd, yd - 10):yd, st, SH - 7:SH + 8].ravel(), ge); prior = S(V[hd:max(hd, yd - 10), st, SH - 7:SH + 8].ravel(), ge)
                        if last.n and prior.n: ds.append(last.p(q) - prior.p(q))
                delta[ti] = float(np.mean(ds)) if ds else 0.0
            for st, (m, d) in enumerate(STARTS):
                if want is not None and (hid, Y, st) not in want: continue
                start_i = base[yi, st]; end_i = start_i + hz["days"] - 1
                if end_i >= last_data or start_i < 0: continue
                out_v = V[yi, st, SH]
                s10 = S(V[hist_lo:yi, st, SH - PRICE_SHIFT:SH + PRICE_SHIFT + 1].ravel(), ge)
                if s10.n == 0: continue
                pg = s10.grid(g)
                sets = {"E1": S(V[:yi, st, SH - 7:SH + 8].ravel(), ge), "E2": S(V[h30:yi, st, SH - 7:SH + 8].ravel(), ge),
                        "E3": S(V[hist_lo:yi, st, :].ravel(), ge), "E4": S(V[:yi, st, :].ravel(), ge), "E4b": S(V[h30:yi, st, :].ravel(), ge)}
                raw30 = V[h30:yi, st, SH - 7:SH + 8]; ages = (Y - y30)[:, None]
                if add: mv = raw30 + slope * ages; mvh = raw30 + .5 * slope * ages
                else: mv = raw30 * np.exp(slope * ages); mvh = raw30 * np.exp(.5 * slope * ages)
                s5, s5h = S(np.round(mv, 6).ravel(), ge), S(np.round(mvh, 6).ravel(), ge)
                raw_t = V[h30:yi, st, :].ravel()
                # in-sample: labels Y-9..Y, stale: Y-12..Y-3
                sis = S(V[max(0, yi - 9):yi + 1, st, SH - PRICE_SHIFT:SH + PRICE_SHIFT + 1].ravel(), ge); pis = sis.grid(g)
                ssl = S(V[max(0, yi - 12):max(0, yi - 2), st, SH - PRICE_SHIFT:SH + PRICE_SHIFT + 1].ravel(), ge) if yi >= 3 else None; pst = ssl.grid(g) if ssl else None
                sfz = None
                if Vfz is not None and dt.date(Y, m, d) > freeze[1]:
                    sfz = S(Vfz[max(0, yi - 11):yi + 1, st, SH - PRICE_SHIFT:SH + PRICE_SHIFT + 1].ravel(), ge); pfz = sfz.grid(g)
                z30 = zscore(yi, st, 30, 30); z7 = zscore(yi, st, 7, 7)
                nbs = [(S(vn[h30:yi, st, SH - 7:SH + 8].ravel(), ge), S(vn[max(h30, yi - 10):yi, st, SH - 7:SH + 8].ravel(), ge)) for vn in Vn]
                for ti, (tg, lo, hi, side) in enumerate(TARGETS):
                    k = pick(g, pg, tg, lo, hi, side)
                    r = dict(city=cid, hazard=hid, label=Y, st=st, month=m, ti=ti, end_i=int(end_i), void=not np.isfinite(out_v), slope=float(slope), z30=z30, z7=z7)
                    if k is not None:
                        ln = float(g[k]); r.update(line=ln, E0=float(pg[k]), n=s10.n, hit=float(np.nan if not np.isfinite(out_v) else (out_v >= ln if ge else out_v <= ln)), val=float(out_v))
                        for nm, ss in sets.items(): r[nm] = ss.p(ln)
                        r["E5"], r["E5h"] = s5.p(ln), s5h.p(ln)
                        e2 = r["E2"]; r["E6"] = float(np.clip(e2 + delta.get(ti, 0.0), 0, 1))
                        gp = gpd_p(raw_t, ln, ge); r["E7"] = gp if np.isfinite(gp) else r["E4b"]
                        if nbs and np.isfinite(e2):
                            dd = []
                            for a30, a10 in nbs:
                                if a30.n and a10.n:
                                    ql = a30.line_at_rarity(max(e2, 1e-3)); dd.append(a10.p(ql) - a30.p(ql))
                            r["E8"] = float(np.clip(e2 + np.mean(dd), 0, 1)) if dd else e2
                    ki = pick(g, pis, tg, lo, hi, side)
                    if ki is not None:
                        li = float(g[ki]); r.update(is_line=li, is_p=float(pis[ki]), is_n=sis.n, is_hit=float(np.nan if not np.isfinite(out_v) else (out_v >= li if ge else out_v <= li)))
                    if pst is not None:
                        ks = pick(g, pst, tg, lo, hi, side)
                        if ks is not None:
                            ls = float(g[ks]); r.update(st_line=ls, st_p=float(pst[ks]), st_n=ssl.n, st_hit=float(np.nan if not np.isfinite(out_v) else (out_v >= ls if ge else out_v <= ls)))
                    if sfz is not None:
                        kf = pick(g, pfz, tg, lo, hi, side)
                        if kf is not None:
                            lf = float(g[kf]); r.update(fr_line=lf, fr_p=float(pfz[kf]), fr_n=sfz.n, fr_hit=float(np.nan if not np.isfinite(out_v) else (out_v >= lf if ge else out_v <= lf)))
                    if "line" in r or "is_line" in r: rows.append(r)
    return pd.DataFrame(rows)
MAKERS = [(.008, 1.0, 25000, False, 0, 0, 0), (.03, .8, 500000, False, 0, 0, 0), (.03, 1.5, 40000, True, .008, .7, 100000), (.02, 1.1, 150000, False, 0, 0, 0)]
LANE = {"burst1h", "burst3h", "rain", "monsoon"}
def quote(p, n, lead, size, hazards, side="yes"):
    """Vector best quote: price a buyer pays on `side`. Mirrors quoteRFQ with neutral draws + replayQuotePrice."""
    p = np.asarray(p, float); n = np.asarray(n, float); lane = np.isin(np.asarray(hazards), list(LANE)); sign = 1 if side == "yes" else -1
    lead = min(lead, 45); best = np.full(p.shape, np.inf); sample = .1 / np.sqrt(np.maximum(n, 1)); rar = .02 * (1 - 2 * np.minimum(p, 1 - p))
    limits = [(b_, a_, l_) for b_, a_, l_, *_ in MAKERS]
    for b0, ap0, lim0, haslane, b1, ap1, lim1 in MAKERS:
        base = np.where(lane & haslane, b1, b0); ap = np.where(lane & haslane, ap1, ap0); lim = np.where(lane & haslane, lim1, lim0)
        sz = .02 * np.minimum(size / lim, 2); half = base + ap * (sample + .0003 * lead + rar + sz); mid = p + sign * .25 * ap * sz
        ok = lim >= min(size, 500000)
        if side == "yes": px = np.round(np.clip(mid + half, .02, .99), 3)
        else: px = 1 - np.round(np.clip(mid - half, .01, .98), 3)
        best = np.where(ok & (px < best), px, best)
    best[n < 5] = np.nan
    return best
def held_out_place(cid): return hashlib.sha256(cid.encode()).digest()[0] % 3 == 0
