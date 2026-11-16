import sys, os, json
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"]
# F3: no look-ahead by mutation. Random contracts; everything on or after the sale date becomes wild.
rs = np.random.default_rng(11); bad = 0; tested = 0; cols = ["line", "E0", "n", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8"]; nbad_detail = []
cids = [c[0] for c in CITIES if os.path.exists(f"{ROOT}/power/{c[0]}_c.npz")]
for k in range(int(os.environ.get("F3N", "240"))):
    cid = cids[rs.integers(len(cids))]; hid = HP[rs.integers(len(HP))]; Y = int(rs.integers(1995, 2026)); st = int(rs.integers(24)); lead = int(rs.choice([7, 30, 90]))
    t = load_power(cid); nb = [load_power(cid, c) for c in "nsew"]; m, d = STARTS[st]
    base = run_city(cid, t, nb, [hid], 1981, [Y], t["n"], want={(hid, Y, st)})
    if base.empty: continue
    cut = ord_idx(t, Y, m, d) - lead
    def wild(tb):
        tb2 = {k_: (v.copy() if isinstance(v, np.ndarray) else v) for k_, v in tb.items()}
        for k_ in ("tmax", "tmin", "rain", "snow", "wind", "swing"): tb2[k_][cut:] = 999.0 if k_ != "rain" else 0.0
        tb2["gust"] = tb2["wind"]; return tb2
    mut = run_city(cid, wild(t), [wild(x) for x in nb], [hid], 1981, [Y], t["n"], want={(hid, Y, st)})
    chk = cols + (["z7", "z30"] if lead == 7 else (["z30"] if lead == 30 else []))
    tested += 1
    # rows that exist only because of the in-sample arm (line chosen with the outcome known) are not priced rows: keep rows with a walk-forward line
    if "line" not in base: continue
    bj = base[base.line.notna()].set_index("ti"); mj = mut[mut.line.notna()].set_index("ti") if "line" in mut else mut.iloc[0:0]
    if list(bj.index) != list(mj.index): bad += 1; nbad_detail.append((cid, hid, Y, st, lead, "rows")); continue
    for c in chk:
        if c in bj and not np.allclose(bj[c].values.astype(float), mj[c].values.astype(float), equal_nan=True, rtol=0, atol=1e-12):
            bad += 1; nbad_detail.append((cid, hid, Y, st, lead, c, bj[c].values[:2].tolist(), mj[c].values[:2].tolist())); break
out = json.load(open(f"{HERE}/results/fake.json")); out["F3"] = dict(tested=tested, bad=bad, detail=nbad_detail[:12])
json.dump(out, open(f"{HERE}/results/fake.json", "w"), indent=1); print("F3", out["F3"], flush=True); print("FAKE-DONE")
