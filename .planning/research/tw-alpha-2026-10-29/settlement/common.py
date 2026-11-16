"""Shared loaders: union of cached + freshly fetched Kalshi daily-high markets; CLI settlement vintage."""
from __future__ import annotations

import gzip
import json
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / "src"))
from wi.data.kalshi import market_rows  # noqa: E402
from wi.oracle import revision as RV  # noqa: E402

SERIES = {"KXHIGHNY": ("NY", "NYC"), "KXHIGHCHI": ("CHI", "MDW"), "KXHIGHMIA": ("MIA", "MIA"),
          "KXHIGHTEWR": ("EWR", "EWR"), "KXHIGHTTTN": ("TTN", "TTN")}
START = pd.Timestamp("2026-06-01").date()
COMPARE_COLS = ["result", "expiration_value", "floor_strike", "cap_strike", "strike_type", "rules_primary"]


def markets() -> tuple[pd.DataFrame, list[dict]]:
    """Cached rows for the five series from START, overwritten by fetched rows on overlap.
    Returns (frame, list of overlap disagreements)."""
    c = pd.read_parquet(ROOT / "data/cache/kalshi/markets.parquet")
    c = c[c.series_ticker.isin(SERIES)].copy()
    c["event_date"] = pd.to_datetime(c["event_date"]).dt.date
    c = c[c.event_date >= START]
    fr = []
    for s, (city, _) in SERIES.items():
        d = json.loads((HERE / "raw" / f"markets_{s}.json").read_text())
        fr += market_rows(s, city, [dict(m, _source="live_2026-10-29") for m in d["markets"]])
    f = pd.DataFrame(fr)
    f["event_date"] = pd.to_datetime(f["event_date"]).dt.date
    dis = []
    j = c.merge(f, on="market_ticker", suffixes=("_c", "_f"))
    for r in j.itertuples():
        if not (r.settled_c and r.settled_f):
            continue
        for k in COMPARE_COLS:
            a, b = getattr(r, f"{k}_c"), getattr(r, f"{k}_f")
            if k == "expiration_value":
                a = RV_num(a); b = RV_num(b)
            if (pd.isna(a) and pd.isna(b)) or a == b:
                continue
            dis.append(dict(market=r.market_ticker, field=k, cached=a, fetched=b))
    m = pd.concat([c[~c.market_ticker.isin(f.market_ticker)], f], ignore_index=True)
    m = m[m.event_date >= START]
    return m, dis


def RV_num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return float("nan")


def cli_products() -> pd.DataFrame:
    p = RV.load_all()
    extra = []
    for st, pil in RV.PILS.items():
        for f in sorted((HERE / "raw").glob(f"{pil}_*.txt.gz")):
            df = RV.parse_products(gzip.decompress(f.read_bytes()).decode("latin-1"))
            df["station"] = st
            extra.append(df)
    p = pd.concat([p] + extra, ignore_index=True)
    p = p.drop_duplicates(subset=["station", "day", "issued_utc", "prelim", "tmax"])
    return p


def cli_table() -> pd.DataFrame:
    """station, day(date), tmax_settle (vintage <= D+1 12Z), tmax_latest, issued times, n_final_products."""
    p = cli_products()
    v = RV.settlement_vintage(p)
    # descriptive extra (deviation 1): first non-preliminary product for D, and all final values seen by D+1 12Z
    f = p[~p["prelim"] & p["tmax"].notna()].copy()
    f = f[f["issued_utc"] <= f["day"].dt.tz_localize("UTC") + pd.Timedelta(days=1, hours=12)].sort_values("issued_utc")
    first = f.groupby(["station", "day"]).first()[["tmax", "issued_utc"]].rename(
        columns={"tmax": "tmax_first", "issued_utc": "issued_utc_first"})
    seen = f.groupby(["station", "day"])["tmax"].agg(lambda s: "/".join(str(int(x)) for x in s)).rename("finals_by_cut")
    v = v.set_index(["station", "day"]).join(first).join(seen).reset_index()
    v["day"] = v["day"].dt.date
    return v
