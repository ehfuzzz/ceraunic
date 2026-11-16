# A8 reads. Runs on the box. Each read is independent so one failure doesn't lose the others.
import json, os, sys, traceback, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
C = ["city", "hazard", "label", "st", "month", "ti", "end_i", "E0", "n", "hit", "line"]; KEY = ["city", "hazard", "label", "st"]; EC = sorted(f[2:-8] for f in os.listdir(f"{ROOT}/book") if f.startswith("E_")); OUT = {}
def book(arm, patch=False, a1=False):
    d = load(arm, C); d = d[d.ti == 0]; d = d[d.line.notna() & d.hit.notna() & (d.n >= 5)].copy()
    for k in ("city", "hazard"): d[k] = d[k].astype(str)
    if a1: d = a1_filter(d)
    days = d.hazard.map(lambda h: HAZ[h]["days"]).astype(float)
    d["ask"] = q4(d.E0, days, 30, 10000, d.hazard, .25, 0, shift=21) if patch else quote(d.E0, d.n, 30, 10000, d.hazard); return d.drop(columns=["ti", "line", "end_i"])
def ci(g):
    if not len(g) or g.ask.sum() == 0: return dict(n=len(g))
    multi = g.label.nunique() > 1 and g.city.nunique() > 1; b = lr_boot(g.hit.values, g.ask.values, g.label.values, g.city.values if multi else None); r = dict(n=len(g), hit=float(g.hit.mean()), p=float(g.E0.mean()), ask=float(g.ask.mean()), lr=b["lr"], lo=b["lo"], hi=b["hi"]);
    if multi: r.update(lo2=b["lo2"], hi2=b["hi2"])
    r["word"] = "maker lost" if b["lo"] > 1 else ("maker made a margin" if b["hi"] < 1 else "can't tell"); return r
def pair(a, b, B=4000, seed=5):
    """a and b hold the same keys. Year-block interval on LR(a) - LR(b), years drawn together."""
    x = a.groupby("label")[["hit", "ask"]].sum().join(b.groupby("label")[["hit", "ask"]].sum(), lsuffix="_a", rsuffix="_b").values; ix = np.random.default_rng(seed).integers(0, len(x), (B, len(x))); s = x[ix].sum(1); dd = s[:, 0] / s[:, 1] - s[:, 2] / s[:, 3]
    return dict(diff=float(x[:, 0].sum() / x[:, 1].sum() - x[:, 2].sum() / x[:, 3].sum()), lo=float(np.quantile(dd, .025)), hi=float(np.quantile(dd, .975)))
def same(a, b): m = a[KEY].merge(b[KEY], on=KEY); return a.merge(m, on=KEY), b.merge(m, on=KEY)
PER = (("2010-2016", 2010, 2016), ("2017-2024", 2017, 2024), ("2025-2026", 2025, 2026), ("all", 2010, 2026))
def pct(r): return f'{r.get("lr", float("nan")) * 100:6.1f} ({r.get("lo", float("nan")) * 100:.0f}-{r.get("hi", float("nan")) * 100:.0f}) n={r.get("n", 0)} hit {r.get("hit", 0) * 100:.1f} p {r.get("p", 0) * 100:.1f}'
def read1():
    E = book("E"); P = book("P", a1=True); P = P[P.city.isin(EC)]; OUT["E_vs_P"] = {}
    print("-- read 1: E vs P on the same contracts, 33 cities")
    for nm, lo, hi in PER:
        a, b = same(E[(E.label >= lo) & (E.label <= hi)], P[(P.label >= lo) & (P.label <= hi)]); r = dict(E=ci(a), P=ci(b), diff=pair(a, b)); r["haz"] = {}
        print(nm, "E", pct(r["E"]), "| P", pct(r["P"]), "| diff %.1f (%.1f to %.1f)" % tuple(100 * r["diff"][k] for k in ("diff", "lo", "hi")))
        for h, q in a.groupby("hazard"):
            w = b[b.hazard == h]; t = dict(E=ci(q), P=ci(w), diff=pair(q, w)); r["haz"][h] = t; print("   ", f"{h:8s}", "E", pct(t["E"]), "| P", pct(t["P"]), "| diff %.1f (%.1f to %.1f)" % tuple(100 * t["diff"][k] for k in ("diff", "lo", "hi")))
        OUT["E_vs_P"][nm] = r
    SN = book("SN"); SN = SN[SN.city.isin(EC)]; OUT["E_vs_SN"] = {}; print("-- read 1b: E vs stations (SN) on the same contracts")
    for nm, lo, hi in PER:
        a, b = same(E[(E.label >= lo) & (E.label <= hi)], SN[(SN.label >= lo) & (SN.label <= hi)]); r = dict(E=ci(a), SN=ci(b), diff=pair(a, b), cities=int(a.city.nunique()), haz={}); print(nm, "cities", r["cities"], "E", pct(r["E"]), "| SN", pct(r["SN"]), "| diff %.1f (%.1f to %.1f)" % tuple(100 * r["diff"][k] for k in ("diff", "lo", "hi")))
        for h, q in a.groupby("hazard"):
            w = b[b.hazard == h]; t = dict(E=ci(q), SN=ci(w), diff=pair(q, w)); r["haz"][h] = t; print("   ", f"{h:8s}", "E", pct(t["E"]), "| SN", pct(t["SN"]), "| diff %.1f (%.1f to %.1f)" % tuple(100 * t["diff"][k] for k in ("diff", "lo", "hi")))
        OUT["E_vs_SN"][nm] = r
    print("-- read 1c: E by label and hazard, hit minus chance in points, LR"); q = E.groupby(["label", "hazard"]).apply(lambda g: pd.Series(dict(gap=100 * (g.hit.mean() - g.E0.mean()), lr=100 * g.hit.sum() / g.ask.sum())), include_groups=False).unstack("hazard"); print(q["lr"].round(0).astype("Int64").to_string()); OUT["E_by_label_haz"] = {str(k): v for k, v in q["lr"].round(1).to_dict(orient="index").items()}
def read2():
    print("-- read 2: source x history, 16 demo cities, labels 2020-2025, shared contracts"); B = {"D": book("D"), "E": book("E"), "Dp": book("Dp"), "P": book("P", a1=True)}; B = {k: v[(v.label >= 2020) & (v.label <= 2025) & v.city.isin(DEMO16)] for k, v in B.items()}
    m = B["D"][KEY]
    for v in B.values(): m = m.merge(v[KEY], on=KEY)
    OUT["two_by_two"] = {"contracts": len(m)}; print("shared contracts", len(m))
    for h in [None, "heat", "cold", "rain", "dry", "monsoon", "drought", "wind", "calm", "swing", "snow"]:
        t = {}
        for k, v in B.items(): g = v.merge(m, on=KEY); g = g[g.hazard == h] if h else g; t[k] = ci(g)
        OUT["two_by_two"][h or "all"] = t; print(f'{h or "all":8s}', " | ".join(f"{k} {t[k].get('lr', 0) * 100:.1f} ({t[k].get('lo', 0) * 100:.0f}-{t[k].get('hi', 0) * 100:.0f})" for k in t), "n", t["D"].get("n"))
def read3():
    print("-- read 3: E 2015-2026, 16 demo cities vs other 17, P on same contracts"); E = book("E"); P = book("P", a1=True); P = P[P.city.isin(EC)]; E = E[E.label >= 2015]; P = P[P.label >= 2015]; a, b = same(E, P); OUT["demo_vs_other"] = {}
    for nm, f in (("demo16", a.city.isin(DEMO16)), ("other17", ~a.city.isin(DEMO16))):
        c = set(a[f].city); r = dict(E=ci(a[f]), P=ci(b[b.city.isin(c)])); OUT["demo_vs_other"][nm] = r; print(nm, "E", pct(r["E"]), "| P", pct(r["P"]))
        for h in ("heat", "cold", "rain", "monsoon", "wind", "calm"):
            g = a[f & (a.hazard == h)]; w = b[b.city.isin(c) & (b.hazard == h)]; r[h] = dict(E=ci(g), P=ci(w)); print("   ", h, "E", pct(r[h]["E"]), "| P", pct(r[h]["P"]))
        for nm2, lo, hi in PER[:3]:
            g = E[E.city.isin(c) & (E.label >= lo) & (E.label <= hi)]; r[nm2] = ci(g); print("    E", nm2, pct(r[nm2]))
    print("E all 2010-2016 by group too (2015 on is above; pre-2015 demo cities are pulled, not the table)")
def read4():
    print("-- read 4: demo vs patch on E by hazard"); D, F = book("E"), book("E21", True); OUT["patch"] = {}
    for nm, lo in (("all", 2010), ("2015-2026", 2015)):
        a, b = D[D.label >= lo], F[F.label >= lo]; r = dict(demo=ci(a), patch=ci(b), haz={}); print(nm, "demo", pct(r["demo"]), r["demo"]["word"], "| patch", pct(r["patch"]), r["patch"]["word"], "two-way", round(r["patch"]["lo2"] * 100, 1), round(r["patch"]["hi2"] * 100, 1))
        for h, q in a.groupby("hazard"): t = dict(demo=ci(q), patch=ci(b[b.hazard == h])); r["haz"][h] = t; print("   ", f"{h:8s}", "demo", pct(t["demo"]), t["demo"]["word"], "| patch", pct(t["patch"]), t["patch"]["word"])
        OUT["patch"][nm] = r
def read5():
    print("-- read 5a: pulled best_match vs demo table on the cmp dates"); OUT["parity"] = {}
    for c, y in [(c, y) for c in ("london", "newyork", "tokyo") for y in ("2016", "2024")]:
        z = np.load(f"{ROOT}/era5/cmp_{c}_{y}_best_match.npz"); d0 = dt.date.fromisoformat(str(z["start"])); T = load_demo(c); off = (d0 - T["start"]).days; r = {}
        for k in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h"):
            a = np.round(z[k].astype(float), 1); b = np.asarray(T[k], float)[off:off + len(a)]; n = min(len(a), len(b)); ok = np.isfinite(a[:n]) & np.isfinite(b[:n]); r[k] = dict(n=int(ok.sum()), exact=float((np.abs(a[:n][ok] - b[:n][ok]) < .051).mean()), mean_diff=float(np.mean(a[:n][ok] - b[:n][ok])), corr=float(np.corrcoef(a[:n][ok], b[:n][ok])[0, 1]) if ok.sum() > 2 and np.std(b[:n][ok]) > 0 else None)
        OUT["parity"][f"{c}_{y}"] = r; print(c, y, {k: (round(v["exact"], 3), round(v["mean_diff"], 3)) for k, v in r.items()})
    print("-- read 5b: load_era5 vs table, demo cities, 2015-01-01 to table end"); bad = {}
    for c in EC:
        if c not in DEMO16: continue
        t, T = load_era5(c), load_demo(c); off = (T["start"] - t["start"]).days
        for k in ("tmax", "rain", "wind", "gust", "r1h", "snow"):
            b = np.round(np.asarray(T[k], float), 1); a = t[k][off:off + len(b)]; n = int((~((a == b) | (np.isnan(a) & np.isnan(b)))).sum())
            if n: bad[f"{c}.{k}"] = n
    OUT["load_vs_table"] = bad; print("differences", bad or "none")
    print("-- read 5c: E minus POWER by year, median across cities"); F = ("tmax", "tmin", "rain", "wind", "dtr"); Y = {g: {f: {} for f in F} for g in ("demo16", "other17")}
    for c in EC:
        g = "demo16" if c in DEMO16 else "other17"; e = load_era5(c); p = load_power(c); off = (e["start"] - p["start"]).days; yrs = np.array([(e["start"] + dt.timedelta(days=i)).year for i in range(e["n"])])
        for f in F:
            a = e[f] if f != "dtr" else e["tmax"] - e["tmin"]; pp = p[f] if f != "dtr" else p["tmax"] - p["tmin"]; pp = pp[off:off + len(a)]; n = min(len(a), len(pp)); gap = a[:n] - pp[:n]
            for y in range(2010, 2027):
                m = (yrs[:n] == y) & np.isfinite(gap)
                if m.sum() > 200: Y[g][f].setdefault(y, []).append(float(np.mean(gap[m])))
    OUT["e_minus_p"] = {g: {f: {y: round(float(np.median(v)), 2) for y, v in sorted(q.items())} for f, q in w.items()} for g, w in Y.items()}
    for g, w in OUT["e_minus_p"].items():
        for f, q in w.items(): print(g, f, " ".join(f"{str(y)[2:]}:{v:+.2f}" for y, v in q.items()))
    print("-- read 5d: joins in demo cities, mean of field in 365 days before vs after, minus the same for POWER"); J = {}
    for c in EC:
        if c not in DEMO16: continue
        e = load_era5(c); p = load_power(c); off = (e["start"] - p["start"]).days
        for nm, day in (("2014-15", dt.date(2015, 1, 1)), ("2025-11", dt.date(2025, 11, 1))):
            i = (day - e["start"]).days; w = 300
            for f in ("tmax", "tmin", "rain", "wind"):
                a = e[f]; pp = p[f][off:off + len(a)]; J.setdefault((nm, f), []).append(float((np.nanmean(a[i:i + w]) - np.nanmean(pp[i:i + w])) - (np.nanmean(a[i - w:i]) - np.nanmean(pp[i - w:i]))))
    OUT["joins"] = {f"{k[0]} {k[1]}": dict(median=round(float(np.median(v)), 2), lo=round(float(np.min(v)), 2), hi=round(float(np.max(v)), 2)) for k, v in J.items()}; print(OUT["joins"])
for f in (read5, read4, read2, read3, read1):
    try: f()
    except Exception: traceback.print_exc()
    sys.stdout.flush(); json.dump(OUT, open(f"{HERE}/results/e_read.json", "w"), indent=1, default=float)
print("E-READ-DONE")
