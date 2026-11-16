# Dev scoring only: labels 2001-2014. No held-out rows are read past this filter.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
D = pd.read_parquet(f"{ROOT}/book/preds_P.parquet"); D = D[(D.label >= 2001) & (D.label <= 2014)].copy()
ALL = ["E0", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8"]
for e in ALL: D[e] = D[e].astype(float).fillna(D.E0.astype(float))
D["E8h"] = .5 * (D.E8 + D.E0); D["E9a"] = (10 * D.E0 + 10 * D.E4) / 20; D["E9b"] = (10 * D.E0 + 30 * D.E4) / 40
CAND = ALL + ["E8h", "E9a", "E9b", "C1", "M1", "M2", "M3"]
def ll(p, y): p = np.clip(p, .005, .995); return -(y * np.log(p) + (1 - y) * np.log(1 - p))
y = D.hit.values.astype(float); rows = []; L = {}
for e in CAND:
    v = ll(D[e].values.astype(float), y); L[e] = v; ok = ~D.held_place.values
    br = (D[e].values - y) ** 2
    r = dict(est=e, logloss=float(v.mean()), brier=float(br.mean()), bias=float((y - D[e].values).mean()))
    for i, g in D.groupby("ti"): r[f"ll_t{int(i)}"] = float(v[g.index.values - D.index.values[0]].mean()) if False else float(v[(D.ti == i).values].mean())
    r["bias_rare"] = float((y - D[e].values)[(D.ti.isin([1, 2])).values].mean())
    r["ll_heldplace"] = float(v[D.held_place.values].mean()); rows.append(r)
tab = pd.DataFrame(rows).sort_values("logloss"); print(tab.round(5).to_string()); tab.to_json(f"{HERE}/results/q2_dev.json", orient="records", indent=1)
best_s = tab[tab.est.str.startswith(("E", "C"))].iloc[0].est
rs = np.random.default_rng(7); labs = D.label.values
for m in ["M1", "M2", "M3"] + [e for e in CAND if e != best_s]:
    d = L[m] - L[best_s]; t = pd.DataFrame(dict(d=d, l=labs)).groupby("l").d.agg(["sum", "count"]).values; ix = rs.integers(0, len(t), (2000, len(t))); s = t[ix].sum(1); g = s[:, 0] / s[:, 1]
    print(f"{m} minus {best_s}: {d.mean():+.5f} [{np.quantile(g,.025):+.5f},{np.quantile(g,.975):+.5f}]")
