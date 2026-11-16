import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
arm = sys.argv[1] if len(sys.argv) > 1 else "P"
COLS = ["city", "hazard", "label", "month", "ti", "end_i", "line", "E0", "n", "hit", "is_p", "is_n", "is_hit", "st_p", "st_n", "st_hit", "fr_p", "fr_n", "fr_hit"]
D = load(arm, COLS)
if arm == "P": D = a1_filter(D)
D["region"] = D.city.map(lambda c: CM[c]["region"]); D["climate"] = D.city.map(lambda c: CM[c]["climate"]); D["alat"] = D.city.map(lambda c: abs(CM[c]["lat"]))
res = {"arm": arm}
m_off = (D.line.notna() & (D.n >= 5)).values  # n < 5: every maker declines
res["coverage"] = {"rows": len(D), "offered": int(m_off.sum()), "void": int((m_off & D.hit.isna().values).sum())}
FrD = D[(D.ti == 0) & D.fr_hit.notna() & D.fr_p.notna()].copy() if "fr_hit" in D.columns else None
A = D[m_off & D.hit.notna().values].copy(); del D
main_lo = 1991 if arm == "P" else (1961 if arm == "S" else 2020)
Y = A[(A.ti == 0)].copy(); Y["ask"] = quote(Y.E0, Y.n, 30, 10000, Y.hazard)
def era(lo, hi): return Y[(Y.label >= lo) & (Y.label <= hi)]
rows = [lr_row("All test years", Y, Y.ask.values)]
for nm, lo, hi in [("1991-2004", 1991, 2004), ("2005-2014", 2005, 2014), ("2015-2026", 2015, 2026)] + ([("1961-1990", 1961, 1990)] if arm == "S" else []):
    g = era(lo, hi)
    if len(g): rows.append(lr_row(nm, g, g.ask.values))
res["main"] = rows
# per hazard
hz = []
for h, g in Y.groupby("hazard"): hz.append(lr_row(h, g, g.ask.values))
sig_gt = bh([r["p_gt100"] for r in hz]); sig_lt = bh([r["p_lt100"] for r in hz])
for r, a, b in zip(hz, sig_gt, sig_lt): r["bh_lost"] = bool(a); r["bh_margin"] = bool(b)
res["hazard"] = hz
hz2 = []
for h, g in era(2015, 2026).groupby("hazard"): hz2.append(lr_row(h + " 2015-2026", g, g.ask.values))
sig_gt = bh([r["p_gt100"] for r in hz2]) if hz2 else []; sig_lt = bh([r["p_lt100"] for r in hz2]) if hz2 else []
for r, a, b in zip(hz2, sig_gt, sig_lt): r["bh_lost"] = bool(a); r["bh_margin"] = bool(b)
res["hazard_recent"] = hz2
res["region"] = [lr_row(k, g, g.ask.values) for k, g in Y.groupby("region")]; res["climate"] = [lr_row(k, g, g.ask.values) for k, g in Y.groupby("climate")]
res["region_recent"] = [lr_row(k, g, g.ask.values) for k, g in era(2015, 2026).groupby("region")]
# rarity
rar = []
for ti, tg in enumerate(TARGETS):
    g = A[A.ti == ti]
    if tg[3] == "yes":
        a = quote(g.E0, g.n, 30, 10000, g.hazard); rar.append(lr_row(f"target {int(tg[0]*100)}%", g, a, two=False))
        g2 = g[g.label >= 2015]; a2 = quote(g2.E0, g2.n, 30, 10000, g2.hazard); rar.append(lr_row(f"target {int(tg[0]*100)}% 2015-2026", g2, a2, two=False))
    else:
        pay = 1 - g.hit.values; a = quote(g.E0, g.n, 30, 10000, g.hazard, "no"); g3 = g.assign(hit=pay, E0=1 - g.E0); rar.append(lr_row("no-side, pays 15%", g3, a, two=False))
res["rarity"] = rar
# realised rarity bins by priced chance, all ladder yes rows
L = A.loc[A.ti < 6, ["city", "label", "hazard", "E0", "n", "hit"]].copy(); L["ask"] = quote(L.E0, L.n, 30, 10000, L.hazard); L["bin"] = pd.cut(L.E0, [0, .03, .05, .1, .15, .2, .3, .4, .6, .8], include_lowest=True)
res["calib"] = [lr_row(str(k), g, g.ask.values, two=False) for k, g in L.groupby("bin", observed=True)]
del L
# lead and size
res["lead"] = [lr_row(f"lead {l}", Y, quote(Y.E0, Y.n, l, 10000, Y.hazard), two=False) for l in (7, 14, 30, 60, 90)]
res["size"] = [lr_row(f"size ${s:,}", Y, quote(Y.E0, Y.n, 30, s, Y.hazard), two=False) for s in (1000, 10000, 100000)]
res["hazard_size_1k"] = [lr_row(k, g, quote(g.E0, g.n, 30, 1000, g.hazard), two=False) for k, g in Y.groupby("hazard")]
# in-sample vs walk-forward on same keys
K = A[(A.ti == 0) & A.is_hit.notna() & A.is_p.notna()].copy()
K["ask_wf"] = quote(K.E0, K.n, 30, 10000, K.hazard); K["ask_is"] = quote(K.is_p, K.is_n, 30, 10000, K.hazard)
K["d_lr"] = 0.0
rs = np.random.default_rng(3); tb = K.groupby("label").agg(p=("hit", "sum"), q=("ask_wf", "sum"), pi=("is_hit", "sum"), qi=("ask_is", "sum")).values; ix = rs.integers(0, len(tb), (2000, len(tb))); s = tb[ix].sum(1); dlr = s[:, 0] / s[:, 1] - s[:, 2] / s[:, 3]
res["is_vs_wf"] = dict(contracts=len(K), lr_wf=float(tb[:, 0].sum() / tb[:, 1].sum()), lr_is=float(tb[:, 2].sum() / tb[:, 3].sum()), gap=float(tb[:, 0].sum() / tb[:, 1].sum() - tb[:, 2].sum() / tb[:, 3].sum()), lo=float(np.quantile(dlr, .025)), hi=float(np.quantile(dlr, .975)), hit_wf=float(K.hit.mean()), p_wf=float(K.E0.mean()), hit_is=float(K.is_hit.mean()), p_is=float(K.is_p.mean()), bias_wf=gap_boot((K.hit - K.E0).values, K.label.values), bias_is=gap_boot((K.is_hit - K.is_p).values, K.label.values))
res["is_vs_wf_haz"] = []
for h, g in K.groupby("hazard"):
    res["is_vs_wf_haz"].append(dict(hazard=h, lr_wf=float(g.hit.sum() / g.ask_wf.sum()), lr_is=float(g.is_hit.sum() / g.ask_is.sum()), bias_wf=float((g.hit - g.E0).mean()), bias_is=float((g.is_hit - g.is_p).mean())))
# trend, hit minus priced per label
tr = []
for h, g in Y.groupby("hazard"):
    b = g.assign(x=g.hit - g.E0).groupby("label").x.mean(); sl = np.polyfit(b.index.values, b.values, 1)[0] * 10
    rs = np.random.default_rng(4); idx = rs.integers(0, len(b), (2000, len(b))); ss = np.array([np.polyfit(b.index.values[i], b.values[i], 1)[0] * 10 if len(set(i)) > 2 else np.nan for i in idx])
    row = dict(hazard=h, bias_all=float(g.hit.mean() - g.E0.mean()), slope_per_decade=float(sl), lo=float(np.nanquantile(ss, .025)), hi=float(np.nanquantile(ss, .975)))
    for nm, lo, hi in [("e91", 1991, 2004), ("e05", 2005, 2014), ("e15", 2015, 2026)]:
        q = g[(g.label >= lo) & (g.label <= hi)]; row[nm] = float(q.hit.mean() - q.E0.mean()) if len(q) else np.nan
    tr.append(row)
res["trend"] = tr
res["by_label"] = [dict(label=int(k), hit=float(g.hit.mean()), p=float(g.E0.mean()), lr=float(g.hit.sum() / g.ask.sum()), n=len(g), heat_gap=float((g[g.hazard == "heat"].hit - g[g.hazard == "heat"].E0).mean()) if (g.hazard == "heat").any() else np.nan) for k, g in Y.groupby("label")]
lat = []
for h in ("heat", "cold"):
    for nm, lo, hi in (("tropics <23.5", 0, 23.5), ("mid 23.5-45", 23.5, 45), ("high >45", 45, 90)):
        g = Y[(Y.hazard == h) & (Y.alat >= lo) & (Y.alat < hi)]
        if len(g): lat.append(dict(hazard=h, band=nm, contracts=len(g), bias=float(g.hit.mean() - g.E0.mean()), bias_recent=float(g[g.label >= 2015].hit.mean() - g[g.label >= 2015].E0.mean()) if (g.label >= 2015).any() else np.nan, lr=float(g.hit.sum() / g.ask.sum()), lr_recent=float(g[g.label >= 2015].hit.sum() / g[g.label >= 2015].ask.sum()) if (g.label >= 2015).any() else np.nan))
res["lat"] = lat
# stale table
St = A[(A.ti == 0) & A.st_hit.notna() & A.st_p.notna()].copy(); St["ask_st"] = quote(St.st_p, St.st_n, 30, 10000, St.hazard)
res["stale"] = lr_boot(St.st_hit.values, St.ask_st.values, St.label.values); res["stale"]["hit"] = float(St.st_hit.mean()); res["stale"]["p"] = float(St.st_p.mean())
res["stale_haz"] = [dict(hazard=h, lr=float(g.st_hit.sum() / g.ask_st.sum()), bias=float((g.st_hit - g.st_p).mean()), lr_recent=float(g[g.label >= 2015].st_hit.sum() / g[g.label >= 2015].ask_st.sum()) if (g.label >= 2015).any() else np.nan) for h, g in St.groupby("hazard")]
# fresh block: table frozen 2025-10-31, windows from Nov 2025 on
if FrD is not None:
    Fr = FrD
    if len(Fr):
        Fr["ask"] = quote(Fr.fr_p, Fr.fr_n, 30, 10000, Fr.hazard)
        res["fresh"] = dict(contracts=len(Fr), months=int(Fr.groupby(["label", "month"]).ngroups), hit=float(Fr.fr_hit.mean()), p=float(Fr.fr_p.mean()), ask=float(Fr.ask.mean()), lr=float(Fr.fr_hit.sum() / Fr.ask.sum()))
        rs = np.random.default_rng(5); t = Fr.groupby(["label", "month"]).agg(a=("fr_hit", "sum"), b=("ask", "sum")).values; ix = rs.integers(0, len(t), (2000, len(t))); s = t[ix].sum(1); res["fresh"].update(lo_month=float(np.quantile(s[:, 0] / s[:, 1], .025)), hi_month=float(np.quantile(s[:, 0] / s[:, 1], .975)))
        res["fresh_haz"] = [dict(hazard=h, contracts=len(g), hit=float(g.fr_hit.mean()), p=float(g.fr_p.mean()), lr=float(g.fr_hit.sum() / g.ask.sum())) for h, g in Fr.groupby("hazard")]
json.dump(res, open(f"{HERE}/results/q1_{arm}.json", "w"), indent=1, default=float)
c = lambda r: f"{r['cell']:26s} n={r['contracts']:7d} hit={r['hit']:.3f} p={r['chance']:.3f} ask={r['ask']:.3f} LR={r['lr']*100:6.1f} [{r['lo']*100:5.1f},{r['hi']*100:5.1f}] {('['+format(r['lo2']*100,'.0f')+','+format(r['hi2']*100,'.0f')+']') if 'lo2' in r else ''} {r['verdict']}"
for k in ("main", "hazard", "hazard_recent", "region", "climate", "rarity", "calib", "lead", "size"):
    print("--", k)
    for r in res[k]: print(c(r))
print("-- is/wf", {k: (round(v, 4) if isinstance(v, float) else v) for k, v in res["is_vs_wf"].items()})
for r in res["is_vs_wf_haz"]: print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()})
print("-- trend");
for r in res["trend"]: print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()})
print("-- lat");
for r in res["lat"]: print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()})
print("-- stale", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in res["stale"].items()})
for r in res["stale_haz"]: print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()})
if "fresh" in res:
    print("-- fresh", res["fresh"]); [print(r) for r in res["fresh_haz"]]
