# 50% rule. Book H (real engine + fallback templates) and Book W lines under the same rule. usage: q4.py <tag>
import sys, os, glob, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
tag = sys.argv[1] if len(sys.argv) > 1 else "demo"; R = f"{ROOT}/bookh"
def read(pat):
    fs = glob.glob(f"{R}/{pat}"); return pd.concat([pd.read_csv(f, keep_default_na=False, na_values=[""]) for f in fs], ignore_index=True)
def analyse(H, name):
    H = H[H.loss > 0].copy(); out = dict(name=name, hedges=len(H), cities=int(H.city.nunique()), labels=[int(H.label.min()), int(H.label.max())])
    vc = H.status.value_counts(normalize=True); out["status"] = {k: float(v) for k, v in vc.items()}
    moved_cost = H.status.isin(["moved_cost", "moved_rarity_cost"]); warned = H.status.isin(["warned", "moved_rarity_warn"]); rar = H.status.isin(["moved_rarity", "moved_rarity_cost", "moved_rarity_warn"])
    out.update(share_moved_cost=float(moved_cost.mean()), share_warned=float(warned.mean()), share_moved_rarity=float(rar.mean()), share_clean=float((~moved_cost & ~warned).mean()))
    H["paid"] = H.hits_fin * H.loss; H["prem"] = H.price_fin * H.loss * H.counted; H["paid_rar"] = H.hits_rar * H.loss; H["prem_rar"] = H.price_rar * H.loss * H.counted
    H["cover"] = np.minimum(H.hits_fin, H.hits_rar) * H.loss; H["sevcover"] = np.minimum(H.sev_fin, H.sev_rar) * H.loss; H["sevloss"] = H.sev_rar * H.loss
    by = []
    for k, g in list(H.groupby(["perDay", "side"])) + [(("all", "all"), H)]:
        by.append(dict(perDay=k[0], side=k[1], hedges=len(g), moved_cost=float(g.status.isin(["moved_cost", "moved_rarity_cost"]).mean()), warned=float(g.status.isin(["warned", "moved_rarity_warn"]).mean()), lr=float(g.paid.sum() / g.prem.sum()), lr_before=float(g.paid_rar.sum() / g.prem_rar.sum())))
    out["by_type"] = by
    hz = []
    for k, g in H.groupby("hazard"):
        m = g.status.isin(["moved_cost", "moved_rarity_cost"]); w = g.status.isin(["warned", "moved_rarity_warn"]); hz.append(dict(hazard=k, hedges=len(g), moved_cost=float(m.mean()), warned=float(w.mean()), moved_rarity=float(g.status.isin(["moved_rarity", "moved_rarity_cost", "moved_rarity_warn"]).mean()), lr=float(g.paid.sum() / g.prem.sum()), lr_before=float(g.paid_rar.sum() / g.prem_rar.sum()), cover_moved=float(g[m].cover.sum() / max(g[m].paid_rar.sum(), 1e-9)) if m.any() else np.nan))
    out["by_hazard"] = hz
    M = H[moved_cost]
    if len(M):
        out["moved"] = dict(hedges=len(M), loss_covered=float(M.cover.sum() / max(M.paid_rar.sum(), 1e-9)), loss_covered_sev=float(M.sevcover.sum() / max(M.sevloss.sum(), 1e-9)), premium_kept=float(M.prem.sum() / M.prem_rar.sum()), rarer_share=float(((M.hits_fin <= M.hits_rar)).mean()), years_with_loss=int((M.paid_rar > 0).sum()), years_paid_zero=float(((M.paid_rar > 0) & (M.paid == 0)).sum() / max(1, (M.paid_rar > 0).sum())), lr_after=float(M.paid.sum() / M.prem.sum()), lr_before=float(M.paid_rar.sum() / M.prem_rar.sum()))
        rs = np.random.default_rng(3); t = M.groupby("label").agg(a=("cover", "sum"), b=("paid_rar", "sum")).values; ix = rs.integers(0, len(t), (2000, len(t))); s = t[ix].sum(1); out["moved"]["ci"] = [float(np.quantile(s[:, 0] / s[:, 1], .025)), float(np.quantile(s[:, 0] / s[:, 1], .975))]
    out["all_cover_of_loss"] = float(H.cover.sum() / max(H.paid_rar.sum(), 1e-9))
    W = H[warned]; out["warn_no_year_paid"] = float(W.share_rar.isna().mean()) if len(W) else None; out["warn_share_median"] = float(W.share_rar.median()) if len(W) else None
    r = lr_boot(H.paid.values, H.prem.values, H.label.values, H.city.values); out["lr_all"] = r; out["lr_before"] = lr_boot(H.paid_rar.values, H.prem_rar.values, H.label.values, H.city.values)
    # realised share of a business's premium vs worst year in the walk-forward years per hedge line
    g = H.groupby(["city", "biz", "idx"]).agg(p=("prem", "mean"), w=("paid_rar", "max")); g = g[g.w > 0]; out["realised_cost_share_median"] = float((g.p / g.w).median()); out["realised_over_half"] = float((g.p / g.w > .5).mean())
    return out
res = {"P": analyse(read(f"{tag}_P_*.csv"), "arm P 2006-2025")}
fD = f"{R}/{tag}_D.csv"
if os.path.exists(fD): res["D"] = analyse(read(f"{tag}_D.csv"), "arm D 2021-2025")
fE = glob.glob(f"{R}/{tag}_E*.csv")
if fE: res["E"] = analyse(read(f"{tag}_E*.csv"), "arm E")
json.dump(res, open(f"{HERE}/results/q4_{tag}.json", "w"), indent=1, default=float)
for a, o in res.items():
    print("==", a, {k: (round(v, 3) if isinstance(v, float) else v) for k, v in o.items() if k not in ("by_type", "by_hazard", "status", "lr_all", "lr_before", "moved")}); print(" status", {k: round(v, 3) for k, v in o["status"].items()}); print(" moved", o.get("moved")); print(" lr", {k: round(o["lr_all"][k], 3) for k in ("lr", "lo", "hi", "lo2", "hi2")}, "before", round(o["lr_before"]["lr"], 3))
    for r in o["by_type"]: print("  ", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()})
    for r in o["by_hazard"]: print("  ", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()})
