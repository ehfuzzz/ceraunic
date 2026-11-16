import sys, os, itertools, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
mode = sys.argv[1]  # dev or held
D = pd.read_parquet(f"{ROOT}/book/preds_P.parquet"); 
D = D[(D.label <= 2014)] if mode == "dev" else D[D.label >= 2015]
for e in ["E0", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8"]: D[e] = D[e].astype(float).fillna(D.E0.astype(float))
D["E9a"] = (10 * D.E0 + 10 * D.E4) / 20; D["E9b"] = (10 * D.E0 + 30 * D.E4) / 40; D["E8h"] = .5 * (D.E8 + D.E0)
D = D[(D.ti < 6) & (D.n >= 5)].copy(); D["hit"] = D.hit.astype(float)
if mode == "held":
    ALL = ["E0", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8", "E8h", "E9a", "E9b", "C1", "M1", "M2", "M3"]
    P_ = pd.read_parquet(f"{ROOT}/book/preds_P.parquet"); P_ = P_[P_.label >= 2015]
    for e in ["E0", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8"]: P_[e] = P_[e].astype(float).fillna(P_.E0.astype(float))
    P_["E9a"] = (10 * P_.E0 + 10 * P_.E4) / 20; P_["E9b"] = (10 * P_.E0 + 30 * P_.E4) / 40; P_["E8h"] = .5 * (P_.E8 + P_.E0)
    y = P_.hit.values.astype(float); rows = []
    def ll(p): p = np.clip(p.astype(float), .005, .995); return -(y * np.log(p) + (1 - y) * np.log(1 - p))
    base = ll(P_.E0.values); hp = P_.held_place.values
    for e in ALL:
        l = ll(P_[e].values); d = l - base; t = pd.DataFrame(dict(d=d, l=P_.label.values)).groupby("l").d.agg(["sum", "count"]).values; rs = np.random.default_rng(1); ix = rs.integers(0, len(t), (2000, len(t))); s = t[ix].sum(1); g = s[:, 0] / s[:, 1]
        row = dict(est=e, logloss=float(l.mean()), brier=float(((P_[e].values - y) ** 2).mean()), bias=float((y - P_[e].values).mean()), vs_E0=float(d.mean()), lo=float(np.quantile(g, .025)), hi=float(np.quantile(g, .975)), ll_heldplace=float(l[hp].mean()), rare_bias=float((y - P_[e].values)[(P_.ti.isin([1, 2])).values].mean()))
        for h, gg in P_.groupby("hazard"): row["b_" + h] = float((gg.hit.astype(float) - gg[e].astype(float)).mean())
        rows.append(row)
    pd.DataFrame(rows).to_json(f"{HERE}/results/q2_heldout_scores.json", orient="records", indent=1); print(pd.DataFrame(rows).sort_values("logloss").round(5).to_string())
Y = D[D.ti == 0]; R = D[D.ti.isin([1, 2])]
yrs = 10
def ask_of(g, src, fam, a, b=0):
    p = g[src].values.astype(float)
    if fam == "S0": return quote(p, g.n.values, 30, 10000, g.hazard.values)
    if fam == "S1": return np.clip(p + a, .02, .99)
    if fam == "S2": return np.clip(p * (1 + a), .02, .99)
    if fam == "S3": return np.clip(p + a + b * np.sqrt(p * (1 - p) / yrs), .02, .99)
HZ_L = sorted(Y.hazard.unique())
def evalc(src, fam, a, b=0):
    ay = ask_of(Y, src, fam, a, b); ar = ask_of(R, src, fam, a, b); hl = {h: float(Y.hit[Y.hazard == h].sum() / ay[(Y.hazard == h).values].sum()) for h in HZ_L}
    return dict(src=src, fam=fam, a=a, b=b, mean_ask=float(ay.mean()), mean_half=float((ay - Y[src].values).mean()), lr=float(Y.hit.sum() / ay.sum()), lr_rare=float(R.hit.sum() / ar.sum()), worst_h=max(hl, key=hl.get), worst_h_lr=max(hl.values()), **{"h_" + k: v for k, v in hl.items()})
rows = [evalc("E0", "S0", 0)]
if mode == "dev":
    G1 = [0, .005, .01, .02, .03, .04, .05, .07]; G2 = [0, .1, .2, .3, .4, .5, .75, 1]; L = [0, .25, .5, 1, 1.5, 2]
    for src in ["E0", "E3", "E9b", "E5h", "M2"]:
        rows += [evalc(src, "S1", a) for a in G1] + [evalc(src, "S2", a) for a in G2] + [evalc(src, "S3", a, b) for a in G1 for b in L]
    T = pd.DataFrame(rows); T.to_json(f"{HERE}/results/q2_spread_dev.json", orient="records", indent=1); print("trials", len(T))
    pass_ = T[(T.lr <= .90) & (T.worst_h_lr <= 1.0) & (T.lr_rare <= .90)]
    for (s, f), g in pass_.groupby(["src", "fam"]):
        r = g.sort_values("mean_ask").iloc[0]; print(s, f, "a", r.a, "b", r.b, "ask", round(r.mean_ask, 4), "half", round(r.mean_half, 4), "lr", round(r.lr, 3), "rare", round(r.lr_rare, 3), r.worst_h, round(r.worst_h_lr, 3))
    print("demo", T.iloc[0][["mean_ask", "mean_half", "lr", "lr_rare", "worst_h", "worst_h_lr"]].to_dict())
    print({k: round(v, 3) for k, v in T.iloc[0].items() if k.startswith("h_")})
if mode == "held":
    C = [("E0", "S0", 0, 0), ("E0", "S3", .005, .25), ("E3", "S2", .1, 0), ("E3", "S1", .02, 0), ("E9b", "S1", .02, 0), ("E5h", "S3", 0, .25), ("M2", "S2", .1, 0)]
    out = []
    for s, f, a, b in C:
        r = evalc(s, f, a, b); ay = ask_of(Y, s, f, a, b); bb = lr_boot(Y.hit.values, ay, Y.label.values, Y.city.values); r.update(lo=bb["lo"], hi=bb["hi"], lo2=bb["lo2"], hi2=bb["hi2"], verdict=word(bb)); out.append(r)
        print(s, f, a, b, "ask", round(r["mean_ask"], 4), "half", round(r["mean_half"], 4), "LR", round(r["lr"], 3), [round(bb["lo"], 3), round(bb["hi"], 3)], "rare", round(r["lr_rare"], 3), r["worst_h"], round(r["worst_h_lr"], 3))
    json.dump(out, open(f"{HERE}/results/q2_spread_held.json", "w"), indent=1, default=float)
    print(pd.DataFrame(out)[["src", "fam"] + ["h_" + h for h in HZ_L]].round(3).to_string())
