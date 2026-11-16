# Pull NASA POWER daily point data (the demo's own fallback source, tableFromNasaDaily) for each city and 4 cells 1 degree away.
# Polite: one request at a time, 1.5 s apart, cached on disk, resumes. Compact .npz per point.
import json, os, sys, time, urllib.request, urllib.parse
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from cities import CITIES
OUT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/power")
os.makedirs(OUT, exist_ok=True)
P = "T2M_MAX,T2M_MIN,PRECTOTCORR,PRECSNOLAND,WS10M_MAX"
def fetch(lat, lon):
    q = urllib.parse.urlencode(dict(parameters=P, community="RE", latitude=lat, longitude=lon, start="19810101", end="20261031", format="JSON"))
    for attempt in range(6):
        try:
            with urllib.request.urlopen(f"https://power.larc.nasa.gov/api/temporal/daily/point?{q}", timeout=180) as r:
                return json.load(r)
        except Exception as e:
            print("retry", lat, lon, repr(e)[:100], flush=True); time.sleep(20 * (attempt + 1))
    return None
offs = [("c", 0, 0), ("n", 1, 0), ("s", -1, 0), ("e", 0, 1), ("w", 0, -1)]
for cid, name, lat, lon, reg, clim in CITIES:
    for tag, dy, dx in offs:
        f = f"{OUT}/{cid}_{tag}.npz"
        if os.path.exists(f): continue
        st = os.statvfs(OUT)
        if st.f_bavail * st.f_frsize < 5e9: print("low disk, stopping", flush=True); sys.exit(2)
        d = fetch(round(lat + dy, 3), round(lon + dx, 3))
        if not d or "properties" not in d: print("fail", cid, tag, flush=True); continue
        p = d["properties"]["parameter"]; days = sorted(p["T2M_MAX"]); fill = d["header"]["fill_value"]
        def col(n, scale=1.0):
            a = np.array([p[n][k] for k in days], dtype=np.float32); a[a == fill] = np.nan; return a * scale
        np.savez_compressed(f, start=days[0], end=days[-1], tmax=col("T2M_MAX"), tmin=col("T2M_MIN"), rain=col("PRECTOTCORR"), snow=col("PRECSNOLAND"), wind=col("WS10M_MAX", 3.6), lat=lat + dy, lon=lon + dx)
        print("ok", cid, tag, len(days), flush=True); time.sleep(1.5)
print("POWER-DONE", flush=True)
