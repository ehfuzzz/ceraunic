"""Shared loaders for the calibration / consistency / timing study (see PREREG.md).

Builds: valid ladders (full partitions, one yes), CLI TMAX, and an hourly snapshot panel
(one row per event x hour x rung, forward-filled <= 3 h). All timestamps UTC.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
OUT = HERE / "out"
OUT.mkdir(exist_ok=True)
sys.path.insert(0, str(ROOT / "src"))

SERIES = {"KXHIGHNY": "NYC", "KXHIGHCHI": "MDW", "KXHIGHMIA": "MIA", "KXHIGHTEWR": "EWR", "KXHIGHTTTN": "TTN"}
LEADS = [36, 30, 24, 18, 12, 6, 2]
FFILL_H = 3


def fee(p):
    return 0.07 * p * (1 - p)


def load_ladders() -> pd.DataFrame:
    m = pd.read_parquet(ROOT / "data/cache/kalshi/markets.parquet")
    m = m[m.series_ticker.isin(SERIES) & m.settled].copy()
    m["station"] = m.series_ticker.map(SERIES)
    lo = np.where(m.strike_type == "less", -np.inf,
                  np.where(m.strike_type == "greater", m.floor_strike + 0.5, m.floor_strike - 0.5))
    hi = np.where(m.strike_type == "less", m.cap_strike - 0.5,
                  np.where(m.strike_type == "greater", np.inf, m.cap_strike + 0.5))
    m["lo"], m["hi"] = lo, hi
    m["yes"] = (m.result == "yes").astype(int)
    keep = []
    for ev, g in m.groupby("event_ticker"):
        g = g.sort_values("lo")
        ok = ((g.strike_type == "less").sum() == 1 and (g.strike_type == "greater").sum() == 1
              and g.yes.sum() == 1 and len(g) >= 3
              and g.strike_type.iloc[0] == "less" and g.strike_type.iloc[-1] == "greater"
              and np.allclose(g.lo.values[1:], g.hi.values[:-1]) and g.close_time.nunique() == 1)
        if ok:
            g = g.copy()
            g["rank"] = np.arange(len(g))
            g["n_rungs"] = len(g)
            keep.append(g)
    L = pd.concat(keep, ignore_index=True)
    L["close_hour"] = L.close_time.dt.floor("h")
    return L[["series_ticker", "station", "event_ticker", "market_ticker", "event_date", "close_time",
              "close_hour", "open_time", "strike_type", "floor_strike", "cap_strike", "lo", "hi", "yes",
              "rank", "n_rungs", "volume"]]


def load_cli() -> pd.DataFrame:
    from wi.oracle import revision
    prods = revision.load_all()
    sv = revision.settlement_vintage(prods)
    sv = sv.rename(columns={"tmax_settle": "tmax"})
    sv["tmax"] = sv["tmax"].fillna(sv["tmax_latest"])
    return sv[["station", "day", "tmax"]].dropna()


def build_panel(L: pd.DataFrame) -> pd.DataFrame:
    """Long panel: event, ts, rank, bid, ask, age_h (hours since the candle used)."""
    c = pd.read_parquet(ROOT / "data/cache/kalshi/candles.parquet",
                        columns=["market_ticker", "ts", "yes_bid_close", "yes_ask_close", "volume"])
    c = c[c.market_ticker.isin(set(L.market_ticker))]
    c = c.merge(L[["market_ticker", "event_ticker", "rank", "close_hour"]], on="market_ticker")
    c = c[c.ts <= c.close_hour]
    out = []
    for ev, g in c.groupby("event_ticker", sort=False):
        t0, t1 = g.ts.min(), g.close_hour.iloc[0]
        grid = pd.date_range(t0, t1, freq="h")
        for rk, r in g.groupby("rank"):
            r = r.set_index("ts").sort_index()
            r = r[~r.index.duplicated(keep="last")]
            src = pd.Series(r.index, index=r.index)
            rr = r[["yes_bid_close", "yes_ask_close", "volume"]].reindex(grid)
            last = src.reindex(grid).ffill()
            rr[["yes_bid_close", "yes_ask_close"]] = rr[["yes_bid_close", "yes_ask_close"]].ffill()
            rr["age_h"] = (grid - pd.DatetimeIndex(last)).total_seconds() / 3600
            rr["volume"] = rr["volume"].fillna(0)
            rr["event_ticker"], rr["rank"] = ev, rk
            out.append(rr.rename_axis("ts").reset_index())
    P = pd.concat(out, ignore_index=True).rename(columns={"yes_bid_close": "bid", "yes_ask_close": "ask"})
    P.loc[P.age_h > FFILL_H, ["bid", "ask"]] = np.nan
    return P


def wide(P: pd.DataFrame, L: pd.DataFrame) -> pd.DataFrame:
    """One row per (event, ts) with valid quotes on every rung; columns bid_k / ask_k / mid_k arrays."""
    n = L.groupby("event_ticker").n_rungs.first()
    P = P.copy()
    P["unq"] = (P.bid.fillna(0) <= 0) & (P.ask.fillna(1) >= 1)
    P["miss"] = P.bid.isna() | P.ask.isna() | P.unq
    g = P.groupby(["event_ticker", "ts"])
    ok = g.miss.sum().eq(0) & g.size().eq(n.reindex(g.size().index.get_level_values(0)).values)
    keep = ok[ok].index
    P = P.set_index(["event_ticker", "ts"]).loc[keep].reset_index()
    P["mid"] = (P.bid.clip(lower=0) + P.ask.clip(upper=1)) / 2
    return P
