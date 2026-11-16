import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import importlib.util as iu
src = open(f"{HERE}/q2_s4.py").read(); i = src.index("def q4("); j = src.index("def get(arm):"); exec(src[i:j])
mode = sys.argv[1]
d = pd.read_parquet(f"{ROOT}/book/preds_P21.parquet"); d = d[(d.ti < 6) & (d.n >= 5)].copy(); d["days"] = d.hazard.map(lambda h: HAZ[h]["days"]); d["hit"] = d.hit.astype(float); co = json.load(open(f"{HERE}/results/m4_coefs.json"))["P21"]
lg = np.log(np.clip(d.E0.values.astype(float), .005, .995) / (1 - np.clip(d.E0.values.astype(float), .005, .995))); d["M4"] = 1 / (1 + np.exp(-(d.hazard.map(lambda h: co[h][0]).values + d.hazard.map(lambda h: co[h][1]).values * lg)))
for c in ("E0", "E5h", "M1", "M2", "E5", "E2", "E4"): d[c] = d[c].astype(float).fillna(d.E0.astype(float))
sub = d[(d.label <= 2014)] if mode == "dev" else d[d.label >= 2015]
Y, R = sub[sub.ti == 0], sub[sub.ti.isin([1, 2])]; HL = sorted(Y.hazard.unique()); res = []
if mode == "dev": combos = [(s, l, r, b) for s in ("E0", "M4", "M2") for l in (0, .25, .5, .75, 1, 1.5, 2) for r in (0, 1) for b in (.5, 1, 1.5, 2)]
else: combos = [tuple(x) for x in json.load(open(f"{HERE}/results/s4b_chosen.json"))]
for s, l, r, b in combos:
    ay = q4(Y[s], Y.days, 30, 10000, Y.hazard, l, r, shift=21, base_scale=b); ar = q4(R[s], R.days, 30, 10000, R.hazard, l, r, shift=21, base_scale=b); hl = {h: float(Y.hit[Y.hazard == h].sum() / ay[(Y.hazard == h).values].sum()) for h in HL}
    rec = dict(src=s, lam=l, rar=r, bs=b, ask=float(ay.mean()), half=float((ay - Y[s].values).mean()), lr=float(Y.hit.sum() / ay.sum()), rare=float(R.hit.sum() / ar.sum()), worst=max(hl, key=hl.get), worst_lr=max(hl.values()), **{"h_" + k: v for k, v in hl.items()})
    for buyer in ("M2", "E5h", "M1"):
        if buyer == s: rec["inf_" + buyer] = np.nan; rec["share_" + buyer] = 0.0; continue
        m = Y[buyer].values > ay * 1.01; rec["share_" + buyer] = float(m.mean()); rec["inf_" + buyer] = float(Y.hit.values[m].sum() / ay[m].sum()) if m.sum() > 100 else np.nan
    if mode != "dev": bb = lr_boot(Y.hit.values, ay, Y.label.values, two_way=False); rec.update(lo=bb["lo"], hi=bb["hi"])
    res.append(rec)
T = pd.DataFrame(res); T.to_json(f"{HERE}/results/q2_s4b_{mode}.json", orient="records", indent=1)
show = ["src", "lam", "rar", "bs", "ask", "half", "lr", "rare", "worst", "worst_lr", "inf_M2", "share_M2", "inf_E5h", "inf_M1"]
if mode == "dev":
    print("trials", len(T)); ok = T[(T.lr <= .9) & (T.worst_lr <= 1) & (T.rare <= .9) & ((T.inf_M2 <= 1) | T.inf_M2.isna())]
    print("pass a-d", len(ok)); print(ok.sort_values(["src", "ask"]).groupby("src").head(2)[show].round(3).to_string())
    near = T[(T.lr <= .9) & (T.worst_lr <= 1) & (T.rare <= .9)].sort_values("inf_M2").groupby("src").head(3); print("closest on d"); print(near[show].round(3).to_string())
    pick = []
    for s, g in ok.groupby("src"): r = g.sort_values("ask").iloc[0]; pick.append([s, float(r.lam), int(r.rar), float(r.bs)])
    for s, l, r, b in [("E0", 0, 0, .5), ("E0", .25, 0, 1), ("E0", .5, 0, 1), ("E0", 1, 0, 1)]: pick.append([s, l, r, b])
    json.dump(pick, open(f"{HERE}/results/s4b_chosen.json", "w"))
else:
    print(T[show + ["lo", "hi"] + ["h_" + h for h in HL]].round(3).to_string())
