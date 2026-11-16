"""Job C: forecast-release timing labels and implied mean / variance jumps (PREREG.md, Job C)."""
import json
import time

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import mannwhitneyu

from common import OUT, HERE

t0 = time.time()
rng = np.random.default_rng(29)
L = pd.read_parquet(OUT / "ladders.parquet")
W = pd.read_parquet(OUT / "panel_valid.parquet")
L["x"] = np.where(L.strike_type == "less", L.cap_strike - 1.5,
                  np.where(L.strike_type == "greater", L.floor_strike + 1.5, (L.lo + L.hi) / 2))
W = W.merge(L[["event_ticker", "rank", "x", "station", "close_hour", "event_date"]], on=["event_ticker", "rank"])
W["p"] = W.mid / W.groupby(["event_ticker", "ts"]).mid.transform("sum")
W["px"] = W.p * W.x
g = W.groupby(["event_ticker", "ts"])
M = g.agg(station=("station", "first"), close_hour=("close_hour", "first"), day=("event_date", "first"),
          mu=("px", "sum")).reset_index()
W = W.merge(M[["event_ticker", "ts", "mu"]], on=["event_ticker", "ts"])
W["pv"] = W.p * (W.x - W.mu) ** 2
M = M.merge(W.groupby(["event_ticker", "ts"]).pv.sum().rename("var").reset_index(), on=["event_ticker", "ts"])
M["var"] += 0.25
M["sd"] = np.sqrt(M["var"])
M = M.sort_values(["event_ticker", "ts"])
M["lead"] = ((M.close_hour - M.ts).dt.total_seconds() / 3600).round().astype(int)
prev = M.groupby("event_ticker").shift(1)
ok = (M.ts - prev.ts) == pd.Timedelta("1h")
M["dmu"] = np.where(ok, M.mu - prev.mu, np.nan)
M["dlsd"] = np.where(ok, np.log(M.sd) - np.log(prev.sd), np.nan)

# ---- release labels (assumed availability, UTC; see PREREG)
win_start = M.ts - pd.Timedelta("1h")   # the move dmu at ts happened in (ts-1h, ts]
hs = win_start.dt.hour
M["post_gfsmos"] = hs.isin([4, 10, 16, 22])
M["post_nammos"] = hs.isin([3, 15])
M["post_ecmwf"] = hs.isin([7, 19])
tz = np.where(M.station == "MDW", "America/Chicago", "America/New_York")
loc_h = pd.Series(index=M.index, dtype=float)
for z in ["America/Chicago", "America/New_York"]:
    i = tz == z
    loc_h[i] = win_start[i].dt.tz_convert(z).dt.hour
M["post_nws"] = loc_h.isin([4, 16]).values
cyc = (hs // 6) * 6
avail = win_start.dt.floor("D") + pd.to_timedelta(np.where(hs >= 4, ((hs - 4) // 6) * 6 + 4, -2), unit="h")
M["gfsmos_cycle_avail_utc"] = avail
M["gfsmos_cycle"] = ((avail - pd.Timedelta("4h")).dt.hour).astype(int)
M["h_since_gfsmos"] = ((M.ts - avail).dt.total_seconds() / 3600).round().astype(int)
M["period"] = np.where(M.day >= "2025-01-01", "2025+", "pre-2025")
M.to_parquet(OUT / "c_moves.parquet")
M[["event_ticker", "station", "ts", "lead", "mu", "sd", "gfsmos_cycle", "h_since_gfsmos", "post_gfsmos", "post_nammos",
   "post_ecmwf", "post_nws"]].to_csv(OUT / "c_labels.csv.gz", index=False)

FW = M[(M.lead >= 18) & M.dmu.notna()].copy()
FW["adm"] = FW.dmu.abs(); FW["adl"] = FW.dlsd.abs()

def ratio_ci(df, flag, col, B=1000):
    ev = df.event_ticker.values; ue, inv = np.unique(ev, return_inverse=True)
    a = df[col].values; f = df[flag].values
    s1 = np.bincount(inv, a * f, len(ue)); n1 = np.bincount(inv, f.astype(float), len(ue))
    s0 = np.bincount(inv, a * ~f, len(ue)); n0 = np.bincount(inv, (~f).astype(float), len(ue))
    r = (s1.sum() / n1.sum()) / (s0.sum() / n0.sum())
    bs = []
    for _ in range(B):
        k = rng.integers(0, len(ue), len(ue))
        bs.append((s1[k].sum() / n1[k].sum()) / (s0[k].sum() / n0[k].sum()))
    return r, np.percentile(bs, [5, 95])

rows = []
for period in ["all", "2025+"]:
    F = FW if period == "all" else FW[FW.period == "2025+"]
    for st in ["pooled", "NYC", "MDW", "MIA"]:
        Fs = F if st == "pooled" else F[F.station == st]
        for src in ["gfsmos", "nammos", "ecmwf", "nws"]:
            fl = f"post_{src}"
            for col in ["adm", "adl"]:
                r, ci = ratio_ci(Fs, fl, col)
                p = mannwhitneyu(Fs.loc[Fs[fl], col], Fs.loc[~Fs[fl], col]).pvalue
                rows.append(dict(period=period, station=st, source=src, measure={"adm": "|d mu| F", "adl": "|d ln sd|"}[col],
                                 n_post=int(Fs[fl].sum()), n_other=int((~Fs[fl]).sum()),
                                 mean_post=Fs.loc[Fs[fl], col].mean(), mean_other=Fs.loc[~Fs[fl], col].mean(),
                                 ratio=r, ci_lo=ci[0], ci_hi=ci[1], mw_p=p,
                                 moves_ladder=bool(r >= 1.25 and ci[0] > 1)))
R = pd.DataFrame(rows); R.to_csv(HERE / "c_release_effects.csv", index=False)

# hour-of-day profile (UTC, window start hour), forecast window and all leads
prof = []
for scope, D in [("lead>=18", FW), ("all leads", M[M.dmu.notna()].assign(adm=lambda d: d.dmu.abs(), adl=lambda d: d.dlsd.abs()))]:
    for st in ["pooled", "NYC", "MDW", "MIA"]:
        Ds = D if st == "pooled" else D[D.station == st]
        h = Ds.groupby((Ds.ts - pd.Timedelta("1h")).dt.hour).agg(n=("adm", "size"), mean_abs_dmu=("adm", "mean"),
                                                                  p90_abs_dmu=("adm", lambda x: x.quantile(.9)),
                                                                  mean_abs_dlnsd=("adl", "mean"), mean_dlnsd=("dlsd", "mean"),
                                                                  median_lead=("lead", "median"))
        h = h.reset_index().rename(columns={"ts": "utc_hour_start"}); h.insert(0, "station", st); h.insert(0, "scope", scope)
        prof.append(h)
PR = pd.concat(prof, ignore_index=True); PR.to_csv(HERE / "c_hour_profile.csv", index=False)

# share of total |dmu| (forecast window) by window hour -> where does information arrive
sh = FW.groupby((FW.ts - pd.Timedelta("1h")).dt.hour).adm.sum(); sh = sh / sh.sum()

fig, ax = plt.subplots(1, 2, figsize=(13, 4.2))
for st in ["NYC", "MDW", "MIA"]:
    h = PR[(PR.scope == "all leads") & (PR.station == st)]
    ax[0].plot(h.utc_hour_start, h.mean_abs_dmu, "o-", ms=3, label=st)
    h2 = PR[(PR.scope == "lead>=18") & (PR.station == st)]
    ax[1].plot(h2.utc_hour_start, h2.mean_abs_dmu, "o-", ms=3, label=st)
for a, t in zip(ax, ["mean |d implied mean| per hour, all leads", "same, forecast window only (lead >= 18 h)"]):
    for x, c, lab in [(4, "r", "GFS MOS"), (10, "r", None), (16, "r", None), (22, "r", None), (3, "g", "NAM MOS"), (15, "g", None), (7, "b", "ECMWF"), (19, "b", None)]:
        a.axvline(x + 0.0, color=c, lw=.6, ls=":", label=lab)
    a.set_xlabel("UTC hour the move happened in (window start)"); a.set_ylabel("F"); a.set_title(t); a.legend(fontsize=7)
fig.tight_layout(); fig.savefig(HERE / "fig_c_hour_profile.png", dpi=110); plt.close(fig)
json.dump(dict(share_abs_dmu_by_hour_fw=sh.round(4).to_dict(), runtime_s=time.time() - t0,
               n_moves_fw=len(FW)), open(HERE / "c_summary.json", "w"), indent=1)
pd.set_option("display.width", 250)
print(R[(R.station == "pooled")].round(3).to_string())
print(PR[(PR.station == "pooled")].round(3).to_string())
