import sys, os, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
R = f"{ROOT}/bookh"; rows = []
base = pd.concat([pd.read_csv(f, keep_default_na=False, na_values=[""]) for f in glob.glob(f"{R}/demo_P_*.csv")]); base = base[base.label <= 2014]
def st(H, nm):
    H = H[H.loss > 0].copy(); H["paid"] = H.hits_fin * H.loss; H["prem"] = H.price_fin * H.loss * H.counted; pd_ = H[H.perDay == 1]; sw = H[H.perDay == 0]
    hl = {h: float(g.paid.sum() / g.prem.sum()) for h, g in pd_.groupby("hazard")}
    return dict(name=nm, hedges=len(H), lr_perday=float(pd_.paid.sum() / pd_.prem.sum()), lr_perday_yes=float(pd_[pd_.side == "yes"].paid.sum() / pd_[pd_.side == "yes"].prem.sum()), lr_single=float(sw.paid.sum() / sw.prem.sum()), mean_pd_price=float(pd_.price_fin.mean()), warned=float(H.status.isin(["warned", "moved_rarity_warn"]).mean()), moved_cost=float(H.status.isin(["moved_cost", "moved_rarity_cost"]).mean()), worst_h=max(hl, key=hl.get), worst_lr=max(hl.values()), **{"pd_" + k: v for k, v in hl.items()})
rows.append(st(base, "demo"))
for w in ("0", "0.25", "0.5", "1", "1.5"):
    fs = glob.glob(f"{R}/grid{w}_P_*.csv")
    if fs: rows.append(st(pd.concat([pd.read_csv(f, keep_default_na=False, na_values=[""]) for f in fs]), "w=" + w))
T = pd.DataFrame(rows); T.to_json(f"{HERE}/results/q4_grid.json", orient="records", indent=1); print(T.round(3).T.to_string())
