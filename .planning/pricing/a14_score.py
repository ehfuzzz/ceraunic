#!/opt/anaconda3/bin/python3
"""A14 scorer. Simulation only: no real maker, buyer, fill or trade. Run by the driver only after every A14 fail-closed check has passed.
Cell statistics are A13's (a13_score.cell_stats: loss ratio, year-block interval, second interval, matched sample, cap rule).
Usage: a14_score.py -> score.json, cost.json, trials.json in the A14 results folder; appends one line to TRIALS.tsv."""
import gc, json, os, sys, time
from a14_lib import *
from a13_score import cell_stats, take_mask, CAP, SETS
HC = {h: i for i, h in enumerate(HZ3)}
LIVE = os.environ.get("A14B_NBE_LIVE") == "1"  # A14b-PROPOSED.md: leave out rows sold after the station's last archived NBE run. Off = A14 as written.
COLS = ["station", "held", "hazard", "w", "start", "label", "month", "ti", "lead", "E0", "n", "E3", "hit", "F_b", "F4", "F_m0", "sale_h"] + [f"P{s}" for s in (0, 12, 24, 48, 6)] + [f"E{x}{s}" for x in "YN" for s in S4]
def live_mask(d):
    last = {st: nbe_last_run(st) for st in d.station.unique()}; return d.sale_h.values <= d.station.map(last).values
def load_group(h, w, ti=None, live=LIVE):
    f = f"{A14_WORK}/chance/{h}_{w}.parquet"
    if not os.path.exists(f): return None, 0
    d = pd.read_parquet(f, columns=COLS, filters=([("ti", "==", ti)] if ti is not None else None)); nall = len(d)
    if live: d = d[live_mask(d)].reset_index(drop=True)
    for c in ("station", "hazard"): d[c] = d[c].astype("category").astype(object)
    d["hz"] = np.int8(HC[h]); return d, nall - len(d)
def pooled(live=LIVE, ti=0):
    ds = []; drop = 0
    for h in HZ3:
        for w in WD:
            d, k = load_group(h, w, ti, live)
            if d is not None: ds.append(d); drop += k
    return (pd.concat(ds, ignore_index=True) if ds else None), drop
def q(d, p, side):
    out = np.full(len(d), np.nan); n = d.n.values.astype(np.float64); hz = d.hazard.values; lead = d.lead.values
    for L in np.unique(lead):
        m = lead == L; out[m] = quote(p[m], n[m], int(L), SIZE, hz[m], side)
    return out
def makers(d):
    """Each maker: chance per side (clipped) and the price the buyer pays per side."""
    A = {}
    def put(nm, py, pn): A[nm] = dict(py=py, pn=pn, yes=q(d, py, "yes"), no=q(d, pn, "no"))
    for s in S4:
        p = np.clip(d[f"P{s}"].values.astype(np.float64), .01, .99); put(f"M3@{s}h", p, p)
        put(f"M3e@{s}h", d[f"EY{s}"].values.astype(np.float64), d[f"EN{s}"].values.astype(np.float64))
    p = np.clip(d.P6.values.astype(np.float64), .01, .99); put("M3s6", p, p)
    return A
def combos(d):
    e3 = d.E3.values.astype(np.float64); fb = d.F_b.values.astype(np.float64); f4 = d.F4.values.astype(np.float64); be = np.full(len(d), np.nan)
    c = []
    for mk in ("M3@0h", "M3e@0h"): c += [(mk, "BE", be), (mk, "B0", e3), (mk, "B3", fb), (mk, "B4", f4)]
    c += [("M3s6", "BE", be), ("M3s6", "B3", fb), ("M3s6", "B4", f4)]
    for s in S4[1:]: c += [(f"M3@{s}h", "B2", fb), (f"M3e@{s}h", "B2", fb)]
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
                        r = cell_stats(arr, off, take, side, ask, mp, rs, A[mk]["yes"] >= CAP, do_match=(by != "BE"), two_way=(ti == 0)); r.update(set=sname, lead=int(L), ti=int(ti), maker=mk, buyer=by, side=side, **(tag or {})); rows.append(r)
    del A; gc.collect(); return rows
def cost(p):
    """Mean YES ask per $1 of payout for M0, M2, M3, M3e on the same contracts (15% line, all four asks finite), and what every-contract buying pays back."""
    A = {"M0": q(p, p.E0.values.astype(np.float64), "yes"), "M2@0h": q(p, np.clip(p.F_m0.values.astype(np.float64), .01, .99), "yes"), "M3@0h": q(p, np.clip(p.P0.values.astype(np.float64), .01, .99), "yes"), "M3e@0h": q(p, p.EY0.values.astype(np.float64), "yes")}
    hit = p.hit.values.astype(np.float64); same = np.isfinite(hit) & np.all([np.isfinite(a) for a in A.values()], 0); out = []
    for L in ["all"] + sorted(int(v) for v in np.unique(p.lead.values)):
        m = same & ((p.lead.values == L) if L != "all" else True)
        for mk, a in A.items():
            if not m.any(): continue
            out.append(dict(lead=L, maker=mk, contracts=int(m.sum()), mean_ask=float(a[m].mean()), at_cap=int((a[m] >= CAP).sum()), paid_back_per_dollar=float(hit[m].sum() / a[m].sum()), mean_ask_below_cap=float(a[m & (a < CAP)].mean()) if (m & (a < CAP)).any() else None))
    return out
if __name__ == "__main__":
    os.makedirs(A14_RES, exist_ok=True); rows = []; t0 = time.time(); meta = dict(live_only=LIVE, groups={})
    for h in HZ3:
        for w in WD:
            d, k = load_group(h, w)
            if d is None: continue
            meta["groups"][f"{h}_{w}"] = dict(rows=len(d), left_out_after_nbe_end=k, labels=sorted(int(v) for v in d.label.unique()), stations=int(d.station.nunique()))
            score_frame(d, rows, tag=dict(hazard=h, w=int(w))); say("scored", h, w, len(d), int(time.time() - t0), "s"); del d; gc.collect()
    p, k = pooled(); meta["pooled_rows"] = len(p); meta["pooled_left_out_after_nbe_end"] = k
    score_frame(p, rows, tis=[0], tag=dict(hazard="all", w=0)); cst = cost(p); del p; gc.collect()
    json.dump(dict(meta=meta, rows=rows), open(f"{A14_RES}/score.json", "w"), default=float); json.dump(cst, open(f"{A14_RES}/cost.json", "w"), default=float)
    trials = len(rows); json.dump(dict(trials=trials), open(f"{A14_RES}/trials.json", "w"))
    tf = os.environ.get("A14_TRIALS", f"{HERE}/results/TRIALS.tsv")
    if tf != "none":
        with open(tf, "a") as fh: fh.write(f"A14 Blend-fed quote (M3, M3e) against B0, B2, B3, B4, BE: scored row groups (maker x buyer x lead x hazard x window x station set x target x side), simulated{' (A14b rows)' if LIVE else ''}\t{trials}\n")
    print("A14-SCORE-DONE", trials, flush=True)
