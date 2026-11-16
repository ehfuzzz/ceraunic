# Box-side checks. (1) Rebuilt old arm S gives the laptop's q1_S.json. (2) Cities with identical input give identical books in old and new.
import hashlib, json, os, sys
import numpy as np, pandas as pd
H = os.path.expanduser("~/Desktop/weather-insurance/.planning/pricing"); R = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice"); sys.path.insert(0, H)
a, b = open(f"{H}/results/q1_S.laptop.json", "rb").read(), open(f"{H}/results/q1_S.json", "rb").read(); out = {"q1_S_same_bytes": a == b, "laptop_sha": hashlib.sha256(a).hexdigest()[:16], "box_sha": hashlib.sha256(b).hexdigest()[:16]}
def walk(x, y, p=""):
    if isinstance(x, dict):
        for k in x: yield from walk(x[k], y.get(k) if isinstance(y, dict) else None, p + "/" + str(k))
    elif isinstance(x, list):
        for i, v in enumerate(x): yield from walk(v, y[i] if isinstance(y, list) and i < len(y) else None, p + "/" + str(i))
    elif isinstance(x, (int, float)) and not isinstance(x, bool) and isinstance(y, (int, float)) and np.isfinite(x) and np.isfinite(y): yield p, abs(x - y)
    elif x != y and not (x != x and y != y): yield p, float("inf")
d = sorted(walk(json.loads(a), json.loads(b)), key=lambda t: -t[1]); out["q1_S_max_diff"] = d[0] if d else None; out["q1_S_values"] = len(d)
same = {"SN": [0, []], "SN21": [0, []]}
for arm, old in (("SN", "S"), ("SN21", "S21")):
    for f in sorted(os.listdir(f"{R}/ghcn_ncei")):
        if not f.endswith(".npz"): continue
        c = f[:-4]; x, y = pd.read_parquet(f"{R}/book/{arm}_{c}.parquet"), pd.read_parquet(f"{R}/book/{old}_{c}.parquet")
        if x.equals(y): same[arm][0] += 1
        else: same[arm][1].append(c)
out["books_equal"] = same; json.dump(out, open(f"{H}/results/box_check.json", "w"), indent=1, default=str); print(json.dumps(out, default=str)[:900])
