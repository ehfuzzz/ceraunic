"""Job A: calibration of ladder-implied probabilities at fixed leads (PREREG.md, Job A)."""
import json
import time

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.stats import norm

from common import OUT, HERE, LEADS, ROOT

t0 = time.time()
rng = np.random.default_rng(20261029)
L = pd.read_parquet(OUT / "ladders.parquet")
W = pd.read_parquet(OUT / "panel_valid.parquet")
cli = pd.read_parquet(OUT / "cli.parquet")
FC = [36, 30, 24, 18]

# ---- snapshots at fixed leads
ev = L.groupby("event_ticker").agg(station=("station", "first"), day=("event_date", "first"),
                                   close_hour=("close_hour", "first"), n=("n_rungs", "first"))
W = W.merge(ev[["close_hour"]], left_on="event_ticker", right_index=True)
W["lead"] = ((W.close_hour - W.ts).dt.total_seconds() / 3600).round().astype(int)
S = W[W.lead.isin(LEADS)].merge(L[["event_ticker", "rank", "lo", "hi", "yes", "n_rungs"]],
                                 on=["event_ticker", "rank"])
S = S.sort_values(["event_ticker", "lead", "rank"])
g = S.groupby(["event_ticker", "lead"])
S["sum_mid"] = g.mid.transform("sum")
S["p"] = S.mid / S.sum_mid
S = S.merge(ev[["station", "day"]], left_on="event_ticker", right_index=True)
S["period"] = np.where(S.day >= "2025-01-01", "2025+", "pre-2025")
n = S.n_rungs
S["pos"] = np.where((S["rank"] == 0) | (S["rank"] == n - 1), "end",
                    np.where(((S["rank"] == 1) | (S["rank"] == n - 2)) & (n >= 6), "tail", "centre"))
S["fav"] = S.p == g.p.transform("max")

# ---- per-snapshot table
def fit(lo, hi, p):
    lo_, hi_ = np.where(np.isinf(lo), -1e9, lo), np.where(np.isinf(hi), 1e9, hi)
    fin = np.r_[lo[np.isfinite(lo)], hi[np.isfinite(hi)]]
    m0 = float((p * np.clip((lo_ + hi_) / 2, fin.min() - 2, fin.max() + 2)).sum())

    def ce(x):
        mu, s = x[0], np.exp(x[1])
        q = norm.cdf((hi_ - mu) / s) - norm.cdf((lo_ - mu) / s)
        return -(p * np.log(np.clip(q, 1e-12, 1))).sum()

    r = minimize(ce, [m0, np.log(3.0)], method="Nelder-Mead", options=dict(xatol=1e-3, fatol=1e-7))
    return r.x[0], float(np.exp(r.x[1]))

rows = []
for (e, ld), s in S.groupby(["event_ticker", "lead"], sort=False):
    p = s.p.values; o = s.yes.values
    mu, sd = fit(s.lo.values, s.hi.values, p)
    tb = s["rank"].values[o == 1][0]
    rows.append(dict(event_ticker=e, lead=ld, station=s.station.iloc[0], day=s.day.iloc[0], period=s.period.iloc[0],
                     n_rungs=len(s), sum_mid=s.mid.sum(), sum_ask=s.ask.sum(), sum_bid=s.bid.sum(),
                     brier=((p - o) ** 2).sum(), logloss=-np.log(max(p[o == 1][0], 0.005)),
                     mu=mu, sd=sd, yes_rank=tb, lo_yes=s.lo.values[o == 1][0], hi_yes=s.hi.values[o == 1][0],
                     max_age=s.age_h.max()))
E = pd.DataFrame(rows)
E = E.merge(cli.rename(columns={"day": "day"}), on=["station", "day"], how="left")
E["cli_in_yes"] = (E.tmax >= E.lo_yes) & (E.tmax <= E.hi_yes)
E["err"] = E.mu - E.tmax
E.to_parquet(OUT / "a_snapshots.parquet")

# ---- climatology reference (leave-one-year-out, +-15 calendar days, same station)
cli2 = cli.copy(); cli2["doy"] = cli2.day.dt.dayofyear; cli2["yr"] = cli2.day.dt.year
ref = {}
for (e,), s in S[S.lead == 24].groupby(["event_ticker"]):
    st, d = s.station.iloc[0], s.day.iloc[0]
    c = cli2[(cli2.station == st) & (cli2.yr != d.year)]
    dd = np.abs(c.doy - d.dayofyear); dd = np.minimum(dd, 366 - dd)
    t = c.tmax[dd <= 15].values
    if len(t) < 20:
        continue
    q = np.array([((t >= lo) & (t <= hi)).sum() for lo, hi in zip(s.lo, s.hi)]) + 0.1
    q = q / q.sum()
    ref[e] = ((q - s.yes.values) ** 2).sum()
E["brier_clim"] = E.event_ticker.map(ref)

# ---- bootstrap helpers (7-day blocks within station)
def blocks(df):
    return df.station + "_" + ((df.day - pd.Timestamp("2020-01-01")).dt.days // 7).astype(str)

def boot(df, fn, B=1000):
    b = blocks(df).values
    ub = np.unique(b)
    idx = {k: np.where(b == k)[0] for k in ub}
    out = []
    for _ in range(B):
        pick = rng.choice(ub, len(ub))
        ii = np.concatenate([idx[k] for k in pick])
        out.append(fn(df.iloc[ii]))
    return np.percentile(out, [5, 95])

def vr(df):
    return float((df.err ** 2).mean() / (df.sd ** 2 + 1 / 12).mean())

def summarise(df):
    d = df[df.cli_in_yes]
    r = dict(n=len(df), brier=df.brier.mean(), logloss=df.logloss.mean(),
             brier_clim=df.brier_clim.mean(), sum_mid=df.sum_mid.mean(), sum_ask=df.sum_ask.mean(),
             sum_bid=df.sum_bid.mean(), n_tmax=len(d), bias=d.err.mean(), vr=vr(d) if len(d) else np.nan,
             mean_sd=d.sd.mean())
    if len(d) >= 30:
        r["bias_ci"] = boot(d, lambda x: x.err.mean()).round(3).tolist()
        r["vr_ci"] = boot(d, vr).round(3).tolist()
    return r

summ = []
for period in ["all", "2025+"]:
    Ep = E if period == "all" else E[E.period == "2025+"]
    for st in ["pooled"] + sorted(E.station.unique()):
        Es = Ep if st == "pooled" else Ep[Ep.station == st]
        for ld in LEADS + ["fc36-18"]:
            El = Es[Es.lead.isin(FC)] if ld == "fc36-18" else Es[Es.lead == ld]
            if len(El) < 10:
                continue
            summ.append(dict(period=period, station=st, lead=ld, **summarise(El)))
SUM = pd.DataFrame(summ)
SUM.to_csv(HERE / "a_summary.csv", index=False)

# ---- reliability (rung level)
S2 = S.merge(E[["event_ticker", "lead"]], on=["event_ticker", "lead"])
S2["bin"] = np.minimum((S2.p * 10).astype(int), 9)
S2["bin_mid"] = np.minimum((S2.mid * 10).astype(int), 9)
rel = []
for period in ["all", "2025+"]:
    Sp = S2 if period == "all" else S2[S2.period == "2025+"]
    for ld in LEADS + ["fc36-18"]:
        Sl = Sp[Sp.lead.isin(FC)] if ld == "fc36-18" else Sp[Sp.lead == ld]
        for kind, col, pc in [("norm", "bin", "p"), ("raw_mid", "bin_mid", "mid")]:
            r = Sl.groupby(col).agg(n=("yes", "size"), mean_p=(pc, "mean"), obs=("yes", "mean")).reset_index()
            r["dev"] = r.obs - r.mean_p
            r["se"] = np.sqrt(r.obs * (1 - r.obs) / r.n)
            r.insert(0, "kind", kind); r.insert(0, "lead", ld); r.insert(0, "period", period)
            rel.append(r.rename(columns={col: "bin"}))
REL = pd.concat(rel, ignore_index=True)
REL.to_csv(HERE / "a_reliability.csv", index=False)

# ---- calibration in the large by position / favourite; overround-vs-bias split
cit = []
for period in ["all", "2025+"]:
    Sp = S2 if period == "all" else S2[S2.period == "2025+"]
    for ld in LEADS + ["fc36-18"]:
        Sl = Sp[Sp.lead.isin(FC)] if ld == "fc36-18" else Sp[Sp.lead == ld]
        for grp, key in [("pos", "pos"), ("fav", "fav")]:
            for k, s in Sl.groupby(key):
                mo, mp, mm, ma, mb = s.yes.mean(), s.p.mean(), s.mid.mean(), s.ask.mean(), s.bid.mean()
                cit.append(dict(period=period, lead=ld, group=f"{grp}={k}", n=len(s), mean_bid=mb, mean_mid=mm,
                                mean_ask=ma, mean_p=mp, obs=mo, citl=mp - mo,
                                F_total=ma / mo if mo else np.nan, F_over=ma / mp, F_bias=mp / mo if mo else np.nan,
                                verdict=("mostly overround" if mo and abs(np.log(ma / mp)) > abs(np.log(mp / mo)) else "mostly bias")))
CIT = pd.DataFrame(cit)
CIT.to_csv(HERE / "a_citl_split.csv", index=False)

# ---- COST-STACK demo-cover decomposition (read-only reuse)
cs = json.load(open(ROOT / "reports/orfe-t5/COST-STACK.json"))
dec = []
for cov in ["CHI-bakery-heat-K90", "MIA-juice-heat-K93", "NYC-icecream-cold-K75"]:
    T = pd.DataFrame(cs["tables"][cov])
    T = T[T.exec_days.astype(float) > 0]
    w = T.exec_days.astype(float)
    tot = lambda c: float((pd.to_numeric(T[c], errors="coerce").fillna(0) * w).sum())
    dec.append(dict(cover=cov, burn=tot("burn"), superhedge=tot("superhedge"), super_mid=tot("super_mid"),
                    super_realised_payout=tot("super_realised_payout"), super_clim_payout=tot("super_clim_payout"),
                    realised_payout=tot("realised_payout")))
D = pd.DataFrame(dec)
D.loc[len(D)] = dict(cover="DEMO-pooled", **{c: D[c].sum() for c in D.columns if c != "cover"})
D["ask_over_mid"] = D.superhedge / D.super_mid
D["mid_over_realised_same_portfolio"] = D.super_mid / D.super_realised_payout
D["clim_payout_over_burn_structural"] = D.super_clim_payout / D.burn
D["total_ratio"] = D.superhedge / D.burn
D.to_csv(HERE / "a_coststack_decomp.csv", index=False)

# ---- verdict per rule (pooled, all, fc36-18)
def verdict(period, st="pooled"):
    r = SUM[(SUM.period == period) & (SUM.station == st) & (SUM.lead == "fc36-18")].iloc[0]
    rl = REL[(REL.period == period) & (REL.lead == "fc36-18") & (REL.kind == "norm") & (REL.n >= 200)]
    i = bool((rl.dev.abs() <= 0.05).all())
    ci = r.get("bias_ci"); ii = bool(abs(r.bias) <= 0.5 or (ci[0] <= 0 <= ci[1]))
    v = r.get("vr_ci"); iii = bool(v[1] >= 0.8 and v[0] <= 1.25)
    return dict(period=period, station=st, rel_ok=i, max_bin_dev=float(rl.dev.abs().max()), bias=float(r.bias),
                bias_ci=ci, bias_ok=ii, vr=float(r.vr), vr_ci=v, vr_ok=iii,
                verdict="A-calibrated" if (i and ii and iii) else "A-biased")
V = [verdict(p, s) for p in ["all", "2025+"] for s in ["pooled", "NYC", "MDW", "MIA"]]
json.dump(dict(verdicts=V, runtime_s=time.time() - t0, cli_mismatch=float(1 - E.cli_in_yes[E.tmax.notna()].mean()),
               n_tmax_missing=int(E.tmax.isna().sum())), open(HERE / "a_verdict.json", "w"), indent=1, default=str)

# ---- figures
fig, ax = plt.subplots(1, 2, figsize=(11, 4.6))
for k, period in enumerate(["all", "2025+"]):
    a = ax[k]
    for ld in [36, 24, 12, 2]:
        r = REL[(REL.period == period) & (REL.lead == ld) & (REL.kind == "norm")]
        a.plot(r.mean_p, r.obs, "o-", ms=3, label=f"{ld} h")
    a.plot([0, 1], [0, 1], "k:", lw=1); a.set_title(f"Reliability, normalised mid, {period}")
    a.set_xlabel("implied probability"); a.set_ylabel("observed frequency"); a.legend()
fig.tight_layout(); fig.savefig(HERE / "fig_a_reliability.png", dpi=110); plt.close(fig)

fig, ax = plt.subplots(1, 3, figsize=(14, 4))
for st in ["NYC", "MDW", "MIA", "pooled"]:
    r = SUM[(SUM.period == "all") & (SUM.station == st) & SUM.lead.isin(LEADS)]
    ax[0].plot(r.lead.astype(int), r.bias, "o-", label=st)
    ax[1].plot(r.lead.astype(int), r.vr, "o-", label=st)
    ax[2].plot(r.lead.astype(int), r.sum_ask - 1, "o-", label=st)
for a, t in zip(ax, ["mean bias mu - TMAX (F)", "variance ratio (>1 overconfident)", "sum of asks - 1"]):
    a.set_title(t); a.set_xlabel("hours before close"); a.invert_xaxis(); a.legend(); a.axhline(1 if "ratio" in t else 0, color="k", lw=.5)
fig.tight_layout(); fig.savefig(HERE / "fig_a_bias_vr_overround.png", dpi=110); plt.close(fig)
print("done %.0fs" % (time.time() - t0))
