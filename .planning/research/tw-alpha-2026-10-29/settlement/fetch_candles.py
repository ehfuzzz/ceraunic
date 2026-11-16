"""Keyless hourly candles for daily-high markets with event date >= 2026-09-29 (09-29 = overlap check with the
cache). <= 2 req/s. Writes raw/candles.parquet in the cache schema subset used by eval02.
Run: uv run python .planning/research/tw-alpha-2026-10-29/settlement/fetch_candles.py
"""
from __future__ import annotations

import datetime as dt
import json
import sys
import time
from pathlib import Path

import pandas as pd
import requests

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import common as C  # noqa: E402
from wi.data.kalshi import candle_rows, to_ts  # noqa: E402

K = "https://api.elections.kalshi.com/trade-api/v2"
S = requests.Session()
S.headers["User-Agent"] = "weather-insurance-research/0.1 (read-only, keyless)"


def get(path, params):
    for i in range(6):
        r = S.get(K + path, params=params, timeout=40)
        time.sleep(0.5)
        if r.status_code == 200:
            return r.json()
        if r.status_code in (429, 500, 502, 503):
            time.sleep(5 * (i + 1)); continue
        r.raise_for_status()
    raise RuntimeError(path)


def main():
    rows, errs = [], []
    for s, (city, _) in C.SERIES.items():
        ms = json.loads((HERE / "raw" / f"markets_{s}.json").read_text())["markets"]
        for m in ms:
            d = pd.Timestamp(C.market_rows(s, city, [m])[0]["event_date"]).date()
            if d < dt.date(2026, 9, 29) or m.get("status") not in ("finalized", "settled"):
                continue
            a, b = to_ts(m["open_time"]), to_ts(m["close_time"]) + 3600
            try:
                raw = get(f"/series/{s}/markets/{m['ticker']}/candlesticks",
                          dict(start_ts=a, end_ts=b, period_interval=60))
            except Exception as e:  # noqa: BLE001
                errs.append((m["ticker"], str(e)[:100])); continue
            rows += candle_rows(s, city, m.get("event_ticker"),
                                dict(ticker=m["ticker"], candlesticks=raw.get("candlesticks", [])))
        print(s, len(rows), flush=True)
    df = pd.DataFrame(rows)
    df["ts"] = pd.to_datetime(df["end_period_ts"], unit="s", utc=True).dt.as_unit("ms")
    df.to_parquet(HERE / "raw" / "candles.parquet", index=False)
    (HERE / "raw" / "candles_errors.json").write_text(json.dumps(errs))
    print("DONE", len(df), "errors", len(errs), flush=True)


if __name__ == "__main__":
    main()
