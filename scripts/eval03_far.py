"""EVAL-03 addendum 3: away from Kalshi's airports, is a grid contract (NASA POWER cell) a better hedge than the
nearest Kalshi-style station contract?

Rules frozen in reports/eval-03/ADDENDUM-FAR.md (sha256 checked below) before this ran.

  python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_far.py --stage points   # steps 1-4, no payout
  python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_far.py                  # full run (steps 1-5)
  .venv/bin/python scripts/eval03_far.py --report     # write FAR.md tables from far.json (no data, no network)

Order (fail closed):
 1. Kalshi daily-high settlement stations from Kalshi data / documents in this repo (cited).
 2. Candidates (every contiguous-US ASOS station in IEM's network lists, minus the Kalshi stations), bands by distance
    to the nearest Kalshi station, sha256 order of the station id, first 30 per band passing the presence rule.
    The chosen list and its sha256 go to far.json before any payout exists.
 3. Pulls (IEM daily for chosen points and Kalshi stations, NASA POWER daily per point's cell; nClimGrid only if the
    whole pull is under 200 MB). Every answer cached under data/cache/eval03_far/ with a manifest.
 4. Checks (day alignment on 5 points, units, train mask). A failed check stops the run.
 5. Tables (full run only).
"""
from __future__ import annotations

import csv
import datetime as dt
import hashlib
import io
import json
import math
import re
import sys
import time
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlencode, urlparse

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "scripts"))

from eval03_vault_return import clean, he_w, med, pooled, tail_mean_w, target_markup, train_mean, wmean  # noqa: E402
from wi.eval03.align import trailing_strike  # noqa: E402
from wi.eval03.designs import to_units, unit_windows  # noqa: E402
from wi.eval03.indexes import H_rain, H_temp  # noqa: E402
from wi.eval03.metrics import circular_block_counts, pct_ci  # noqa: E402

OUT = ROOT / "reports" / "eval-03"
ADDENDUM = OUT / "ADDENDUM-FAR.md"
ADDENDUM_SHA = "5496fcb6d5b793e6d3ad4927dfa9192f68b37623077b499ccc3fd1bb2f06cfba"
JSON_OUT = OUT / "far.json"
MD_OUT = OUT / "FAR.md"
CACHE = ROOT / "data" / "cache" / "eval03_far"
MANIFEST = CACHE / "manifest.csv"
RUNLOG = CACHE / "runs.log"

UA = "weather-research-script"
ALLOWED = {"mesonet.agron.iastate.edu", "power.larc.nasa.gov", "www.ncei.noaa.gov"}
BUDGET = 200 * 10**6
GAP = {"mesonet.agron.iastate.edu": 1.5, "power.larc.nasa.gov": 2.0, "www.ncei.noaa.gov": 1.0}
IEM_DAILY = "https://mesonet.agron.iastate.edu/cgi-bin/request/daily.py"
IEM_NET = "https://mesonet.agron.iastate.edu/geojson/network/{}.geojson"
POWER = "https://power.larc.nasa.gov/api/temporal/daily/point"

# Kalshi settlement stations (step 1)
KALSHI_FILE = ROOT / "prior" / "hl-mm-ins" / "reports" / "ins1" / "open-weather-markets-2026-09-29.json"
SERIES_FILE = ROOT / "data" / "manifests" / "kalshi-series.csv"
FACTS_FILE = ROOT / ".planning" / "research" / "CME-KALSHI-WEATHER-FACTS.md"

CONUS = ["AL", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
         "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR",
         "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"]
BANDS = [("0-50", 0.0, 50.0), ("50-150", 50.0, 150.0), ("150-300", 150.0, 300.0), ("over 300", 300.0, math.inf)]
VERDICT_BANDS = ("150-300", "over 300")
PER_BAND = 30
PRESENCE = 0.90
FIRST_DAY, LAST_DAY = "2023-12-25", "2026-08-31"   # 7 days before 2024-01-01 for the first trailing strike
TRAIN, TEST = ("2024-01-01", "2024-12-31"), ("2025-01-01", "2026-08-31")
CFG = SimpleNamespace(train=TRAIN, test=TEST)
DRAWS, SEED = 2000, 20260930
BLOCK = {"day": 14, "week": 2}
CAP = {"day": 6.0, "week": 3.0}
LOCK = {"day": 14, "week": 21}
KALSHI_LOAD = 0.246
T_TARGET, U_MAIN = 0.20, 0.50
TAIL = 0.10
GAIN_MARK, HE_MARK = 0.10, 0.50
N_ALIGN = 5
HAZ = {"heat": "day", "weekly_rain": "week"}

_last = {}
_session_bytes = [0]


# ------------------------------------------------------------------------------------------------- fetch + cache
def _utc() -> str:
    return dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _manifest_bytes() -> int:
    if not MANIFEST.exists():
        return 0
    with MANIFEST.open() as f:
        return sum(int(r["bytes"]) for r in csv.DictReader(f))


def fetch(url: str, params: list | dict | None, path: Path, ok) -> str:
    """Cached GET. A file on disk is never fetched again. ok(text) -> bool validates the answer before it is kept."""
    if path.exists():
        return path.read_text()
    import requests

    full = url + ("?" + urlencode(params) if params else "")
    host = urlparse(full).hostname
    assert host in ALLOWED, f"host not allowed: {host}"
    if _manifest_bytes() > BUDGET:
        sys.exit(f"STOP: download budget {BUDGET} bytes reached")
    last = ""
    for i in range(6):
        wait = _last.get(host, 0.0) + GAP[host] - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        try:
            r = requests.get(full, headers={"User-Agent": UA}, timeout=180)
            _last[host] = time.monotonic()
            if r.status_code == 404:
                text, good = "", True
            else:
                text = r.text
                good = r.status_code == 200 and ok(text)
            if good:
                path.parent.mkdir(parents=True, exist_ok=True)
                tmp = path.with_suffix(path.suffix + ".tmp")
                tmp.write_bytes(r.content if r.status_code != 404 else b"")
                tmp.rename(path)
                b = r.content if r.status_code != 404 else b""
                new = not MANIFEST.exists()
                with MANIFEST.open("a", newline="") as f:
                    w = csv.writer(f)
                    if new:
                        w.writerow(["url", "utc", "http", "bytes", "sha256", "path"])
                    w.writerow([full, _utc(), r.status_code, len(r.content), hashlib.sha256(b).hexdigest(),
                                str(path.relative_to(ROOT))])
                _session_bytes[0] += len(r.content)
                return text
            last = f"HTTP {r.status_code} {r.text[:120]!r}"
        except Exception as e:  # noqa: BLE001
            _last[host] = time.monotonic()
            last = repr(e)
        time.sleep(min(10 * (i + 1), 60))
    raise RuntimeError(f"STOP: {full}: {last}")


def iem_daily(sid: str, network: str) -> pd.DataFrame:
    params = [("network", network), ("stations", sid), ("sts", FIRST_DAY), ("ets", LAST_DAY),
              ("var", "max_temp_f"), ("var", "precip_in"), ("format", "csv")]
    text = fetch(IEM_DAILY, params, CACHE / "iem_daily" / f"{network}__{sid}.csv",
                 lambda t: t.startswith("station,day"))
    days = pd.date_range(FIRST_DAY, LAST_DAY)
    if not text.startswith("station,day"):
        return pd.DataFrame({"tmax_f": np.nan, "precip_in": np.nan}, index=days)
    d = pd.read_csv(io.StringIO(text), na_values=["None", "M", ""], dtype={"station": str})
    d = d.assign(day=pd.to_datetime(d.day)).drop_duplicates("day").set_index("day")
    return pd.DataFrame({"tmax_f": pd.to_numeric(d.max_temp_f, errors="coerce"),
                         "precip_in": pd.to_numeric(d.precip_in, errors="coerce")}).reindex(days)


def js_num(v: float) -> str:
    """JavaScript String(number) for the values cellOf produces (multiples of 0.5 and 0.625)."""
    s = repr(float(v) + 0.0)
    return s[:-2] if s.endswith(".0") else s


def cell_of(lat: float, lon: float) -> dict:
    """apps/venue/src/cells.js cellOf: 0.5 x 0.625 degree MERRA-2 cells, nearest centre, JS Math.round (half up)."""
    clat = max(-90.0, min(90.0, math.floor(lat / 0.5 + 0.5) * 0.5)) + 0.0
    clon = -180.0 + math.floor((lon + 180.0) / 0.625 + 0.5) * 0.625
    if clon >= 180:
        clon -= 360
    clon += 0.0
    return {"id": f"c:{js_num(clat)},{js_num(clon)}", "lat": clat, "lon": clon}


def power_daily(cell: dict) -> pd.DataFrame:
    """NASA POWER daily for one cell, asked at the cell centre (apps/venue/src/live/power.js dailyUrl: community RE,
    CSV, local solar days). Only T2M_MAX and PRECTOTCORR are asked for. Values rounded to 1 dp as the venue does."""
    params = {"parameters": "T2M_MAX,PRECTOTCORR", "community": "RE", "latitude": js_num(cell["lat"]),
              "longitude": js_num(cell["lon"]), "start": FIRST_DAY.replace("-", ""), "end": LAST_DAY.replace("-", ""),
              "format": "CSV"}
    name = cell["id"][2:].replace(",", "_")
    text = fetch(POWER, params, CACHE / "power" / f"{name}.csv", lambda t: "-END HEADER-" in t)
    lines = text.splitlines()
    at = next(i for i, ln in enumerate(lines) if ln.strip() == "-END HEADER-")
    d = pd.read_csv(io.StringIO("\n".join(lines[at + 1:])))
    d.index = pd.to_datetime(dict(year=d.YEAR, month=d.MO, day=d.DY))
    days = pd.date_range(FIRST_DAY, LAST_DAY)
    assert d.index.equals(days), f"POWER rows not one per day for {cell['id']}"
    r1 = lambda v: np.floor(np.where(v == -999, np.nan, v) * 10 + 0.5) / 10  # noqa: E731  JS Math.round to 1 dp
    tc, mm = r1(d.T2M_MAX.to_numpy(float)), r1(d.PRECTOTCORR.to_numpy(float))
    return pd.DataFrame({"tmax_f": tc * 9 / 5 + 32, "precip_in": mm / 25.4}, index=days)


# ------------------------------------------------------------------------------------------------- step 1
def kalshi_stations() -> dict:
    d = json.loads(KALSHI_FILE.read_text())
    found = {}
    for m in d:
        r = m.get("rules_primary") or ""
        if not r.startswith("If the maximum temperature recorded at"):
            continue
        codes = re.findall(r"\((CLI[A-Z]{3})\)", r)
        assert len(codes) == 1, r
        found.setdefault(codes[0], m["event_ticker"].split("-")[0])
    # Minneapolis: Kalshi lists the daily-high series (manifest) but had no open market on 2026-09-29; the repo's
    # Kalshi fact sheet names its station CLIMSP with daily high ladders.
    series = SERIES_FILE.read_text()
    facts = FACTS_FILE.read_text()
    assert "KXHIGHTMIN,Minneapolis Daily High Temperature" in series
    assert "CLIMSP" in facts and "MSP, Philadelphia (Kalshi daily high and low ladders)" in facts
    found.setdefault("CLIMSP", "KXHIGHTMIN")
    return {code[3:]: {"cli": code, "series": s} for code, s in sorted(found.items())}


# ------------------------------------------------------------------------------------------------- step 2
def station_lists() -> list[dict]:
    rows = []
    for st in CONUS:
        net = f"{st}_ASOS"
        text = fetch(IEM_NET.format(net), None, CACHE / "iem_networks" / f"{net}.geojson",
                     lambda t: t.lstrip().startswith("{"))
        if not text.strip():
            continue
        for f in json.loads(text).get("features", []):
            p, g = f["properties"], f["geometry"]
            if p.get("country", "US") != "US" or p.get("state") not in CONUS or not g:
                continue
            rows.append({"id": str(p["sid"]), "network": p.get("network", net), "name": p.get("sname"),
                         "state": p.get("state"), "lat": float(g["coordinates"][1]), "lon": float(g["coordinates"][0])})
    seen, out = set(), []
    for r in rows:
        if r["id"] not in seen:
            seen.add(r["id"])
            out.append(r)
    return out


def gc_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0088 * math.asin(math.sqrt(min(1.0, a)))


def band_of(d: float) -> str:
    for name, lo, hi in BANDS:
        if lo <= d < hi or (name == "150-300" and d == 300.0):
            return name
    raise ValueError(d)


def presence(df: pd.DataFrame) -> dict:
    both = df.tmax_f.notna() & df.precip_in.notna()
    out = {}
    for w, (a, b) in (("train", TRAIN), ("test", TEST)):
        out[w] = float(both.loc[a:b].mean())
    out["ok"] = bool(out["train"] >= PRESENCE and out["test"] >= PRESENCE)
    return out


def choose_points(kalshi: dict, stations: list[dict]) -> dict:
    by_id = {s["id"]: s for s in stations}
    missing = [k for k in kalshi if k not in by_id]
    if missing:
        sys.exit(f"STOP: Kalshi stations not in IEM station lists: {missing}")
    for k, v in kalshi.items():
        v.update({kk: by_id[k][kk] for kk in ("network", "name", "lat", "lon")})
    cands = []
    for s in stations:
        if s["id"] in kalshi:
            continue
        dists = sorted((gc_km(s["lat"], s["lon"], v["lat"], v["lon"]), k) for k, v in kalshi.items())
        d, k = dists[0]
        cands.append({**s, "dist_km": d, "nearest_kalshi": k, "band": band_of(d),
                      "sha256": hashlib.sha256(s["id"].encode()).hexdigest()})
    cands.sort(key=lambda c: c["sha256"])
    n_cand = {b: sum(c["band"] == b for c in cands) for b, *_ in BANDS}
    chosen, examined, rejected = {b: [] for b, *_ in BANDS}, {b: 0 for b, *_ in BANDS}, {b: 0 for b, *_ in BANDS}
    for c in cands:
        if len(chosen[c["band"]]) >= PER_BAND:
            if all(len(v) >= PER_BAND for v in chosen.values()):
                break
            continue
        pr = presence(iem_daily(c["id"], c["network"]))
        examined[c["band"]] += 1
        if pr["ok"]:
            chosen[c["band"]].append({**c, "presence": pr, "cell": cell_of(c["lat"], c["lon"])})
        else:
            rejected[c["band"]] += 1
        print(f"[select] {c['band']:>8} {c['id']:>5} d={c['dist_km']:7.1f} train={pr['train']:.3f} "
              f"test={pr['test']:.3f} -> {'take' if pr['ok'] else 'skip'} ({len(chosen[c['band']])})", flush=True)
    pts = [p for b, *_ in BANDS for p in chosen[b]]
    canon = json.dumps([{k: p[k] for k in ("id", "network", "band", "nearest_kalshi")} | {"dist_km": round(p["dist_km"], 3)}
                        for p in pts], sort_keys=True, separators=(",", ":"))
    return {"points": pts, "sha256": hashlib.sha256(canon.encode()).hexdigest(), "candidates_per_band": n_cand,
            "examined_per_band": examined, "rejected_presence_per_band": rejected,
            "chosen_per_band": {b: len(v) for b, v in chosen.items()}, "n_candidates": len(cands)}


# ------------------------------------------------------------------------------------------------- step 3
def nclimgrid_estimate() -> dict:
    """Bytes of the whole nClimGrid-Daily pull (monthly CONUS grids 2023-12..2026-08) from eval-03's manifest."""
    man = pd.read_csv(ROOT / "data" / "cache" / "eval03" / "pull_manifest.csv")
    g = man[man.dataset == "nclimgrid_grid_points"]
    mean_b = float(g.bytes.mean())
    months = pd.period_range("2023-12", "2026-08", freq="M")
    raw = ROOT / "data" / "raw" / "nclimgrid"
    local = [m for m in months if (raw / f"ncdd-{m.strftime('%Y%m')}-grd-scaled.nc").exists()]
    est = mean_b * (len(months) - len(local))
    return {"source": "data/cache/eval03/pull_manifest.csv (33 monthly grids eval-03 pulled)", "mean_file_bytes": mean_b,
            "months_needed": len(months), "months_on_disk": [m.strftime("%Y%m") for m in local],
            "estimated_download_bytes": est, "under_200MB": bool(est < BUDGET),
            "action": "pulled" if est < BUDGET else "skipped: whole pull over 200 MB"}


def pull_all(sel: dict, kalshi: dict) -> dict:
    data = {}
    for k, v in kalshi.items():
        data[("K", k)] = iem_daily(k, v["network"])
        print(f"[pull] kalshi {k} rows {int(data[('K', k)].tmax_f.notna().sum())}", flush=True)
    for p in sel["points"]:
        data[("S", p["id"])] = iem_daily(p["id"], p["network"])
        cid = p["cell"]["id"]
        if ("G", cid) not in data:
            data[("G", cid)] = power_daily(p["cell"])
            print(f"[pull] power {cid}", flush=True)
    return data


# ------------------------------------------------------------------------------------------------- step 4
def checks(sel: dict, data: dict) -> dict:
    out = {"day_alignment": [], "units": {"fails": [], "n_series_checked": 0}}
    order = sorted(sel["points"], key=lambda p: p["sha256"])[:N_ALIGN]
    for p in order:
        s = data[("S", p["id"])].tmax_f.loc[TRAIN[0]:TRAIN[1]]
        g = data[("G", p["cell"]["id"])].tmax_f
        cors = {}
        for sh in (-1, 0, 1):
            gg = g.shift(-sh).loc[TRAIN[0]:TRAIN[1]]
            cors[sh] = float(pd.concat([s, gg], axis=1).dropna().corr().iloc[0, 1])
        best = max(cors, key=cors.get)
        out["day_alignment"].append({"point": p["id"], "cell": p["cell"]["id"], "corr_shift": cors, "best_shift": best,
                                     "pass": best == 0})
        print(f"[check] day alignment {p['id']} {p['cell']['id']}: -1 {cors[-1]:.4f} 0 {cors[0]:.4f} "
              f"+1 {cors[1]:.4f} -> best {best:+d}", flush=True)
    # units: train-window mean daily high of every series in [-20, 120] F, weekly rain in [0, 20] in
    for p in sel["points"]:
        for tag, key in (("buyer", ("S", p["id"])), ("kalshi", ("K", p["nearest_kalshi"])), ("nasa", ("G", p["cell"]["id"]))):
            df = data[key]
            mt = float(df.tmax_f.loc[TRAIN[0]:TRAIN[1]].mean())
            wk = to_units(df[["precip_in"]], "week").precip_in
            trw, _ = unit_windows(wk.index, "week", CFG)
            mr = float(wk[trw].mean())
            out["units"]["n_series_checked"] += 1
            if not (-20 <= mt <= 120) or not (0 <= mr <= 20):
                out["units"]["fails"].append({"point": p["id"], "series": tag, "mean_high_f": mt, "mean_week_rain_in": mr})
    print(f"[check] units: {out['units']['n_series_checked']} series, fails {out['units']['fails']}", flush=True)
    out["pass"] = bool(all(r["pass"] for r in out["day_alignment"]) and not out["units"]["fails"])
    return out


# ------------------------------------------------------------------------------------------------- step 5
def payout_series(df: pd.DataFrame, unit: str) -> pd.Series:
    """Payout on the unit index of one series, with its own trailing strike (heat) or the weekly rain rule."""
    if unit == "day":
        t = df.tmax_f
        k = trailing_strike(t)
        return pd.Series(H_temp(t.to_numpy(float), k.reindex(t.index).to_numpy(float), CAP["day"], True, False), index=t.index)
    wk = to_units(df[["precip_in"]], "week").precip_in
    return pd.Series(H_rain(wk.to_numpy(float), CAP["week"], True), index=wk.index)


def fit_size(E, X, tr, te, index, unit) -> float:
    """cov(E, X) / var(X) on the train window only (asserted: no test unit can enter)."""
    assert not (tr & te).any()
    first_test_day = (index[te] - pd.Timedelta(days=(7 if unit == "week" else 1) - 1)).min()
    assert index[tr].max() < first_test_day, "a train unit ends on or after the first test day"
    ok = tr & ~(np.isnan(E) | np.isnan(X))
    e, x = E[ok], X[ok]
    v = float(np.var(x))
    return float(np.mean((e - e.mean()) * (x - x.mean())) / v) if v > 0 else float("nan")


def hazard_tables(sel: dict, data: dict, hz: str) -> dict:
    unit = HAZ[hz]
    cap, L = CAP[unit], LOCK[unit]
    pays = {}
    for key, df in data.items():
        pays[key] = payout_series(df, unit)
    index = next(iter(pays.values())).index
    tr, te = unit_windows(index, unit, CFG)
    idx = np.where(te)[0]
    W = circular_block_counts(len(idx), DRAWS, BLOCK[unit], SEED)
    Wf = np.vstack([np.ones((1, len(idx))), W])
    del W
    per, dropped = {}, []
    for p in sel["points"]:
        E = pays[("S", p["id"])].to_numpy(float)
        XB = pays[("K", p["nearest_kalshi"])].to_numpy(float)
        XC = pays[("G", p["cell"]["id"])].to_numpy(float)
        mk = (te & ~(np.isnan(E) | np.isnan(XB) | np.isnan(XC)))[idx]
        e, xb, xc = (np.nan_to_num(a[idx]) for a in (E, XB, XC))
        if mk.sum() < 3 or np.var(e[mk]) <= 0:
            dropped.append({"point": p["id"], "n_test": int(mk.sum()), "why": "fewer than 3 test units or no variance in E"})
            continue
        wm = Wf * mk
        aB, nB = train_mean(XB, tr, te, index, unit)
        aC, nC = train_mean(XC, tr, te, index, unit)
        piB = aB * (1 + KALSHI_LOAD)
        mC = target_markup(aC, T_TARGET, U_MAIN, cap, L)
        piC = aC * (1 + mC) if aC > 0 else float("nan")
        bB, bC = fit_size(E, XB, tr, te, index, unit), fit_size(E, XC, tr, te, index, unit)
        r = {"id": p["id"], "band": p["band"], "dist_km": p["dist_km"], "n_test": int(mk.sum()), "n_train_B": nB,
             "n_train_C": nC, "aB": aB, "aC": aC, "piB": piB, "mC": mC, "piC": piC, "betaB": bB, "betaC": bC,
             "mE": wmean(e, wm), "tA": tail_mean_w(e, mk, wm)}
        for tag, size in (("unit", (1.0, 1.0)), ("fitted", (bB, bC))):
            sB, sC = size
            r[tag] = {"heB": he_w(e, sB * xb, wm), "heC": he_w(e, sC * xc, wm),
                      "costB": sB * (piB - wmean(xb, wm)), "costC": sC * (piC - wmean(xc, wm)),
                      "tB": tail_mean_w(e - sB * xb, mk, wm) + sB * piB, "tC": tail_mean_w(e - sC * xc, mk, wm) + sC * piC}
        per[p["id"]] = r
        del wm
    out = {"unit": unit, "cap": cap, "lock_days": L, "test_units": int(te.sum()), "train_units": int(tr.sum()),
           "dropped": dropped, "n_points": len(per)}
    for tag in ("unit", "fitted"):
        out[tag] = size_tables(per, tag)
    out["points"] = {k: {"band": r["band"], "dist_km": r["dist_km"], "n_test": r["n_test"], "n_train_B": r["n_train_B"],
                         "n_train_C": r["n_train_C"], "a_B": r["aB"], "a_C": r["aC"], "premium_B": r["piB"],
                         "markup_C": r["mC"], "premium_C": r["piC"], "beta_B": r["betaB"], "beta_C": r["betaC"],
                         "mean_E": float(r["mE"][0]), "bad_period_A": float(r["tA"][0]),
                         **{f"{tag}_{m}": float(r[tag][m][0]) for tag in ("unit", "fitted")
                            for m in ("heB", "heC", "costB", "costC", "tB", "tC")}}
                     for k, r in per.items()}
    return out


def spearman(x, y) -> float:
    x, y = np.asarray(x, float), np.asarray(y, float)
    rx, ry = pd.Series(x).rank().to_numpy(), pd.Series(y).rank().to_numpy()
    if np.std(rx) == 0 or np.std(ry) == 0:
        return float("nan")
    return float(np.corrcoef(rx, ry)[0, 1])


def size_tables(per: dict, tag: str) -> dict:
    out = {"bands": {}}
    for b, *_ in BANDS:
        ks = sorted(k for k, r in per.items() if r["band"] == b and np.isfinite(r[tag]["heB"][0])
                    and np.isfinite(r[tag]["heC"][0]))
        pk = [k for k in ks if np.isfinite(per[k]["piC"]) and np.isfinite(per[k][tag]["costC"][0])]
        if not ks:
            out["bands"][b] = {"n": 0}
            continue
        P = lambda rows: pooled(rows, pct_ci)  # noqa: E731
        g = lambda k, m: per[k][tag][m]  # noqa: E731
        row = {"n": len(ks), "n_priced_C": len(pk), "median_dist_km": med([per[k]["dist_km"] for k in ks]),
               "heB": P([g(k, "heB") for k in ks]), "heC": P([g(k, "heC") for k in ks]),
               "gain": P([g(k, "heC") - g(k, "heB") for k in ks]),
               "share_C_wins": float(np.mean([g(k, "heC")[0] > g(k, "heB")[0] for k in ks])),
               "cost": {"A": 0.0, "B": P([g(k, "costB") for k in ks]), "C": P([g(k, "costC") for k in pk])},
               "bad_period": {"A": P([per[k]["tA"] for k in ks]), "B": P([g(k, "tB") for k in ks]),
                              "C": P([g(k, "tC") for k in pk])},
               "diff": {"A_minus_B": P([per[k]["tA"] - g(k, "tB") for k in ks]),
                        "A_minus_C": P([per[k]["tA"] - g(k, "tC") for k in pk]),
                        "B_minus_C": P([g(k, "tB") - g(k, "tC") for k in pk])}}
        row["marks"] = {"gain_ge_0.10_and_lo_gt_0": bool(row["gain"]["median"] >= GAIN_MARK and row["gain"]["ci"][0] > 0),
                        "heC_ge_0.50": bool(row["heC"]["median"] >= HE_MARK)}
        out["bands"][b] = row
    ks = sorted(k for k, r in per.items() if np.isfinite(r[tag]["heB"][0]) and np.isfinite(r[tag]["heC"][0]))
    d = np.array([per[k]["dist_km"] for k in ks])
    gn = np.array([per[k][tag]["heC"][0] - per[k][tag]["heB"][0] for k in ks])
    rng = np.random.default_rng(SEED)
    boots = np.array([spearman(d[i], gn[i]) for i in (rng.integers(0, len(ks), len(ks)) for _ in range(DRAWS))])
    out["rank_corr"] = {"n": len(ks), "rho": spearman(d, gn), "ci": pct_ci(boots), "method":
                        "Spearman, 95 % percentile interval from 2,000 resamples of points with replacement, seed 20260930"}
    return out


def verdict(t: dict) -> dict:
    bands = t["unit"]["bands"]
    f1 = all(bands[b].get("n", 0) and bands[b]["marks"]["gain_ge_0.10_and_lo_gt_0"] for b in VERDICT_BANDS)
    f2 = all(bands[b].get("n", 0) and bands[b]["marks"]["heC_ge_0.50"] for b in VERDICT_BANDS)
    rc = t["unit"]["rank_corr"]
    f3 = bool(rc["rho"] > 0 and rc["ci"][0] > 0)
    return {"F1": bool(f1), "F2": bool(f2), "F3": f3}


# ------------------------------------------------------------------------------------------------- main
def main(stage: str) -> None:
    t0 = _utc()
    sha = hashlib.sha256(ADDENDUM.read_bytes()).hexdigest()
    if sha != ADDENDUM_SHA:
        sys.exit(f"STOP: addendum sha256 {sha} != frozen {ADDENDUM_SHA}")
    CACHE.mkdir(parents=True, exist_ok=True)
    bytes_before = _manifest_bytes()
    kalshi = kalshi_stations()
    print(f"[kalshi] {len(kalshi)} stations: {sorted(kalshi)}", flush=True)
    stations = station_lists()
    sel = choose_points(kalshi, stations)
    prev = json.loads(JSON_OUT.read_text()) if JSON_OUT.exists() else None
    if prev and prev.get("selection", {}).get("sha256") not in (None, sel["sha256"]):
        sys.exit(f"STOP: chosen list sha256 {sel['sha256']} differs from the one written before ({prev['selection']['sha256']})")
    out = {"meta": {"addendum": str(ADDENDUM.relative_to(ROOT)), "addendum_sha256": sha, "label": "measured, backtest",
                    "train": TRAIN, "test": TEST, "draws": DRAWS, "seed": SEED, "blocks": BLOCK, "caps": CAP,
                    "lock_days": LOCK, "kalshi_load": KALSHI_LOAD, "vault_T": T_TARGET, "vault_u": U_MAIN, "tail": TAIL,
                    "client_name": UA},
           "kalshi": {"source_files": [str(KALSHI_FILE.relative_to(ROOT)), str(SERIES_FILE.relative_to(ROOT)),
                                       str(FACTS_FILE.relative_to(ROOT))], "stations": kalshi},
           "selection": {k: v for k, v in sel.items() if k != "points"} | {
               "written_utc": _utc(),
               "points": [{k: p[k] for k in ("id", "network", "name", "state", "lat", "lon", "band", "dist_km",
                                              "nearest_kalshi", "sha256", "presence", "cell")} for p in sel["points"]]}}
    JSON_OUT.write_text(json.dumps(clean(out), indent=1) + "\n")
    print(f"[select] wrote chosen list ({len(sel['points'])} points, sha256 {sel['sha256']}) to {JSON_OUT.name}; "
          f"per band {sel['chosen_per_band']}", flush=True)
    out["nclimgrid"] = nclimgrid_estimate()
    print(f"[nclimgrid] {out['nclimgrid']['action']} (estimate {out['nclimgrid']['estimated_download_bytes'] / 1e6:.0f} MB)")
    data = pull_all(sel, kalshi)
    out["checks"] = checks(sel, data)
    out["download"] = {"manifest_bytes_total": _manifest_bytes(), "bytes_this_run": _manifest_bytes() - bytes_before}
    if not out["checks"]["pass"]:
        JSON_OUT.write_text(json.dumps(clean(out), indent=1) + "\n")
        sys.exit("STOP: a check failed; no result computed")
    if stage == "points":
        JSON_OUT.write_text(json.dumps(clean(out), indent=1) + "\n")
        print("stage points done; no payout computed")
        return
    with RUNLOG.open("a") as f:
        f.write(f"{_utc()} full run started\n")
    out["hazards"], out["verdict"] = {}, {}
    for hz in HAZ:
        out["hazards"][hz] = hazard_tables(sel, data, hz)
        out["verdict"][hz] = verdict(out["hazards"][hz])
        print(f"[result] {hz}: verdict {out['verdict'][hz]}", flush=True)
    out["meta"]["full_runs"] = sum(1 for ln in RUNLOG.read_text().splitlines() if "full run started" in ln)
    out["meta"]["started_utc"], out["meta"]["written_utc"] = t0, _utc()
    JSON_OUT.write_text(json.dumps(clean(out), indent=1, allow_nan=False) + "\n")
    print("wrote", JSON_OUT)


# ------------------------------------------------------------------------------------------------- report tables
def report_tables() -> str:
    d = json.loads(JSON_OUT.read_text())
    g = lambda x, n=3: "n/a" if x is None else f"{x:.{n}f}"  # noqa: E731
    gi = lambda s, n=3: f"{g(s['median'], n)} [{g(s['ci'][0], n)}, {g(s['ci'][1], n)}]"  # noqa: E731
    L = []
    for tag, title in (("unit", "one unit of each contract (verdict row)"), ("fitted", "fitted size, 2024 fit (descriptive)")):
        for hz, t in d["hazards"].items():
            L.append(f"\n### {hz.replace('_', ' ')}, {title}\n")
            L.append("| band | points | median km | HE(B) Kalshi-style | HE(C) NASA grid | gain HE(C) - HE(B) | C wins | "
                     "cost B | cost C | bad-period A | bad-period B | bad-period C | A - C | B - C |")
            L.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
            for b, r in t[tag]["bands"].items():
                if not r.get("n"):
                    L.append(f"| {b} | 0 | | | | | | | | | | | | |")
                    continue
                L.append(f"| {b} | {r['n']} | {g(r['median_dist_km'], 0)} | {gi(r['heB'])} | {gi(r['heC'])} | "
                         f"**{gi(r['gain'])}** | {100 * r['share_C_wins']:.0f} % | {gi(r['cost']['B'])} | {gi(r['cost']['C'])} | "
                         f"{gi(r['bad_period']['A'])} | {gi(r['bad_period']['B'])} | {gi(r['bad_period']['C'])} | "
                         f"{gi(r['diff']['A_minus_C'])} | {gi(r['diff']['B_minus_C'])} |")
            rc = t[tag]["rank_corr"]
            L.append(f"\nRank correlation of distance with gain ({rc['n']} points): **{g(rc['rho'])}** "
                     f"[{g(rc['ci'][0])}, {g(rc['ci'][1])}].")
    return "\n".join(L)


if __name__ == "__main__":
    if "--report" in sys.argv:
        print(report_tables())
    else:
        main("points" if "points" in sys.argv else "full")
