"""Kalshi settled bracket/value vs NWS CLI daily max, per PREREG.md. Writes compare_out/{stationdays.csv, compare.json}.
Run: uv run python .planning/research/tw-alpha-2026-10-29/settlement/compare.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import fisher_exact

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import common as C  # noqa: E402
from wi.eval.ladder import Ladder, bracket_from_market  # noqa: E402

sys.path.insert(0, str(C.ROOT / "scripts"))
from eval02 import settle_source  # noqa: E402

OUT = HERE / "compare_out"
OUT.mkdir(exist_ok=True)


def main():
    m, dis = C.markets()
    cli = C.cli_table().set_index(["station", "day"])
    off = pd.read_parquet(C.ROOT / "data/cache/weather/official_daily.parquet")
    off["date_local"] = pd.to_datetime(off["date_local"]).dt.date
    offd = {(r.station, r.date_local): r.high_f for r in off.itertuples()}
    rows, gaps = [], []
    for (ser, ev), g in m.groupby(["series_ticker", "event_ticker"], sort=True):
        city, st = C.SERIES[ser]
        d = g.event_date.iloc[0]
        rp = g.rules_primary.dropna()
        src = settle_source(rp.mode().iloc[0] if len(rp) else None)
        srcs = sorted({settle_source(x) for x in rp})
        base = dict(series=ser, city=city, station=st, event=ev, date=d, settle_source=src,
                    mixed_rules=len(srcs) > 1)
        if not g.settled.all():
            gaps.append(dict(base, why="not settled")); continue
        brs = [b for b in (bracket_from_market(r) for r in g.to_dict("records")) if b]
        lad = Ladder(brs)
        yes = g[g.result == "yes"]
        if len(yes) != 1:
            gaps.append(dict(base, why=f"{len(yes)} yes brackets")); continue
        win = lad.by_ticker().get(yes.iloc[0].market_ticker)
        ev_val = C.RV_num(yes.iloc[0].expiration_value)
        if np.isnan(ev_val):
            vals = [C.RV_num(x) for x in g.expiration_value]
            vals = [x for x in vals if not np.isnan(x)]
            ev_val = vals[0] if vals else np.nan
        key = (st, d)
        if key not in cli.index or pd.isna(cli.loc[key, "tmax_settle"]):
            gaps.append(dict(base, why="no CLI settlement-vintage value", kalshi_value=ev_val,
                             cli_latest=cli.loc[key, "tmax_latest"] if key in cli.index else np.nan)); continue
        tc = float(cli.loc[key, "tmax_settle"])
        tl = float(cli.loc[key, "tmax_latest"])
        cb = [b for b in lad.brackets if b.contains(round(tc))]
        cli_br = cb[0].ticker if len(cb) == 1 else None
        edge = min(abs(round(tc) - win.lo), abs(win.hi - round(tc))) if win.contains(round(tc)) else -1
        rows.append(dict(base, kalshi_yes=win.ticker, yes_lo=win.lo, yes_hi=win.hi, kalshi_value=ev_val,
                         cli_settle=tc, cli_latest=tl, cli_iem_json=offd.get(key, np.nan),
                         cli_settle_issued=str(cli.loc[key, "issued_utc_settle"]),
                         cli_first_final=cli.loc[key, "tmax_first"], cli_first_issued=str(cli.loc[key, "issued_utc_first"]),
                         finals_by_cut=cli.loc[key, "finals_by_cut"],
                         first_final_bracket_differs=not win.contains(round(float(cli.loc[key, "tmax_first"]))),
                         n_final_products=int(cli.loc[key, "n_final_products"]),
                         cli_bracket=cli_br, bracket_differs=cli_br != win.ticker,
                         value_differs=(not np.isnan(ev_val)) and round(tc) != round(ev_val),
                         value_missing=bool(np.isnan(ev_val)),
                         latest_bracket_differs=not win.contains(round(tl)),
                         edge_distance=edge))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "stationdays.csv", index=False)
    pd.DataFrame(gaps).to_csv(OUT / "gaps.csv", index=False)
    # change date per series = first TWC-labelled event (whole cache, not only the window)
    cache = pd.read_parquet(C.ROOT / "data/cache/kalshi/markets.parquet")
    cache = cache[cache.series_ticker.isin(C.SERIES)]
    first_twc, last_nws = {}, {}
    allm = pd.concat([cache, m], ignore_index=True)
    allm["event_date"] = pd.to_datetime(allm["event_date"]).dt.date
    allm["src"] = [settle_source(x) for x in allm.rules_primary]
    for s, g in allm.groupby("series_ticker"):
        t = g[g.src == "TWC"].event_date
        n = g[g.src == "NWS"].event_date
        first_twc[s] = str(t.min()) if len(t) else None
        last_nws[s] = str(n.max()) if len(n) else None
    summ = []
    for (s, src), g in df.groupby(["series", "settle_source"]):
        summ.append(dict(series=s, settle_source=src, first=str(g.date.min()), last=str(g.date.max()), n=len(g),
                         bracket_mismatch=int(g.bracket_differs.sum()), value_mismatch=int(g.value_differs.sum()),
                         value_missing=int(g.value_missing.sum()),
                         latest_vintage_bracket_mismatch=int(g.latest_bracket_differs.sum()),
                         first_final_bracket_mismatch=int(g.first_final_bracket_differs.sum()),
                         days_with_revised_final=int(g.finals_by_cut.astype(str).str.contains('/').sum()),
                         iem_json_n=int(g.cli_iem_json.notna().sum()),
                         iem_json_vs_afos_differ=int(((g.cli_iem_json.round() != g.cli_settle.round()) & g.cli_iem_json.notna()).sum()),
                         on_edge_rung=int((g.edge_distance == 0).sum())))
    pre = df[df.settle_source == "NWS"]
    post = df[df.settle_source == "TWC"]
    tab = [[int(post.bracket_differs.sum()), int((~post.bracket_differs).sum())],
           [int(pre.bracket_differs.sum()), int((~pre.bracket_differs).sum())]]
    p = fisher_exact(tab, alternative="greater").pvalue if len(pre) and len(post) else float("nan")
    post_rate = float(post.bracket_differs.mean()) if len(post) else float("nan")
    pre_rate = float(pre.bracket_differs.mean()) if len(pre) else float("nan")
    res = dict(first_twc=first_twc, last_nws=last_nws, overlap_disagreements=dis[:50],
               n_overlap_disagreements=len(dis), summary=summ, n_gaps=len(gaps),
               gaps_by_reason=pd.DataFrame(gaps).groupby("why").size().to_dict() if gaps else {},
               pre=dict(n=len(pre), mism=int(pre.bracket_differs.sum()), rate=pre_rate),
               post=dict(n=len(post), mism=int(post.bracket_differs.sum()), rate=post_rate),
               fisher_one_sided_p=p,
               R1=bool(post.bracket_differs.any()),
               R3b=bool(post_rate >= 0.01 and post_rate > pre_rate and p < 0.05),
               mismatches=df[df.bracket_differs | df.value_differs].astype(str).to_dict("records"),
               mixed_rules_events=int(df.mixed_rules.sum()))
    (OUT / "compare.json").write_text(json.dumps(res, indent=1, default=str))
    print(json.dumps({k: res[k] for k in ("first_twc", "last_nws", "n_overlap_disagreements", "n_gaps", "gaps_by_reason",
                                          "pre", "post", "fisher_one_sided_p", "R1", "R3b", "mixed_rules_events")}, default=str))
    print(pd.DataFrame(summ).to_string(index=False))
    print(df[df.bracket_differs | df.value_differs][["event", "settle_source", "yes_lo", "yes_hi", "kalshi_value", "cli_settle",
                                                     "cli_latest", "cli_iem_json", "cli_first_final", "finals_by_cut", "cli_bracket"]].to_string(index=False))


if __name__ == "__main__":
    main()
