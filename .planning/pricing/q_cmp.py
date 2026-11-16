# Reads era5/cmp_*.npz: default model vs era5 either side of each suspected jump. Default minus era5, mean of the 3 cities, 6 months before vs 6 months after.
import glob, os, sys, datetime as dt
import numpy as np
D = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/era5")
BREAK = {"2016": dt.date(2017, 1, 1), "2024": dt.date(2024, 11, 1)}
F = ["wind", "gust", "r1h", "rain", "tmax", "tmin"]; rows = {}; lev = {}
for f in sorted(glob.glob(f"{D}/cmp_*_era5.npz")):
    g = f.replace("_era5.npz", "_best_match.npz")
    if not os.path.exists(g): print("missing pair", os.path.basename(f)); continue
    _, cid, yr, _m = os.path.basename(f)[:-4].split("_", 3); a, b = np.load(f), np.load(g); d0 = dt.date.fromisoformat(str(a["start"])); cut = (BREAK[yr] - d0).days
    for k in F:
        x, y = a[k].astype(float), b[k].astype(float); n = min(len(x), len(y)); gap = y[:n] - x[:n]
        rows.setdefault((yr, k), []).append((np.nanmean(gap[:cut]), np.nanmean(gap[cut:]))); lev.setdefault((yr, k), []).append((np.nanmean(x[:cut]), np.nanmean(x[cut:]), np.nanmean(y[:cut]), np.nanmean(y[cut:])))
print("Same dates, same city. Gap = default minus era5. A shift in the gap at the date, with era5 itself steady, means the default model changed. Seasons differ across each date, so read the gap, not the level.")
print(f"{'jump':10s}{'field':7s}{'gap before':>12s}{'gap after':>11s}{'shift':>8s}{'cities':>8s}{'shift all same sign':>21s}")
for (yr, k), v in sorted(rows.items()):
    v = np.array(v); s = v[:, 1] - v[:, 0]; print(f"{str(BREAK[yr]):10s} {k:6s}{v[:,0].mean():12.2f}{v[:,1].mean():11.2f}{s.mean():8.2f}{len(v):8d}{str(bool((s > 0).all() or (s < 0).all())):>21s}")
print("CMP-READ-DONE")
