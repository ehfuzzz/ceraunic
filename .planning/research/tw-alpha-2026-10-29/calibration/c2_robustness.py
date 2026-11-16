"""Job C robustness (deviation, see RESULTS.md): drop the first 3 h after listing (opening price discovery),
and split the UTC hour profile by US daylight time to see if peaks follow UTC (model runs) or local clock."""
import numpy as np, pandas as pd
from common import OUT, HERE
M = pd.read_parquet(OUT / "c_moves.parquet")
first = M.groupby("event_ticker").ts.transform("min")
M["h_since_list"] = ((M.ts - first).dt.total_seconds() / 3600).round()
FW = M[(M.lead >= 18) & M.dmu.notna() & (M.h_since_list > 3)].copy()
FW["adm"] = FW.dmu.abs()
rows = []
for src in ["gfsmos", "nammos", "ecmwf", "nws"]:
    f = FW[f"post_{src}"]
    ev = FW.event_ticker.values; ue, inv = np.unique(ev, return_inverse=True)
    a = FW.adm.values; fl = f.values
    s1 = np.bincount(inv, a * fl, len(ue)); n1 = np.bincount(inv, fl * 1.0, len(ue))
    s0 = np.bincount(inv, a * ~fl, len(ue)); n0 = np.bincount(inv, (~fl) * 1.0, len(ue))
    rng = np.random.default_rng(1); bs = []
    for _ in range(1000):
        k = rng.integers(0, len(ue), len(ue)); bs.append((s1[k].sum() / n1[k].sum()) / (s0[k].sum() / n0[k].sum()))
    r = (s1.sum() / n1.sum()) / (s0.sum() / n0.sum())
    lo, hi = np.percentile(bs, [5, 95])
    rows.append(dict(source=src, n_post=int(fl.sum()), ratio=r, ci_lo=lo, ci_hi=hi, moves_ladder=bool(r >= 1.25 and lo > 1)))
R = pd.DataFrame(rows); R.to_csv(HERE / "c_release_effects_excl_open.csv", index=False)
ws = FW.ts - pd.Timedelta("1h")
FW["dst"] = ws.dt.tz_convert("America/New_York").map(lambda t: bool(t.dst()))
H = FW.groupby([ws.dt.hour.rename("utc_hour_start"), "dst"]).adm.mean().unstack().rename(columns={False: "standard_time", True: "daylight_time"})
H["n"] = FW.groupby(ws.dt.hour).size()
H.to_csv(HERE / "c_hour_profile_dst.csv")
pd.set_option("display.width", 200)
print(R.round(3)); print(H.round(3))
