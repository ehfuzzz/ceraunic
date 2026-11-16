# Hourly station tables for the venue's hourly places -> data/hourly/<placeId>.json.gz. Safe to run again.
#
#   python3 -I tools/build-hourly.py            build from the saved answers only (no network)
#   python3 -I tools/build-hourly.py --fetch    first ask for the stations that have no saved answer
#   python3 -I tools/build-hourly.py --fetch --only newyork     one place
#
# Source: Iowa Environmental Mesonet ASOS archive download service (routine hourly reports only), one request per
# station for the whole span. PROTOTYPE ONLY: the archive's terms are not cleared for commercial use
# (data/hourly/SOURCES.md).
#
# Network rules (owner): only that host; one request at a time; at least 16 s apart; at most 25 requests and 150 MB
# in total over every run (counted in <scratch>/ledger.json); compressed transfer; a plain client string; nothing
# personal in a request; every answer is saved in the scratch folder and never asked for twice. A failed request is
# counted and is not retried by this script: it stops and says so.
#
# Grid rule: one value per UTC hour per variable. The value of hour H is taken from the routine report nearest to
# H:00, at most 30 minutes away (US stations report at about 53 minutes past, so hour H holds the report of about
# H-1:53; its one-hour rain is the rain of roughly the hour ending at H:00). Trace rain = 0. Missing = null.
# Units: C, mm, km/h, hPa. Pressure is sea-level pressure, or the altimeter setting when sea-level pressure is
# missing in more than half of the station's hours (the file says which in `pressureKind`).
#
# Screening. The archive holds a few mistyped reports (a pressure of 914 hPa between two of 1014, a wind of 155
# knots in calm air). On velocity readings one such hour would decide a contract, so two plain screens run on the
# grid and what they catch becomes missing (counted per station in the build report; nothing is filled in):
#   bounds   temperature -60..55 C, rain 0..250 mm, wind 0..250 km/h, gust 0..300 km/h, pressure 950..1060 hPa
#   spike    for temperature (12 C), wind (60 km/h) and pressure (12 hPa): an hour that stands above, or below, BOTH
#            its neighbours (the nearest present hour within 3 hours on each side) by more than that amount, while
#            the two neighbours are within half that amount of each other.
# The spike screen would also remove a real one-hour jump of that size that is gone again an hour later. Rain is
# not spike-screened: a single very wet hour is real weather.
#
# File shape (gzip JSON): { place, station, source, sourceUrl, terms, built, start: "2015-01-01T00", n,
#   scale: { temp: 10, rain: 100, wind: 10, gust: 10, pres: 10 }, pressureKind: "mslp" | "alti",
#   temp: [...], rain: [...], wind: [...], gust: [...], pres: [...] }
# Each column has n whole numbers (value x scale) or null, hour by hour from `start`.
import datetime as dt
import gzip
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
VENUE = os.path.dirname(HERE)
SCRATCH = os.environ.get("VENUE_HOURLY_SCRATCH", "/private/tmp/claude-501/-Users-ehfuzzz-Desktop/a0eb69f6-70f8-45a7-9e53-5878bfff568f/scratchpad/venue-hourly")
RAW = f"{SCRATCH}/raw"
LEDGER = f"{SCRATCH}/ledger.json"
OUT = f"{VENUE}/data/hourly"
HOST = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py"
FIRST, LAST = dt.date(2015, 1, 1), dt.date(2026, 10, 31)
COLUMNS = ("tmpc", "p01m", "sknt", "gust", "mslp", "alti")
WAIT_S = 16.5
MAX_REQUESTS = 25
MAX_BYTES = 150 * 1000 * 1000
CLIENT = "hourly-table-builder/1.0"
KNOT_KMH = 1.852
INHG_HPA = 33.8639
SCALE = {"temp": 10, "rain": 100, "wind": 10, "gust": 10, "pres": 10}
MAX_OFF_MIN = 30
BOUNDS = {"temp": (-60.0, 55.0), "rain": (0.0, 250.0), "wind": (0.0, 250.0), "gust": (0.0, 300.0), "mslp": (950.0, 1060.0), "alti": (950.0, 1060.0)}
SPIKE = {"temp": 12.0, "wind": 60.0, "mslp": 12.0, "alti": 12.0}
SPIKE_REACH_H = 3


def screen(name, v):
    """Returns (cleaned copy, hours removed by the bounds, hours removed as spikes)."""
    v = v.copy()
    lo, hi = BOUNDS[name]
    out = np.isfinite(v) & ((v < lo) | (v > hi))
    v[out] = np.nan
    spikes = 0
    if name in SPIKE:
        t = SPIKE[name]
        n = len(v)
        idx = np.arange(n)
        have = np.isfinite(v)
        # nearest present hour before and after each hour
        prev_i = np.maximum.accumulate(np.where(have, idx, -1))
        prev_i = np.concatenate([[-1], prev_i[:-1]])
        next_i = np.minimum.accumulate(np.where(have, idx, n)[::-1])[::-1]
        next_i = np.concatenate([next_i[1:], [n]])
        ok = have & (prev_i >= 0) & (next_i < n) & (idx - prev_i <= SPIKE_REACH_H) & (next_i - idx <= SPIKE_REACH_H)
        a = np.where(ok, v[np.clip(prev_i, 0, n - 1)], np.nan)
        c = np.where(ok, v[np.clip(next_i, 0, n - 1)], np.nan)
        with np.errstate(invalid="ignore"):
            spike = ok & (np.abs(a - c) < t / 2) & (((v - a > t) & (v - c > t)) | ((a - v > t) & (c - v > t)))
        spikes = int(spike.sum())
        v[spike] = np.nan
    return v, int(out.sum()), spikes


def url_for(station):
    end = LAST + dt.timedelta(days=1)  # the service's end day is exclusive
    q = [("station", station[1:] if len(station) == 4 and station[0] == "K" else station)]
    q += [("data", c) for c in COLUMNS]
    q += [("year1", FIRST.year), ("month1", FIRST.month), ("day1", FIRST.day), ("year2", end.year), ("month2", end.month), ("day2", end.day),
          ("tz", "Etc/UTC"), ("format", "onlycomma"), ("latlon", "no"), ("elev", "no"), ("missing", "M"), ("trace", "T"), ("direct", "no"), ("report_type", "3")]
    return HOST + "?" + "&".join(f"{k}={v}" for k, v in q)


def read_ledger():
    if os.path.exists(LEDGER):
        return json.load(open(LEDGER))
    return {"requests": 0, "bytes": 0, "log": []}


def fetch(places):
    os.makedirs(RAW, exist_ok=True)
    ledger = read_ledger()
    last = 0.0
    for p in places:
        path = f"{RAW}/{p['station']}.csv.gz"
        if os.path.exists(path):
            continue
        if any(row["station"] == p["station"] for row in ledger["log"]):
            raise SystemExit(f"{p['station']}: already asked once and no answer was saved (see {LEDGER}). Not asking twice.")
        if ledger["requests"] >= MAX_REQUESTS:
            raise SystemExit(f"request cap of {MAX_REQUESTS} reached; stopping before {p['station']}")
        if ledger["bytes"] >= MAX_BYTES:
            raise SystemExit(f"transfer cap of {MAX_BYTES / 1e6:.0f} MB reached; stopping before {p['station']}")
        wait = WAIT_S - (time.time() - last)
        if last and wait > 0:
            time.sleep(wait)
        req = urllib.request.Request(url_for(p["station"]), headers={"User-Agent": CLIENT, "Accept-Encoding": "gzip", "Accept": "text/plain"})
        row = {"station": p["station"], "at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")}
        started = time.time()
        try:
            with urllib.request.urlopen(req, timeout=600) as res:
                body = res.read()  # the bytes as sent: still compressed when the server compressed them
                encoding = (res.headers.get("Content-Encoding") or "").lower()
                row.update(status=res.status, bytes=len(body), encoding=encoding or "identity")
        except urllib.error.HTTPError as e:
            row.update(status=e.code, bytes=0, error=str(e))
            body = None
        except Exception as e:  # noqa: BLE001  (timeouts, resets)
            row.update(status=None, bytes=0, error=repr(e))
            body = None
        last = time.time()
        row["seconds"] = round(last - started, 1)
        ledger["requests"] += 1
        ledger["bytes"] += row["bytes"]
        ledger["log"].append(row)
        json.dump(ledger, open(LEDGER, "w"), indent=1)
        if body is None:
            raise SystemExit(f"{p['station']}: request failed ({row.get('error')}). Stopped; nothing is retried.")
        text = gzip.decompress(body) if encoding == "gzip" else body
        if not text.startswith(b"station,valid"):
            open(f"{RAW}/{p['station']}.rejected.txt", "wb").write(text[:2000])
            raise SystemExit(f"{p['station']}: the answer is not the expected table (first bytes saved). Stopped.")
        with open(path + ".part", "wb") as f:
            f.write(body if encoding == "gzip" else gzip.compress(body, 6))
        os.replace(path + ".part", path)
        print(f"fetched {p['station']}: {row['bytes'] / 1e6:.2f} MB on the wire ({row['encoding']}), {len(text) / 1e6:.1f} MB of text, {row['seconds']} s; total {ledger['requests']} requests, {ledger['bytes'] / 1e6:.2f} MB", flush=True)


def number(series):
    """Text column -> float, 'M' and blanks NaN, 'T' (trace) 0."""
    s = series.astype(str).str.strip()
    out = pd.to_numeric(s.where(s != "T", "0"), errors="coerce")
    return out.to_numpy(np.float64)


def build(p):
    path = f"{RAW}/{p['station']}.csv.gz"
    if not os.path.exists(path):
        print(f"{p['id']}: no saved answer for {p['station']}; run with --fetch. Left out.")
        return None
    df = pd.read_csv(io.BytesIO(gzip.open(path, "rb").read()), dtype=str)
    when = pd.to_datetime(df["valid"], format="%Y-%m-%d %H:%M", utc=True)
    start = pd.Timestamp(FIRST, tz="UTC")
    n = ((LAST - FIRST).days + 1) * 24
    minutes = ((when - start) / pd.Timedelta(minutes=1)).to_numpy(np.float64)
    hour = np.floor((minutes + 30) / 60).astype(np.int64)  # nearest top of the hour; exactly :30 goes to the later hour
    off = np.abs(minutes - hour * 60)
    cols = {c: number(df[c]) for c in COLUMNS}
    raw = {
        "temp": cols["tmpc"], "rain": cols["p01m"], "wind": cols["sknt"] * KNOT_KMH, "gust": cols["gust"] * KNOT_KMH,
        "mslp": cols["mslp"], "alti": cols["alti"] * INHG_HPA,
    }
    grid = {k: np.full(n, np.nan) for k in raw}
    ok = (hour >= 0) & (hour < n) & (off <= MAX_OFF_MIN)
    # Per variable: among the reports of an hour that carry that variable, the one nearest the top of the hour.
    for k, v in raw.items():
        use = ok & np.isfinite(v)
        order = np.argsort(-off[use], kind="stable")  # farthest first, so the nearest is written last
        grid[k][hour[use][order]] = v[use][order]
    removed = {}
    for k in grid:
        grid[k], out_of_bounds, spikes = screen(k, grid[k])
        removed[k] = {"bounds": out_of_bounds, "spikes": spikes}
    miss_mslp = float(np.mean(~np.isfinite(grid["mslp"])))
    kind = "alti" if miss_mslp > 0.5 else "mslp"
    table = {"temp": grid["temp"], "rain": grid["rain"], "wind": grid["wind"], "gust": grid["gust"], "pres": grid[kind]}
    doc = {
        "place": p["id"], "station": p["station"],
        "source": "Iowa Environmental Mesonet ASOS archive, routine hourly reports (report_type 3)",
        "sourceUrl": HOST, "terms": "Not cleared for commercial use. Prototype only.",
        "built": dt.date.today().isoformat(), "start": f"{FIRST.isoformat()}T00", "n": n, "scale": SCALE, "pressureKind": kind,
        "screened": "values outside plain physical bounds and isolated one-hour spikes are stored as missing (tools/build-hourly.py)",
        "units": {"temp": "C", "rain": "mm", "wind": "km/h", "gust": "km/h", "pres": "hPa"},
    }
    for k, v in table.items():
        scaled = np.round(v * SCALE[k])
        doc[k] = [None if not np.isfinite(x) else int(x) for x in scaled.tolist()]
    os.makedirs(OUT, exist_ok=True)
    out = f"{OUT}/{p['id']}.json.gz"
    with open(out, "wb") as f:
        with gzip.GzipFile(filename="", fileobj=f, mode="wb", compresslevel=9, mtime=0) as g:
            g.write(json.dumps(doc, separators=(",", ":")).encode())
    any_value = np.zeros(n, bool)
    for v in table.values():
        any_value |= np.isfinite(v)
    present = np.flatnonzero(any_value)
    stamp = lambda i: (dt.datetime.combine(FIRST, dt.time()) + dt.timedelta(hours=int(i))).strftime("%Y-%m-%dT%H")
    return {
        "place": p["id"], "station": p["station"], "reports": int(len(df)), "hours": n, "present": int(len(present)),
        "missing": {k: round(float(np.mean(~np.isfinite(v))), 4) for k, v in table.items()}, "mslpMissing": round(miss_mslp, 4),
        "removed": {"temp": removed["temp"], "rain": removed["rain"], "wind": removed["wind"], "gust": removed["gust"], "pres": removed[kind]}, "pressureKind": kind, "first": stamp(present[0]) if len(present) else None, "last": stamp(present[-1]) if len(present) else None,
        "bytes": os.path.getsize(out),
    }


def main(argv):
    places = [p for p in json.load(open(f"{VENUE}/data/places.json")) if p.get("forecast") and p.get("station")]
    if "--only" in argv:
        places = [p for p in places if p["id"] == argv[argv.index("--only") + 1]]
    if "--fetch" in argv:
        fetch(places)
    rows = [r for r in (build(p) for p in places) if r]
    for r in rows:
        m = r["missing"]
        print(f"{r['place']:<13} {r['station']} present {r['present']}/{r['hours']} missing temp {m['temp']:.3f} rain {m['rain']:.3f} wind {m['wind']:.3f} gust {m['gust']:.3f} pres({r['pressureKind']}) {m['pres']:.3f} first {r['first']} last {r['last']} {r['bytes'] / 1e3:.0f} KB; screened out " + " ".join(f"{k} {x['bounds']}+{x['spikes']}" for k, x in r["removed"].items()))
    json.dump(rows, open(f"{SCRATCH}/build-report.json", "w"), indent=1)
    ledger = read_ledger()
    print(f"{len(rows)} tables, {sum(r['bytes'] for r in rows) / 1e6:.2f} MB in {OUT}; network so far: {ledger['requests']} requests, {ledger['bytes'] / 1e6:.2f} MB")


if __name__ == "__main__":
    main(sys.argv[1:])
