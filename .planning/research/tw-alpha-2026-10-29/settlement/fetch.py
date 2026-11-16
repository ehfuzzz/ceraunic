"""Keyless fetch: Kalshi series records + settled daily-high markets since 2026-09-20, and IEM AFOS CLI text
for 2026-09-20..today. Writes raw files under ./raw/. Polite: <= 2 req/s Kalshi, 1 s sleep IEM.
Run: uv run python .planning/research/tw-alpha-2026-10-29/settlement/fetch.py
"""
from __future__ import annotations

import datetime as dt
import gzip
import json
import time
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
RAW.mkdir(exist_ok=True)
K = "https://api.elections.kalshi.com/trade-api/v2"
IEM = "https://mesonet.agron.iastate.edu/cgi-bin/afos/retrieve.py"
SERIES = ["KXHIGHNY", "KXHIGHCHI", "KXHIGHMIA", "KXHIGHTEWR", "KXHIGHTTTN"]
PILS = ["CLINYC", "CLIMDW", "CLIMIA", "CLIEWR", "CLITTN"]
S = requests.Session()
S.headers["User-Agent"] = "weather-insurance-research/0.1 (read-only, keyless)"


def kget(path, params=None):
    for i in range(6):
        r = S.get(K + path, params=params, timeout=40)
        time.sleep(0.5)
        if r.status_code == 200:
            return r.json()
        if r.status_code == 429:
            time.sleep(5 * (i + 1))
            continue
        r.raise_for_status()
    raise RuntimeError(path)


def main():
    pulled = dt.datetime.now(dt.UTC).isoformat()
    min_close = int(dt.datetime(2026, 9, 20, tzinfo=dt.UTC).timestamp())
    for s in SERIES:
        rec = kget(f"/series/{s}")
        (RAW / f"series_{s}.json").write_text(json.dumps(dict(pulled_at=pulled, **rec), indent=1))
        out, cur = [], None
        while True:
            p = dict(series_ticker=s, min_close_ts=min_close, limit=1000)  # no status filter: "settled" excludes "finalized"
            if cur:
                p["cursor"] = cur
            d = kget("/markets", p)
            out += d.get("markets", [])
            cur = d.get("cursor")
            if not cur or not d.get("markets"):
                break
        (RAW / f"markets_{s}.json").write_text(json.dumps(dict(pulled_at=pulled, markets=out)))
        print(s, len(out), flush=True)
    today = dt.date.today().isoformat()
    for pil in ([] if (RAW / "SKIP_IEM").exists() else PILS):
        r = S.get(IEM, params=dict(pil=pil, sdate="2026-09-20", edate=today, limit=9999, fmt="text", order="asc"),
                  timeout=120)
        r.raise_for_status()
        (RAW / f"{pil}_2026-09-20_{today}.txt.gz").write_bytes(gzip.compress(r.content))
        print(pil, len(r.content), flush=True)
        time.sleep(1.0)


if __name__ == "__main__":
    main()
