# Arm EP pull: arm E's request plus models=era5, whole series per city, arm E's 33 cities first. Usage: pull_era5p.py <cities to reach>. Resumable, atomic per city. Per-UTC-day unit ledger and the 429 rule stay as in arm E: it waits for the reset, never works around it. Each request waits on the laptop gate.
import datetime as dt, json, os, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from cities import CITIES
src = open(f"{HERE}/pull_era5.py").read(); exec(src[src.index("def daily(js):"):src.index("# Small model check first")])
V = "temperature_2m,precipitation,snowfall,wind_speed_10m,wind_gusts_10m"; ROOT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice"); OUT = os.environ.get("EP_DIR", f"{ROOT}/era5p"); os.makedirs(OUT, exist_ok=True)
LAPGOV = os.path.expanduser("~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh"); LEDGER = f"{OUT}/units.json"; BUDGET = 9500.0; START = dt.datetime(2026, 11, 5, 0, 2, tzinfo=dt.timezone.utc).timestamp(); A, B = "2000-01-01", "2026-10-25"
def say(*a): print(time.strftime("%FT%TZ", time.gmtime()), *a, flush=True)
def day(): return time.strftime("%F", time.gmtime())
def used(): return json.load(open(LEDGER)) if os.path.exists(LEDGER) else {}
def charge(c):
    u = used(); u[day()] = u.get(day(), 0.0) + c; t = LEDGER + ".tmp"; json.dump(u, open(t, "w")); os.replace(t, LEDGER)
def next_start():
    d = dt.datetime.now(dt.timezone.utc).date() + dt.timedelta(days=1); return dt.datetime(d.year, d.month, d.day, 0, 2, tzinfo=dt.timezone.utc).timestamp()
def wait_until(t, why):
    say("wait", why, "until", time.strftime("%FT%TZ", time.gmtime(t)))
    while time.time() < t: time.sleep(min(60, max(1, t - time.time())))
def gate():
    while subprocess.call([LAPGOV], stdout=subprocess.DEVNULL) != 0: say("lapgov wait"); time.sleep(60)
def weight(a, b): return 0.5 * ((dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days + 1) / 14
def get(lat, lon, a, b):
    q = urllib.parse.urlencode(dict(latitude=lat, longitude=lon, start_date=a, end_date=b, hourly=V, timezone="auto", models="era5")); bad = 0
    while True:
        gate()
        try:
            r = urllib.request.urlopen(f"https://archive-api.open-meteo.com/v1/archive?{q}", timeout=240); c, left = r.headers.get("X-RateLimit-Cost"), r.headers.get("X-RateLimit-Remaining"); js = json.load(r)
            return js, float(c) if c else weight(a, b), float(left) if left else None
        except urllib.error.HTTPError as e:
            reset = e.headers.get("X-RateLimit-Reset"); body = e.read()[:100]; say("http", e.code, body)
            if e.code == 429: wait_until(float(reset) + 60 if reset else time.time() + 3600, "429"); continue
            bad += 1; time.sleep(60)
        except Exception as e:
            say("err", repr(e)[:100]); bad += 1; time.sleep(60)
        if bad >= 5: return None, 0, None
def cities():
    a = [c for c in CITIES if os.path.exists(f"{ROOT}/era5/{c[0]}_2000.npz")]; return a + [c for c in CITIES if c not in a]
if __name__ == "__main__":
    span = os.environ.get("EP_SPAN"); a, b = span.split(",") if span else (A, B); want = int(sys.argv[1]) if len(sys.argv) > 1 else 64; w = weight(a, b); L = cities()[:want]
    if not span: wait_until(START, "first reset")
    for c in L:
        cid, lat, lon = c[0], c[2], c[3]; f = f"{OUT}/{cid}_2000.npz" if not span else f"{OUT}/{cid}_{a[:4]}.npz"
        if os.path.exists(f): continue
        if used().get(day(), 0.0) + w > BUDGET: say("budget stop", used()); wait_until(next_start(), "next day")
        js, cost, left = get(lat, lon, a, b)
        if not js or "hourly" not in js: say("fail", cid); continue
        d0, o = daily(js); t = f + ".tmp.npz"; np.savez_compressed(t, start=d0, **o); os.replace(t, f); charge(cost); say("ok", cid, "cost", round(cost, 2), "remaining", left, "today", round(used().get(day(), 0)))
        if left is not None and left < w + 100: wait_until(next_start(), "provider units low")
        if not span: time.sleep(max(20, w * 3600 / 4500))
    n = sum(os.path.exists(f"{OUT}/{c[0]}_2000.npz") for c in L); say("PULL-END have", n, "of", len(L)); sys.exit(0 if (span or n == len(L)) else 2)
