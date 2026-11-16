import shutil
# Open-Meteo archive pull, same request as the demo (default model, timezone=auto). Only run from the reset on; respects 429 + X-RateLimit-Reset.
# 2000-01-01..2026-10-25. The 16 demo cities already have 2015-01-01..2025-10-31 on disk, so those fetch only the missing years.
# Hourly data are reduced to the demo's daily columns on the fly and only those are stored. Weight is about 0.5 x days/14 per request.
import json, os, sys, time, subprocess, urllib.request, urllib.parse, datetime as dt
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from cities import CITIES, DEMO16
OUT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/era5")
BUDGET = float(os.environ.get("BUDGET", "9500"))
# Units survive a restart, so a relaunch can't overspend. Actual cost from the response header when present.
LEDGER = f"{OUT}/units.json"
used = json.load(open(LEDGER))["used"] if os.path.exists(LEDGER) else 0.0
LAPGOV = os.path.expanduser("~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh")
last_cost = {"v": None}
def charge(est):
    global used
    used += last_cost["v"] if last_cost["v"] is not None else est
    json.dump({"used": used}, open(LEDGER, "w"))
def gate():
    while shutil.disk_usage('/').free < 8e9:  # network pull uses little memory, so only disk can block it
        print("lapgov wait", flush=True); time.sleep(60)
V = "temperature_2m,precipitation,snowfall,wind_speed_10m,wind_gusts_10m"
def weight(a, b): return 0.5 * ((dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days + 1) / 14
def get(lat, lon, a, b):
    q = urllib.parse.urlencode(dict(latitude=lat, longitude=lon, start_date=a, end_date=b, hourly=V, timezone="auto"))
    while True:
        gate()
        try:
            req = urllib.request.urlopen(f"https://archive-api.open-meteo.com/v1/archive?{q}", timeout=240)
            c = req.headers.get("X-RateLimit-Cost"); last_cost["v"] = float(c) if c else None
            return json.load(req)
        except urllib.error.HTTPError as e:
            reset = e.headers.get("X-RateLimit-Reset"); body = e.read()[:120]
            wait = max(60, float(reset) - time.time() + 30) if reset else 300
            print("http", e.code, body, "wait", int(wait), flush=True)
            if e.code == 429: time.sleep(min(wait, 3600)); continue
            return None
        except Exception as e:
            print("err", repr(e)[:100], flush=True); time.sleep(60)
def daily(js):
    h = js["hourly"]; t = np.array(h["time"], dtype="datetime64[h]"); d0 = t[0].astype("datetime64[D]")
    nd = int((t[-1].astype("datetime64[D]") - d0).astype(int)) + 1
    def arr(n): return np.array([np.nan if x is None else x for x in h[n]], dtype=np.float32)
    T, P, S, W, G = arr("temperature_2m"), arr("precipitation"), arr("snowfall"), arr("wind_speed_10m"), arr("wind_gusts_10m")
    di = ((t - d0.astype("datetime64[h]")).astype(int) // 24)
    out = {k: np.full(nd, np.nan, dtype=np.float32) for k in "tmax tmin rain snow wind gust r1h r3h".split()}
    r3 = np.nansum(np.stack([np.r_[np.nan, np.nan, P[:-2]], np.r_[np.nan, P[:-1]], P]), axis=0)
    for i in range(nd):
        m = di == i
        if np.isfinite(T[m]).sum() >= 20: out["tmax"][i] = np.nanmax(T[m]); out["tmin"][i] = np.nanmin(T[m])
        if np.isfinite(P[m]).sum() >= 20: out["rain"][i] = np.nansum(P[m]); out["r1h"][i] = np.nanmax(P[m]); out["r3h"][i] = np.nanmax(r3[m])
        if np.isfinite(S[m]).sum() >= 20: out["snow"][i] = np.nansum(S[m])
        if np.isfinite(W[m]).sum() >= 20: out["wind"][i] = np.nanmax(W[m])
        if np.isfinite(G[m]).sum() >= 20: out["gust"][i] = np.nanmax(G[m])
    return str(d0), out
# Small model check first (A1 item 2): default model vs era5 on both sides of each suspected break, 3 cities.
for cid, lat, lon in (("london", 51.507, -0.128), ("tokyo", 35.676, 139.65), ("newyork", 40.713, -74.006)):
    for a, b in (("2016-07-01", "2017-06-30"), ("2024-05-01", "2025-04-30")):
        for model in ("era5", "best_match"):
            f = f"{OUT}/cmp_{cid}_{a[:4]}_{model}.npz"
            if os.path.exists(f): continue
            q = urllib.parse.urlencode(dict(latitude=lat, longitude=lon, start_date=a, end_date=b, hourly=V, timezone="auto", models=model))
            if used + weight(a, b) > BUDGET: print("budget stop", used, flush=True); sys.exit(0)
            try:
                gate(); req = urllib.request.urlopen(f"https://archive-api.open-meteo.com/v1/archive?{q}", timeout=240); c = req.headers.get("X-RateLimit-Cost"); last_cost["v"] = float(c) if c else None
                js = json.load(req); d0, o = daily(js); np.savez_compressed(f, start=d0, **o); charge(weight(a, b)); print("cmp", cid, a, model, "used", round(used), flush=True); time.sleep(10)
            except Exception as e:
                print("cmp fail", cid, a, model, repr(e)[:80], flush=True)
now = time.time(); 
for cid, name, lat, lon, reg, clim in CITIES:
    spans = [("2000-01-01", "2014-12-31"), ("2025-11-01", "2026-10-25")] if cid in DEMO16 else [("2000-01-01", "2026-10-25")]
    for a, b in spans:
        f = f"{OUT}/{cid}_{a[:4]}.npz"
        if os.path.exists(f): continue
        w = weight(a, b)
        if used + w > BUDGET: print("budget stop", used, flush=True); sys.exit(0)
        js = get(lat, lon, a, b)
        if not js or "hourly" not in js: print("fail", cid, a, flush=True); continue
        d0, o = daily(js); np.savez_compressed(f, start=d0, **o); charge(w)
        print("ok", cid, a, b, "used", round(used), flush=True)
        time.sleep(max(20, w * 3600 / 4500))  # stays under the hourly limit
print("ERA5-DONE", flush=True)
