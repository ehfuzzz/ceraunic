#!/opt/anaconda3/bin/python3
"""A14 table and report writer. Reads only the scorer's and the checks' files. Run by the driver after the scorer, or with 'stopped' when the run stopped before any score.
Usage: a14_table.py [stopped "<reason>"] -> TABLES-A14.md, REPORT-A14.md, summary.json in the A14 results folder."""
import glob, json, os, re, sys
from a14_lib import *
NOT_TESTED = "the European model (ECMWF), member-level ensembles (any model), paid forecast services, and the 07Z and 19Z National Blend runs"
MAKERS = ["M3@0h", "M3e@0h"]; SENS = ["M3s6"]
def pct(x): return "n/a" if x is None or not np.isfinite(x) else f"{100 * x:.0f}%"
def nz(x): return None if x is None or (isinstance(x, float) and not np.isfinite(x)) else x
def one(R, **kw):
    m = np.ones(len(R), bool)
    for k, v in kw.items(): m &= (R[k] == v).values
    x = R[m]; return x.iloc[0] if len(x) == 1 else None
def lrs(r):
    if r is None or r.fires == 0 or not np.isfinite(r.get("lr", np.nan)): return "does not fire"
    return f"{pct(r.lr)} ({pct(r.lo)} to {pct(r.hi)})"
def fails(r): return r is not None and r.fires >= 100 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1
def lost_any(r): return r is not None and r.fires > 0 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1
def checks_lines():
    log = os.environ.get("A14_LOG", f"{HERE}/results/a14.log"); out = []
    if os.path.exists(log): out = [l.strip() for l in open(log) if any(k in l for k in ("-OK", "CHECK-FAIL", "SKIPPED", "PEAK-RSS", "a13_check pre"))]
    return out
def marks(R):
    base = dict(set="all", ti=0, side="yes"); cells = [(h, w) for h in HZ3 for w in WD]; out = {}
    for mk in MAKERS + SENS:
        fam = "M3e" if mk.startswith("M3e") else "M3"; per = {}
        for L in LEADS:
            bad = [f"{h} {w}d {by}" for h, w in cells for by in ("B3", "B4") if fails(one(R, lead=L, maker=mk, buyer=by, hazard=h, w=w, **base))]
            barely = [f"{h} {w}d {by}" for h, w in cells for by in ("B3", "B4") if (lambda r: r is not None and 0 < r.fires < 100)(one(R, lead=L, maker=mk, buyer=by, hazard=h, w=w, **base))]
            pooled_bad = [by for by in ("B3", "B4") if fails(one(R, lead=L, maker=mk, buyer=by, hazard="all", w=0, **base))]
            be = one(R, lead=L, maker=mk, buyer="BE", hazard="all", w=0, **base); lr = nz(float(be.lr)) if be is not None and be.fires else None; hi = nz(float(be.hi)) if be is not None and be.fires else None
            k1 = not bad; k2 = lr is not None and lr >= .85; k3 = hi is not None and hi < 1; failed = [k for k, ok in (("K1", k1), ("K2", k2), ("K3", k3)) if not ok]
            r = dict(K1=k1, K1_failed_cells=bad, K1_barely_fires=barely, K1_pooled_failing_buyers=pooled_bad, K2=k2, K2_BE_loss_ratio=lr, K3=k3, K3_BE_upper=hi, BE_lower=(nz(float(be.lo)) if be is not None and be.fires else None), works=k1 and k2 and k3, failed_marks=failed)
            if mk in MAKERS:
                stale = {0: []}; life = 0
                for s in S4[1:]: stale[s] = [f"{h} {w}d" for h, w in cells if lost_any(one(R, lead=L, maker=f"{fam}@{s}h", buyer="B2", hazard=h, w=w, **base))]
                for s in S4[1:]:
                    if stale[s]: break
                    life = s
                pooled = 0
                for s in S4[1:]:
                    if lost_any(one(R, lead=L, maker=f"{fam}@{s}h", buyer="B2", hazard="all", w=0, **base)): break
                    pooled = s
                r.update(K4_hours_every_cell=life, K4_hours_pooled=pooled, K4_cells_lost={str(k): v for k, v in stale.items()})
            per[L] = r
        out[mk] = per
    return out
def md(rows, heads):
    s = "| " + " | ".join(heads) + " |\n|" + "---|" * len(heads) + "\n"
    for r in rows: s += "| " + " | ".join(str(x) for x in r) + " |\n"
    return s
def written(reason=None):
    os.makedirs(A14_RES, exist_ok=True); chk = checks_lines(); ctl = json.load(open(f"{A14_RES}/control.json")) if os.path.exists(f"{A14_RES}/control.json") else None
    runs = int(open(f"{A14_RES}/SCORER-RUNS").read().strip()) if os.path.exists(f"{A14_RES}/SCORER-RUNS") else 0
    peaks = [int(m) for l in chk for m in re.findall(r"PEAK-RSS-MB (\d+)", l)]
    head = ["# REPORT A14: a quote priced from the newest National Blend run, against the best-informed buyer in this data (draft, written by a14_table.py)", "",
            "**Simulation only.** No real maker, buyer, fill or trade. Every number is simulated on past public weather data (20 US stations). Nothing here is a price that works.", "",
            f"**Not tested:** any buyer with forecasts not in this data: {NOT_TESTED}. A buyer with those could do better than B4.", ""]
    summ = dict(simulation_only=True, not_tested=NOT_TESTED, checks=chk, peak_rss_mb=(max(peaks) if peaks else None), scorer_runs_real=runs, control=ctl)
    if reason:
        summ.update(status="stopped before scoring", reason=reason)
        rep = head + ["## The answer first", "", f"**No answer yet. The run stopped before any score.** {reason}", "", "No loss ratio, no K1 to K4 verdict and no taker cost exists for A14. The scorer ran 0 times on real data.", "",
                      "## Checks that ran (outputs as logged)", ""] + [f"- `{l}`" for l in chk] + ["", "## Not done", "", "- Scoring, the tables of results, the trial count line and the PRICING-WALKFORWARD section wait for the seat's answer to A14b-PROPOSED.md.", "- Intervals, when they exist, rest on four label years (2023-2026, the last partial) and are weak."]
        tab = ["# A14 tables (simulated)", "", f"No scored table: the run stopped before scoring. {reason}", "", "## Check outputs", ""] + [f"- `{l}`" for l in chk]
        open(f"{A14_RES}/REPORT-A14.md", "w").write("\n".join(rep) + "\n"); open(f"{A14_RES}/TABLES-A14.md", "w").write("\n".join(tab) + "\n"); json.dump(summ, open(f"{A14_RES}/summary.json", "w"), indent=1, default=str); print("A14-TABLE-DONE stopped"); return
    S = json.load(open(f"{A14_RES}/score.json")); R = pd.DataFrame(S["rows"]); meta = S["meta"]; cst = pd.DataFrame(json.load(open(f"{A14_RES}/cost.json"))); K = marks(R)
    base = dict(set="all", ti=0, side="yes", hazard="all", w=0); pooled = {}
    for r in R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard == "all")].itertuples():
        pooled[f"{r.maker} {r.buyer} lead {r.lead}"] = dict(offered=int(r.offered), taken=int(r.fires), loss_ratio=nz(getattr(r, "lr", None)), lo=nz(getattr(r, "lo", None)), hi=nz(getattr(r, "hi", None)), lo2=nz(getattr(r, "lo2", None)), hi2=nz(getattr(r, "hi2", None)), word=(r.word if r.fires and isinstance(r.word, str) else "does not fire"), picked_off_pts=nz(getattr(r, "picked_off_pts", None)), cap_offered=int(r.cap_offered), cap_taken=int(r.cap_fires))
    works = {mk: [L for L in LEADS if K[mk][L]["works"]] for mk in MAKERS + SENS}; fl = {mk: {L: K[mk][L]["failed_marks"] for L in LEADS if not K[mk][L]["works"]} for mk in MAKERS + SENS}
    cost = {f"{r.maker} lead {r.lead}": dict(contracts=r.contracts, mean_ask=r.mean_ask, at_cap=r.at_cap, paid_back_per_dollar=r.paid_back_per_dollar, mean_ask_below_cap=r.mean_ask_below_cap) for r in cst.itertuples()}
    summ.update(status="scored", a14b_rows=meta.get("live_only"), meta=meta, pooled=pooled, K={mk: {str(L): v for L, v in K[mk].items()} for mk in K}, works_leads=works, fail_leads={mk: {str(L): v for L, v in d.items()} for mk, d in fl.items()}, cost=cost)
    json.dump(summ, open(f"{A14_RES}/summary.json", "w"), indent=1, default=float)
    # Tables
    T = ["# A14 tables (all numbers simulated)", "", f"Rows: part 2's NBE chance rows, labels {sorted({l for g in meta['groups'].values() for l in g['labels']})}. A14b rows only (sold before the NBE archive ends): {meta.get('live_only')}. Pooled rows (15% line): {meta['pooled_rows']:,}; left out as sold after the NBE archive end: {meta['pooled_left_out_after_nbe_end']:,}.", ""]
    for mk in MAKERS + SENS:
        T += [f"## Pass marks, {mk}{' (sensitivity: A13 6-hour rule, never a verdict)' if mk in SENS else ''} (simulated)", ""]
        rows = []
        for L in LEADS:
            k = K[mk][L]; rows.append([L, "holds" if k["K1"] else "FAILS", "; ".join(k["K1_failed_cells"]) or "-", "; ".join(k["K1_barely_fires"]) or "-", ", ".join(k["K1_pooled_failing_buyers"]) or "none", ("holds" if k["K2"] else "FAILS") + f" ({pct(k['K2_BE_loss_ratio'])})", ("holds" if k["K3"] else "FAILS") + f" (upper {pct(k['K3_BE_upper'])})", "yes" if k["works"] else "no: " + ", ".join(k["failed_marks"])] + ([f"{k['K4_hours_every_cell']} h", f"{k['K4_hours_pooled']} h"] if mk in MAKERS else []))
        T += [md(rows, ["lead", "K1", "K1 cells failed (100+ taken, lower bound > 100%)", "barely fires (1-99 taken)", "K1 pooled reading: buyers failing", "K2 (BE loss ratio >= 85%)", "K3 (BE upper < 100%)", "works for all three"] + (["K4 quote life, every cell", "K4 pooled"] if mk in MAKERS else [])), ""]
    T += ["## Money results, all stations, hazards and windows pooled, 15% line, YES side (simulated)", ""]
    rows = []
    for r in R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard == "all")].sort_values(["lead", "maker", "buyer"]).itertuples():
        rows.append([r.lead, r.maker, r.buyer, f"{r.offered:,}", f"{r.fires:,}", f"{100 * r.share:.0f}%", lrs(pd.Series(r._asdict())), r.word if r.fires and isinstance(r.word, str) else "does not fire", "" if not np.isfinite(getattr(r, "picked_off_pts", np.nan)) else f"{r.picked_off_pts:+.1f}", "" if not np.isfinite(getattr(r, "lo2", np.nan)) else f"{pct(r.lo2)} to {pct(r.hi2)}", r.cap_offered, r.cap_fires])
    T += [md(rows, ["lead", "maker", "buyer", "offered", "taken", "share", "loss ratio (95% year-block interval)", "word", "picked-off points", "second interval (stations and years)", "offered at the 0.99 cap (left out)", "taken at the cap (left out)"]), ""]
    T += ["## Cells by hazard and window, makers M3@0h and M3e@0h, buyers B3, B4, BE; and B2 against stale makers (15% line, YES, all stations, simulated)", ""]
    rows = []
    for r in R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard != "all")].sort_values(["lead", "maker", "buyer", "hazard", "w"]).itertuples():
        if r.buyer == "B0": continue
        rows.append([r.lead, r.maker, r.buyer, r.hazard, r.w, f"{r.fires:,}", lrs(pd.Series(r._asdict())), r.word if r.fires and isinstance(r.word, str) else "does not fire"])
    T += [md(rows, ["lead", "maker", "buyer", "hazard", "window", "taken", "loss ratio (interval)", "word"]), ""]
    T += ["## What the margin costs takers: mean YES ask per $1 of payout on the same contracts (15% line, simulated)", ""]
    rows = [[r.lead, r.maker, f"{r.contracts:,}", f"{r.mean_ask:.3f}", r.at_cap, f"{100 * r.paid_back_per_dollar:.0f}%"] for r in cst.itertuples()]
    T += [md(rows, ["lead", "maker", "contracts", "mean ask per $1", "asks at the 0.99 cap", "paid back per $1 if every contract were bought"]), ""]
    a13x = f"{HERE}/results/a13_part2/score_X.json"
    if os.path.exists(a13x) and "fake" not in A14_RES:
        X = pd.DataFrame(json.load(open(a13x))["rows"]); X = X[(X.set == "all") & (X.ti == 0) & (X.side == "yes") & (X.hazard == "all") & (X.buyer == "B3")]
        T += ["## For comparison, copied from A13 part 2 (block X, not scored again): M0 and M2 against B3 (simulated)", "", md([[r.lead, r.maker, f"{r.fires:,}", lrs(pd.Series(r._asdict())), r.word if r.fires and isinstance(r.word, str) else "does not fire"] for r in X.sort_values(["lead", "maker"]).itertuples()], ["lead", "maker", "taken by B3", "loss ratio (interval)", "word"]), ""]
    T += ["## Check outputs", ""] + [f"- `{l}`" for l in chk]
    if ctl: T += ["", "Shuffled control (B4's chance shuffled; mean picked-off points per cell):", "", md([[k, v["fires"], "" if v["mean"] is None else f"{v['mean']:+.2f}"] for k, v in ctl.items()], ["cell", "taken (last shuffle)", "mean points"])]
    open(f"{A14_RES}/TABLES-A14.md", "w").write("\n".join(T) + "\n")
    # Report
    def fl_txt(mk): return "; ".join(f"lead {L}: {', '.join(v)}" for L, v in fl[mk].items()) or "none"
    def k4_txt(mk): return ", ".join(f"lead {L}: {K[mk][L]['K4_hours_every_cell']} h" for L in LEADS)
    def cost_txt(L):
        c = cst[cst.lead.astype(str) == str(L)].set_index("maker"); return ", ".join(f"{mk} {c.loc[mk].mean_ask:.3f}" for mk in ("M0", "M2@0h", "M3@0h", "M3e@0h") if mk in c.index)
    rep = head + ["## The answer first", ""]
    for mk, nm in (("M3@0h", "M3 (fresh Blend quote)"), ("M3e@0h", "M3e (Blend quote with a disagreement margin)")):
        rep += [f"- **{nm}** works for all three marks (K1 not picked off, K2 taker gets 85 cents or more back, K3 maker keeps a margin) at leads: **{works[mk] or 'none'}** (simulated).", f"  - Fails at: {fl_txt(mk)}.", f"  - K4 quote life (every hazard and window must hold): {k4_txt(mk)}."]
    rep += ["", "## What the margin costs takers (simulated)", "", f"- Mean YES ask per $1 of payout, all leads, same contracts: {cost_txt('all')}.",
            "- Loss ratio for a taker who buys every contract (BE), pooled: " + ", ".join(f"lead {L}: M3 {pct(K['M3@0h'][L]['K2_BE_loss_ratio'])}, M3e {pct(K['M3e@0h'][L]['K2_BE_loss_ratio'])}" for L in LEADS) + ".", "",
            "## How sure", "", "- Intervals resample four label years (2023 to 2026, the last partial). They are weak. A mark that holds means \"can't tell or better\", not proof of a margin.", f"- Rows sold after the NBE archive ends (2026-05-05): {'left out (A14b)' if meta.get('live_only') else 'kept, as A14 is written'}; {meta['pooled_left_out_after_nbe_end']:,} pooled rows left out.", "",
            "## Checks that ran (outputs as logged)", ""] + [f"- `{l}`" for l in chk] + ["", f"Scorer runs on real data: {runs}. Peak memory of any step: {max(peaks) if peaks else 'n/a'} MB (limit 1,400).", "",
            "## Not done", "", "- The M3 6-hour-rule row is shown in the tables as sensitivity only.", "- NO-side rows and the 5% and 40% lines are in score.json, secondary, not read for any mark.", "- The PRICING-WALKFORWARD.md section is for the seat to write."]
    open(f"{A14_RES}/REPORT-A14.md", "w").write("\n".join(rep) + "\n"); print("A14-TABLE-DONE", flush=True)
if __name__ == "__main__":
    written(sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == "stopped" else None)
