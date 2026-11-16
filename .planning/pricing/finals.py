import sys, os, glob, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
R = f"{ROOT}/bookh"; out = {}
def rd(t, a): return pd.concat([pd.read_csv(f, keep_default_na=False, na_values=[""]) for f in glob.glob(f"{R}/{t}_{a}*.csv")])
rows = []
for t in ("demo", "patch"):
    H = rd(t, "P"); H = H[H.loss > 0].copy(); H["paid"] = H.hits_fin * H.loss; H["prem"] = H.price_fin * H.loss * H.counted
    for nm, g in (("per-day YES 2015-2025", H[(H.perDay == 1) & (H.side == "yes") & (H.label >= 2015)]), ("per-day NO 2015-2025", H[(H.perDay == 1) & (H.side == "no") & (H.label >= 2015)]), ("single YES 2015-2025", H[(H.perDay == 0) & (H.side == "yes") & (H.label >= 2015)]), ("single NO 2015-2025", H[(H.perDay == 0) & (H.side == "no") & (H.label >= 2015)])):
        b = lr_boot(g.paid.values, g.prem.values, g.label.values, g.city.values); rows.append(dict(engine=t, cell=nm, hedges=len(g), lr=b["lr"], lo=b["lo"], hi=b["hi"], lo2=b["lo2"], hi2=b["hi2"], mean_price=float(g.price_fin.mean()), mean_days=float(g.counted.mean())))
    pdy = H[(H.perDay == 1) & (H.label >= 2015)]; out[t + "_perday_haz"] = {h: float(g.paid.sum() / g.prem.sum()) for h, g in pdy.groupby("hazard")}
out["bookh_clean"] = rows; print(pd.DataFrame(rows).round(3).to_string())
# informed break-even share, on the demo's rows and the patch's
Y = pd.read_parquet(f"{ROOT}/book/preds_P.parquet"); Y = Y[(Y.ti == 0) & (Y.n >= 5) & (Y.label >= 2015)].copy(); Y["ask"] = quote(Y.E0, Y.n, 30, 10000, Y.hazard); Y["hit"] = Y.hit.astype(float)
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
X = pd.read_parquet(f"{ROOT}/book/preds_P21.parquet"); X = X[(X.ti == 0) & (X.n >= 5) & (X.label >= 2015)].copy(); X["ask"] = q4(X.E0, X.hazard.map(lambda h: HAZ[h]["days"]), 30, 10000, X.hazard, .25, 0, shift=21); X["hit"] = X.hit.astype(float)
be = []
for nm, d in (("demo", Y), ("patch", X)):
    for buyer in ("E5h", "M1", "M2"):
        m = d[buyer].astype(float).values > d.ask.values * 1.01; a = d.ask.values
        m_all = float((a - d.hit.values).mean()); m_inf = float((a[m] - d.hit.values[m]).mean()); be.append(dict(maker=nm, buyer=buyer, margin_random=m_all, margin_informed=m_inf, share_flow=float(m.mean()), lr_inf=float(d.hit.values[m].sum() / a[m].sum()), breakeven_informed_share=m_all / (m_all - m_inf) if m_inf < 0 else 1.0))
out["breakeven"] = be; print(pd.DataFrame(be).round(3).to_string())
# Trial ledger
tr = [("estimators ranked on dev", 18), ("spread grid dev, q2_spread", 321), ("spread held-out candidates", 7), ("S4 grid dev, q2_s4", 160), ("S4b grid dev with informed rule, q2_s4b", 168), ("S4b held-out rows", 7), ("per-day grid Book H dev", 5), ("informed-buyer maker x buyer table", 35), ("arm Dp diagnostic", 1), ("arm P21, D21, S21 reruns of the shift", 3), ("capital books x flows (11 books x 3 flows + 9 half-spreads + 2 patch flows)", 11 * (3 + 9 + 2))]
with open(f"{HERE}/results/TRIALS.tsv", "w") as f:
    f.write("what\tcount\n"); [f.write(f"{a}\t{b}\n") for a, b in tr]; f.write(f"total\t{sum(b for _, b in tr)}\n")
print("trials", sum(b for _, b in tr))
json.dump(out, open(f"{HERE}/results/finals.json", "w"), indent=1, default=float); print(out["demo_perday_haz"], out["patch_perday_haz"])
