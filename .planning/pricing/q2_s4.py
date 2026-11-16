# S4 search on dev labels (A5), source arm P (shift 7) and P21 (shift 21). Calibrated-by-hazard M4 fit on labels up to 2014, frozen. No held-out labels read unless mode=held.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
mode = sys.argv[1]
def q4(p, days, lead, size, hz, lam, rarity, side="yes", years=10, shift=7, base_scale=1.0):
    """S4 best ask. Same maker table. n_eff = years x (1 + 2 x shift / days)."""
    p = np.asarray(p, float); lane = np.isin(np.asarray(hz), list(LANE)); lead = min(lead, 45); neff = years * (1 + 2 * shift / np.asarray(days, float)); sample = lam * np.sqrt(np.clip(p * (1 - p), 0, None) / neff); rar = rarity * .02 * (1 - 2 * np.minimum(p, 1 - p)); best = np.full(p.shape, np.inf); sign = 1 if side == "yes" else -1
    for b0, ap0, lim0, haslane, b1, ap1, lim1 in MAKERS:
        base = np.where(lane & haslane, b1, b0) * base_scale; ap = np.where(lane & haslane, ap1, ap0); lim = np.where(lane & haslane, lim1, lim0); sz = .02 * np.minimum(size / lim, 2); half = base + ap * (sample + .0003 * lead + rar + sz); mid = p + sign * .25 * ap * sz
        ok = lim >= min(size, 500000); px = np.round(np.clip(mid + half, .02, .99), 3) if side == "yes" else 1 - np.round(np.clip(mid - half, .01, .98), 3); best = np.where(ok & (px < best), px, best)
    return best
def get(arm):
    d = load(arm, ["city", "hazard", "label", "st", "ti", "end_i", "line", "E0", "n", "hit"]); d = a1_filter(d[d.line.notna() & d.hit.notna() & (d.n >= 5)]); d = d[(d.ti < 6)].reset_index(drop=True); d["days"] = d.hazard.map(lambda h: HAZ[h]["days"]); d["hit"] = d.hit.astype(float); return d
def m4_fit(d):
    from sklearn.linear_model import LogisticRegression
    tr = d[(d.label <= 2014) & (~d.city.map(held_out_place))]; lg = lambda p: np.log(np.clip(p, .005, .995) / (1 - np.clip(p, .005, .995))); co = {}
    for h, g in tr.groupby("hazard"):
        m = LogisticRegression(C=100.0, max_iter=300).fit(lg(g.E0.values.astype(float)).reshape(-1, 1), g.hit.values); co[h] = (float(m.intercept_[0]), float(m.coef_[0, 0]))
    return co
def m4_apply(d, co):
    lg = np.log(np.clip(d.E0.values.astype(float), .005, .995) / (1 - np.clip(d.E0.values.astype(float), .005, .995))); a = d.hazard.map(lambda h: co[h][0]).values; b = d.hazard.map(lambda h: co[h][1]).values; return 1 / (1 + np.exp(-(a + b * lg)))
A = {"P": get("P"), "P21": get("P21")}; res = []; coefs = {k: m4_fit(v) for k, v in A.items()}; json.dump(coefs, open(f"{HERE}/results/m4_coefs.json", "w"), indent=1)
LS = [0, .1, .15, .2, .25, .3, .4, .5, .75, 1.0]
for arm, d in A.items():
    d["M4"] = m4_apply(d, coefs[arm]); shift = 21 if arm == "P21" else 7
    sub = d[d.label.between(2001, 2014)] if mode == "dev" else d[d.label >= 2015]
    Y, R = sub[sub.ti == 0], sub[sub.ti.isin([1, 2])]; HL = sorted(Y.hazard.unique())
    combos = [("E0", l, r, 1.0) for l in LS for r in (0, 1)] + [("M4", l, r, 1.0) for l in LS for r in (0, 1)] + [("E0", l, r, .5) for l in LS for r in (0, 1)] + [("M4", l, r, .5) for l in LS for r in (0, 1)]
    if mode != "dev":
        combos = json.load(open(f"{HERE}/results/s4_chosen.json"))[arm]
    for src, l, r, bs in combos:
        ay = q4(Y[src], Y.days, 30, 10000, Y.hazard, l, r, shift=shift, base_scale=bs); ar = q4(R[src], R.days, 30, 10000, R.hazard, l, r, shift=shift, base_scale=bs); hl = {h: float(Y.hit[Y.hazard == h].sum() / ay[(Y.hazard == h).values].sum()) for h in HL}
        rec = dict(arm=arm, src=src, lam=l, rar=r, bs=bs, ask=float(ay.mean()), half=float((ay - Y[src].values).mean()), lr=float(Y.hit.sum() / ay.sum()), rare=float(R.hit.sum() / ar.sum()), worst=max(hl, key=hl.get), worst_lr=max(hl.values()), **{"h_" + k: v for k, v in hl.items()})
        if mode != "dev": b = lr_boot(Y.hit.values, ay, Y.label.values, two_way=False); rec.update(lo=b["lo"], hi=b["hi"])
        res.append(rec)
T = pd.DataFrame(res); T.to_json(f"{HERE}/results/q2_s4_{mode}.json", orient="records", indent=1)
if mode == "dev":
    print("trials", len(T)); ch = {}
    for (a_, s_), g in T.groupby(["arm", "src"]):
        ok = g[(g.lr <= .9) & (g.worst_lr <= 1.0) & (g.rare <= .9)]
        print(a_, s_, "passing", len(ok))
        if len(ok):
            r = ok.sort_values("ask").iloc[0]; print("   ", dict(lam=r.lam, rar=r.rar, bs=r.bs, ask=round(r.ask, 4), half=round(r.half, 4), lr=round(r.lr, 3), rare=round(r.rare, 3), worst=r.worst, worst_lr=round(r.worst_lr, 3))); ch.setdefault(a_, []).append((s_, float(r.lam), int(r.rar), float(r.bs)))
    json.dump(ch, open(f"{HERE}/results/s4_chosen.json", "w"))
else:
    print(T[["arm", "src", "lam", "rar", "bs", "ask", "half", "lr", "lo", "hi", "rare", "worst", "worst_lr"] + [c for c in T if c.startswith("h_")]].round(3).to_string())
