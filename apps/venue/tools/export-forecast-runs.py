# Parsed station forecast guidance (.npz, from the A13 forecast test) -> one compact JSON per place. No network.
#
#   python3 -I tools/export-forecast-runs.py shipped   runs 2025-10-01..2026-10-31 -> data/forecast/<placeId>.json
#   python3 -I tools/export-forecast-runs.py full      every run                   -> <scratch>/runs/<placeId>.json
#
# The full export is what tools/fit-forecast.mjs and tools/eval-forecast.mjs read; it stays out of the repo.
# One place is held in memory at a time.
#
# NBE runs after the parsed table ends. The A13 parser keeps only the 01Z and 13Z NBE runs. The archive's NBE runs
# were issued at 01Z, 07Z, 13Z and 19Z until 2026-04-29, every hour from 2026-04-30 to 2026-05-05 11Z, and at 00Z
# and 12Z from 2026-05-05 12Z on, so the parsed table stops at 2026-05-05 01Z. This tool leaves the parsed table as it is and
# adds, straight from the raw archive files (a13/raw/mos/NBE/<STATION>_<year>.csv.gz, read-only), every NBE run
# issued after the parsed table's last run, at whatever hour it was issued, with the parser's own rule for turning
# rows into highs, lows and rain. Nothing here decides what a price may read: src/forecast.js still takes the latest
# run issued at least 6 h before 00:00Z of the simulated date and no older than 48 h.
#
# File shape: { place, station, epoch: "2000-01-01", products: { NBE: {...}, MEX: {...} } }, each product
#   { K, runH: [hours since the epoch, ascending], H: [...], L: [...], R: [...] }
# H, L, R are flat, run by run, K values per run. Value k of a run is the forecast for the day (run's UTC day + k):
# H = high, L = low, in tenths of a degree C; R = rain in tenths of a mm; null = the run says nothing for that day.
# K is the number of lead days kept (later ones are empty in every exported run).
import datetime as dt
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VENUE = os.path.dirname(HERE)
RAW_NBE = os.path.expanduser(os.environ.get("A13_RAW_NBE", "~/Desktop/weather-insurance/data/cache/wxprice/a13/raw/mos/NBE"))
TAB = os.path.expanduser(os.environ.get("A13_TAB", "~/Desktop/weather-insurance/data/cache/wxprice/a13/part2/tab"))
SCRATCH = os.environ.get("VENUE_FORECAST_SCRATCH", "/private/tmp/claude-501/-Users-ehfuzzz-Desktop/a0eb69f6-70f8-45a7-9e53-5878bfff568f/scratchpad/venue-forecast")
EPOCH = dt.date(2000, 1, 1)
PRODUCTS = ("NBE", "MEX")
SHIP_FROM, SHIP_TO = dt.date(2025, 10, 1), dt.date(2026, 10, 31)


def tenths(a):
    """float32 [runs, K] -> flat list of whole tenths, None where missing."""
    flat = a.astype(np.float64).ravel()
    out = np.round(flat * 10.0)
    return [None if not np.isfinite(v) else int(v) for v in out.tolist()]


def later_nbe_runs(station, after_h, width):
    """NBE runs issued after hour `after_h` (hours since the epoch), from the raw yearly files.
    Same rule as the A13 parser (a13_parse.parse_mos_text): rows valid at 00Z and 12Z only; the 00Z row of day d
    gives the high of day d-1; the 12Z row of day d gives the low of day d; rain of day d-1 = the 12-hour amounts
    (hundredths of an inch) of the 00Z and 12Z rows of day d, missing unless both are there.
    -> (run_h [n], H, L, R [n, width]) in degrees C and mm."""
    import glob

    import pandas as pd

    first_year = (EPOCH + dt.timedelta(hours=int(after_h))).year
    frames = []
    for f in sorted(glob.glob(f"{RAW_NBE}/{station}_*.csv.gz")):
        if int(os.path.basename(f).split("_")[1][:4]) < first_year:
            continue
        try:
            d = pd.read_csv(f, usecols=lambda c: c in ("runtime", "ftime", "txn", "q12"), low_memory=False)
        except pd.errors.EmptyDataError:
            continue
        rt = pd.to_datetime(d.runtime, format="ISO8601")
        ft = pd.to_datetime(d.ftime, format="ISO8601")
        x = pd.DataFrame({
            "run_h": ((rt - pd.Timestamp(EPOCH)).dt.total_seconds() // 3600).astype(np.int64),
            "fd": (ft.dt.normalize() - pd.Timestamp(EPOCH)).dt.days.astype(np.int64), "fh": ft.dt.hour.astype(np.int64),
            "t": pd.to_numeric(d["txn"], errors="coerce"), "q": pd.to_numeric(d["q12"], errors="coerce") if "q12" in d else np.nan,
        })[ft.dt.hour.isin((0, 12)) & (ft.dt.minute == 0) & (rt.dt.minute == 0)]
        frames.append(x[x.run_h > after_h])
    empty = np.zeros((0, width), np.float32)
    if not frames or not sum(len(x) for x in frames):
        return np.zeros(0, np.int64), empty, empty, empty
    x = pd.concat(frames, ignore_index=True).drop_duplicates(["run_h", "fd", "fh"]).reset_index(drop=True)
    rh = np.sort(x.run_h.unique())
    ri = np.searchsorted(rh, x.run_h.values)
    rd = x.run_h.values // 24
    H = np.full((len(rh), width), np.nan, np.float32)
    L, Ra, Rb = H.copy(), H.copy(), H.copy()
    f2c = lambda f: np.round((np.asarray(f, np.float64) - 32.0) * 5.0 / 9.0, 1)
    amt = x.q.values / 100.0
    z = x.fh.values == 0
    k = x.fd.values - 1 - rd
    ok = z & (k >= 0) & (k < width)
    H[ri[ok], k[ok]] = f2c(x.t.values[ok])
    Ra[ri[ok], k[ok]] = amt[ok]
    z = x.fh.values == 12
    k = x.fd.values - rd
    ok = z & (k >= 0) & (k < width)
    L[ri[ok], k[ok]] = f2c(x.t.values[ok])
    k = x.fd.values - 1 - rd
    ok = z & (k >= 0) & (k < width)
    Rb[ri[ok], k[ok]] = amt[ok]
    R = np.round((Ra.astype(np.float64) + Rb.astype(np.float64)) * 25.4, 1).astype(np.float32)
    return rh.astype(np.int64), H, L, R


def product(station, name, lo, hi):
    z = dict(np.load(f"{TAB}/{station}_{name}.npz"))
    run_h = z["run_h"].astype(np.int64)
    if name == "NBE" and len(run_h):
        more_h, *more = later_nbe_runs(station, int(run_h[-1]), z["H"].shape[1])
        run_h = np.concatenate([run_h, more_h])
        for v, a in zip(("H", "L", "R"), more):
            z[v] = np.concatenate([z[v], a])
    if np.any(np.diff(run_h) <= 0):
        raise SystemExit(f"{station} {name}: run times are not strictly ascending")
    keep = np.ones(len(run_h), bool)
    if lo is not None:
        keep = (run_h >= (lo - EPOCH).days * 24) & (run_h < ((hi - EPOCH).days + 1) * 24)
    cols = {v: z[v][keep] for v in ("H", "L", "R")}
    seen = np.zeros(z["H"].shape[1], bool)
    for a in cols.values():
        seen |= np.isfinite(a).any(0)
    k = int(np.flatnonzero(seen).max()) + 1 if seen.any() else 1
    return {"K": k, "runH": run_h[keep].tolist(), **{v: tenths(a[:, :k]) for v, a in cols.items()}}


def main(mode):
    if mode not in ("shipped", "full"):
        raise SystemExit("usage: python3 -I tools/export-forecast-runs.py shipped|full")
    places = [p for p in json.load(open(f"{VENUE}/data/places.json")) if p.get("forecast")]
    out_dir = f"{VENUE}/data/forecast" if mode == "shipped" else f"{SCRATCH}/runs"
    os.makedirs(out_dir, exist_ok=True)
    lo, hi = (SHIP_FROM, SHIP_TO) if mode == "shipped" else (None, None)
    total = 0
    for p in places:
        doc = {"place": p["id"], "station": p["station"], "epoch": EPOCH.isoformat(),
               "products": {name: product(p["station"], name, lo, hi) for name in PRODUCTS}}
        path = f"{out_dir}/{p['id']}.json"
        with open(path, "w") as f:
            json.dump(doc, f, separators=(",", ":"))
        size = os.path.getsize(path)
        total += size
        print(p["id"], p["station"], {n: (len(d["runH"]), d["K"]) for n, d in doc["products"].items()}, f"{size / 1e3:.0f} KB")
    print(f"{len(places)} places, {total / 1e6:.2f} MB in {out_dir}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "")
