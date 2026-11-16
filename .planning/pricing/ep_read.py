# A9 reads. Usage: ep_read.py <tag>. Writes results/ep_<tag>.json. Each read independent. EP_ARM and EP_TWIN override for the zero-difference check.
import json, os, sys, traceback, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
TAG = sys.argv[1]; EP, TW = os.environ.get("EP_ARM", "EP"), os.environ.get("EP_TWIN", "EP21"); ED = os.environ.get("EP_DIR", f"{ROOT}/era5p"); ONLY = os.environ.get("EP_CITIES")
C = ["city", "hazard", "label", "st", "month", "ti", "end_i", "E0", "E3", "E4", "E5h", "n", "hit", "line"]; KEY = ["city", "hazard", "label", "st"]; OUT = {"tag": TAG}
BK = f"{ROOT}/book"; EC = sorted(f[2:-8] for f in os.listdir(BK) if f.startswith("E_")); PC = sorted(f[len(EP) + 1:-8] for f in os.listdir(BK) if f.startswith(EP + "_"))
if ONLY: EC = [c for c in EC if c in ONLY.split(",")]; PC = [c for c in PC if c in ONLY.split(",")]
EC = [c for c in EC if c in PC]
def book(arm, patch=False, a1=False):
    import pyarrow.parquet as pq
    ds = []
    for c in PC:
        f = f"{BK}/{arm}_{c}.parquet"
        if os.path.exists(f):
            x = pd.read_parquet(f, columns=[k for k in C if k in pq.read_schema(f).names], filters=[("ti", "==", 0)])
            for k, ty in (("month", "int8"), ("st", "int8"), ("label", "int32"), ("end_i", "int32")): x[k] = x[k].astype(ty)
            ds.append(x[x.line.notna() & x.hit.notna() & (x.n >= 5)])
    d = pd.concat(ds, ignore_index=True)
    for k in ("city", "hazard"): d[k] = d[k].astype(str)
    if a1: d = a1_filter(d)
    days = d.hazard.map(lambda h: HAZ[h]["days"]).astype(float); d["ask"] = q4(d.E0, days, 30, 10000, d.hazard, .25, 0, shift=21) if patch else quote(d.E0, d.n, 30, 10000, d.hazard)
    for e in ("E3", "E4", "E5h"): d[e] = d[e].astype(float).fillna(d.E0.astype(float))
    d["E9b"] = (10 * d.E0 + 30 * d.E4) / 40; return d.drop(columns=["ti", "line", "end_i"], errors="ignore")
def ci(g):
    if not len(g) or g.ask.sum() == 0: return dict(n=len(g))
    multi = g.label.nunique() > 1 and g.city.nunique() > 1; b = lr_boot(g.hit.values, g.ask.values, g.label.values, g.city.values if multi else None); r = dict(n=len(g), cities=int(g.city.nunique()), hit=float(g.hit.mean()), p=float(g.E0.mean()), ask=float(g.ask.mean()), lr=b["lr"], lo=b["lo"], hi=b["hi"])
    if multi: r.update(lo2=b["lo2"], hi2=b["hi2"])
    r["word"] = "maker lost" if b["lo"] > 1 else ("maker made a margin" if b["hi"] < 1 else "can't tell"); return r
def pair(a, b, B=4000, seed=5):
    x = a.groupby("label")[["hit", "ask"]].sum().join(b.groupby("label")[["hit", "ask"]].sum(), lsuffix="_a", rsuffix="_b").values; ix = np.random.default_rng(seed).integers(0, len(x), (B, len(x))); s = x[ix].sum(1); dd = s[:, 0] / s[:, 1] - s[:, 2] / s[:, 3]
    return dict(diff=float(x[:, 0].sum() / x[:, 1].sum() - x[:, 2].sum() / x[:, 3].sum()), lo=float(np.quantile(dd, .025)), hi=float(np.quantile(dd, .975)))
def pct(r): return f'{r.get("lr", float("nan")) * 100:6.1f} ({r.get("lo", float("nan")) * 100:.1f}-{r.get("hi", float("nan")) * 100:.1f}; {r.get("lo2", float("nan")) * 100:.0f}-{r.get("hi2", float("nan")) * 100:.0f}) n={r.get("n", 0)} hit {r.get("hit", 0) * 100:.1f} p {r.get("p", 0) * 100:.1f} {r.get("word", "")}'
def pd3(d): return " | ".join(f"{k} {d[k]['diff'] * 100:+.1f} ({d[k]['lo'] * 100:+.1f} to {d[k]['hi'] * 100:+.1f})" for k in d)
PER = (("2015-2026 PRIMARY", 2015, 2026), ("2010-2016", 2010, 2016), ("2017-2024", 2017, 2024), ("2025-2026 no word", 2025, 2026), ("all", 2010, 2026))
def three(books, tag, cities):
    m = None
    for v in books.values():
        k = v[v.city.isin(cities)][KEY]; m = k if m is None else m.merge(k, on=KEY)
    B = {k: v.merge(m, on=KEY) for k, v in books.items()}; OUT[tag] = {"contracts": len(m), "cities": int(m.city.nunique())}; print(f"-- {tag}: shared contracts {len(m)} cities {m.city.nunique()}")
    for nm, lo, hi in PER:
        S = {k: v[(v.label >= lo) & (v.label <= hi)] for k, v in B.items()}; r = {k: ci(v) for k, v in S.items()}; r["diff"] = {f"EP-{k}": pair(S["EP"], S[k]) for k in S if k != "EP"}; r["haz"] = {}; print(nm); [print("  ", f"{k:4s}", pct(r[k])) for k in S]; print("   diff", pd3(r["diff"]))
        for h in sorted(S["EP"].hazard.unique()):
            T = {k: v[v.hazard == h] for k, v in S.items()}; t = {k: ci(v) for k, v in T.items()}; t["diff"] = {f"EP-{k}": pair(T["EP"], T[k]) for k in T if k != "EP"}; r["haz"][h] = t; print("     ", f"{h:8s}", " | ".join(f"{k} {t[k].get('lr', 0) * 100:.1f} ({t[k].get('lo', 0) * 100:.0f}-{t[k].get('hi', 0) * 100:.0f})" for k in T), "|", pd3(t["diff"]))
        OUT[tag][nm] = r
def read_primary():
    E = book("E"); F = book(EP); Pw = book("P", a1=True); three({"EP": F, "E": E, "P": Pw}, "primary_33", EC)
    if set(PC) - set(EC): three({"EP": F, "P": Pw}, "all_cities", PC)
    d = F[F.city.isin(EC)]; g = E[E.city.isin(EC)]; print("-- LR by label (EP, then E), all contracts of each hazard"); t = {a: v[v.hazard.isin(["calm", "heat", "monsoon", "wind", "burst1h", "burst3h"])].groupby(["hazard", "label"]).apply(lambda q: float(q.hit.sum() / q.ask.sum()), include_groups=False).unstack("hazard") for a, v in (("EP", d), ("E", g))}; OUT["by_label"] = {a: {h: {str(l): round(x, 3) for l, x in v[h].items()} for h in v} for a, v in t.items()}
    for a, v in t.items(): print(a); print((v * 100).round(0).astype("Int64").to_string())
def read_stations():
    if not any(f.startswith("SN_") for f in os.listdir(BK)): print("-- stations read skipped: no SN books"); return
    three({"EP": book(EP), "E": book("E"), "SN": book("SN")}, "stations_33", EC)
def read_words():
    print("-- demo vs patch, EP, all EP contracts of each hazard"); D, T = book(EP), book(TW, True); D, T = D[D.city.isin(EC)], T[T.city.isin(EC)]; OUT["words"] = {}
    for nm, lo in (("2015-2026", 2015), ("all", 2010)):
        a, b = D[D.label >= lo], T[T.label >= lo]; r = dict(demo=ci(a), patch=ci(b), haz={}); print(nm, "demo", pct(r["demo"]), "| patch", pct(r["patch"]))
        for h, q in a.groupby("hazard"): t = dict(demo=ci(q), patch=ci(b[b.hazard == h])); r["haz"][h] = t; print("   ", f"{h:8s}", "demo", pct(t["demo"]), "| patch", pct(t["patch"]))
        OUT["words"][nm] = r
def read_buyer():
    print("-- selective buyer: E3, E5h, E9b only, M1 and M2 not refit"); OUT["buyer"] = {}; B = {"EP demo": book(EP), "E demo": book("E"), "P demo": book("P", a1=True), "EP patch": book(TW, True), "E patch": book("E21", True)}; m = None
    for v in B.values():
        k = v[v.city.isin(EC)][KEY]; m = k if m is None else m.merge(k, on=KEY)
    for nm, lo in (("2015-2026", 2015), ("all", 2010)):
        for k, v in B.items():
            g = v.merge(m, on=KEY); g = g[g.label >= lo]; all_ = float(g.hit.sum() / g.ask.sum())
            for bu in ("E3", "E5h", "E9b"):
                s = g[g[bu].values > g.ask.values * 1.01]; r = dict(flow=all_, share=len(s) / len(g), **ci(s)); OUT["buyer"][f"{nm} {k} {bu}"] = r; print(f"{nm:10s} {k:9s} {bu:4s} all-flow {all_ * 100:5.1f} share {r['share'] * 100:4.1f}% buyer", pct(r))
def jumps():
    print("-- jumps: X minus POWER by city and year")
    def ep(c):
        z = np.load(f"{ED}/{c}_2000.npz"); return {k: np.round(np.asarray(z[k], float), 1) for k in ("tmax", "tmin", "rain", "wind")}
    F = ("wind", "tmax", "tmin", "dtr", "rain"); D0 = dt.date(2000, 1, 1); yrs = np.array([(D0 + dt.timedelta(days=i)).year for i in range(9795)]); G = {"EP": {f: {} for f in F}, "E": {f: {} for f in F}}
    for c in EC:
        p = load_power(c); o = (D0 - p["start"]).days; e5 = load_era5(c)
        for nm, s in (("EP", ep(c)), ("E", e5)):
            for f in F:
                a = s[f] if f != "dtr" else s["tmax"] - s["tmin"]; q = p[f] if f != "dtr" else p["tmax"] - p["tmin"]; gap = a[:9795] - q[o:o + 9795]
                G[nm][f][c] = {int(y): float(np.nanmean(gap[yrs == y])) for y in range(2010, 2027)}
    R = {}; rs = np.random.default_rng(9)
    for nm in G:
        R[nm] = {}
        for f in F:
            T = pd.DataFrame(G[nm][f]).T; s17 = (T[list(range(2017, 2024))].mean(axis=1) - T[list(range(2010, 2017))].mean(axis=1)).values; s24 = (T[2025] - T[list(range(2017, 2024))].mean(axis=1)).values
            b = lambda v: [float(np.median(v)), *[float(x) for x in np.quantile(np.median(rs.choice(v, (2000, len(v))), axis=1), [.025, .975])]]; R[nm][f] = dict(step2017=b(s17), step2024=b(s24), by_year={int(y): round(float(T[y].median()), 2) for y in T.columns})
            print(nm, f, "step2017 %.2f (%.2f to %.2f)" % tuple(R[nm][f]["step2017"]), "step2024 %.2f (%.2f to %.2f)" % tuple(R[nm][f]["step2024"]), " ".join(f"{str(y)[2:]}:{v:+.2f}" for y, v in R[nm][f]["by_year"].items()))
    OUT["jumps"] = R; TH = dict(wind=.5, tmax=.2, tmin=.2, dtr=.2); OUT["vanish"] = {f: {s: bool(abs(R["EP"][f][s][0]) < TH[f] and abs(R["EP"][f][s][0]) < abs(R["E"][f][s][0]) / 5) for s in ("step2017", "step2024")} for f in TH}; print("vanish rule", OUT["vanish"])
    S = {}
    for c in EC:
        fg = f"{ROOT}/ghcn_ncei/{c}.npz"
        if not os.path.exists(fg): continue
        z = np.load(fg); o = (D0 - dt.date(1951, 1, 1)).days; g = np.round(z["tmax"].astype(float), 1)[o:o + 9795]
        for nm, s in (("EP", ep(c)), ("E", load_era5(c))):
            gap = s["tmax"][:9795] - g; S.setdefault(nm, {})[c] = {int(y): (float(np.nanmean(gap[yrs == y])) if np.isfinite(gap[yrs == y]).sum() > 200 else np.nan) for y in range(2010, 2026)}
    OUT["minus_stations_tmax"] = {nm: {int(y): round(float(v), 2) for y, v in pd.DataFrame(q).T.median().items()} for nm, q in S.items()}; print("tmax minus stations, median", OUT["minus_stations_tmax"])
def checks():
    print("-- parity: pulled EP vs arm E's cmp era5 file"); OUT["cmp_parity"] = {}
    for c in ("london", "tokyo", "newyork"):
        if not os.path.exists(f"{ED}/{c}_2000.npz"): continue
        z = np.load(f"{ED}/{c}_2000.npz")
        for y in ("2016", "2024"):
            k = np.load(f"{ROOT}/era5/cmp_{c}_{y}_era5.npz"); o = (dt.date.fromisoformat(str(k["start"])) - dt.date(2000, 1, 1)).days; r = {f: float((np.abs(np.round(z[f][o:o + len(k[f])].astype(float), 1) - np.round(k[f].astype(float), 1)) < .051).mean()) for f in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h")}; OUT["cmp_parity"][f"{c}_{y}"] = r; print(c, y, r)
    fin = {}
    for c in EC:
        if os.path.exists(f"{ED}/{c}_2000.npz"):
            z = np.load(f"{ED}/{c}_2000.npz"); fin[c] = min(float(np.isfinite(z[f]).mean()) for f in ("tmax", "tmin", "rain", "wind", "gust", "r1h"))
    OUT["min_finite"] = min(fin.values()) if fin else None; print("cities", len(fin), "lowest finite share", OUT["min_finite"], [c for c, v in fin.items() if v < .999])
for f in (checks, read_primary, read_words, jumps, read_buyer, read_stations):
    try: f()
    except Exception: traceback.print_exc()
    sys.stdout.flush(); t = f"{HERE}/results/ep_{TAG}.json.tmp"; json.dump(OUT, open(t, "w"), indent=1, default=float); os.replace(t, f"{HERE}/results/ep_{TAG}.json")
print("EP-READ-DONE", TAG)
