import sys, os, json
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
rs = np.random.default_rng(5); out = []
ids = [c[0] for c in CITIES if os.path.exists(f"{ROOT}/book/P_{c[0]}.parquet")]
for cid in ids:
    d = pd.read_parquet(f"{ROOT}/book/P_{cid}.parquet", columns=["hazard", "label", "st", "month", "line", "E0", "n", "ti"]); d = d[d.line.notna() & (d.label < 2026)]
    # line and E0 were stored as float32: use full-precision p recomputed from count, n from stored
    d = d.sample(min(90, len(d)), random_state=int(rs.integers(1e9)))
    a = quote(d.E0.values, d.n.values, 30, 10000, d.hazard.values); b = quote(d.E0.values, d.n.values, 30, 10000, d.hazard.values, "no")
    for r, ak, nop in zip(d.itertuples(), a, b): out.append(dict(city=cid, hazard=r.hazard, label=int(r.label), month=int(r.month), day=STARTS[int(r.st)][1], line=round(float(r.line), 3), p=float(r.E0), n=int(r.n), ask=float(ak), nop=float(nop)))
json.dump(out, open(sys.argv[1], "w")); print(len(out))
