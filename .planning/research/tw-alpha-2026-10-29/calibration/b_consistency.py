"""Job B: ladder consistency (sum vs 1 after fees, legacy threshold monotonicity, nearby stations)."""
import json
import time

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from common import OUT, HERE, ROOT, SERIES, FFILL_H, fee

t0 = time.time()
L = pd.read_parquet(OUT / "ladders.parquet")
P = pd.read_parquet(OUT / "panel_raw.parquet")
ev = L.groupby("event_ticker").agg(station=("station", "first"), day=("event_date", "first"),
                                   close_hour=("close_hour", "first"), n=("n_rungs", "first"))
P = P.merge(ev, left_on="event_ticker", right_index=True)
P = P[P.bid.notna() & P.ask.notna()]
cnt = P.groupby(["event_ticker", "ts"]).bid.transform("size")
P = P[cnt == P.n].copy()
P["fee_a_ask"], P["fee_a_bid"] = fee(P.ask), fee(P.bid)
P["fee_b_ask"] = np.ceil(np.round(100 * fee(P.ask), 6)) / 100
P["fee_b_bid"] = np.ceil(np.round(100 * fee(P.bid), 6)) / 100
P["no_ask"], P["no_bid"] = P.ask >= 1, P.bid <= 0
P["fresh"] = P.age_h == 0
g = P.groupby(["event_ticker", "ts"])
X = g.agg(station=("station", "first"), day=("day", "first"), close_hour=("close_hour", "first"),
          n=("n", "first"), s_ask=("ask", "sum"), s_bid=("bid", "sum"), fa_ask=("fee_a_ask", "sum"),
          fa_bid=("fee_a_bid", "sum"), fb_ask=("fee_b_ask", "sum"), fb_bid=("fee_b_bid", "sum"),
          any_no_ask=("no_ask", "any"), any_no_bid=("no_bid", "any"), all_fresh=("fresh", "all"),
          vol=("volume", "sum")).reset_index()
X["lead"] = ((X.close_hour - X.ts).dt.total_seconds() / 3600).round().astype(int)
X["s_mid"] = (X.s_ask + X.s_bid) / 2
X["edge_yes_a"] = 1 - X.s_ask - X.fa_ask
X["edge_yes_b"] = 1 - X.s_ask - X.fb_ask
X["edge_no_a"] = X.s_bid - 1 - X.fa_bid
X["edge_no_b"] = X.s_bid - 1 - X.fb_bid
X["viol_yes"] = (X.edge_yes_a > 0) & ~X.any_no_ask
X["viol_no"] = (X.edge_no_a > 0) & ~X.any_no_bid
X["viol_yes_prefee"] = (X.s_ask < 1) & ~X.any_no_ask
X["viol_no_prefee"] = (X.s_bid > 1) & ~X.any_no_bid
X = X.sort_values(["event_ticker", "ts"])
for side in ["yes", "no"]:
    nxt = X.groupby("event_ticker")[f"viol_{side}"].shift(-1, fill_value=False)
    prv = X.groupby("event_ticker")[f"viol_{side}"].shift(1, fill_value=False)
    gap_n = (X.groupby("event_ticker").ts.shift(-1) - X.ts) == pd.Timedelta("1h")
    gap_p = (X.ts - X.groupby("event_ticker").ts.shift(1)) == pd.Timedelta("1h")
    X[f"persist_{side}"] = X[f"viol_{side}"] & ((nxt & gap_n) | (prv & gap_p))
    X[f"tradeable_{side}"] = X[f"persist_{side}"] & (X[f"edge_{side}_b"] >= 0.01)
X["period"] = np.where(X.day >= "2025-01-01", "2025+", "pre-2025")
X.to_parquet(OUT / "b_snapshots.parquet")

# summary tables
def band(l):
    return pd.cut(l, [-1, 3, 8, 14, 20, 26, 32, 50], labels=["0-3", "4-8", "9-14", "15-20", "21-26", "27-32", "33+"])
X["lead_band"] = band(X.lead)
T = X.groupby(["station", "lead_band"], observed=True).agg(
    snaps=("s_ask", "size"), sum_ask_med=("s_ask", "median"), sum_mid_med=("s_mid", "median"),
    sum_bid_med=("s_bid", "median"), fee_ask_med=("fa_ask", "median"),
    viol_yes_prefee=("viol_yes_prefee", "sum"), viol_yes=("viol_yes", "sum"),
    viol_no_prefee=("viol_no_prefee", "sum"), viol_no=("viol_no", "sum"),
    persist_yes=("persist_yes", "sum"), persist_no=("persist_no", "sum"),
    tradeable_yes=("tradeable_yes", "sum"), tradeable_no=("tradeable_no", "sum")).reset_index()
T.to_csv(HERE / "b_sum_table.csv", index=False)
V = X[X.viol_yes | X.viol_no].copy()
V["side"] = np.where(V.viol_yes, "buy_all_yes", "buy_all_no")
V["edge_a"] = np.where(V.viol_yes, V.edge_yes_a, V.edge_no_a)
V["edge_b"] = np.where(V.viol_yes, V.edge_yes_b, V.edge_no_b)
V["persist"] = np.where(V.viol_yes, V.persist_yes, V.persist_no)
V["tradeable"] = np.where(V.viol_yes, V.tradeable_yes, V.tradeable_no)
V[["event_ticker", "station", "ts", "lead", "side", "s_ask", "s_bid", "edge_a", "edge_b", "persist", "tradeable",
   "all_fresh", "vol"]].sort_values("ts").to_csv(HERE / "b_violations.csv", index=False)

# ---- legacy threshold monotonicity (events with >= 2 same-direction thresholds)
m = pd.read_parquet(ROOT / "data/cache/kalshi/markets.parquet")
m = m[m.series_ticker.isin(SERIES) & m.settled & m.strike_type.isin(["greater", "less"])]
m["K"] = np.where(m.strike_type == "greater", m.floor_strike, m.cap_strike)
leg = m.groupby(["event_ticker", "strike_type"]).filter(lambda s: s.K.nunique() >= 2)
leg = leg[~leg.event_ticker.isin(L.event_ticker)]
c = pd.read_parquet(ROOT / "data/cache/kalshi/candles.parquet", columns=["market_ticker", "ts", "yes_bid_close", "yes_ask_close"])
c = c[c.market_ticker.isin(leg.market_ticker)].merge(leg[["market_ticker", "event_ticker", "strike_type", "K"]], on="market_ticker")
mono = []
for (e, st), s in c.groupby(["event_ticker", "strike_type"]):
    pv_b = s.pivot_table(index="ts", columns="K", values="yes_bid_close")
    pv_a = s.pivot_table(index="ts", columns="K", values="yes_ask_close")
    ks = sorted(pv_b.columns)
    for i in range(len(ks)):
        for j in range(i + 1, len(ks)):
            # 'greater': P(T>K_lo) >= P(T>K_hi). 'less': P(T<K_hi) >= P(T<K_lo).
            big, small = (ks[i], ks[j]) if st == "greater" else (ks[j], ks[i])
            a_big, b_small = pv_a[big], pv_b[small]
            ok = a_big.notna() & b_small.notna() & (a_big < 1) & (b_small > 0)
            edge = b_small - a_big - fee(a_big) - fee(b_small)
            for ts in edge[ok & (edge > 0)].index:
                mono.append(dict(event_ticker=e, type=st, K_big=big, K_small=small, ts=ts, ask_big=a_big[ts],
                                 bid_small=b_small[ts], edge_a=edge[ts]))
MONO = pd.DataFrame(mono)
MONO.to_csv(HERE / "b_legacy_monotonicity.csv", index=False)
n_leg_snaps = int(c.groupby(["event_ticker", "ts"]).ngroups)

# ---- nearby stations (NYC vs EWR vs TTN) at 24 h and 12 h, from Job A fits
E = pd.read_parquet(OUT / "a_snapshots.parquet")
E = E[E.station.isin(["NYC", "EWR", "TTN"]) & E.lead.isin([24, 12])]
pv = E.pivot_table(index=["day", "lead"], columns="station", values=["mu", "tmax"])
near = []
for a, b in [("NYC", "EWR"), ("NYC", "TTN"), ("EWR", "TTN")]:
    for ld in [24, 12]:
        d = pv.xs(ld, level="lead")
        imp = d["mu"][a] - d["mu"][b]; rea = d["tmax"][a] - d["tmax"][b]
        ok = imp.notna() & rea.notna()
        diff = (imp - rea)[ok]
        near.append(dict(pair=f"{a}-{b}", lead=ld, days=int(ok.sum()), implied_diff_mean=imp[ok].mean(),
                         realised_diff_mean=rea[ok].mean(), miss_mean=diff.mean(), miss_sd=diff.std(),
                         days_miss_gt3F=int((diff.abs() > 3).sum()), corr_implied_realised=np.corrcoef(imp[ok], rea[ok])[0, 1]))
NEAR = pd.DataFrame(near)
NEAR.to_csv(HERE / "b_nearby.csv", index=False)

summary = dict(snapshots=len(X), events=int(X.event_ticker.nunique()),
               sum_ask_median=float(X.s_ask.median()), sum_bid_median=float(X.s_bid.median()),
               viol_yes_prefee=int(X.viol_yes_prefee.sum()), viol_no_prefee=int(X.viol_no_prefee.sum()),
               viol_yes=int(X.viol_yes.sum()), viol_no=int(X.viol_no.sum()),
               persist_yes=int(X.persist_yes.sum()), persist_no=int(X.persist_no.sum()),
               tradeable_yes=int(X.tradeable_yes.sum()), tradeable_no=int(X.tradeable_no.sum()),
               legacy_events=int(leg.event_ticker.nunique()), legacy_snaps=n_leg_snaps, legacy_mono_viol=len(MONO),
               runtime_s=time.time() - t0)
json.dump(summary, open(HERE / "b_summary.json", "w"), indent=1)

fig, ax = plt.subplots(figsize=(7, 4))
for st in ["NYC", "MDW", "MIA", "EWR", "TTN"]:
    s = X[X.station == st].groupby("lead").s_ask.median()
    s = s[s.index <= 40]
    ax.plot(s.index, s.values, label=st)
s = X.groupby("lead").s_bid.median(); s = s[s.index <= 40]
ax.plot(s.index, s.values, "k--", label="sum of bids (all)")
ax.axhline(1, color="k", lw=.5); ax.invert_xaxis(); ax.set_xlabel("hours before close"); ax.set_ylabel("median sum")
ax.set_title("Median sum of rung asks (and bids) by lead"); ax.legend()
fig.tight_layout(); fig.savefig(HERE / "fig_b_sums.png", dpi=110); plt.close(fig)
print(json.dumps(summary, indent=1))
