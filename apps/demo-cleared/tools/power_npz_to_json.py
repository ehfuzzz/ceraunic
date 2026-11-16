# One cached NASA POWER point (.npz from .planning/pricing/pull_power.py) -> the daily JSON that NASA POWER sent.
# python3 -I tools/power_npz_to_json.py <file.npz>   prints the JSON on stdout. No network.
#
# The cache keeps float32 values, with wind already turned into km/h (x 3.6, done in float32) and fill values as NaN.
# NASA POWER sends 2 decimals, so each value is turned back into the 2-decimal number it was, and the script checks that
# this gives back the cached float32 exactly. If one value does not, it stops, so a table is never built from a guess.
# The output then goes through the engine's own tableFromNasaDaily, the same function the live path uses.
import datetime as dt
import json
import sys

import numpy as np

FILL = -999.0
COLUMNS = [("T2M_MAX", "tmax", 1.0), ("T2M_MIN", "tmin", 1.0), ("PRECTOTCORR", "rain", 1.0),
           ("PRECSNOLAND", "snow", 1.0), ("WS10M_MAX", "wind", 3.6)]


def original(cached, scale):
    """The 2-decimal values NASA POWER sent, or None where the cache has NaN (a fill value)."""
    a = cached.astype(np.float64)
    v = np.round(a / scale, 2)
    back = np.float32(v) * np.float32(scale) if scale != 1.0 else np.float32(v)
    ok = np.isnan(cached) | (back == cached)
    if not ok.all():
        bad = int(np.flatnonzero(~ok)[0])
        raise SystemExit(f"value {bad} ({cached[bad]!r}) does not round-trip; not building from a guess")
    return v


def main(path):
    z = np.load(path)
    start = dt.date(int(str(z["start"])[:4]), int(str(z["start"])[4:6]), int(str(z["start"])[6:8]))
    n = len(z["tmax"])
    days = [(start + dt.timedelta(days=i)).strftime("%Y%m%d") for i in range(n)]
    if days[-1] != str(z["end"]):
        raise SystemExit(f"{path}: {n} days from {z['start']} do not end on {z['end']}")
    parameter = {}
    for name, key, scale in COLUMNS:
        if len(z[key]) != n:
            raise SystemExit(f"{path}: {key} has {len(z[key])} days, tmax has {n}")
        v = original(z[key], scale)
        parameter[name] = {d: (FILL if np.isnan(x) else float(x)) for d, x in zip(days, v.tolist())}
    out = {
        "header": {"fill_value": FILL, "start": days[0], "end": days[-1], "note": "rebuilt from the local cache, not fetched"},
        "geometry": {"coordinates": [float(z["lon"]), float(z["lat"])]},
        "properties": {"parameter": parameter},
    }
    json.dump(out, sys.stdout, separators=(",", ":"))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 -I tools/power_npz_to_json.py <file.npz>")
    main(sys.argv[1])
