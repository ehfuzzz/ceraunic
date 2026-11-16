# Informed-buyer table and pick-off by recent weather. Buyer uses only data at the sale. Demo maker and candidate makers.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
D = pd.read_parquet(f"{ROOT}/book/preds_P.parquet"); D = D[(D.ti == 0) & (D.n >= 5)].copy()
for e in ["E0", "E3", "E4", "E5", "E5h", "E2", "E8"]: D[e] = D[e].astype(float).fillna(D.E0.astype(float))
D["E9b"] = (10 * D.E0 + 30 * D.E4) / 40; D["hit"] = D.hit.astype(float); D["M2"] = D.M2.astype(float); D["M1"] = D.M1.astype(float)
ask0 = quote(D.E0, D.n, 30, 10000, D.hazard); makers = {"demo E0+S0": ask0, "E0+S3": np.clip(D.E0 + .005 + .25 * np.sqrt(D.E0 * (1 - D.E0) / 10), .02, .99).values, "E3+S1 2c": np.clip(D.E3 + .02, .02, .99).values, "E3+S2 10%": np.clip(D.E3 * 1.1, .02, .99).values, "M2+S1 2c": np.clip(D.M2 + .02, .02, .99).values, "M2+S1 4c": np.clip(D.M2 + .04, .02, .99).values, "E3+demo-size half": np.clip(D.E3 + (ask0 - D.E0), .02, .99).values}
rows = []
for mk, a in makers.items():
    base = float(D.hit.sum() / a.sum())
    for buyer in ["E3", "E5h", "E9b", "M1", "M2"]:
        m = D[buyer].values > a * 1.01; r = lr_boot(D.hit.values[m], a[m], D.label.values[m]) if m.sum() > 100 else dict(lr=np.nan, lo=np.nan, hi=np.nan)
        rec = m & (D.label.values >= 2015)
        rows.append(dict(maker=mk, buyer=buyer, maker_all_flow=base, share=float(m.mean()), lr=r["lr"], lo=r["lo"], hi=r["hi"], lr_recent=float(D.hit.values[rec].sum() / a[rec].sum()) if rec.sum() else np.nan))
T = pd.DataFrame(rows); T.to_json(f"{HERE}/results/q1b.json", orient="records", indent=1); print(T.round(3).to_string())
# Recent weather at the sale: does a strong anomaly move the true chance, with no forecast? arm P book rows for all labels
A = load("P", ["hazard", "ti", "E0", "n", "hit", "z30", "z7", "line", "end_i", "label"]); A = a1_filter(A[(A.ti == 0) & A.line.notna() & A.hit.notna() & (A.n >= 5)])
SIGN = dict(heat=1, cold=-1, rain=1, monsoon=1, dry=-1, drought=-1, snow=1, wind=1, calm=-1, swing=0)
A["ask"] = quote(A.E0, A.n, 30, 10000, A.hazard); rec = []
for h, g in A.groupby("hazard"):
    s = SIGN[h]
    if s == 0: continue
    for nm, z in (("last 30d, sold 30d out", g.z30 * s), ("last 7d, sold 7d out", g.z7 * s)):
        hi = g[z > 1]; lo = g[z < -1]; rec.append(dict(hazard=h, signal=nm, n_hi=len(hi), hit_hi=float(hi.hit.mean()), p_hi=float(hi.E0.mean()), lr_hi=float(hi.hit.sum() / hi.ask.sum()), hit_lo=float(lo.hit.mean()), p_lo=float(lo.E0.mean()), lr_lo=float(lo.hit.sum() / lo.ask.sum())))
R = pd.DataFrame(rec); R.to_json(f"{HERE}/results/q1b_anomaly.json", orient="records", indent=1); print(R.round(3).to_string())
