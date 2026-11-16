# Tables in the engine's shape for the Node runs. Arm P only; arm D already is JSON.
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
os.makedirs(f"{ROOT}/json", exist_ok=True)
for c in CITIES:
    f = f"{ROOT}/json/{c[0]}.json"
    if os.path.exists(f) or not os.path.exists(f"{ROOT}/power/{c[0]}_c.npz"): continue
    t = load_power(c[0]); o = dict(id=c[0], name=c[1], lat=c[2], lon=c[3], tz=None, start=str(t["start"]), n=t["n"])
    for k in ("tmax", "tmin", "rain", "snow", "wind", "gust", "swing"):
        o[k] = [None if not np.isfinite(v) else float(v) for v in t[k]]
    o["r1h"] = [None] * t["n"]; o["r3h"] = [None] * t["n"]
    json.dump(o, open(f, "w"), separators=(",", ":"))
print("JSON-DONE")
