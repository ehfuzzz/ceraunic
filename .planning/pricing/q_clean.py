# Clean read of the patch on arm S (A5): stations, labels 2015-2026 and all years. Same code, demo vs patch.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
out = []
for arm, sh in (("S", 7), ("S21", 21)):
    d = load(arm, ["city", "hazard", "label", "ti", "E0", "n", "hit", "line"]); d = d[d.line.notna() & d.hit.notna() & (d.n >= 5) & (d.ti == 0)]; d["days"] = d.hazard.map(lambda h: HAZ[h]["days"])
    for nm, g in (("all 1961-2026", d), ("2015-2026", d[d.label >= 2015])):
        a = quote(g.E0, g.n, 30, 10000, g.hazard) if arm == "S" else q4(g.E0, g.days, 30, 10000, g.hazard, .25, 0, shift=21)
        b = lr_boot(g.hit.values, a, g.label.values, g.city.values); r = dict(arm="demo" if arm == "S" else "patch", period=nm, contracts=len(g), hit=float(g.hit.mean()), p=float(g.E0.mean()), ask=float(np.mean(a)), lr=b["lr"], lo=b["lo"], hi=b["hi"], lo2=b["lo2"], hi2=b["hi2"])
        for h, q in g.assign(a=a).groupby("hazard"): r["h_" + h] = float(q.hit.sum() / q.a.sum())
        out.append(r)
json.dump(out, open(f"{HERE}/results/q_clean.json", "w"), indent=1); print(pd.DataFrame(out).round(3).to_string())
