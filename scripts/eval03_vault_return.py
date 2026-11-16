"""EVAL-03 addendum 2: no hedge vs station contract vs a vault-priced grid contract (10 / 20 / 30 % a year).

Rules frozen in reports/eval-03/ADDENDUM-VAULT-RETURN.md (sha256 checked below) before this ran.

  python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_vault_return.py   # local caches only
  .venv/bin/python scripts/eval03_vault_return.py --tables    # print markdown tables from vault_return.json (no data)

Arms per pair, on identical test units where E, H_S and the grid payout are all present:
  A no hedge (X = 0); B station contract X = H_S, premium mean_train(H_S) x (1 + Kalshi load);
  C grid contract X = H(G[c(b)]) (G = PRISM main, nClimGrid second), premium a x (1 + m) with a = mean_train(X),
  m = k (cap - a) / (a (1 + k)), k = T L / (365 u).
Order (fail closed): reproduce check (pi = 0, X = H_S + G1-P residual -> eval-03 pooled dHE to 3 dp) for both
hazards first; stop if it fails. Then the train-mask and money-identity asserts run inside the result code.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

OUT = ROOT / "reports" / "eval-03"
ADDENDUM = OUT / "ADDENDUM-VAULT-RETURN.md"
ADDENDUM_SHA = "180018e95219ba25429215e2695bd1ccbacf36251f502d849c02573f1a047f3d"
JSON_OUT = OUT / "vault_return.json"

TARGETS = (0.10, 0.20, 0.30)
USES = (0.25, 0.50, 1.00)
U_MAIN = 0.50
FIXED_M = (0.0, 0.10, 0.25, 0.50)
HEAT_LOADS = {"main": 0.246, "with_fees": 0.297}
RAIN_LOAD_SOURCE = {"file": "reports/EVALUATION.md", "line": 511,
                    "text": "| Daily rain binary, 24 h (per $1 payout) |  | 18.1 % |  |  | 20.3 % |",
                    "results_path": "reports/eval-01/results.json :: rain_daily.horizons.24.cost_per_dollar_payout{_ex_fee,}"}
RAIN_LOADS = {"main": 0.181, "second_0.246": 0.246, "with_fees": 0.203}
LOCK = {"day": 14, "week": 21}         # L, days collateral is locked per contract (addendum, seat's assumption)
DAYS_PER = {"day": 1, "week": 7}
PERIODS_PER_YEAR = {"day": 365.0, "week": 365.0 / 7.0}
TAIL = 0.10
H2_GAIN = 0.10
RESID = "G1-P"


# --------------------------------------------------------------------------------------------- weighted stats
def he_w(E, X, wm):
    """HE = 1 - var(E - X)/var(E) under unit weights wm [R, U] (row 0 = all ones = point estimate)."""
    n = wm.sum(1)
    with np.errstate(invalid="ignore", divide="ignore"):
        mE = wm @ E / n
        vE = wm @ (E * E) / n - mE ** 2
        d = E - X
        md = wm @ d / n
        vd = wm @ (d * d) / n - md ** 2
        return np.where((n >= 3) & (vE > 1e-12), 1 - vd / vE, np.nan)


def wmean(v, wm):
    n = wm.sum(1)
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.where(n > 0, wm @ v / n, np.nan)


def tail_mean_w(v, mk, wm, q=TAIL):
    """Mean of the worst q share of periods (largest v), fractional at the boundary unit, under weights wm.
    Units outside mk carry weight 0 and are sorted last."""
    order = np.argsort(-np.where(mk, v, -np.inf), kind="stable")
    vs, ws = np.where(mk, v, 0.0)[order], wm[:, order]
    k = q * ws.sum(1, keepdims=True)
    cw = np.cumsum(ws, axis=1)
    take = np.clip(k - (cw - ws), 0.0, ws)
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.where(k[:, 0] > 0, (take @ vs) / k[:, 0], np.nan)


def tail_mean_ceil(v, q=TAIL):
    """Point-only variant: mean of the ceil(q n) largest values (robustness check on the tail definition)."""
    k = max(1, math.ceil(q * len(v)))
    return float(np.sort(v)[::-1][:k].mean()) if len(v) else float("nan")


def med(x):
    x = np.asarray([v for v in x if v is not None and np.isfinite(v)], float)
    return float(np.median(x)) if len(x) else float("nan")


def pooled(per_pair_rows, ci):
    """per_pair_rows: list of arrays [1 + draws]; point = median of row 0, CI = percentiles of per-draw medians."""
    A = np.stack(per_pair_rows, axis=1)  # [1+B, P]
    with np.errstate(all="ignore"):
        boot = np.nanmedian(A[1:], axis=1)
    return {"median": med(A[0]), "ci": ci(boot)}


# --------------------------------------------------------------------------------------------- pricing
def train_mean(X, tr, te, index, unit):
    """Train-window mean of X where present. Asserts nothing from the test window can enter it."""
    assert not (tr & te).any(), "train and test masks overlap"
    first_test_day = (index[te] - pd.Timedelta(days=DAYS_PER[unit] - 1)).min()
    assert index[tr].max() < first_test_day, "a train unit ends on or after the first test day"
    x = X[tr]
    x = x[~np.isnan(x)]
    return (float(x.mean()) if len(x) else float("nan")), int(len(x))


def target_markup(a, T, u, cap, L):
    if not (a > 0):
        return float("nan")
    k = T * L / (365.0 * u)
    return k * (cap - a) / (a * (1 + k))


# --------------------------------------------------------------------------------------------- phase 1
def load_pairs():
    """Build data once per hazard, run the reproduce check, keep only the per-pair arrays this test needs."""
    from wi.eval03 import designs as D
    from wi.eval03 import metrics as M
    from wi.eval03 import run as R
    from wi.eval03 import sources as S
    from wi.eval03.designs import Opts, Units, unit_windows

    cfg = R.default_config()
    _dq, choice = S.data_quality()
    days = pd.date_range("2023-12-20", "2026-08-31")
    data, _cells = S.build_data(days, choice)
    stored = json.loads((OUT / "results.json").read_text())
    reproduce, haz = {}, {}
    for variable, unit in R.VARS:
        hz = "heat" if variable == "temperature" else "weekly_rain"
        U = Units(data, variable, unit)
        tr, te = unit_windows(U.index, unit, cfg)
        plist = R.pairs_of(cfg, variable)
        res = R.run_variable(cfg, data, U, variable, Opts(), te, plist, keep_arrays=True)
        block = cfg.block_days if unit == "day" else cfg.block_weeks
        idx = np.where(te)[0]
        W = M.circular_block_counts(len(idx), cfg.draws, block, cfg.seed)
        Wf = np.vstack([np.ones((1, len(idx))), W])
        keys = sorted(k for k in res["cols"] if k[2] == RESID)
        dist = {(r["market"], r["point"]): r["dist_km"] for r in res["rows"] if r["design"] == RESID}
        # ---- reproduce check: pi = 0, X = H_S + residual vs X = H_S, through he_w (the path every HE below uses)
        dh = []
        for (m_, b, _d) in keys:
            E, HS, r = res["arrs"][(m_, b, RESID)]
            mk = (te & ~(np.isnan(E) | np.isnan(HS) | np.isnan(r)))[idx]
            e, h, rr = (np.nan_to_num(a[idx]) for a in (E, HS, r))
            wm = Wf * mk
            dh.append(he_w(e, h + rr, wm) - he_w(e, h, wm))
        p = pooled(dh, M.pct_ci)
        ref = stored["bakeoff"][variable][RESID]
        rep = {"dhe": p["median"], "dhe_ci": p["ci"], "n_pairs": len(keys), "stored_dhe": ref["pooled_median_dhe"],
               "stored_dhe_ci": ref["dhe_ci"], "stored_n_pairs": ref["n_pairs"]}
        rep["match_3dp"] = bool(round(rep["dhe"], 3) == round(ref["pooled_median_dhe"], 3)
                                and all(round(a, 3) == round(b, 3) for a, b in zip(p["ci"], ref["dhe_ci"]))
                                and rep["n_pairs"] == ref["n_pairs"])
        reproduce[hz] = rep
        print(f"[repro] {hz}: dHE {rep['dhe']:+.6f} [{p['ci'][0]:.6f}, {p['ci'][1]:.6f}] vs stored "
              f"{ref['pooled_median_dhe']:+.6f} {ref['dhe_ci']} pairs {len(keys)}/{ref['n_pairs']} match={rep['match_3dp']}",
              flush=True)
        # ---- per-pair arrays for the arms
        pairs = {}
        for (m_, b, _d) in keys:
            f = D.payout_fn(cfg, U, m_, Opts(), data)
            E, HS, _r = res["arrs"][(m_, b, RESID)]
            XP = f(D._col(U.p, b))
            XN = f(D._col(U.n, b))
            rstar = res["arrs"][(m_, b, "G1-P*")][2]
            ok = ~(np.isnan(XP) | np.isnan(rstar) | np.isnan(HS))
            assert np.allclose(XP[ok], (HS + rstar)[ok], atol=1e-9), f"grid payout != D0 + G1-P* at {m_}:{b}"
            pairs[f"{m_}:{b}"] = {"E": E, "HS": HS, "prism": XP, "nclimgrid": XN, "dist_km": dist[(m_, b)]}
        haz[hz] = {"variable": variable, "unit": unit, "index": U.index, "tr": tr, "te": te, "idx": idx, "Wf": Wf,
                   "pairs": pairs, "cap": cfg.cap_temp if unit == "day" else cfg.cap_rain, "block": block}
        del res
    meta = {"train": list(cfg.train), "test": list(cfg.test), "draws": cfg.draws, "seed": cfg.seed,
            "block_days": cfg.block_days, "block_weeks": cfg.block_weeks}
    return reproduce, haz, meta, M.pct_ci


# --------------------------------------------------------------------------------------------- phase 2
def arm_tables(H, source, loads, ci):
    unit, cap, idx, Wf, index = H["unit"], H["cap"], H["idx"], H["Wf"], H["index"]
    L, dpp, ppy = LOCK[unit], DAYS_PER[unit], PERIODS_PER_YEAR[unit]
    dates = index[idx]
    quarter = pd.PeriodIndex(dates, freq="Q").astype(str).to_numpy()
    per, flags = {}, {"no_price_a_le_0": [], "dropped_no_units": []}
    for key, P in H["pairs"].items():
        E, HS, X = P["E"], P["HS"], P[source]
        mk = (H["te"] & ~(np.isnan(E) | np.isnan(HS) | np.isnan(X)))[idx]
        e, h, x = (np.nan_to_num(a[idx]) for a in (E, HS, X))
        wm = Wf * mk
        if mk.sum() < 3 or np.var(e[mk]) <= 0:
            flags["dropped_no_units"].append(key)
            continue
        aB, nB = train_mean(HS, H["tr"], H["te"], index, unit)
        aC, nC = train_mean(X, H["tr"], H["te"], index, unit)
        if not (aC > 0):
            flags["no_price_a_le_0"].append(key)
        per[key] = {"dist_km": P["dist_km"], "n_test": int(mk.sum()), "n_train_B": nB, "n_train_C": nC, "aB": aB, "aC": aC,
                    "heB": he_w(e, h, wm), "heC": he_w(e, x, wm), "mE": wmean(e, wm), "mXB": wmean(h, wm), "mXC": wmean(x, wm),
                    "tA": tail_mean_w(e, mk, wm), "tB0": tail_mean_w(e - h, mk, wm),
                    "tC0": tail_mean_w(e - x, mk, wm),
                    "ceil": {"tA": tail_mean_ceil(e[mk]), "tB0": tail_mean_ceil((e - h)[mk]), "tC0": tail_mean_ceil((e - x)[mk])},
                    "_e": e, "_x": x, "_mk": mk}
    keys = sorted(per)
    priced = [k for k in keys if per[k]["aC"] > 0]
    G = lambda name, ks=keys: pooled([per[k][name] for k in ks], ci)  # noqa: E731

    def stat(rows):
        return pooled(rows, ci)

    out = {"n_pairs": len(keys), "n_priced": len(priced), "flags": flags, "lock_days": L, "cap": cap,
           "periods_per_year": ppy}
    he = {"B": G("heB"), "C": G("heC"), "C_minus_B": stat([per[k]["heC"] - per[k]["heB"] for k in keys]),
          "share_C_better": float(np.mean([per[k]["heC"][0] > per[k]["heB"][0] for k in keys]))}
    out["he"] = he
    # ---- premiums
    piB = {ln: {k: per[k]["aB"] * (1 + ld) for k in keys} for ln, ld in loads.items()}
    cfgs = {}
    for T in TARGETS:
        for u in USES:
            m = {k: target_markup(per[k]["aC"], T, u, cap, L) for k in priced}
            cfgs[f"T={T:.2f},u={u:.2f}"] = {"T": T, "u": u, "m": m}
    for mf in FIXED_M:
        cfgs[f"m={mf:.2f}"] = {"T": None, "u": None, "m": {k: mf for k in priced}}
    # ---- arm A and B rows
    armA = {"cost": 0.0, "bad_period_loss": G("tA"), "bad_period_loss_ceil_point": med([per[k]["ceil"]["tA"] for k in keys])}
    armB = {}
    for ln in loads:
        pb = piB[ln]
        armB[ln] = {"load": loads[ln],
                    "premium_median": med([pb[k] for k in keys]),
                    "cost": stat([pb[k] - per[k]["mXB"] for k in keys]),
                    "cost_share_of_mean_E": stat([(pb[k] - per[k]["mXB"]) / per[k]["mE"] for k in keys]),
                    "bad_period_loss": stat([per[k]["tB0"] + pb[k] for k in keys]),
                    "A_minus_B": stat([per[k]["tA"] - per[k]["tB0"] - pb[k] for k in keys]),
                    "bad_period_loss_ceil_point": med([per[k]["ceil"]["tB0"] + pb[k] for k in keys])}
    out["A"], out["B"] = armA, armB
    # ---- arm C per premium config
    coll_days = L / dpp
    Cout = {}
    for name, c in cfgs.items():
        piC = {k: per[k]["aC"] * (1 + c["m"][k]) for k in priced}
        # money identity: buyer's net gain from the contract + vault profit = 0, every pair and period
        for k in priced:
            e, x, mk = per[k]["_e"], per[k]["_x"], per[k]["_mk"]
            net_loss = e - x + piC[k]
            buyer_gain = (e - net_loss)[mk]
            vault_profit = (piC[k] - x)[mk]
            assert np.max(np.abs(buyer_gain + vault_profit)) < 1e-9, f"money identity broken at {k} {name}"
        row = {"T": c["T"], "u": c["u"],
               "markup": {"median": med(list(c["m"].values())), "min": float(np.min(list(c["m"].values()))),
                          "max": float(np.max(list(c["m"].values())))},
               "premium_median": med(list(piC.values())),
               "cost": stat([piC[k] - per[k]["mXC"] for k in priced]),
               "cost_share_of_mean_E": stat([(piC[k] - per[k]["mXC"]) / per[k]["mE"] for k in priced]),
               "bad_period_loss": stat([per[k]["tC0"] + piC[k] for k in priced]),
               "A_minus_C": stat([per[k]["tA"] - per[k]["tC0"] - piC[k] for k in priced]),
               "share_C_better_than_A": float(np.mean([per[k]["tA"][0] - per[k]["tC0"][0] - piC[k] > 0 for k in priced])),
               "bad_period_loss_ceil_point": med([per[k]["ceil"]["tC0"] + piC[k] for k in priced]),
               "A_minus_C_ceil_point": med([per[k]["ceil"]["tA"] - per[k]["ceil"]["tC0"] - piC[k] for k in priced]),
               "B_minus_C": {}, "share_C_better_than_B": {}, "B_minus_C_ceil_point": {}}
        for ln in loads:
            pb = piB[ln]
            row["B_minus_C"][ln] = stat([per[k]["tB0"] + pb[k] - per[k]["tC0"] - piC[k] for k in priced])
            row["share_C_better_than_B"][ln] = float(np.mean([per[k]["tB0"][0] + pb[k] - per[k]["tC0"][0] - piC[k] > 0
                                                              for k in priced]))
            row["B_minus_C_ceil_point"][ln] = med([per[k]["ceil"]["tB0"] + pb[k] - per[k]["ceil"]["tC0"] - piC[k]
                                                   for k in priced])
        # ---- vault book (one unit at every priced pair)
        coll = sum((cap - piC[k]) * coll_days for k in priced)
        prof = np.sum([piC[k] - per[k]["mXC"] for k in priced], axis=0)  # [1+B] mean per-period book profit
        exp_prof = sum(per[k]["aC"] * c["m"][k] for k in priced)
        qs = {}
        for k in priced:
            mk = per[k]["_mk"]
            for q, v in zip(quarter[mk], (piC[k] - per[k]["_x"])[mk]):
                qs[q] = qs.get(q, 0.0) + float(v)
        q_share = {q: v / coll for q, v in sorted(qs.items())}
        worst_q = min(q_share, key=q_share.get)
        book = {"posted_collateral": coll, "mean_period_profit": float(prof[0]), "quarter_profit_share": q_share,
                "worst_quarter": worst_q, "worst_quarter_share": q_share[worst_q]}
        for u in (USES if c["u"] is None else (c["u"],)):
            rr = u * prof * ppy / coll
            book[f"u={u:.2f}"] = {"priced_for": u * exp_prof * ppy / coll, "realised": float(rr[0]), "ci": ci(rr[1:])}
        row["book"] = book
        row["pairs"] = {k: {"m": c["m"][k], "premium": piC[k]} for k in priced}
        Cout[name] = row
    out["C"] = Cout
    # ---- descriptive: HE(C) - HE(B) by distance (no pass mark)
    dm = float(np.median([per[k]["dist_km"] for k in keys]))
    near = [k for k in keys if per[k]["dist_km"] < dm]
    far = [k for k in keys if per[k]["dist_km"] >= dm]
    out["distance"] = {"median_km": dm,
                       "near": {"n": len(near), **stat([per[k]["heC"] - per[k]["heB"] for k in near])},
                       "far": {"n": len(far), **stat([per[k]["heC"] - per[k]["heB"] for k in far])}}
    # ---- per-pair rows (point values)
    out["pairs"] = {k: {"dist_km": per[k]["dist_km"], "n_test": per[k]["n_test"], "n_train_B": per[k]["n_train_B"],
                        "n_train_C": per[k]["n_train_C"], "a_B": per[k]["aB"], "a_C": per[k]["aC"],
                        "he_B": float(per[k]["heB"][0]), "he_C": float(per[k]["heC"][0]),
                        "mean_E": float(per[k]["mE"][0]), "mean_X_B": float(per[k]["mXB"][0]),
                        "mean_X_C": float(per[k]["mXC"][0]), "bad_period_loss_A": float(per[k]["tA"][0]),
                        "bad_period_E_minus_XB": float(per[k]["tB0"][0]), "bad_period_E_minus_XC": float(per[k]["tC0"][0]),
                        "premium_B": {ln: piB[ln][k] for ln in loads},
                        "premium_C": {n_: Cout[n_]["pairs"].get(k, {}).get("premium") for n_ in Cout}}
                    for k in keys}
    for n_ in Cout:
        del Cout[n_]["pairs"]
    return out


def verdicts(src_out, hz):
    v = {}
    he = src_out["he"]["C_minus_B"]
    for T in TARGETS:
        c = src_out["C"][f"T={T:.2f},u={U_MAIN:.2f}"]
        ac, bc = c["A_minus_C"], c["B_minus_C"]["main"]
        h1 = bool(ac["median"] > 0 and ac["ci"][0] > 0)
        h2 = bool(he["median"] >= H2_GAIN and he["ci"][0] > 0 and bc["median"] > 0 and bc["ci"][0] > 0)
        h3 = bool(c["book"][f"u={U_MAIN:.2f}"]["realised"] >= T)
        # same verdict with the ceil(10 % n) tail definition (robustness, point only + same CI)
        h1c = bool(c["A_minus_C_ceil_point"] > 0 and ac["ci"][0] > 0)
        h2c = bool(he["median"] >= H2_GAIN and he["ci"][0] > 0 and c["B_minus_C_ceil_point"]["main"] > 0 and bc["ci"][0] > 0)
        v[f"T={T:.2f}"] = {"H1": h1, "H2": h2, "H3": h3, "both_sides": h1 and h2 and h3,
                           "H1_ceil_tail": h1c, "H2_ceil_tail": h2c}
    return v


def clean(o):
    if isinstance(o, dict):
        return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, np.ndarray):
        return clean(o.tolist())
    if isinstance(o, (float, np.floating)):
        return None if not np.isfinite(o) else round(float(o), 6)
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.bool_):
        return bool(o)
    return o


def main() -> None:
    t0 = dt.datetime.now(dt.UTC)
    sha = hashlib.sha256(ADDENDUM.read_bytes()).hexdigest()
    if sha != ADDENDUM_SHA:
        sys.exit(f"STOP: addendum sha256 {sha} != frozen {ADDENDUM_SHA}")
    reproduce, haz, meta, ci = load_pairs()
    out = {"meta": {"addendum": str(ADDENDUM.relative_to(ROOT)), "addendum_sha256": sha, **meta,
                    "targets": TARGETS, "uses": USES, "u_main": U_MAIN, "fixed_markups": FIXED_M, "tail": TAIL,
                    "lock_days": LOCK, "periods_per_year": PERIODS_PER_YEAR, "heat_loads": HEAT_LOADS,
                    "rain_loads": RAIN_LOADS, "rain_load_source": RAIN_LOAD_SOURCE, "label": "measured, backtest"},
           "reproduce": reproduce}
    if not all(r["match_3dp"] for r in reproduce.values()):
        JSON_OUT.write_text(json.dumps(clean(out), indent=1) + "\n")
        sys.exit("STOP: reproduce check failed; no result computed")
    out["hazards"], out["verdict"] = {}, {}
    for hz, H in haz.items():
        loads = HEAT_LOADS if H["unit"] == "day" else RAIN_LOADS
        o = {"variable": H["variable"], "unit": H["unit"], "kalshi_loads": loads, "test_units": int(H["te"].sum()),
             "train_units": int(H["tr"].sum()), "sources": {}}
        for src in ("prism", "nclimgrid"):
            o["sources"][src] = arm_tables(H, src, loads, ci)
            o["sources"][src]["verdict"] = verdicts(o["sources"][src], hz)
            print(f"{hz} {src}: pairs {o['sources'][src]['n_pairs']} verdict {o['sources'][src]['verdict']}", flush=True)
        out["hazards"][hz] = o
        out["verdict"][hz] = o["sources"]["prism"]["verdict"]
    out["meta"]["started_utc"] = t0.strftime("%Y-%m-%dT%H:%M:%SZ")
    out["meta"]["written_utc"] = dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    out["meta"]["command"] = "python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_vault_return.py"
    JSON_OUT.write_text(json.dumps(clean(out), indent=1, allow_nan=False) + "\n")
    print("wrote", JSON_OUT)


# --------------------------------------------------------------------------------------------- tables
def tables() -> None:
    d = json.loads(JSON_OUT.read_text())
    g = lambda x, n=3: "n/a" if x is None else f"{x:.{n}f}"  # noqa: E731
    gi = lambda s, n=3: f"{g(s['median'], n)} [{g(s['ci'][0], n)}, {g(s['ci'][1], n)}]"  # noqa: E731
    pc = lambda x: "n/a" if x is None else f"{100 * x:.1f} %"  # noqa: E731
    for hz, o in d["hazards"].items():
        for src, s in o["sources"].items():
            print(f"\n### {hz} / {src}: {s['n_pairs']} pairs, {s['n_priced']} priced, flags {s['flags']}\n")
            print("| row | T | u | markup median | min | max | premium (median) |\n|---|---|---|---|---|---|---|")
            for name, c in s["C"].items():
                print(f"| {name} | {c['T']} | {c['u']} | {pc(c['markup']['median'])} | {pc(c['markup']['min'])} | "
                      f"{pc(c['markup']['max'])} | {g(c['premium_median'])} |")
            he = s["he"]
            print(f"\nHE B {gi(he['B'])}; HE C {gi(he['C'])}; C-B {gi(he['C_minus_B'])}; share C better {g(he['share_C_better'])}")
            print(f"A bad-period loss {gi(s['A']['bad_period_loss'])} (ceil {g(s['A']['bad_period_loss_ceil_point'])})")
            for ln, b in s["B"].items():
                print(f"B[{ln} load {b['load']}] prem {g(b['premium_median'])} cost {gi(b['cost'])} share {gi(b['cost_share_of_mean_E'])} "
                      f"bpl {gi(b['bad_period_loss'])} A-B {gi(b['A_minus_B'])}")
            print("\n| C row | cost | cost / mean E | bad-period loss | A - C | share C>A | B - C (main) | share C>B | "
                  + " | ".join(f"B - C ({ln})" for ln in s["B"] if ln != "main") + " |")
            for name, c in s["C"].items():
                print(f"| {name} | {gi(c['cost'])} | {gi(c['cost_share_of_mean_E'])} | {gi(c['bad_period_loss'])} | "
                      f"{gi(c['A_minus_C'])} | {g(c['share_C_better_than_A'], 2)} | {gi(c['B_minus_C']['main'])} | "
                      f"{g(c['share_C_better_than_B']['main'], 2)} | "
                      + " | ".join(gi(c['B_minus_C'][ln]) for ln in s["B"] if ln != "main") + " |")
            print("\n| C row | u | priced-for | realised [CI] | worst quarter | worst quarter share | collateral |")
            for name, c in s["C"].items():
                bk = c["book"]
                for k, v in bk.items():
                    if k.startswith("u="):
                        print(f"| {name} | {k[2:]} | {pc(v['priced_for'])} | {pc(v['realised'])} [{pc(v['ci'][0])}, {pc(v['ci'][1])}] | "
                              f"{bk['worst_quarter']} | {pc(bk['worst_quarter_share'])} | {g(bk['posted_collateral'], 1)} |")
            print(f"\nquarters (T=0.10,u=0.50): {s['C']['T=0.10,u=0.50']['book']['quarter_profit_share']}")
            dd = s["distance"]
            print(f"distance median {dd['median_km']}: near n {dd['near']['n']} {gi(dd['near'])}; far n {dd['far']['n']} {gi(dd['far'])}")
            print(f"verdict {s['verdict']}")
    print("\nreproduce", json.dumps(d["reproduce"]))


if __name__ == "__main__":
    tables() if "--tables" in sys.argv else main()
