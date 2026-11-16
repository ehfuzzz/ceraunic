"""PREREG R2: rerun the Phase-2 metric code (scripts/eval02.py functions, imported unchanged) on post-change
(TWC-rule) days only, with E = H(T_S; K) and E_CLI = H(T_CLI; K), T_CLI = AFOS settlement vintage.
Writes rerun_out/{rerun.json, citydays_post.csv.gz}. Never writes under reports/.
Run: uv run python .planning/research/tw-alpha-2026-10-29/settlement/rerun.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import common as C  # noqa: E402

sys.path.insert(0, str(C.ROOT / "scripts"))
import eval02 as E2  # noqa: E402

OUT = HERE / "rerun_out"
OUT.mkdir(exist_ok=True)


def main():
    # markets: full cache for the five series (rule-B needs trailing days) + fetched rows overwrite on overlap
    cache = pd.read_parquet(E2.KC / "markets.parquet")
    cache = cache[cache.series_ticker.isin(E2.TEMP_SERIES)]
    win, _ = C.markets()
    m = pd.concat([cache[~cache.market_ticker.isin(win.market_ticker)], win], ignore_index=True)
    # candles: cache + fetched (fetched overwrite overlapping market tickers)
    c = pd.read_parquet(E2.KC / "candles.parquet", columns=["series_ticker", "market_ticker", "ts", "yes_ask_close", "yes_bid_close"])
    c = c[c.series_ticker.isin(E2.TEMP_SERIES)]
    c["ts"] = c["ts"].dt.as_unit("ms")
    f = pd.read_parquet(HERE / "raw" / "candles.parquet", columns=["series_ticker", "market_ticker", "ts", "yes_ask_close", "yes_bid_close"])
    # overlap check on 09-29 markets before overwriting
    ov = c.merge(f, on=["market_ticker", "ts"], suffixes=("_c", "_f"))
    ov_diff = int(((ov.yes_ask_close_c.round(4) != ov.yes_ask_close_f.round(4)) & ov.yes_ask_close_c.notna()).sum())
    c = pd.concat([c[~c.market_ticker.isin(f.market_ticker)], f], ignore_index=True)
    Q = E2.quote_index(c)
    # T_CLI = AFOS settlement vintage (PREREG primary); official_daily kept only where AFOS is missing
    v = C.cli_table()
    cli = pd.DataFrame(dict(station=v.station, date_local=v.day, high_f=v.tmax_settle))
    off = pd.read_parquet(E2.WC / "official_daily.parquet")[["station", "date_local", "high_f"]]
    off["date_local"] = pd.to_datetime(off.date_local).dt.date
    k = set(zip(cli.station, cli.date_local))
    off = off[[(s, d) not in k for s, d in zip(off.station, off.date_local)]]
    cli = pd.concat([cli, off], ignore_index=True)
    events, excl, _ = E2.build_citydays(m, Q, cli)
    df = E2.price_citydays(events)
    post = df[(df.settle_source == "TWC") & (df.rule == "A")].copy()
    post["date"] = pd.to_datetime(post["date"]).dt.date
    post.to_csv(OUT / "citydays_post.csv.gz", index=False)
    res = dict(overlap_candle_rows=len(ov), overlap_candle_ask_diff=ov_diff, exclusions=dict(excl),
               first=str(post.date.min()), last=str(post.date.max()), groups=[])

    def metrics(g, h, ecol):
        g = g[g[ecol].notna()].copy()
        g["E"] = g[ecol]
        r = E2.group_metrics(g, h)
        keep = {kk: r.get(kk) for kk in ("n_citydays", "n_exec", "he_cover_all_days", "no_offer_share", "binning_rmse")}
        for kk in ("he_cover", "he_ladder", "overround"):
            if kk in r:
                keep[kk] = r[kk]
        return keep

    groups = [("liquid NY+CHI+MIA", post[post.city.isin(E2.LIQUID)]), ("thin EWR+TTN", post[post.city.isin(E2.THIN)])]
    groups += [(cc, post[post.city == cc]) for cc in E2.LIQUID + E2.THIN]
    for name, g in groups:
        for h in E2.HORIZONS:
            res["groups"].append(dict(group=name, h=h, E_TS=metrics(g, h, "E"), E_CLI=metrics(g, h, "E_cli")))
    res["days_E_ne_Ecli"] = post[post.E != post.E_cli][["event", "T_S", "T_CLI", "K", "E", "E_cli", "X"]].astype(str).to_dict("records")
    (OUT / "rerun.json").write_text(json.dumps(res, indent=1, default=str))
    print("overlap candle rows", len(ov), "ask diffs", ov_diff, "| post days", len(post), res["first"], res["last"])
    for r in res["groups"]:
        a, b = r["E_TS"], r["E_CLI"]
        fm = lambda x, k: f"{x[k]['est']:.3f} [{x[k]['lo']:.2f},{x[k]['hi']:.2f}]" if k in x else "n/a"  # noqa: E731
        print(f"{r['group']:18s} h{r['h']:2d} n={a['n_citydays']} exec={a.get('n_exec')} | HEc TS {fm(a,'he_cover')} CLI {fm(b,'he_cover')}"
              f" | HEl TS {fm(a,'he_ladder')} CLI {fm(b,'he_ladder')} | all-days TS {a['he_cover_all_days']:.3f} CLI {b['he_cover_all_days']:.3f}")
    print(res["days_E_ne_Ecli"])


if __name__ == "__main__":
    main()
