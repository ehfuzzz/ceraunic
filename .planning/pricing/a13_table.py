#!/opt/anaconda3/bin/python3
"""A13 table and report writer. Reads only the scorer's files. Run by the driver after the scorer, so it never runs unless the checks passed.
Usage: a13_table.py   -> writes TABLES-A13.md, summary.json and REPORT-A13.md in the results folder."""
import glob, json, os, sys
import numpy as np, pandas as pd
from a13_lib import *
def pct(x): return "n/a" if x is None or not np.isfinite(x) else f"{100 * x:.0f}%"
def lrs(r):
    if r is None or r.fires == 0 or not np.isfinite(r.get("lr", np.nan)): return "does not fire"
    return f"{pct(r.lr)} ({pct(r.lo)} to {pct(r.hi)})"
def wordof(r):
    if r is None or r.fires == 0: return "does not fire"
    return r.word + (" (barely fires)" if r.fires < 100 else "")
def md(rows, heads):
    s = "| " + " | ".join(heads) + " |\n|" + "---|" * len(heads) + "\n"
    for r in rows: s += "| " + " | ".join(str(x) for x in r) + " |\n"
    return s
def one(R, **kw):
    m = np.ones(len(R), bool)
    for k, v in kw.items(): m &= (R[k] == v).values
    x = R[m]; return x.iloc[0] if len(x) == 1 else None
def fails(r): return r is not None and r.fires >= 100 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1
def marks(R, b, has_nbe):
    """Pass marks in A13's words, on all stations together, primary target, YES side."""
    leads = BLOCKS[b]["leads"]; cells = [(h, w) for h in HZ3 for w in BLOCKS[b]["wd"]]; base = dict(set="all", ti=0, side="yes"); P1 = {}; P2 = {}; P3 = {}; buyers = ["B3"] if (PART == 2 and b == "X") else ["B1"] + (["B3"] if has_nbe else [])
    for L in leads:
        bad = [(h, w, by) for h, w in cells for by in buyers if fails(one(R, lead=L, maker="M0", buyer=by, hazard=h, w=w, **base))]; P1[L] = bad
        bad2 = [(h, w, by) for h, w in cells for by in buyers if fails(one(R, lead=L, maker="M2@0h", buyer=by, hazard=h, w=w, **base))]
        firing = [(h, w, by) for h, w in cells for by in buyers if (lambda r: r is not None and r.fires >= 100)(one(R, lead=L, maker="M2@0h", buyer=by, hazard=h, w=w, **base))]
        P2[L] = "FAILS" if bad2 else ("PASSES" if firing else "barely fires (not a pass)"); P2[(L, "bad")] = bad2
        ok = 0; per = {0: []}
        for s in STALE[1:]:
            badc = [(h, w) for h, w in cells if (lambda r: r is not None and r.fires > 0 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1)(one(R, lead=L, maker=f"M2@{s}h", buyer="B2", hazard=h, w=w, **base))]; per[s] = badc
        for s in STALE[1:]:
            if per[s]: break
            ok = s
        pooled = 0
        for s in STALE[1:]:
            r = one(R, lead=L, maker=f"M2@{s}h", buyer="B2", hazard="all", w=0, **base)
            if r is not None and r.fires > 0 and r.lo > 1: break
            pooled = s
        okq = 0
        for s in STALE[1:]:
            if [(h, w) for h, w in cells if (lambda r: r is not None and r.fires > 0 and np.isfinite(r.get("lo", np.nan)) and r.lo > 1)(one(R, lead=L, maker=f"M2L@{s}h", buyer="B2", hazard=h, w=w, **base))]: break
            okq = s
        P3[L] = dict(every_cell=ok, pooled=pooled, bad=per, sens=okq)
    good = [L for L in leads if not P1[L]]
    return dict(P1=P1, P1_smallest=(min(good) if good else None), P2=P2, P3=P3)
def data_found():
    rows = []; firsts = {}
    for f in sorted(glob.glob(f"{WORK}/tab/meta_*.json")):
        m = json.load(open(f)); r = [m["station"], "held-out" if held(m["station"]) else "", m["cli_first"], m["cli_last"], m["cli_missing_high"] + m["cli_missing_low"] + m["cli_missing_precip"], m["ghcn"]]
        for g in ("MAV", "MEX", "NBE"):
            x = m.get(g) if g in scope() else None; r += [x["first_run"][:10] if x and x.get("first_run") else "not pulled", x.get("missing_runs", "") if x else ""]
            if x and x.get("first_run"): firsts.setdefault(g, []).append(x["first_run"][:10])
        rows.append(r)
    return rows, firsts
def checks_text():
    log = os.environ.get("A13_LOG", f"{HERE}/results/a13.log"); out = []
    if os.path.exists(log): out = [l.strip() for l in open(log) if any(k in l for k in ("-OK", "CHECK-FAIL", "UNITS-SKIPPED"))]
    return out
def main():
    os.makedirs(RES, exist_ok=True); blocks = [b for b in BLOCKS if os.path.exists(f"{RES}/score_{b}.json")]; T = []; summ = {}; A = []
    drows, firsts = data_found(); nbe_any = False; who = "non-held-out, held-out and all stations"
    for b in blocks:
        J = json.load(open(f"{RES}/score_{b}.json")); R = pd.DataFrame(J["rows"]); SK = pd.DataFrame(json.load(open(f"{RES}/skill_{b}.json"))); meta = J["meta"]; g = BLOCKS[b]["g"]
        has_nbe = any(v["nbe_rows"] > 0 for v in meta["groups"].values()); nbe_any |= has_nbe; M = marks(R, b, has_nbe); summ[b] = dict(P1_smallest=M["P1_smallest"], P1_fail={str(k): v for k, v in M["P1"].items()}, P2={str(k): v for k, v in M["P2"].items() if not isinstance(k, tuple)}, P3={str(k): dict(every_cell=v["every_cell"], pooled=v["pooled"], sensitivity=v["sens"]) for k, v in M["P3"].items()})
        labels = sorted({y for v in meta["groups"].values() for y in v["labels"]}); ncon = sum(v["rows"] for v in meta["groups"].values()); leads = BLOCKS[b]["leads"]; base = dict(set="all", ti=0, side="yes", hazard="all", w=0)
        T.append(f"## Block {b} ({g} guidance). Simulated.\n\nLabel years scored: {labels[0]} to {labels[-1]} ({len(labels)} years{'; 2026 is partial' if labels[-1] == 2026 else ''}). Contract x lead rows, all targets: {ncon:,}. Stations: {max(v['stations'] for v in meta['groups'].values())}. B3 (NBE) rows: {'yes' if has_nbe else 'none: NBE is not in this run'}.\n")
        # pass marks
        p2x = PART == 2 and b == "X"
        if p2x:
            for L in leads: M["P3"][L].update(every_cell="see part 1", pooled="see part 1", sens="see part 1")
        p1 = M["P1_smallest"]; buyers_txt = "B3 alone (part 2 adds this buyer to block X; B1 is in the part 1 report, and the full A13 mark needs both to hold)" if p2x else "B1 or B3" if has_nbe else "B1 (B3 was not built, so this mark is from B1 alone and is not the full A13 mark)"
        a1 = (f"P1, climate quote, block {b}: the smallest tested lead at which M0 does not fail for every hazard and window is **{p1} days**." if p1 is not None else f"P1, climate quote, block {b}: **M0 fails at every tested lead.**") + f" Buyers counted: {buyers_txt}."
        T.append("### Pass marks (simulated)\n\n" + a1 + "\n\n" + md([[L, "FAILS" if M["P1"][L] else "does not fail", "; ".join(f"{h} {w}d {by}" for h, w, by in M["P1"][L]) or "-", M["P2"][L], "; ".join(f"{h} {w}d {by}" for h, w, by in M["P2"][(L, "bad")]) or "-", f"{M['P3'][L]['every_cell']} h", f"{M['P3'][L]['pooled']} h", f"{M['P3'][L]['sens']} h"] for L in leads],
                 ["lead (days)", "P1: M0 (climate quote)", "cells where M0 fails", "P2: M2 (forecast quote)", "cells where M2 fails", "P3: longest quote life, every hazard and window", "P3: same, hazards and windows pooled", "P3 sensitivity (M2L): stale run pushed through model F with the sale lead"]))
        T.append("P1 fails when a buyer fires on at least 100 contracts and its loss-ratio lower bound is above 100%. P2 'barely fires' means no buyer reached 100 contracts; that is not a pass. P3 is the longest staleness (0, 12, 24, 48 hours) before B2's lower bound goes above 100%; 0 h means even a 12-hour-old quote lost. Passing means 'can't tell or better' on this data. It is not proof of a margin.\n")
        A.append(a1); p2bad = [L for L in leads if M["P2"][L] == "FAILS"]; p2ok = [L for L in leads if M["P2"][L] == "PASSES"]; p2b = [L for L in leads if M["P2"][L].startswith("barely")]
        A.append(f"P2, forecast-aware quote, block {b}: M2 PASSES at leads {p2ok or 'none'}, FAILS at leads {p2bad or 'none'}, and buyers barely fire (not a pass) at leads {p2b or 'none'}.")
        if not p2x: A.append(f"P3, quote life, block {b}: longest staleness before the newer-run buyer's lower bound goes above 100%, by lead: " + ", ".join(f"lead {L}: {M['P3'][L]['every_cell']} h" for L in leads) + " (every hazard and window must hold).")
        # money tables by lead, pooled over hazards and windows
        for sname in ("all", "non-held-out", "held-out"):
            rows = []
            for L in leads:
                for mk, by in [("M0", "B0"), ("M0", "B1"), ("M0", "B3"), ("M2@0h", "B0"), ("M2@0h", "B1"), ("M2@0h", "B3"), ("M2@12h", "B2"), ("M2@24h", "B2"), ("M2@48h", "B2"), ("M2L@12h", "B2"), ("M2L@24h", "B2"), ("M2L@48h", "B2")]:
                    r = one(R, lead=L, maker=mk, buyer=by, **dict(base, set=sname))
                    if r is None or (r.offered == 0 and r.get("cap_offered", 0) == 0): continue
                    rows.append([L, mk, by, f"{int(r.offered):,}", f"{int(r.fires):,}", pct(r.share), lrs(r), wordof(r), "" if r.fires == 0 or not np.isfinite(r.get("picked_off_pts", np.nan)) else f"{r.picked_off_pts:+.1f}", "" if r.fires == 0 else f"{r.hit_minus_chance_sel_pts:+.1f}", "" if r.fires == 0 else f"{r.ask_sel:.3f}", pct(r.get("lr_all", np.nan)), "" if r.fires == 0 or not np.isfinite(r.get("lo2", np.nan)) else f"{pct(r.lo2)} to {pct(r.hi2)}", int(r.get("cap_offered", 0)), int(r.get("cap_fires", 0)), "" if not r.get("cap_fires", 0) else f"{r.cap_ask_sel:.3f}", "" if not r.get("cap_fires", 0) else f"{pct(r.incl_lr)} ({pct(r.incl_lo)} to {pct(r.incl_hi)})"])
            T.append(f"### Money results by lead, block {b}, {sname} stations, hazards and windows pooled, 15% line, YES side (simulated)\n\n" + md(rows, ["lead", "maker", "buyer", "offered", "taken", "share taken", "loss ratio (95% year-block interval)", "word", "picked-off points vs matched sample", "hit minus chance priced, points", "mean ask on taken", "loss ratio if every contract were bought", "second interval: stations and years together (not used for the word)", "left out: offered at the 0.99 cap", "left out: taken at the cap", "mean ask on taken at the cap", "sensitivity: loss ratio with capped contracts put back"]))
        # per hazard and window, the two main rows
        for mk, by, ttl in [("M0", "B1", "climate quote against the same-guidance buyer"), ("M0", "B3", "climate quote against the NBE buyer"), ("M2@0h", "B3", "forecast quote against the NBE buyer"), ("M2@24h", "B2", "24-hour-old forecast quote against the newest run")]:
            if (by == "B3" and not has_nbe) or not ((R.maker == mk) & (R.buyer == by)).any(): continue
            rows = []
            for h in HZ3:
                for w in BLOCKS[b]["wd"]:
                    row = [h, f"{w}d"]
                    for L in leads:
                        r = one(R, lead=L, maker=mk, buyer=by, set="all", ti=0, side="yes", hazard=h, w=w); row.append("-" if r is None or r.fires == 0 else f"{pct(r.lr)} [{pct(r.lo)}], n={int(r.fires)}")
                    rows.append(row)
            T.append(f"### Block {b}: {ttl} ({mk} x {by}), all stations, loss ratio [lower bound], contracts taken (simulated)\n\n" + md(rows, ["hazard", "window"] + [f"lead {L}" for L in leads]))
        # secondary rows
        sec = R[(R.set == "all") & (R.hazard != "all") & (R.maker == "M0") & (R.buyer == "B1") & (R.fires >= 100)]; rows = []
        for (ti, side), x in sec.groupby(["ti", "side"]):
            rows.append([{0: "15% line", 2: "5% ladder", 5: "40% ladder"}[int(ti)], side, len(x), int((x.lo > 1).sum()), int((x.hi < 1).sum())])
        T.append(f"### Block {b}: secondary rows, M0 x B1, cells with 100+ taken (simulated)\n\n" + md(rows, ["line", "side", "cells", "cells where maker lost", "cells where maker made a margin"]))
        # skill
        rows = []
        for L in leads:
            for nm in ["E0", "F " + g, "F NBE"]:
                r = one(SK, lead=L, chance=nm, set="all", hazard="all", w=0)
                if r is None: continue
                rows.append([L, nm, f"{int(r.n):,}", f"{r.brier:.4f}", f"{r.brier_minus_E0:+.4f} ({r.brier_minus_E0_lo:+.4f} to {r.brier_minus_E0_hi:+.4f})", f"{r.logloss:.4f}", f"{r.logloss_minus_E0:+.4f} ({r.logloss_minus_E0_lo:+.4f} to {r.logloss_minus_E0_hi:+.4f})"])
        T.append(f"### Skill of each chance by itself, block {b}, all stations, 15% line (simulated; not a money result)\n\nLower is better. The gap is against E0 on the same contracts. Forecast skill is not trading skill.\n\n" + md(rows, ["lead", "chance", "contracts", "Brier", "Brier minus E0 (95%)", "log loss", "log loss minus E0 (95%)"]))
    ctl = json.load(open(f"{RES}/control.json")) if os.path.exists(f"{RES}/control.json") else {}; used = {k: v for k, v in ctl.items() if v["mean"] is not None}
    open(f"{RES}/TABLES-A13.md", "w").write("# A13 tables (all numbers simulated)\n\n" + "\n".join(T)); json.dump(summ, open(f"{RES}/summary.json", "w"), indent=1, default=str)
    notb = [b for b in BLOCKS if b not in blocks]; trials = json.load(open(f"{RES}/trials.json"))["trials"] if os.path.exists(f"{RES}/trials.json") else "n/a"
    RN = "REPORT-A13-PART2.md" if PART == 2 else "REPORT-A13.md"
    rep = [("# REPORT A13 PART 2: block S (short-range MAV guidance) and buyer B3 (National Blend guidance). A second section beside part 1, not a rewrite of it. (draft, written by a13_table.py from the results files)\n\nPart 2 runs under A13, A13b and A13c unchanged: same model, same features, same pass marks, same checks, on its own book (it adds outcome years before 2009 and, where the match rule holds, GHCN-Daily early history). Block X's B0, B1 and B2 rows are part 1's and are not scored again here.\n" + ("".join(f"\n**Block {b}: not enough years.** Its guidance leaves fewer than three fitting years, so no model exists and nothing is scored (A13c).\n" for b in BLOCKS if b not in blocks)) if PART == 2 else "# REPORT A13: can the demo's price survive a buyer who reads the public forecast? (draft, written by a13_table.py from the results files)\n"),
           "Simulation only. No real maker, buyer, fill or trade exists. Every number below is simulated on public weather data. Nothing here says a price works or that a maker would make money.\n",
           "**This is A13 part 1 (A13b section 1): outcomes plus MEX guidance only. Pass marks P1 and P2 are read on buyer B1 alone. Block S (MAV) and the better-informed buyer B3 (National Blend) were not run. A pass here is weaker than A13 intended, because no better-informed buyer was tested.**\n" if not nbe_any else "",
           "## The answer first\n", "\n".join("- " + a for a in A) + "\n",
           "- Contracts whose ask sat at the 0.99 price cap are left out of P1, P2 and P3 (A13b section 4). They are counted in the tables as sensitivity columns.\n- The verdict words come from resampling whole label years. With this few label years that interval is weak. A second interval (stations and years together) is shown beside it and changes no word.\n",
           ("- Not run in part 1: " + "; ".join(f"block {b} ({BLOCKS[b]['g']} guidance)" for b in notb) + ". See A13b.md section 1 and the part 2 report.\n" if notb and PART == 1 else "") + ("" if nbe_any else "- Not run: buyer B3 (NBE guidance not pulled). P1 and P2 above are from B1 alone, so they are not the full A13 marks. See A13b.md section 1.\n"),
           "## What was frozen\n", "A13.md (hash in PREREG.sha256) fixed, before any result: 20 US stations; hazards heat, cold, rain; windows of 1, 3 and 7 days; sale leads 1, 2, 3, 5, 7, 10, 14 days at 18Z; lines by the betterLine rule (15% primary, 5% and 40% ladder); makers M0 (climate only) and M2 (forecast-aware); buyers B0 to B3; model F (one logistic rule, walk-forward); loss ratio with year-block intervals; pass marks P1, P2, P3; and the fail-closed checks. A13-NOTES.md fixed the open details before any fit. A13b.md (also hashed, frozen before any real result) narrowed this run to part 1, set the stale-quote reading, left capped quotes out of the pass marks and added the second interval.\n",
           "## The data actually found\n", md(drows, ["station", "", "CLI first day", "CLI last day", "CLI missing values", "GHCN early history", "MAV first run", "MAV missing runs", "MEX first run", "MEX missing runs", "NBE first run", "NBE missing runs"]),
           "Earliest first run per product: " + (", ".join(f"{g} {min(v)} (latest station start {max(v)})" for g, v in firsts.items()) or "none") + f". Stations with tables: {len(drows)} of 20. Held-out stations are never used to fit model F.\n",
           "## Pass marks, tables by lead, and skill (skill is kept apart from money)\n", "\n".join(T),
           "## Check results\n", "All fail-closed checks passed before any scored number was read. Lines from the driver log:\n\n" + "\n".join("    " + l for l in checks_text()) + "\n",
           f"Shuffled control: {len(used)} cells fired on 2,000 or more contracts in every shuffle (of {len(ctl)} cells tried). Largest absolute mean picked-off points with the buyer's signal shuffled: " + (f"{max(abs(v['mean']) for v in used.values()):.2f}" if used else "n/a") + " (limit 1.00).\n",
           f"Scored row groups and skill rows counted as trials: {trials}.\n",
           "## Limits\n", "- Stale quotes: in the M2@12h, 24h, 48h rows the maker's chance is the one it had when that run was fresh (model F with lead + staleness in days). The M2L@ rows are the literal reading (old run, sale lead). On fake data with no forecast information the literal reading made stale quotes look beaten, because the share of days covered is an exact straight line in lead on fresh runs and a stale row sits off that line. So M2L is shown only as a sensitivity. A13b section 3.\n- Quotes at the 0.99 cap: a buyer whose chance is above 0.9999 pays 0.99 for a near-certain $1. Those contracts are left out of the pass marks and shown in the last columns of the money tables.\n- The live page's real rule (raw ensemble member counts inside 7 days, a blend to day 15) is not tested. Member-level history is not in this data.\n- Buyers here read only free public station guidance. A buyer with better forecasts is not tested.\n- Few label years. Year-block intervals from a handful of years are wide and can also be too narrow; a one-year cell has no real interval.\n- The forecast rain day runs 12Z to 12Z; the outcome day is local midnight to midnight.\n- The top rain category (2.00 inches or more) has no midpoint; 2.50 inches was used.\n- Model F's fit skips outcomes not yet known at the first sale of each label year (stricter than A13's words).\n- No capital limit, no demand estimate, no fills. Every taken contract is assumed filled in full.\n- 20 US stations, three hazards. Nothing is said outside this grid.\n",
           "## What can and can't be said\n", "- Can be said: on this simulated grid, at which leads a climate-only quote lost to a buyer reading the named public guidance, whether the forecast-aware quote lost to the same buyers, and after how many hours a newer run beat it. Each with its interval and its count.\n- Can't be said: that any price works; that a maker would make money; that a maker or buyer exists or agreed to anything; that passing a mark proves a margin; anything about leads past 14 days, other hazards, other places, or buyers with private forecasts.\n"]
    open(f"{RES}/{RN}", "w").write("\n".join(rep)); print("A13-TABLE-DONE", flush=True)
if __name__ == "__main__": main()
