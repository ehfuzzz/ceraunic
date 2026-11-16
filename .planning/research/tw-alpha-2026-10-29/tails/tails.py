"""tw-alpha tails: per-season tail table for the cover book + pool (rules: PREREG.md in this folder).

uv run python .planning/research/tw-alpha-2026-10-29/tails/tails.py

Re-cuts the Phase 4 heat book (scripts/eval04.py + eval04_junior.py) and the Phase 4 rain book
(scripts/eval04_rain.py, re-run in memory with its write paths pointed at a scratch folder and stopped
before it writes reports). No network, no new data. Writes only tails.json / RESULTS-tables.md here.
Deterministic, seed 20260930.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import json
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / "src"))


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


E4 = _load("eval04", ROOT / "scripts" / "eval04.py")
EJ = _load("eval04_junior", ROOT / "scripts" / "eval04_junior.py")
from wi.pool import capital as cap  # noqa: E402

SEED = 20260930
REPS = 10_000
T_CUT, S_SHARE = 0.10, 0.20          # treasury 10 % of station margin; senior 20 % of kept margin (SPEC v0)
PCTS = [1, 5, 25, 50, 75, 95, 99]
HEAT_HEDGED = {"NYC", "MDW", "MIA"}  # EWR/TTN: no Kalshi hedge by Phase 4 rule
SEASON = cap.SEASON                   # 153 May-Sep month-day strings
MONTH_OF = np.array([int(x[:2]) for x in SEASON])
ND = len(SEASON)


# ----------------------------------------------------------------------------- generic helpers
def need(daily: np.ndarray) -> float:
    """Capital need: deepest point of cumulative P&L below the season start."""
    c = np.cumsum(daily)
    return float(max(0.0, -c.min())) if len(c) else 0.0


def max_dd(daily: np.ndarray) -> float:
    c = np.concatenate([[0.0], np.cumsum(daily)])
    return float((np.maximum.accumulate(c) - c).max())


def worst_window(daily: np.ndarray, h: int = 30) -> tuple[float, int]:
    if len(daily) < h:
        return float(daily.sum()), 0
    c = np.concatenate([[0.0], np.cumsum(daily)])
    w = c[h:] - c[:-h]
    i = int(w.argmin())
    return float(w[i]), i


def waterfall(jd: np.ndarray, sd: np.ndarray, J0: float, S0: float) -> tuple[float, float, bool]:
    J, S, wiped = J0, S0, False
    for j, s in zip(jd, sd):
        S += s
        J += j
        if J < 0:
            S += J
            J = 0.0
            wiped = True
    return J - J0, S - S0, wiped


def boot_seasons(D: np.ndarray, block: int, seed: int = SEED) -> np.ndarray:
    """Calendar-aligned block bootstrap of whole seasons: (REPS, nd) daily paths."""
    rng = np.random.default_rng(seed)
    ny, nd = D.shape
    nb = -(-nd // block)
    ys = rng.integers(0, ny, size=(REPS, nb))
    out = np.empty((REPS, nd))
    for b in range(nb):
        sl = slice(b * block, min((b + 1) * block, nd))
        out[:, sl] = D[ys[:, b], sl]
    return out


def rolling(paths: np.ndarray, h: int = 30) -> np.ndarray:
    c = np.concatenate([np.zeros((paths.shape[0], 1)), np.cumsum(paths, axis=1)], axis=1)
    return (c[:, h:] - c[:, :-h]).ravel()


def pct(x: np.ndarray) -> dict:
    return {f"p{p}": float(np.percentile(x, p)) for p in PCTS}


def needs_of(paths: np.ndarray) -> np.ndarray:
    c = np.cumsum(paths, axis=1)
    return np.maximum(0.0, -c.min(axis=1))


# ----------------------------------------------------------------------------- heat
def heat() -> dict:
    pop = pd.read_parquet(E4.CACHE / "population.parquet")
    uw = pd.read_parquet(E4.CACHE / "unit_weights.parquet")
    part = dict(np.load(E4.CACHE / "participants.npz"))
    biz = E4.business_table(pop, part["p2"], uw)
    auc = pd.read_parquet(E4.CACHE / "auction_primary.parquet")
    book, price, _ = E4.average_book(auc, biz)
    book_fill, _, _ = E4.average_book(auc.assign(hedge_units=0.0), biz)
    book_hedge = {k: book[k] - book_fill[k] for k in book}
    W = E4.load_weather()
    B = E4.proxy_bundle(W, (1951, 2025), True)
    years = list(range(1999, 2026))
    mats = E4.unit_matrices(B, years, (1951, 2025))
    mats_clim = E4.unit_matrices(B, years, (1951, 2025), pricing="clim")
    pnl_tot, miss = E4.book_pnl(mats, book)
    keep = miss.sum(axis=1) <= 5
    yrs = [y for y, k in zip(years, keep) if k]
    fcd = E4.fc_per_day(book, price)[0]
    c30 = cap.capital(pnl_tot[keep], 30, fcd)["C"]

    def comp(M, bk, s, leg):
        q = np.array([bk[(s, leg, int(m))] for m in MONTH_OF])
        return np.nan_to_num(M[(s, leg)] * q[None, :])[keep]

    parts = {}
    for s in E4.STATIONS5:
        parts[(s, "st_fill")] = comp(mats, book_fill, s, "station")
        parts[(s, "st_hedge")] = comp(mats, book_hedge, s, "station")
        parts[(s, "res")] = comp(mats, book_fill, s, "residual") + comp(mats, book_hedge, s, "residual")
        parts[(s, "st_fill_clim")] = comp(mats_clim, book_fill, s, "station")
        parts[(s, "st_hedge_clim")] = comp(mats_clim, book_hedge, s, "station")
    wsum = sum(parts[(s, k)] for s in E4.STATIONS5 for k in ("st_fill", "st_hedge", "res"))
    assert np.allclose(wsum, pnl_tot[keep]), "fill + hedge split must equal Phase 4's book P&L"
    i09 = yrs.index(2009)

    # deterministic per-day terms (junior add-on method)
    d_obs = EJ.decompose(auc)
    g = d_obs.assign(month=d_obs["date"].dt.month)
    daily = g.groupby(["date", "month"])[["rm", "rm_st", "hedge_cost", "prem_st"]].sum().reset_index()
    mon = daily.groupby("month")[["rm", "rm_st", "hedge_cost", "prem_st"]].mean()
    det = {c: mon[c].reindex(MONTH_OF).to_numpy() for c in mon.columns}
    tre = T_CUT * det["rm_st"]
    sen = S_SHARE * (1 - T_CUT) * det["rm_st"]

    def model_rows(clim: bool) -> dict:
        sfx = "_clim" if clim else ""
        st_fill = sum(parts[(s, "st_fill" + sfx)] for s in E4.STATIONS5)
        st_hedge = sum(parts[(s, "st_hedge" + sfx)] for s in E4.STATIONS5)
        res = sum(parts[(s, "res")] for s in E4.STATIONS5)
        pool = st_fill + st_hedge + res + det["rm"] + det["hedge_cost"] - tre - sen     # after treasury + coupon
        net = pool + tre + sen
        tags = {}
        for s in E4.STATIONS5:
            hedged = s in HEAT_HEDGED
            tags[f"{s}/station"] = ("b-depth" if hedged else "a-no-hedge(EWR/TTN rule)",
                                    parts[(s, "st_fill" + sfx)] + parts[(s, "st_hedge" + sfx)])
            tags[f"{s}/residual"] = ("a-basis", parts[(s, "res")])
        if clim:  # split station loss into the proxy-priced part and the extra from pricing before listing
            for s in E4.STATIONS5:
                if s in HEAT_HEDGED:
                    base = parts[(s, "st_fill")] + parts[(s, "st_hedge")]
                    tags[f"{s}/station"] = ("b-depth", base)
                    tags[f"{s}/station_listing_extra"] = ("b-late", parts[(s, "st_fill_clim")] + parts[(s, "st_hedge_clim")] - base)
        rows = {}
        for i, y in enumerate(yrs):
            jd = net[i] - tre - sen
            dj, ds, wiped = waterfall(jd, sen, J0_HEAT, S0_HEAT)
            ww, wi = worst_window(pool[i])
            rows[str(y)] = dict(premium=float(det["prem_st"].sum()),
                                payouts=float(det["prem_st"].sum() - det["rm_st"].sum() - st_fill[i].sum()),
                                residual_pnl=float(res[i].sum() + (det["rm"] - det["rm_st"]).sum()),
                                hedge_pnl=float(st_hedge[i].sum() + det["hedge_cost"].sum()),
                                net=float(net[i].sum()), treasury=float(tre.sum()), senior_coupon=float(sen.sum()),
                                junior_pnl=float(jd.sum()), junior_after_waterfall=dj, senior_after_waterfall=ds,
                                junior_wiped=wiped, max_drawdown=max_dd(pool[i]), capital_need=need(pool[i]),
                                worst30=ww, worst30_start=SEASON[wi],
                                comps_season={k: float(v[1][i].sum()) for k, v in tags.items()},
                                comps_tag={k: v[0] for k, v in tags.items()},
                                comps_worst30={k: float(v[1][i][wi:wi + 30].sum()) for k, v in tags.items()})
        return dict(rows=rows, pool=pool, tagd=tags)

    global J0_HEAT, S0_HEAT
    hand = json.loads((ROOT / "reports/eval-04-05/handoff.json").read_text())
    J0_HEAT = hand["junior_ES95_30d_usd"]
    S0_HEAT = hand["C30_usd"] - J0_HEAT
    prim = model_rows(False)
    clim = model_rows(True)

    # observed seasons 2023-2026
    d = d_obs
    obs = {}
    for y, gy in d.groupby(d["date"].dt.year):
        dd = gy.groupby("date")
        prem = dd["prem_st"].sum(); pay = dd["pay_st"].sum(); res = dd["mo_res"].sum(); hed = dd["hedge_pnl"].sum()
        rm_st = dd["rm_st"].sum()
        tr_, se_ = T_CUT * rm_st, S_SHARE * (1 - T_CUT) * rm_st
        net = prem - pay + res + hed
        pool = (net - tr_ - se_).to_numpy()
        jd = (net - tr_ - se_).to_numpy()
        dj, ds, wiped = waterfall(jd, se_.to_numpy(), J0_HEAT, S0_HEAT)
        ww, wi = worst_window(pool)
        dates = list(prem.index)
        tags = {}
        for s in E4.STATIONS5:
            gs = gy[gy.station == s]
            stp = (gs["prem_st"] - gs["pay_st"] + gs["hedge_pnl"]).groupby(gs["date"]).sum().reindex(dates, fill_value=0.0)
            rsp = gs["mo_res"].groupby(gs["date"]).sum().reindex(dates, fill_value=0.0)
            tags[f"{s}/station"] = ("b-depth" if s in HEAT_HEDGED else "a-no-hedge(EWR/TTN rule)", stp.to_numpy())
            tags[f"{s}/residual"] = ("a-basis+model", rsp.to_numpy())
        obs[str(int(y))] = dict(days=len(dates), premium=float(prem.sum()), payouts=float(pay.sum()), residual_pnl=float(res.sum()),
                                hedge_pnl=float(hed.sum()), net=float(net.sum()), treasury=float(tr_.sum()), senior_coupon=float(se_.sum()),
                                junior_pnl=float(jd.sum()), junior_after_waterfall=dj, senior_after_waterfall=ds, junior_wiped=wiped,
                                max_drawdown=max_dd(pool), capital_need=need(pool), worst30=ww,
                                worst30_start=str(dates[wi].date()) if len(dates) else None,
                                comps_season={k: float(v[1].sum()) for k, v in tags.items()},
                                comps_tag={k: v[0] for k, v in tags.items()},
                                comps_worst30={k: float(v[1][wi:wi + 30].sum()) for k, v in tags.items()})

    # full-ladder what-if (not a result: the depth does not exist): station weather at NYC/MDW/MIA -> 0,
    # paid at the observed per-unit hedge cost (ask vs mid + fee) on every unit of the house fill
    hc = d_obs[d_obs.leg == "station"]
    unit_cost = float(hc["hedge_cost"].sum() / np.abs(hc["hedge_units"]).sum())
    extra_units = np.zeros((len(yrs), ND))
    for s in HEAT_HEDGED:
        q = np.array([abs(book_fill[(s, "station", int(m))]) for m in MONTH_OF])
        extra_units += q[None, :]
    st_unhedgeable = sum(parts[(s, "st_fill")] + parts[(s, "st_hedge")] for s in E4.STATIONS5 if s not in HEAT_HEDGED)
    res_all = sum(parts[(s, "res")] for s in E4.STATIONS5)
    pool_full = st_unhedgeable + res_all + det["rm"] + unit_cost * extra_units - tre - sen
    return dict(years=yrs, C30_check=float(c30), weather_2009=float(pnl_tot[keep][i09].sum()), J0=J0_HEAT, S0=S0_HEAT,
                C30=hand["C30_usd"], det_per_season={k: float(v.sum()) for k, v in det.items()},
                hedge_unit_cost=unit_cost, model=prim, model_clim=clim, observed=obs, pool_full_hedge_whatif=pool_full)


# ----------------------------------------------------------------------------- rain
class _Stop(Exception):
    pass


def rain() -> dict:
    R = _load("eval04_rain", ROOT / "scripts" / "eval04_rain.py")
    scratch = Path(tempfile.mkdtemp(prefix="tails_rain_"))
    R.CACHE, R.REPORT = scratch, scratch
    cap_ = {}
    orig_obs = R.observed_junior

    def obs_hook(st, rs, J0, months=None):
        cap_.setdefault("st", st); cap_.setdefault("rs", rs)
        return orig_obs(st, rs, J0, months)

    def mj_hook(book, Wl, mul, res_daily, J0, kal, season):
        cap_.update(book=book, Wl=Wl, mul=mul, res=res_daily, J0=J0, kal=kal)
        raise _Stop

    R.observed_junior, R.model_junior = obs_hook, mj_hook
    try:
        R.main()
    except _Stop:
        pass
    book, Wl, mul, res_daily, J0, kal = (cap_[k] for k in ("book", "Wl", "mul", "res", "J0", "kal"))
    rb = json.loads((ROOT / "reports/eval-04-05/rain_book.json").read_text())
    C30 = rb["capital"]["two_leg_joint"]["H30"]["C"]
    assert abs(rb["junior"]["J0"] - J0) < 1.0, "rain re-run must reproduce J0"

    def comps(days_md: pd.Index, yrs: list[int]) -> dict:
        n = len(days_md)
        C = {k: np.zeros((len(yrs), n)) for k in ("prem", "rm", "pay_w", "hedge_w", "hedge_cost")}
        per_st = {s: np.zeros((len(yrs), n)) for s in R.STATIONS5}
        for i, y in enumerate(yrs):
            idx = pd.to_datetime([f"{y}-{x}" for x in days_md])
            for s in R.STATIONS5:
                w = Wl[s].reindex(idx).to_numpy(); mu = mul[s].reindex(idx).to_numpy(); months = idx.month.to_numpy()
                qf = np.array([book["q_fill"][(s, m)] for m in months])
                qh = np.array([book["q_st"][(s, m)] - book["q_fill"][(s, m)] for m in months])
                ask_t = np.maximum(np.ceil(100 * mu - 1e-9), np.floor(100 * mu) + 1) / 100.0
                sold = np.maximum(-qf, 0)
                half = kal["half_spread"].get(s, kal["half_spread_pooled"])
                fee_c = kal["fee_per_contract"].get(s, kal["fee_per_contract_pooled"])
                prem = sold * ask_t; rm = sold * (ask_t - mu); payw = -sold * (w - mu)   # weather part of payouts (house P&L)
                hw = qh * (w - mu); hcst = -qh * half - np.abs(qh) * fee_c
                for k, v in (("prem", prem), ("rm", rm), ("pay_w", payw), ("hedge_w", hw), ("hedge_cost", hcst)):
                    C[k][i] += np.nan_to_num(v)
                per_st[s][i] += np.nan_to_num(payw + hw)
        resm = []
        for y in (2024, 2025):
            idx = pd.to_datetime([f"{y}-{x}" for x in days_md])
            resm.append(np.nan_to_num(res_daily.reindex(idx).to_numpy()))
        C["res_const"] = np.mean(resm, axis=0)[None, :].repeat(len(yrs), axis=0)
        C["per_station"] = per_st
        return C

    yrs = list(range(R.LONG_YEARS[0], R.LONG_YEARS[1] + 1))
    out = dict(J0=float(J0), C30=float(C30), S0=float(C30 - J0), years=yrs,
               C30_station_long=float(rb["capital"]["station_long_1999_2025"]["H30"]["C"]))
    for label, md in (("MaySep", pd.Index(SEASON)), ("year", pd.date_range("2001-01-01", "2001-12-31").strftime("%m-%d"))):
        C = comps(md, yrs)
        tre = T_CUT * C["rm"]; sen = S_SHARE * (1 - T_CUT) * C["rm"]
        net = C["rm"] + C["pay_w"] + C["hedge_w"] + C["hedge_cost"] + C["res_const"]
        pool = net - tre - sen
        rows = {}
        for i, y in enumerate(yrs):
            dj, ds, wiped = waterfall(net[i] - tre[i] - sen[i], sen[i], J0, C30 - J0)
            ww, wi = worst_window(pool[i])
            tags = {f"{s}/station": ("b-rain-depth", C["per_station"][s][i]) for s in R.STATIONS5}
            tags["all/residual(2024-25 mean, constant)"] = ("a-basis", C["res_const"][i])
            rows[str(y)] = dict(premium=float(C["prem"][i].sum()), payouts=float(C["prem"][i].sum() - C["rm"][i].sum() - C["pay_w"][i].sum()),
                                residual_pnl=float(C["res_const"][i].sum()), hedge_pnl=float(C["hedge_w"][i].sum() + C["hedge_cost"][i].sum()),
                                net=float(net[i].sum()), treasury=float(tre[i].sum()), senior_coupon=float(sen[i].sum()),
                                junior_pnl=float((net[i] - tre[i] - sen[i]).sum()), junior_after_waterfall=dj, senior_after_waterfall=ds,
                                junior_wiped=wiped, max_drawdown=max_dd(pool[i]), capital_need=need(pool[i]), worst30=ww,
                                worst30_start=md[wi], comps_season={k: float(v[1].sum()) for k, v in tags.items()},
                                comps_tag={k: v[0] for k, v in tags.items()},
                                comps_worst30={k: float(v[1][wi:wi + 30].sum()) for k, v in tags.items()})
        tagd = {f"{s}/station": ("b-rain-depth", C["per_station"][s]) for s in R.STATIONS5}
        tagd["all/residual(2024-25 mean, constant)"] = ("a-basis", C["res_const"])
        out[f"model_{label}"] = dict(rows=rows, pool=pool, tagd=tagd)

    # observed May-Sep 2025 / 2026 (both legs)
    a = cap_["st"].copy(); a["date"] = pd.to_datetime(a["date"])
    p = a["p_star"] / 100.0
    a["prem"] = p * a["house_off"] + (1 - p) * a["house_bid"]
    a["rm"] = a["prem"] - (a["mu"] * a["house_off"] + (1 - a["mu"]) * a["house_bid"])
    a["pay"] = a["x"] * a["house_off"] + (1 - a["x"]) * a["house_bid"]
    r = cap_["rs"].copy(); r["date"] = pd.to_datetime(r["week"])
    a = a[a.date.dt.month.isin([5, 6, 7, 8, 9])]; r = r[r.date.dt.month.isin([5, 6, 7, 8, 9])]
    obs = {}
    for y in (2025, 2026):
        g, gr = a[a.date.dt.year == y], r[r.date.dt.year == y]
        days = pd.date_range(f"{y}-05-01", f"{y}-09-30")
        st_d = (g["prem"] - g["pay"] + g["hedge_pnl"]).groupby(g["date"]).sum().reindex(days, fill_value=0.0)
        rs_d = gr["mo_settle"].groupby(gr["date"]).sum().reindex(days, fill_value=0.0)
        rm_d = g["rm"].groupby(g["date"]).sum().reindex(days, fill_value=0.0)
        tr_, se_ = T_CUT * rm_d, S_SHARE * (1 - T_CUT) * rm_d
        net = st_d + rs_d
        pool = (net - tr_ - se_).to_numpy()
        dj, ds, wiped = waterfall(pool, se_.to_numpy(), J0, C30 - J0)
        ww, wi = worst_window(pool)
        tags = {}
        for s in R.STATIONS5:
            gs, grs = g[g.station == s], gr[gr.station == s]
            tags[f"{s}/station"] = ("b-rain-depth", (gs["prem"] - gs["pay"] + gs["hedge_pnl"]).groupby(gs["date"]).sum().reindex(days, fill_value=0.0).to_numpy())
            tags[f"{s}/residual"] = ("a-basis", grs["mo_settle"].groupby(grs["date"]).sum().reindex(days, fill_value=0.0).to_numpy())
        obs[str(y)] = dict(station_days=int(len(g)), station_days_by_city={s: int((g.station == s).sum()) for s in R.STATIONS5},
                           residual_markets=int(len(gr)), premium=float(g["prem"].sum()), payouts=float(g["pay"].sum()),
                           residual_pnl=float(gr["mo_settle"].sum()), hedge_pnl=float(g["hedge_pnl"].sum()), net=float(net.sum()),
                           treasury=float(tr_.sum()), senior_coupon=float(se_.sum()), junior_pnl=float(pool.sum()),
                           junior_after_waterfall=dj, senior_after_waterfall=ds, junior_wiped=wiped, max_drawdown=max_dd(pool),
                           capital_need=need(pool), worst30=ww, worst30_start=str(days[wi].date()),
                           comps_season={k: float(v[1].sum()) for k, v in tags.items()},
                           comps_tag={k: v[0] for k, v in tags.items()},
                           comps_worst30={k: float(v[1][wi:wi + 30].sum()) for k, v in tags.items()},
                           daily_pool=pool)
    out["observed"] = obs
    return out


# ----------------------------------------------------------------------------- tagging + distributions
def tag(comps: dict, tags: dict) -> dict:
    losing = {k: -v for k, v in comps.items() if v < 0}
    tot = sum(losing.values())
    if tot <= 0:
        return dict(tag="none", share_a=0.0)
    a = sum(v for k, v in losing.items() if tags[k].startswith("a"))
    late = sum(v for k, v in losing.items() if tags[k] == "b-late")
    sub = "b-late" if late > (tot - a) / 2 else ("b-rain-depth" if any(tags[k] == "b-rain-depth" for k in losing) and
                                                    sum(v for k, v in losing.items() if tags[k] == "b-rain-depth") >= sum(v for k, v in losing.items() if tags[k] == "b-depth") else "b-depth")
    top = sorted(losing.items(), key=lambda kv: -kv[1])[:3]
    return dict(tag="a" if a >= 0.5 * tot else sub, share_a=a / tot, share_b=1 - a / tot,
                top_losers=[(k, -v, tags[k]) for k, v in top])


def flags(book: str, rows: dict, J0: float, kind: str) -> list:
    out = []
    thr = -0.5 * J0
    for y, r in rows.items():
        pool_season = r["net"]
        if pool_season <= thr:
            out.append(dict(book=book, kind=kind, period=f"{y} season", loss=-pool_season, **tag(r["comps_season"], r["comps_tag"])))
        if r["worst30"] <= thr:
            out.append(dict(book=book, kind=kind, period=f"{y} 30d from {r['worst30_start']}", loss=-r["worst30"],
                            **tag(r["comps_worst30"], r["comps_tag"])))
    return out


def dist(pool: np.ndarray) -> dict:
    hist_season = pool.sum(axis=1)
    hist_30 = rolling(pool)
    b7 = boot_seasons(pool, 7)
    b30 = boot_seasons(pool, 30, SEED + 1)
    n_hist, n7, n30 = needs_of(pool), needs_of(b7), needs_of(b30)

    def q(x, p):
        return float(np.percentile(x, p))
    capn = {}
    for lab, p in (("1in20", 95), ("1in50", 98)):
        v = dict(hist=q(n_hist, p), boot7=q(n7, p), boot30=q(n30, p))
        v["primary"] = max(v.values())
        capn[lab] = v
    capn["worst_hist"] = float(n_hist.max())
    return dict(season=dict(hist=pct(hist_season), boot7=pct(b7.sum(axis=1)), boot30=pct(b30.sum(axis=1))),
                d30=dict(hist=pct(hist_30), boot7=pct(rolling(b7))),
                capital_need=capn, n_seasons=int(pool.shape[0]),
                share_seasons_need_gt=dict())


def main() -> None:
    t0 = time.time()
    H = heat()
    print("heat done", round(time.time() - t0, 1), "C30 check", round(H["C30_check"]), "2009", round(H["weather_2009"]), flush=True)
    Rn = rain()
    print("rain done", round(time.time() - t0, 1), "J0", round(Rn["J0"]), flush=True)

    # combined modelled seasons on common years (heat 26 seasons; rain May-Sep same years)
    hy = H["years"]
    ry = Rn["years"]
    ri = [ry.index(y) for y in hy]
    comb_pool = H["model"]["pool"] + Rn["model_MaySep"]["pool"][ri]
    J0c, S0c = H["J0"] + Rn["J0"], H["S0"] + Rn["S0"]
    comb_rows = {}
    for i, y in enumerate(hy):
        h, r = H["model"]["rows"][str(y)], Rn["model_MaySep"]["rows"][str(y)]
        ww, wi = worst_window(comb_pool[i])
        td = {f"heat:{k}": (t, a[i]) for k, (t, a) in H["model"]["tagd"].items()} | \
             {f"rain:{k}": (t, a[ri[i]]) for k, (t, a) in Rn["model_MaySep"]["tagd"].items()}
        cs = {k: float(a.sum()) for k, (t, a) in td.items()}
        ct = {k: t for k, (t, a) in td.items()}
        c30 = {k: float(a[wi:wi + 30].sum()) for k, (t, a) in td.items()}
        row = {k: h[k] + r[k] for k in ("premium", "payouts", "residual_pnl", "hedge_pnl", "net", "treasury", "senior_coupon", "junior_pnl")}
        row.update(max_drawdown=max_dd(comb_pool[i]), capital_need=need(comb_pool[i]), worst30=ww, worst30_start=SEASON[wi],
                   comps_season=cs, comps_tag=ct, comps_worst30=c30)
        comb_rows[str(y)] = row
    obs_comb = {}
    for y in ("2025", "2026"):
        h, r = H["observed"][y], Rn["observed"][y]
        obs_comb[y] = {k: h[k] + r[k] for k in ("premium", "payouts", "residual_pnl", "hedge_pnl", "net", "treasury", "senior_coupon", "junior_pnl")}

    D = dict(heat=dist(H["model"]["pool"]), heat_clim=dist(H["model_clim"]["pool"]), rain_MaySep=dist(Rn["model_MaySep"]["pool"]),
             rain_year=dist(Rn["model_year"]["pool"]), combined=dist(comb_pool), heat_full_hedge_whatif=dist(H["pool_full_hedge_whatif"]))
    FL = (flags("heat", H["observed"], H["J0"], "observed") + flags("heat", H["model"]["rows"], H["J0"], "modelled")
          + flags("heat clim-priced", H["model_clim"]["rows"], H["J0"], "modelled")
          + flags("rain", {k: v for k, v in Rn["observed"].items()}, Rn["J0"], "observed")
          + flags("rain", Rn["model_MaySep"]["rows"], Rn["J0"], "modelled")
          + flags("combined", comb_rows, J0c, "modelled"))
    obs_need_heat = max(v["capital_need"] for v in H["observed"].values())
    obs_need_rain = max(v["capital_need"] for v in Rn["observed"].values())
    out = dict(prereg="PREREG.md (frozen 2026-10-29T21:06:29Z)", written_utc=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
               seed=SEED, heat=dict(J0=H["J0"], S0=H["S0"], C30=H["C30"], C30_check=H["C30_check"], weather_2009=H["weather_2009"],
                                    det_per_season=H["det_per_season"], hedge_unit_cost=H["hedge_unit_cost"], years=hy,
                                    observed=H["observed"], model=H["model"]["rows"], model_clim=H["model_clim"]["rows"]),
               rain=dict(J0=Rn["J0"], S0=Rn["S0"], C30=Rn["C30"], C30_station_long=Rn["C30_station_long"],
                         observed={k: {kk: vv for kk, vv in v.items() if kk != "daily_pool"} for k, v in Rn["observed"].items()},
                         model_MaySep=Rn["model_MaySep"]["rows"], model_year=Rn["model_year"]["rows"]),
               combined=dict(J0=J0c, S0=S0c, model=comb_rows, observed=obs_comb),
               dist=D, flags=FL, observed_need=dict(heat=obs_need_heat, rain=obs_need_rain), runtime_s=round(time.time() - t0, 1))
    (HERE / "tails.json").write_text(json.dumps(out, indent=1, default=lambda o: o.tolist() if hasattr(o, "tolist") else str(o)))
    print("written", out["runtime_s"], flush=True)


if __name__ == "__main__":
    main()
