# Patch vs demo on an arm and its shift-21 twin. Default arm E. The patch was frozen before arm E existed; nothing is re-chosen here.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
base, twin = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else ("E", "E21")
out = []; C = ["city", "hazard", "label", "ti", "E0", "n", "hit", "line"]
for arm, nm in ((base, "demo"), (twin, "patch")):
    d = load(arm, C); d = d[d.line.notna() & d.hit.notna() & (d.n >= 5) & (d.ti == 0)].copy(); d["days"] = d.hazard.map(lambda h: HAZ[h]["days"])
    for per, g in (("all test years", d), ("2015 on", d[d.label >= 2015])):
        if not len(g): continue
        a = quote(g.E0, g.n, 30, 10000, g.hazard) if nm == "demo" else q4(g.E0, g.days, 30, 10000, g.hazard, .25, 0, shift=21)
        b = lr_boot(g.hit.values, a, g.label.values, g.city.values); r = dict(engine=nm, period=per, cities=int(g.city.nunique()), contracts=len(g), hit=float(g.hit.mean()), p=float(g.E0.mean()), ask=float(np.mean(a)), lr=b["lr"], lo=b["lo"], hi=b["hi"], lo2=b["lo2"], hi2=b["hi2"], verdict=word(b))
        for h, q in g.assign(a=a).groupby("hazard"): r["h_" + h] = float(q.hit.sum() / q.a.sum())
        out.append(r)
json.dump(out, open(f"{HERE}/results/q_patch_{base}.json", "w"), indent=1, default=float); print(pd.DataFrame(out).round(3).T.to_string())
