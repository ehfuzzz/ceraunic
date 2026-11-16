# A7 reads 1-3: old (S, S21) vs new (SN, SN21), and 2025-2026 alone. Only ti==0, same filter and pricing as q1 and q_clean.
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
C = ["city", "hazard", "label", "st", "month", "ti", "E0", "n", "hit", "line"]
def book(arm, patch):
    d = load(arm, C); d = d[d.ti == 0]; d = d[d.line.notna() & d.hit.notna() & (d.n >= 5)].copy()
    d["days"] = d.hazard.map(lambda h: HAZ[h]["days"]).astype(float)
    d["ask"] = q4(d.E0, d.days, 30, 10000, d.hazard, .25, 0, shift=21) if patch else quote(d.E0, d.n, 30, 10000, d.hazard)
    d["hazard"] = d.hazard.astype(str); d["city"] = d.city.astype(str); return d.drop(columns=["ti", "line"])
def two_way(pay, prem, blocks, cities, B=2000, seed=1):
    """Cities crossed with time blocks, as lr_boot's two-way draw, but a draw with no premium at all is skipped rather than turning the interval into nan."""
    t = pd.DataFrame(dict(pay=pay, prem=prem, b=blocks, c=cities)); P = t.pivot_table(index="c", columns="b", values="pay", aggfunc="sum").fillna(0).values; Q = t.pivot_table(index="c", columns="b", values="prem", aggfunc="sum").fillna(0).values
    rs = np.random.default_rng(seed); nc, ny = P.shape; v = np.full(B, np.nan)
    for i in range(B):
        ci = rs.integers(0, nc, nc); yi = rs.integers(0, ny, ny); q = Q[ci][:, yi].sum(); v[i] = P[ci][:, yi].sum() / q if q > 0 else np.nan
    return float(np.nanquantile(v, .025)), float(np.nanquantile(v, .975))
def row(g, blocks="year"):
    r = dict(contracts=len(g), cities=int(g.city.nunique()), hit=float(g.hit.mean()), chance=float(g.E0.mean()), ask=float(g.ask.mean()))
    if not len(g): return r
    if blocks == "year":
        b = lr_boot(g.hit.values, g.ask.values, g.label.values, g.city.values); r.update(lr=b["lr"], lo=b["lo"], hi=b["hi"], lo2=b["lo2"], hi2=b["hi2"]); r["word"] = "maker lost" if b["lo"] > 1 else ("maker made a margin" if b["hi"] < 1 else "can't tell")
    else:
        r["lr"] = float(g.hit.sum() / g.ask.sum())
        for nm, k in (("month", g.label.values * 100 + g.month.astype(int).values), ("quarter", g.label.values * 10 + (g.month.astype(int).values - 1) // 3)):
            if pd.Series(k).nunique() > 1 and g.city.nunique() > 1:
                lo, hi = two_way(g.hit.values, g.ask.values, k, g.city.values); r.update({f"{nm}_lo": lo, f"{nm}_hi": hi, f"{nm}_blocks": int(pd.Series(k).nunique())})
    return r
PER = (("1961-2026", 1961, 2026), ("2015-2026", 2015, 2026), ("2015-2024", 2015, 2024)); out = {"side": {}, "by_label": {}, "recent": {}}; keys = {}
for tag, arm, patch in (("old demo", "S", 0), ("new demo", "SN", 0), ("old patch", "S21", 1), ("new patch", "SN21", 1)):
    d = book(arm, patch); keys[tag] = d[["city", "hazard", "label", "st", "E0", "hit"]][d.label <= 2023].copy() if tag in ("old demo", "new demo") else None
    for nm, lo, hi in PER:
        g = d[(d.label >= lo) & (d.label <= hi)]; r = row(g); r["hazards"] = {h: dict(row(q), contracts=len(q)) for h, q in g.groupby("hazard")}; out["side"][f"{tag} {nm}"] = r
    out["by_label"][tag] = [dict(label=int(l), contracts=len(q), cities=int(q.city.nunique()), hit=float(q.hit.mean()), chance=float(q.E0.mean()), lr=float(q.hit.sum() / q.ask.sum())) for l, q in d[d.label >= 2015].groupby("label")]
    g = d[d.label >= 2025]; r = row(g, "m"); r["labels"] = {str(l): row(q, "m") for l, q in g.groupby("label")}; r["hazards"] = {h: row(q, "m") for h, q in g.groupby("hazard")}; r["regions"] = {h: row(q, "m") for h, q in g.groupby(g.city.map(lambda c: CM[c]["region"]))}; out["recent"][tag] = r
    if tag in ("old demo", "new demo"): keys[tag + " recent"] = g[["city", "hazard", "label", "st"]].copy(); keys[tag + " rows"] = g
    del d
n = keys["new demo rows"].merge(keys["old demo recent"].assign(_o=1), how="left", on=["city", "hazard", "label", "st"]); fresh = n[n._o.isna()]; r = row(fresh, "m"); r["hazards"] = {h: row(q, "m") for h, q in fresh.groupby("hazard")}; out["recent"]["new demo, rows absent from old"] = r
o = keys["old demo rows"].merge(keys["new demo recent"].assign(_n=1), how="left", on=["city", "hazard", "label", "st"]); out["recent_old_rows_missing_from_new"] = int(o._n.isna().sum())
m = keys["old demo"].merge(keys["new demo"], on=["city", "hazard", "label", "st"], how="outer", suffixes=("_o", "_n"), indicator=True); b = m[m._merge == "both"]
out["integrity_labels_to_2023"] = dict(both=len(b), only_old=int((m._merge == "left_only").sum()), only_new=int((m._merge == "right_only").sum()), chance_differs=int((np.abs(b.E0_o - b.E0_n) > 1e-5).sum()), hit_differs=int((b.hit_o != b.hit_n).sum()))
json.dump(out, open(f"{HERE}/results/sn_compare.json", "w"), indent=1, default=float)
sw = lambda r: f'{r["contracts"]:>7} {r.get("hit", 0) * 100:5.1f} {r.get("chance", 0) * 100:5.1f} {r.get("ask", 0) * 100:5.1f} {r.get("lr", float("nan")) * 100:6.1f}'
for k, r in out["side"].items(): print(f"{k:28}", sw(r), f'({r["lo"] * 100:.1f}-{r["hi"] * 100:.1f}; {r["lo2"] * 100:.0f}-{r["hi2"] * 100:.0f}) {r["word"]}', " ".join(f'{h}:{q["lr"] * 100:.0f}' for h, q in r["hazards"].items()))
for k, r in out["recent"].items(): print(f"{k:32} 25-26", sw(r), f'm {r.get("month_lo", 0) * 100:.0f}-{r.get("month_hi", 0) * 100:.0f} q {r.get("quarter_lo", 0) * 100:.0f}-{r.get("quarter_hi", 0) * 100:.0f}', " ".join(f'{h}:{q.get("lr", 0) * 100:.0f}/{q["contracts"]}' for h, q in r["hazards"].items()))
print(out["integrity_labels_to_2023"], "old recent rows missing from new", out["recent_old_rows_missing_from_new"]); print(pd.DataFrame(out["by_label"]["old demo"]).round(3).to_string()); print(pd.DataFrame(out["by_label"]["new demo"]).round(3).to_string())
