import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
out = {}
for nm, f, arm in (("demo", sys.argv[1], "P"), ("patch", sys.argv[2], "P21")):
    if not os.path.exists(f): continue
    js = pd.read_csv(f); ds = []
    for c in ("london", "singapore", "denver"): ds.append(pd.read_parquet(f"{ROOT}/book/{arm}_{c}.parquet", columns=["city", "hazard", "label", "st", "month", "ti", "line", "E0", "n", "hit", "end_i"]))
    d = pd.concat(ds); d = d[(d.ti == 0) & d.line.notna() & d.hit.notna() & d.label.between(2015, 2025)].copy(); d["day"] = d.st.map(lambda s: STARTS[int(s)][1])
    d["ask"] = quote(d.E0, d.n, 30, 10000, d.hazard) if arm == "P" else q4(d.E0, d.hazard.map(lambda h: HAZ[h]["days"]), 30, 10000, d.hazard, .25, 0, shift=21)
    m = js.merge(d, on=["city", "hazard", "label", "month", "day"], suffixes=("_js", "_py"))
    out[nm] = dict(js_rows=len(js), py_rows=len(d), matched=len(m), line_diff=int((np.abs(m.line_js - m.line_py) > 1e-3).sum()), max_dp=float(np.abs(m.p - m.E0).max()), max_dask=float(np.abs(m.ask_js - m.ask_py).max()), hit_diff=int((m.hit_js != m.hit_py).sum()), lr_js=float(js.hit.sum() / js.ask.sum()), lr_py=float(d.hit.sum() / d.ask.sum()))
json.dump(out, open(f"{HERE}/results/f6.json", "w"), indent=1); print(out)
