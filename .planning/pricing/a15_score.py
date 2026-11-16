#!/opt/anaconda3/bin/python3
"""A15 scorer. Simulation only: no real maker, buyer, fill or trade. Run by the driver only after every A15 fail-closed check and the rehearsal have passed.
Cell statistics are A13's (a13_score.cell_stats), called as a14_score.py calls them. A14b rule 1 is always on (rows sold after the station's last Blend run left out and counted).
Usage: a15_score.py -> score.json, cost.json, trials.json in the A15 results folder; appends one line to TRIALS.tsv (A15_TRIALS=none disables it)."""
import gc, json, os, sys, time
from a15_lib import *
from a13_score import cell_stats, take_mask, CAP, SETS
from a14_score import q
HC = {h: i for i, h in enumerate(HZ3)}
COLS = ["station", "held", "hazard", "w", "start", "label", "month", "ti", "lead", "E0", "n", "E3", "hit", "F_b", "F4", "P0", "EY0", "B5", "B6", "B7", "sale_h"] + [f"M4s{s}" for s in SST]
def live_mask(d):
    last = {st: nbe_last_run(st) for st in d.station.unique()}; return d.sale_h.values <= d.station.map(last).values
def load_group(h, w, ti=None):
    f = f"{A15_WORK}/chance/{h}_{w}.parquet"
    if not os.path.exists(f): return None, 0
    d = pd.read_parquet(f, columns=COLS, filters=([("ti", "==", ti)] if ti is not None else None)); nall = len(d)
    d = d[live_mask(d)].reset_index(drop=True)  # A14b rule 1
    for c in ("station", "hazard"): d[c] = d[c].astype("category").astype(object)
    d["hz"] = np.int8(HC[h]); return d, nall - len(d)
def pooled(ti=0):
    ds = []; drop = 0
    for h in HZ3:
        for w in WD:
            d, k = load_group(h, w, ti)
            if d is not None: ds.append(d); drop += k
    return (pd.concat(ds, ignore_index=True) if ds else None), drop
def makers(d):
    """M4 and M4h at each staleness: chance per side (clipped), price per side, and the cap flag (M4's YES ask at 0.99, shared by M4h)."""
    A = {}
    for s in S4:
        p = np.clip(d[f"M4s{s}" if s else "F4"].values.astype(np.float64), .01, .99); y = q(d, p, "yes"); n = q(d, p, "no"); cap = y >= CAP
        A[f"M4@{s}h"] = dict(py=p, pn=p, yes=y, no=n, cap=cap); A[f"M4h@{s}h"] = dict(py=p, pn=p, yes=half(p, y, "yes"), no=half(p, n, "no"), cap=cap)
    return A
def buyer_chance(d, by): return {"B0": d.E3, "B3": d.F_b, "B4": d.F4, "B5": d.B5, "B6": d.B6, "B7": d.B7, "B2": d.F4}[by].values.astype(np.float64)
def combos(d):
    be = np.full(len(d), np.nan); c = []
    for mk in ("M4@0h", "M4h@0h"): c += [(mk, "BE", be)] + [(mk, by, buyer_chance(d, by)) for by in ("B0", "B3", "B5", "B6", "B7")]
    c += [("M4@0h", "B4", buyer_chance(d, "B4"))]  # code check: the maker's own chance, cannot fire
    for s in SST: c += [(f"M4@{s}h", "B2", buyer_chance(d, "B2")), (f"M4h@{s}h", "B2", buyer_chance(d, "B2"))]
    return c
def score_frame(d, rows, tis=TI, tag=None):
    A = makers(d); C = combos(d); rs = np.random.default_rng(1401); arr = dict(hit=d.hit.values.astype(np.float64), label=d.label.values.astype(np.int64), month=d.month.values.astype(np.int64), hz=d.hz.values.astype(np.int64), st=d.station.values.astype(str)); held_ = d.held.values.astype(bool); fin = np.isfinite(arr["hit"])
    for ti in tis:
        for L in sorted(np.unique(d.lead.values)):
            base = (d.ti.values == ti) & (d.lead.values == L) & fin
            if not base.any(): continue
            for sname, sf in SETS:
                sm = base & sf(held_)
                if not sm.any(): continue
                for mk, by, bch in C:
                    for side in ("yes", "no"):
                        ask = A[mk][side]; mp = A[mk]["py"] if side == "yes" else A[mk]["pn"]
                        if by == "BE": off = sm & np.isfinite(ask); take = off.copy()
                        else: off = sm & np.isfinite(ask) & np.isfinite(bch); take = off & take_mask(side, bch, ask)
                        r = cell_stats(arr, off, take, side, ask, mp, rs, A[mk]["cap"], do_match=(by != "BE"), two_way=(ti == 0)); r.update(set=sname, lead=int(L), ti=int(ti), maker=mk, buyer=by, side=side, **(tag or {})); rows.append(r)
    del A; gc.collect(); return rows
def cost(p):
    """Mean YES ask per $1 of payout for M0, M3@0h, M3e@0h, M4, M4h on the same contracts (15% line, all five asks finite), and what every-contract buying pays back."""
    p4 = np.clip(p.F4.values.astype(np.float64), .01, .99); a4 = q(p, p4, "yes")
    A = {"M0": q(p, p.E0.values.astype(np.float64), "yes"), "M3@0h": q(p, np.clip(p.P0.values.astype(np.float64), .01, .99), "yes"), "M3e@0h": q(p, p.EY0.values.astype(np.float64), "yes"), "M4": a4, "M4h": half(p4, a4, "yes")}
    capf = {"M4h": a4 >= CAP}; hit = p.hit.values.astype(np.float64); same = np.isfinite(hit) & np.all([np.isfinite(a) for a in A.values()], 0); out = []
    for L in ["all"] + sorted(int(v) for v in np.unique(p.lead.values)):
        m = same & ((p.lead.values == L) if L != "all" else True)
        for mk, a in A.items():
            if not m.any(): continue
            cp = capf.get(mk, a >= CAP)
            out.append(dict(lead=L, maker=mk, contracts=int(m.sum()), mean_ask=float(a[m].mean()), at_cap=int(cp[m].sum()), paid_back_per_dollar=float(hit[m].sum() / a[m].sum()), mean_ask_below_cap=float(a[m & ~cp].mean()) if (m & ~cp).any() else None))
    return out
if __name__ == "__main__":
    os.makedirs(A15_RES, exist_ok=True); rows = []; t0 = time.time(); meta = dict(a14b_rule1=True, groups={})
    for h in HZ3:
        for w in WD:
            d, k = load_group(h, w)
            if d is None: continue
            meta["groups"][f"{h}_{w}"] = dict(rows=len(d), left_out_after_nbe_end=k, labels=sorted(int(v) for v in d.label.unique()), stations=int(d.station.nunique()), rows_with=dict(B5=int(d.B5.notna().sum()), B6=int(d.B6.notna().sum()), B7=int(d.B7.notna().sum())))
            score_frame(d, rows, tag=dict(hazard=h, w=int(w))); say("scored", h, w, len(d), int(time.time() - t0), "s"); del d; gc.collect()
    p, k = pooled(); meta["pooled_rows"] = len(p); meta["pooled_left_out_after_nbe_end"] = k
    score_frame(p, rows, tis=[0], tag=dict(hazard="all", w=0)); cst = cost(p); del p; gc.collect()
    json.dump(dict(meta=meta, rows=rows), open(f"{A15_RES}/score.json", "w"), default=float); json.dump(cst, open(f"{A15_RES}/cost.json", "w"), default=float)
    trials = len(rows); json.dump(dict(trials=trials), open(f"{A15_RES}/trials.json", "w"))
    tf = os.environ.get("A15_TRIALS", f"{HERE}/results/TRIALS.tsv")
    if tf != "none":
        with open(tf, "a") as fh: fh.write(f"A15 both-forecast quote (M4, M4h, fresh and stale) against BE, B0, B2, B3, B4, B5, B6, B7: scored row groups (maker x buyer x lead x hazard x window x station set x target x side), simulated (A14b rule 1 rows)\t{trials}\n")
    print("A15-SCORE-DONE", trials, flush=True)
