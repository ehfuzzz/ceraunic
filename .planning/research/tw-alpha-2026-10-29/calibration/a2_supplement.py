"""Job A supplement (deviation, see RESULTS.md): per-station reliability check for the verdict rule (i),
and a fit-free PIT check from the rung probabilities (handles open-ended rungs, needs no CLI TMAX)."""
import json
import numpy as np
import pandas as pd
from common import OUT, HERE, LEADS

L = pd.read_parquet(OUT / "ladders.parquet")
W = pd.read_parquet(OUT / "panel_valid.parquet")
ev = L.groupby("event_ticker").agg(station=("station", "first"), day=("event_date", "first"), close_hour=("close_hour", "first"))
W = W.merge(ev, left_on="event_ticker", right_index=True)
W["lead"] = ((W.close_hour - W.ts).dt.total_seconds() / 3600).round().astype(int)
S = W[W.lead.isin(LEADS)].merge(L[["event_ticker", "rank", "yes"]], on=["event_ticker", "rank"]).sort_values(["event_ticker", "lead", "rank"])
S["p"] = S.mid / S.groupby(["event_ticker", "lead"]).mid.transform("sum")
S["cum"] = S.groupby(["event_ticker", "lead"]).p.cumsum()
y = S[S.yes == 1].copy()
y["b"] = y.cum; y["a"] = y.cum - y.p
y["Eu"] = (y.a + y.b) / 2; y["Eu2"] = (y.a ** 2 + y.a * y.b + y.b ** 2) / 3
y["period"] = np.where(y.day >= "2025-01-01", "2025+", "all-only")
rng = np.random.default_rng(7)
rows = []
for period in ["all", "2025+"]:
    yp = y if period == "all" else y[y.period == "2025+"]
    for st in ["pooled", "NYC", "MDW", "MIA", "EWR", "TTN"]:
        ys = yp if st == "pooled" else yp[yp.station == st]
        for ld in LEADS + ["fc36-18"]:
            yl = ys[ys.lead.isin([36, 30, 24, 18])] if ld == "fc36-18" else ys[ys.lead == ld]
            if len(yl) < 20:
                continue
            m = yl.Eu.mean(); v = yl.Eu2.mean() - m ** 2
            blk = (yl.station + "_" + ((yl.day - pd.Timestamp("2020-01-01")).dt.days // 7).astype(str)).values
            ub = np.unique(blk); ix = {k: np.where(blk == k)[0] for k in ub}
            bm = []
            for _ in range(500):
                ii = np.concatenate([ix[k] for k in rng.choice(ub, len(ub))])
                bm.append(yl.Eu.values[ii].mean())
            rows.append(dict(period=period, station=st, lead=ld, n=len(yl), pit_mean=m, pit_mean_ci=np.percentile(bm, [5, 95]).round(3).tolist(),
                             pit_var_x12=v * 12, share_below_10=(yl.b <= 0.1).mean(), share_above_90=(yl.a >= 0.9).mean()))
PIT = pd.DataFrame(rows); PIT.to_csv(HERE / "a_pit.csv", index=False)

# per-station reliability (rule i) at fc36-18
S["bin"] = np.minimum((S.p * 10).astype(int), 9)
S["period"] = np.where(S.day >= "2025-01-01", "2025+", "pre")
rel = []
for period in ["all", "2025+"]:
    Sp = S if period == "all" else S[S.period == "2025+"]
    for st in ["NYC", "MDW", "MIA"]:
        Sl = Sp[(Sp.station == st) & Sp.lead.isin([36, 30, 24, 18])]
        r = Sl.groupby("bin").agg(n=("yes", "size"), mean_p=("p", "mean"), obs=("yes", "mean")).reset_index()
        r["dev"] = r.obs - r.mean_p
        rr = r[r.n >= 200]
        rel.append(dict(period=period, station=st, rel_ok=bool((rr.dev.abs() <= 0.05).all()), max_dev=float(rr.dev.abs().max()),
                        worst_bin=int(rr.loc[rr.dev.abs().idxmax(), "bin"]), worst_dev=float(rr.loc[rr.dev.abs().idxmax(), "dev"])))
json.dump(rel, open(HERE / "a_reliability_by_station.json", "w"), indent=1)
pd.set_option("display.width", 250)
print(PIT[PIT.station.isin(["pooled", "NYC", "MDW", "MIA"])].round(3).to_string()); print(pd.DataFrame(rel))
