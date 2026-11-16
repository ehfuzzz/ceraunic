"""EVAL-03 markup addendum: after-cost hedge effectiveness with a modelled premium.

Rules frozen in reports/eval-03/ADDENDUM-MARKUP.md (sha256 in reports/eval-03/deviations.json) before this ran.

  .venv/bin/python scripts/eval03_markup.py      # reads local caches only, writes reports/eval-03/markup.json

Station leg = D0 (H_S), local residual = G1-P. Premium per period = train-window mean payout x (1 + m);
residual premium 0 where its train mean <= 0. After-cost HE = eval-01 HE_ladder, 1 - var(E - (X - prem - fee))/var(E),
fee = 0. Pooled = median over pairs; CI = eval-03 joint circular block bootstrap (same blocks, draws, seed).
Step 1 (before any after-cost number): with premium 0 the same path must reproduce eval-03's G1-P pooled dHE.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from wi.eval03 import metrics as M  # noqa: E402
from wi.eval03 import run as R  # noqa: E402
from wi.eval03 import sources as S  # noqa: E402
from wi.eval03.designs import Opts, Units, unit_windows  # noqa: E402

OUT = ROOT / "reports" / "eval-03"
MARKUPS = (0.0, 0.10, 0.25, 0.50)
RESID = "G1-P"
P1_GAIN = 0.10


def columns(E, X, prem, m):
    """[U, 3] sums for he_from_sums-style pooling: n, E, E^2 and the after-cost residual c = E - (X - prem)."""
    e = np.where(m, E, 0.0)
    c = np.where(m, E - (X - prem), 0.0)
    return np.stack([m.astype(float), e, e * e, c, c * c], axis=1)


def he_sums(T):
    n = T[..., 0]
    with np.errstate(invalid="ignore", divide="ignore"):
        vE = T[..., 2] / n - (T[..., 1] / n) ** 2
        vc = T[..., 4] / n - (T[..., 3] / n) ** 2
        ok = (n >= 3) & (vE > 1e-12)
        return np.where(ok, 1 - vc / vE, np.nan)


def he_ladder(E, X, prem, fee=0.0):
    """eval-01 HE_ladder for one group, verbatim: 1 - var(E - (X - prem - fee)) / var(E)."""
    v = np.var(E)
    return float("nan") if len(E) < 2 or v <= 0 else float(1.0 - np.var(E - (X - prem - fee)) / v)


def main() -> None:
    t0 = dt.datetime.now(dt.UTC)
    cfg = R.default_config()
    dq, choice = S.data_quality()
    days = pd.date_range("2023-12-20", "2026-08-31")
    data, _cells = S.build_data(days, choice)
    stored = json.loads((OUT / "results.json").read_text())
    out = {"meta": {"addendum": "reports/eval-03/ADDENDUM-MARKUP.md",
                    "addendum_sha256": hashlib.sha256((OUT / "ADDENDUM-MARKUP.md").read_bytes()).hexdigest(),
                    "station_leg": "D0", "residual_leg": RESID, "markups": list(MARKUPS), "fee": 0.0,
                    "train": list(cfg.train), "test": list(cfg.test), "draws": cfg.draws, "seed": cfg.seed,
                    "block_days": cfg.block_days, "block_weeks": cfg.block_weeks,
                    "formula": "HE_after = 1 - var(E - (X - prem - fee)) / var(E)  (eval-01 HE_ladder, src/wi/eval/hedge.py)",
                    "label": "measured, backtest"},
           "reproduce": {}, "hazards": {}}
    for variable, unit in R.VARS:
        hz = "heat" if variable == "temperature" else "weekly_rain"
        U = Units(data, variable, unit)
        tr, te = unit_windows(U.index, unit, cfg)
        plist = R.pairs_of(cfg, variable)
        res = R.run_variable(cfg, data, U, variable, Opts(), te, plist, keep_arrays=True)
        block = cfg.block_days if unit == "day" else cfg.block_weeks
        rows = res["rows"]
        # ---- step 1: before-cost reproduction on the eval-03 code path
        p = R.pooled(rows, variable, RESID, cfg.markets)
        bs = R.bootstrap(res, [RESID], te, cfg, block)
        ci = M.pct_ci(bs[RESID]["dhe"])
        ref = stored["bakeoff"][variable][RESID]
        rep = {"dhe": p["pooled_median_dhe"], "dhe_ci": ci, "n_pairs": p["n_pairs"],
               "stored_dhe": ref["pooled_median_dhe"], "stored_dhe_ci": ref["dhe_ci"], "stored_n_pairs": ref["n_pairs"]}
        rep["match_3dp"] = bool(round(rep["dhe"], 3) == round(ref["pooled_median_dhe"], 3)
                                and all(round(a, 3) == round(b, 3) for a, b in zip(ci, ref["dhe_ci"]))
                                and rep["n_pairs"] == ref["n_pairs"])
        out["reproduce"][hz] = rep
        print(f"[repro] {hz}: dHE {rep['dhe']:+.6f} {ci} vs stored {ref['pooled_median_dhe']:+.6f} {ref['dhe_ci']} "
              f"pairs {rep['n_pairs']}/{ref['n_pairs']} match={rep['match_3dp']}", flush=True)
        if not rep["match_3dp"]:
            (OUT / "markup.json").write_text(json.dumps(R.clean(out), indent=1) + "\n")
            sys.exit("STOP: before-cost numbers do not reproduce; no after-cost number computed")
        # ---- after cost
        keys = sorted(k for k in res["cols"] if k[2] == RESID)
        idx = np.where(te)[0]
        W = M.circular_block_counts(len(idx), cfg.draws, block, cfg.seed)
        flags = {"resid_train_mean_le_0": [], "no_train_station": [], "no_train_resid": []}
        legs = {}
        for (m_, b, _d) in keys:
            E, HS, r = res["arrs"][(m_, b, RESID)]
            mk = te & ~(np.isnan(E) | np.isnan(HS) | np.isnan(r))
            hs_tr, r_tr = HS[tr & ~np.isnan(HS)], r[tr & ~np.isnan(r)]
            mu_s = float(hs_tr.mean()) if len(hs_tr) else 0.0
            mu_r = float(r_tr.mean()) if len(r_tr) else 0.0
            if not len(hs_tr):
                flags["no_train_station"].append(f"{m_}:{b}")
            if not len(r_tr):
                flags["no_train_resid"].append(f"{m_}:{b}")
            elif mu_r <= 0:
                flags["resid_train_mean_le_0"].append(f"{m_}:{b} ({mu_r:+.4f})")
            legs[(m_, b)] = dict(E=E, HS=HS, r=r, mk=mk, mu_s=mu_s, mu_r=max(mu_r, 0.0), mu_r_raw=mu_r,
                                 n_tr_s=len(hs_tr), n_tr_r=len(r_tr))
        cells = {}
        for mup in [None, *MARKUPS]:  # None = before cost (premium 0) on this same after-cost path
            per = []
            Ca, Cb = [], []
            for key, L in legs.items():
                f = 0.0 if mup is None else 1.0 + mup
                ps, pr_ = L["mu_s"] * f, L["mu_r"] * f
                mk = L["mk"]
                e, h, rr = L["E"][mk], L["HS"][mk], L["r"][mk]
                ha = he_ladder(e, h, ps)
                hb = he_ladder(e, h + rr, ps + pr_)
                per.append({"pair": f"{key[0]}:{key[1]}", "he_a": ha, "he_b": hb, "gain": hb - ha,
                            "prem_station": ps, "prem_resid": pr_, "n_test": int(mk.sum()),
                            "net_cost_a": float(np.mean(ps - h)), "net_cost_b": float(np.mean(ps + pr_ - (h + rr)))})
                Ca.append(columns(L["E"], L["HS"], ps, mk)[idx])
                Cb.append(columns(L["E"], L["HS"] + np.nan_to_num(L["r"]), ps + pr_, mk)[idx])
            Ta = np.einsum("bu,upk->bpk", W, np.stack(Ca, axis=1))
            Tb = np.einsum("bu,upk->bpk", W, np.stack(Cb, axis=1))
            with np.errstate(all="ignore"):
                ga = he_sums(Ta)
                gb = he_sums(Tb)
                boot_gain = np.nanmedian(gb - ga, axis=1)
            gain = R.med([x["gain"] for x in per])
            gci = M.pct_ci(boot_gain)
            tot = [x["prem_station"] + x["prem_resid"] for x in per]
            cell = {"pooled_median_he_a": R.med([x["he_a"] for x in per]),
                    "pooled_median_he_b": R.med([x["he_b"] for x in per]),
                    "pooled_median_gain": gain, "gain_ci": gci,
                    "share_pairs_gain_pos": float(np.mean([x["gain"] > 0 for x in per])),
                    "n_pairs": len(per),
                    "pass": bool(gain >= P1_GAIN and np.isfinite(gci[0]) and gci[0] > 0),
                    "descriptive": {
                        "median_net_cost_per_period_a": R.med([x["net_cost_a"] for x in per]),
                        "median_net_cost_per_period_b": R.med([x["net_cost_b"] for x in per]),
                        "median_premium_station": R.med([x["prem_station"] for x in per]),
                        "median_premium_resid": R.med([x["prem_resid"] for x in per]),
                        "median_resid_share_of_premium": R.med([x["prem_resid"] / t for x, t in zip(per, tot) if t > 0])},
                    "max_abs_he_diff_vs_before_cost": None, "pairs": per}
            cells["before_cost" if mup is None else f"m={mup:.2f}"] = cell
        base = {x["pair"]: x for x in cells["before_cost"]["pairs"]}
        for k, c in cells.items():
            c["max_abs_he_diff_vs_before_cost"] = float(max(max(abs(x["he_a"] - base[x["pair"]]["he_a"]),
                                                                abs(x["he_b"] - base[x["pair"]]["he_b"])) for x in c["pairs"]))
        bc = cells["before_cost"]
        bc["matches_eval03_3dp"] = bool(round(bc["pooled_median_gain"], 3) == round(ref["pooled_median_dhe"], 3)
                                        and all(round(a, 3) == round(b, 3) for a, b in zip(bc["gain_ci"], ref["dhe_ci"])))
        out["hazards"][hz] = {"variable": variable, "unit": unit, "test_units": int(te.sum()), "train_units": int(tr.sum()),
                              "flags": flags, "train_units_per_pair": {f"{k[0]}:{k[1]}": [v["n_tr_s"], v["n_tr_r"]] for k, v in legs.items()},
                              "resid_train_mean_raw": {f"{k[0]}:{k[1]}": v["mu_r_raw"] for k, v in legs.items()},
                              "cells": cells}
        for k, c in cells.items():
            print(f"{hz:12s} {k:12s} a {c['pooled_median_he_a']:.3f} b {c['pooled_median_he_b']:.3f} "
                  f"gain {c['pooled_median_gain']:+.3f} [{c['gain_ci'][0]:.3f}, {c['gain_ci'][1]:.3f}] "
                  f"pos {c['share_pairs_gain_pos']:.3f} pass {c['pass']} maxdiff {c['max_abs_he_diff_vs_before_cost']:.1e} "
                  f"cost a {c['descriptive']['median_net_cost_per_period_a']:+.3f} b {c['descriptive']['median_net_cost_per_period_b']:+.3f}",
                  flush=True)
        print(f"{hz} flags: " + json.dumps({k: len(v) for k, v in flags.items()}), flush=True)
    out["meta"]["written_utc"] = dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    out["meta"]["started_utc"] = t0.strftime("%Y-%m-%dT%H:%M:%SZ")
    out["meta"]["command"] = "python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_markup.py"
    (OUT / "markup.json").write_text(json.dumps(R.clean(out), indent=1, allow_nan=False) + "\n")
    print("wrote", OUT / "markup.json")


if __name__ == "__main__":
    main()
