#!/opt/anaconda3/bin/python3
"""A15 table and report writer. Reads only the scorer's and the checks' files (and A14's summary.json for the copied comparison rows).
Usage: a15_table.py [stopped "<reason>"] -> TABLES-A15.md, REPORT-A15.md, summary.json in the A15 results folder."""
import json, os, re, sys
from a15_lib import *
NOT_TESTED = "the European model (ECMWF), member-level ensembles (any model), paid forecast services, the 07Z and 19Z National Blend runs, and the 06Z and 18Z short-range (MAV) runs"
MAKERS = ["M4@0h", "M4h@0h"]; K1B = ["B3", "B5", "B6", "B7"]; CELLS = [(h, w) for h in HZ3 for w in WD]
def pct(x): return "n/a" if x is None or not np.isfinite(x) else f"{100 * x:.0f}%"
def nz(x):
    try: return None if x is None or not np.isfinite(float(x)) else float(x)
    except (TypeError, ValueError): return None
def one(R, **kw):
    m = np.ones(len(R), bool)
    for k, v in kw.items(): m &= (R[k] == v).values
    x = R[m]; return x.iloc[0] if len(x) == 1 else None
def lrs(r):
    if r is None or r.fires == 0 or not np.isfinite(r.get("lr", np.nan)): return "does not fire"
    return f"{pct(r.lr)} ({pct(r.lo)} to {pct(r.hi)})"
def fails(r): return r is not None and r.fires >= 100 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1
def lost_any(r): return r is not None and r.fires > 0 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1
def cell(r, **kw): return dict(**kw, taken=int(r.fires), loss_ratio=nz(r.get("lr")), lo=nz(r.get("lo")), hi=nz(r.get("hi")), picked_off_pts=nz(r.get("picked_off_pts")))
def checks_lines():
    log = os.environ.get("A15_LOG", f"{HERE}/results/a15.log"); out = []
    if os.path.exists(log): out = [l.strip() for l in open(log) if any(k in l for k in ("-OK", "CHECK-FAIL", "SKIPPED", "PEAK-RSS", "  join"))]
    return out
def marks(R):
    base = dict(set="all", ti=0, side="yes"); out = {}
    for mk in MAKERS:
        fam = mk.split("@")[0]; per = {}
        for L in LEADS:
            bad = []; barely = []
            for h, w in CELLS:
                for by in K1B:
                    r = one(R, lead=L, maker=mk, buyer=by, hazard=h, w=w, **base)
                    if fails(r): bad.append(cell(r, buyer=by, hazard=h, w=w))
                    elif r is not None and 0 < r.fires < 100: barely.append(dict(buyer=by, hazard=h, w=w, taken=int(r.fires)))
            pooled = {}
            for by in K1B:
                r = one(R, lead=L, maker=mk, buyer=by, hazard="all", w=0, **base)
                pooled[by] = cell(r) if r is not None and r.fires else dict(taken=0)
            be = one(R, lead=L, maker=mk, buyer="BE", hazard="all", w=0, **base); ok = be is not None and be.fires
            lr = nz(be.lr) if ok else None; hi = nz(be.hi) if ok else None
            k1 = not bad; k2 = lr is not None and lr >= .85; k3 = hi is not None and hi < 1; failed = [k for k, v in (("K1", k1), ("K2", k2), ("K3", k3)) if not v]
            stale = {}; life = 0
            for s in SST: stale[str(s)] = [f"{h} {w}d" for h, w in CELLS if lost_any(one(R, lead=L, maker=f"{fam}@{s}h", buyer="B2", hazard=h, w=w, **base))]
            for s in SST:
                if stale[str(s)]: break
                life = s
            pl = 0
            for s in SST:
                if lost_any(one(R, lead=L, maker=f"{fam}@{s}h", buyer="B2", hazard="all", w=0, **base)): break
                pl = s
            per[L] = dict(K1=k1, K1_failed_cells=bad, K1_barely_fires=barely, K1_pooled=pooled, K2=k2, K2_BE_loss_ratio=lr, K3=k3, K3_BE_upper=hi, BE_lower=(nz(be.lo) if ok else None),
                          K4_hours_every_cell=life, K4_hours_pooled=pl, K4_cells_lost=stale, works=k1 and k2 and k3, failed_marks=failed)
        out[mk] = per
    return out
def md(rows, heads):
    s = "| " + " | ".join(heads) + " |\n|" + "---|" * len(heads) + "\n"
    for r in rows: s += "| " + " | ".join(str(x) for x in r) + " |\n"
    return s
def cells_txt(c): return "; ".join(f"{x['hazard']} {x['w']}d {x['buyer']}: {x['taken']:,} taken, {pct(x['loss_ratio'])} ({pct(x['lo'])} to {pct(x['hi'])})" for x in c) or "-"
def written(reason=None):
    os.makedirs(A15_RES, exist_ok=True); chk = checks_lines(); ctl = json.load(open(f"{A15_RES}/control.json")) if os.path.exists(f"{A15_RES}/control.json") else None
    runs = int(open(f"{A15_RES}/SCORER-RUNS").read().strip()) if os.path.exists(f"{A15_RES}/SCORER-RUNS") else 0
    peaks = [int(m) for l in chk for m in re.findall(r"PEAK-RSS-MB (\d+)", l)]
    head = ["# REPORT A15: a quote priced from both public forecasts together (M4) and the same with half the markup (M4h) (draft, written by a15_table.py)", "",
            f"**Not tested:** any buyer with forecasts not in this data: {NOT_TESTED}. A buyer holding those could do better than any buyer here.", "",
            "**Simulation only.** No real maker, buyer, fill or trade. Every number below is simulated on past public weather data at 20 US stations. Nothing here is a price that works or a maker that agreed.", ""]
    summ = dict(simulation_only=True, not_tested=NOT_TESTED, checks=chk, peak_rss_mb=(max(peaks) if peaks else None), scorer_runs_real=runs, control=ctl)
    if reason:
        summ.update(status="stopped before scoring", reason=reason)
        rep = head + ["## The answer first", "", f"**No answer yet. The run stopped before any score.** {reason}", "", f"No loss ratio, no K1 to K4 verdict and no taker cost exists for A15. Real scorer runs: {runs}.", "",
                      "## Checks that ran (outputs as logged)", ""] + [f"- `{l}`" for l in chk]
        tab = ["# A15 tables (simulated)", "", f"No scored table: the run stopped before scoring. {reason}", "", "## Check outputs", ""] + [f"- `{l}`" for l in chk]
        open(f"{A15_RES}/REPORT-A15.md", "w").write("\n".join(rep) + "\n"); open(f"{A15_RES}/TABLES-A15.md", "w").write("\n".join(tab) + "\n"); json.dump(summ, open(f"{A15_RES}/summary.json", "w"), indent=1, default=str); print("A15-TABLE-DONE stopped"); return
    S = json.load(open(f"{A15_RES}/score.json")); R = pd.DataFrame(S["rows"]); meta = S["meta"]; cst = pd.DataFrame(json.load(open(f"{A15_RES}/cost.json"))); K = marks(R)
    pooled = {}
    for r in R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard == "all")].itertuples():
        pooled[f"{r.maker} {r.buyer} lead {r.lead}"] = dict(offered=int(r.offered), taken=int(r.fires), loss_ratio=nz(getattr(r, "lr", None)), lo=nz(getattr(r, "lo", None)), hi=nz(getattr(r, "hi", None)), lo2=nz(getattr(r, "lo2", None)), hi2=nz(getattr(r, "hi2", None)), word=(r.word if r.fires and isinstance(r.word, str) else "does not fire"), picked_off_pts=nz(getattr(r, "picked_off_pts", None)), cap_offered=int(r.cap_offered), cap_taken=int(r.cap_fires))
    works = {mk: [L for L in LEADS if K[mk][L]["works"]] for mk in MAKERS}; fl = {mk: {L: K[mk][L]["failed_marks"] for L in LEADS if not K[mk][L]["works"]} for mk in MAKERS}
    cost = {f"{r.maker} lead {r.lead}": dict(contracts=r.contracts, mean_ask=r.mean_ask, at_cap=r.at_cap, paid_back_per_dollar=r.paid_back_per_dollar, mean_ask_below_cap=r.mean_ask_below_cap) for r in cst.itertuples()}
    summ.update(status="scored", a14b_rule1=True, left_out_after_nbe_end=meta.get("pooled_left_out_after_nbe_end"), meta=meta, pooled=pooled, K={mk: {str(L): v for L, v in K[mk].items()} for mk in K}, works_leads=works, fail_leads={mk: {str(L): v for L, v in d.items()} for mk, d in fl.items()}, cost=cost)
    json.dump(summ, open(f"{A15_RES}/summary.json", "w"), indent=1, default=float)
    # Tables
    T = ["# A15 tables (all numbers simulated)", "", f"Rows: A14's scored rows, labels {sorted({l for g in meta['groups'].values() for l in g['labels']})}, A14b rule 1 on. Pooled rows (15% line): {meta['pooled_rows']:,}; left out as sold after the Blend archive end: {meta['pooled_left_out_after_nbe_end']:,}.", ""]
    for mk in MAKERS:
        T += [f"## Pass marks, {mk} (simulated)", ""]; rows = []
        for L in LEADS:
            k = K[mk][L]; pl = ", ".join(f"{by} {pct(v.get('loss_ratio'))} ({pct(v.get('lo'))} to {pct(v.get('hi'))}), {v['taken']:,} taken" if v["taken"] else f"{by} does not fire" for by, v in k["K1_pooled"].items())
            rows.append([L, "holds" if k["K1"] else "FAILS", cells_txt(k["K1_failed_cells"]), "; ".join(f"{x['hazard']} {x['w']}d {x['buyer']} ({x['taken']})" for x in k["K1_barely_fires"]) or "-", pl,
                         ("holds" if k["K2"] else "FAILS") + f" ({pct(k['K2_BE_loss_ratio'])})", ("holds" if k["K3"] else "FAILS") + f" (upper {pct(k['K3_BE_upper'])})", "yes" if k["works"] else "no: " + ", ".join(k["failed_marks"]), f"{k['K4_hours_every_cell']} h", f"{k['K4_hours_pooled']} h"])
        T += [md(rows, ["lead", "K1", "K1 cells failed (100+ taken, lower bound > 100%): taken, loss ratio (interval)", "barely fires (1-99 taken)", "K1 pooled reading (simulated)", "K2 (BE loss ratio >= 85%)", "K3 (BE upper < 100%)", "works for all three", "K4 quote life, every cell", "K4 pooled"]), ""]
    T += ["## Money results, all stations, hazards and windows pooled, 15% line, YES side (simulated)", ""]; rows = []
    for r in R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard == "all")].sort_values(["lead", "maker", "buyer"]).itertuples():
        rows.append([r.lead, r.maker, r.buyer, f"{r.offered:,}", f"{r.fires:,}", f"{100 * r.share:.0f}%", lrs(pd.Series(r._asdict())), r.word if r.fires and isinstance(r.word, str) else "does not fire", "" if not np.isfinite(getattr(r, "picked_off_pts", np.nan)) else f"{r.picked_off_pts:+.1f}", "" if not np.isfinite(getattr(r, "lo2", np.nan)) else f"{pct(r.lo2)} to {pct(r.hi2)}", r.cap_offered, r.cap_fires])
    T += [md(rows, ["lead", "maker", "buyer", "offered", "taken", "share", "loss ratio (95% year-block interval)", "word", "picked-off points", "second interval (stations and years)", "offered at the 0.99 cap (left out)", "taken at the cap (left out)"]), ""]
    T += ["## Cells by hazard and window: K1 buyers and BE against M4@0h and M4h@0h; B2 against the stale makers (15% line, YES, all stations, simulated)", ""]; rows = []
    for r in R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard != "all")].sort_values(["lead", "maker", "buyer", "hazard", "w"]).itertuples():
        if r.buyer in ("B0", "B4"): continue
        rows.append([r.lead, r.maker, r.buyer, r.hazard, r.w, f"{r.fires:,}", lrs(pd.Series(r._asdict())), r.word if r.fires and isinstance(r.word, str) else "does not fire"])
    T += [md(rows, ["lead", "maker", "buyer", "hazard", "window", "taken", "loss ratio (interval)", "word"]), ""]
    T += ["## What the markup costs takers: mean YES ask per $1 of payout on the same contracts (15% line, simulated)", ""]
    T += [md([[r.lead, r.maker, f"{r.contracts:,}", f"{r.mean_ask:.3f}", r.at_cap, f"{100 * r.paid_back_per_dollar:.0f}%"] for r in cst.itertuples()], ["lead", "maker", "contracts", "mean ask per $1", "asks at the 0.99 cap (M4h: M4's cap)", "paid back per $1 if every contract were bought"]), ""]
    a14s = f"{HERE}/results/a14/summary.json"
    if os.path.exists(a14s) and "fake" not in A15_RES:
        P14 = json.load(open(a14s)).get("pooled", {}); rows = []
        for key, v in sorted(P14.items(), key=lambda kv: (int(kv[0].split()[-1]), kv[0])):
            mk, by = key.split()[:2]
            if mk in ("M3@0h", "M3e@0h") and by in ("BE", "B3", "B4"): rows.append([key.split()[-1], mk, by, f"{v['taken']:,}", "does not fire" if not v["taken"] else f"{pct(v['loss_ratio'])} ({pct(v['lo'])} to {pct(v['hi'])})", v["word"]])
        T += ["## For comparison, copied from A14 (not scored again): M3 and M3e against BE, B3, B4, pooled, 15% line, YES (simulated)", "", md(rows, ["lead", "maker", "buyer", "taken", "loss ratio (interval)", "word"]), ""]
    T += ["## Check outputs", ""] + [f"- `{l}`" for l in chk]
    if ctl: T += ["", "Shuffled control (each K1 buyer's chance shuffled; mean picked-off points per cell):", "", md([[k, v["fires"], "" if v["mean"] is None else f"{v['mean']:+.2f}"] for k, v in ctl.items()], ["cell", "taken (last shuffle)", "mean points"])]
    open(f"{A15_RES}/TABLES-A15.md", "w").write("\n".join(T) + "\n")
    # Report: answer first, plain words, "simulated" on every number.
    def fl_txt(mk): return "; ".join(f"lead {L}: {', '.join(v)}" for L, v in fl[mk].items()) or "none"
    def k1_txt(mk):
        n = sum(len(K[mk][L]["K1_failed_cells"]) for L in LEADS)
        return f"{n} failing cell(s) in all (simulated)" + ("".join(f"; lead {L}: {cells_txt(K[mk][L]['K1_failed_cells'])}" for L in LEADS if K[mk][L]["K1_failed_cells"]))
    def cost_txt(L):
        c = cst[cst.lead.astype(str) == str(L)].set_index("maker"); return ", ".join(f"{mk} {c.loc[mk].mean_ask:.3f}" for mk in ("M0", "M3@0h", "M3e@0h", "M4", "M4h") if mk in c.index)
    rep = head + ["## The answer first", ""]
    for mk, nm in (("M4@0h", "M4 (priced from both forecasts, full markup)"), ("M4h@0h", "M4h (same chance, half the markup)")):
        rep += [f"- **{nm}** passes all three marks (K1 no buyer here beats it, K2 a taker who buys everything gets 85 cents or more back per dollar, K3 the maker keeps a margin) at leads: **{works[mk] or 'none'}** (simulated).",
                f"  - Fails at: {fl_txt(mk)} (simulated).", f"  - K1, buyers B3, B5, B6, B7: {k1_txt(mk)}.",
                f"  - How long the quote can stay open (K4, every hazard and window must hold): " + ", ".join(f"lead {L}: {K[mk][L]['K4_hours_every_cell']} h" for L in LEADS) + " (simulated)."]
    rep += ["", "## What a taker gets back (simulated)", "", "- A taker who buys every contract (BE), pooled loss ratio: " + ", ".join(f"lead {L}: M4 {pct(K['M4@0h'][L]['K2_BE_loss_ratio'])}, M4h {pct(K['M4h@0h'][L]['K2_BE_loss_ratio'])}" for L in LEADS) + " (simulated).",
            f"- Mean YES ask per $1 of payout, all leads, same contracts: {cost_txt('all')} (simulated).", "",
            "## How sure", "", "- Intervals resample four label years (2023 to 2026, the last partial). They are weak. A mark that holds means \"can't tell or better\", not proof of a margin.",
            "- K1 needs every hazard and window to hold, so it can fail at a lead by chance alone (A14c); the failing cells and their sizes are listed above.",
            f"- Contracts sold after the Blend archive ends (2026-05-05) are left out (A14b rule 1): {meta['pooled_left_out_after_nbe_end']:,} pooled rows (15% line).", "",
            "## Checks that ran (outputs as logged)", ""] + [f"- `{l}`" for l in chk] + ["", f"Real scorer runs: {runs}. Peak memory of any step: {max(peaks) if peaks else 'n/a'} MB (limit 1,400).", "",
            "## Not done", "", "- NO-side rows and the 5% and 40% lines are in score.json, secondary, not read for any mark.", "- B4 against M4@0h is a code check only (the maker's own chance).", "- The PRICING-WALKFORWARD.md section is for the seat to write."]
    open(f"{A15_RES}/REPORT-A15.md", "w").write("\n".join(rep) + "\n"); print("A15-TABLE-DONE", flush=True)
if __name__ == "__main__":
    written(sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == "stopped" else None)
