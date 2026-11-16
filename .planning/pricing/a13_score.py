#!/opt/anaconda3/bin/python3
"""A13 scorer. Simulation only: no real maker, buyer, fill or trade. Run by the driver only after every fail-closed check has passed.
Loss ratio = paid / collected per maker x buyer x block x lead x hazard x window, year-block interval from lib.lr_boot (2,000 draws).
Usage: a13_score.py. Writes score_<block>.json and skill_<block>.json under the results folder and adds the trial count to TRIALS.tsv."""
import gc, json, os, sys, time
import numpy as np, pandas as pd
from a13_lib import *
from lib import lr_boot, gap_boot, word
K4 = ["station", "start", "ti", "lead"]; HC = {h: i for i, h in enumerate(HZ3)}; SEEDS = 5
def load_block(b, h, w):
    """Rows of one block, hazard and window length: the block's own guidance, plus NBE's buyer chance where NBE has a model."""
    g = BLOCKS[b]["g"]; f = f"{WORK}/chance/{g}_{h}_{w}.parquet"
    if not os.path.exists(f): return None
    # A13g.md (memory only, no number changes): read only the columns the scorer uses, and hold each station and hazard name once instead of once per row.
    d = pd.read_parquet(f, columns=[c for c in SLIM if c not in ("hz", "F_nbe")]); d = d[d.lead.isin(BLOCKS[b]["leads"])].reset_index(drop=True); fn = f"{WORK}/chance/NBE_{h}_{w}.parquet"
    if os.path.exists(fn): d = d.merge(pd.read_parquet(fn, columns=K4 + ["F_b"]).rename(columns={"F_b": "F_nbe"}), on=K4, how="left")
    else: d["F_nbe"] = np.float32(np.nan)
    for c in ("station", "hazard"): d[c] = d[c].astype("category").astype(object)
    d["hz"] = np.int8(HC[h]); gc.collect(); return d
def asks(d):
    """Quotes from core.quote at the true lead. M0 around E0; M2 around model F (clipped 0.01-0.99) on the run of each staleness. YES ask and NO price (1 - bid)."""
    A = {}; n = d.n.values.astype(np.float64); hz = d.hazard.values; lead = d.lead.values
    def q(p, side):
        out = np.full(len(d), np.nan)
        for L in np.unique(lead):
            m = lead == L; out[m] = quote(p[m], n[m], int(L), SIZE, hz[m], side)
        return out
    e0 = d.E0.values.astype(np.float64); A["M0"] = dict(p=e0, yes=q(e0, "yes"), no=q(e0, "no"))
    for s in STALE:
        # Stale quote = the chance the maker had when that run was fresh (lead + staleness in days). M2L = the literal reading (old run, sale lead), kept as a labelled sensitivity: it fails the no-edge fake test.
        p = np.clip(d[f"F_m{s}q" if s else "F_m0"].values.astype(np.float64), .01, .99); A[f"M2@{s}h"] = dict(p=p, yes=q(p, "yes"), no=q(p, "no"))
        if s: p = np.clip(d[f"F_m{s}"].values.astype(np.float64), .01, .99); A[f"M2L@{s}h"] = dict(p=p, yes=q(p, "yes"), no=q(p, "no"))
    return A
def combos(d, blk=None):
    """(maker, buyer, buyer's chance). B2 at staleness 0 is the same run as B1, so it is the M2@0h x B1 row."""
    f0 = d.F_m0.values.astype(np.float64); e3 = d.E3.values.astype(np.float64); nb = d.F_nbe.values.astype(np.float64)
    c = [("M0", "B0", e3), ("M0", "B1", f0), ("M0", "B3", nb), ("M2@0h", "B0", e3), ("M2@0h", "B1", f0), ("M2@0h", "B3", nb)]
    if PART == 2 and blk == "X": return [x for x in c if x[1] == "B3"]  # A13c: part 2 adds only buyer B3 to block X; B0, B1, B2 there are part 1's and are not scored again
    return c + [(f"M2@{s}h", "B2", f0) for s in STALE[1:]] + [(f"M2L@{s}h", "B2", f0) for s in STALE[1:]]  # M2L = literal-reading sensitivity rows
def take_mask(side, bch, ask):
    """The buyer's rule from A13: YES if chance > ask x (1 + fee); NO if 1 - chance > (1 - bid) x (1 + fee)."""
    return (bch > ask * (1 + FEE)) if side == "yes" else ((1 - bch) > ask * (1 + FEE))
def sums(pay, prem): return float(pay.sum() * SIZE), float(prem.sum() * SIZE)
def band_cells(label, month, hz, ask): return ((label.astype(np.int64) * 13 + month) * 8 + hz) * 64 + np.floor(ask / .02 + 1e-9).astype(np.int64)
def match_draws(cell, take, off, rs, seeds=SEEDS):
    """Non-selective samples with the same count per label, month, hazard and 2-cent ask band as the buyer's picks."""
    idx = np.flatnonzero(off); u, ci = np.unique(cell[idx], return_inverse=True); want = np.bincount(np.searchsorted(u, cell[take]), minlength=len(u)); out = []
    for _ in range(seeds):
        o = np.lexsort((rs.random(len(idx)), ci)); cs = ci[o]; st = np.r_[0, np.flatnonzero(np.diff(cs)) + 1]; rank = np.arange(len(cs)) - np.repeat(st, np.diff(np.r_[st, len(cs)])); out.append(idx[o][rank < want[cs]])
    return out
CAP = .99 - 1e-9
def cell_stats(a, off_all, take_all, side, ask, mp, rs, cap, do_match=True, two_way=False):
    """A13b 4: contracts whose YES ask is at the 0.99 cap are left out of the main numbers (the ones the pass marks read). They are counted and shown as
    sensitivity fields: cap_offered, cap_fires, cap_ask_sel, cap_lr, and incl_* = the same cell with the capped contracts put back.
    A13b 5: lo2, hi2 = a second interval resampling stations and years together (lib.lr_boot two-way). It never feeds a verdict word."""
    hit = a["hit"]; pay = hit if side == "yes" else 1 - hit; mside = mp if side == "yes" else 1 - mp; off = off_all & ~cap; take = take_all & ~cap; ct = take_all & cap
    r = dict(offered=int(off.sum()), fires=int(take.sum()), cap_offered=int((off_all & cap).sum()), cap_fires=int(ct.sum()), incl_fires=int(take_all.sum()))
    r["share"] = r["fires"] / r["offered"] if r["offered"] else 0.0
    if r["offered"]: pa, pr = sums(pay[off], ask[off]); r["lr_all"] = pa / pr
    if r["cap_fires"]:
        pa, pr = sums(pay[ct], ask[ct]); r["cap_lr"] = pa / pr; r["cap_ask_sel"] = float(ask[ct].mean())
        b = lr_boot(pay[take_all] * SIZE, ask[take_all] * SIZE, a["label"][take_all], None, two_way=False); r.update(incl_lr=b["lr"], incl_lo=b["lo"], incl_hi=b["hi"], incl_ask_sel=float(ask[take_all].mean()))
    if r["fires"] == 0: return r
    with np.errstate(all="ignore"): b = lr_boot(pay[take] * SIZE, ask[take] * SIZE, a["label"][take], a["st"][take] if two_way else None, two_way=two_way)
    r.update(lr=b["lr"], lo=b["lo"], hi=b["hi"], years=b["years"], word=word(b), hit_sel=float(pay[take].mean()), chance_sel=float(mside[take].mean()), ask_sel=float(ask[take].mean()))
    if two_way: r.update(lo2=b.get("lo2", np.nan), hi2=b.get("hi2", np.nan), stations=int(len(np.unique(a["st"][take]))))
    if not r["cap_fires"]: r.update(incl_lr=r["lr"], incl_lo=r["lo"], incl_hi=r["hi"], incl_ask_sel=r["ask_sel"])
    if do_match:
        ms = match_draws(band_cells(a["label"], a["month"], a["hz"], ask), take, off, rs); r["hit_match"] = float(np.mean([pay[m].mean() for m in ms])); r["chance_match"] = float(np.mean([mside[m].mean() for m in ms]))
        r["picked_off_pts"] = 100 * (r["hit_sel"] - r["hit_match"]); r["hit_minus_chance_sel_pts"] = 100 * (r["hit_sel"] - r["chance_sel"]); r["hit_minus_chance_match_pts"] = 100 * (r["hit_match"] - r["chance_match"])
    return r
SETS = (("non-held-out", lambda h: ~h), ("held-out", lambda h: h), ("all", lambda h: np.ones(len(h), bool)))
def score_frame(d, block, keys, rows, tis=TI, sides=("yes", "no"), tag=None):
    """All cells of one frame. keys: columns that define a cell besides lead (('hazard','w') or () for the pooled rows)."""
    A = asks(d); C = combos(d, block); rs = np.random.default_rng(1301); arr = dict(hit=d.hit.values.astype(np.float64), label=d.label.values.astype(np.int64), month=d.month.values.astype(np.int64), hz=d.hz.values.astype(np.int64), st=d.station.values.astype(str)); held_ = d.held.values.astype(bool); fin = np.isfinite(arr["hit"])
    for ti in tis:
        for L in sorted(np.unique(d.lead.values)):
            base = (d.ti.values == ti) & (d.lead.values == L) & fin
            if not base.any(): continue
            for sname, sf in SETS:
                sm = base & sf(held_)
                if not sm.any(): continue
                for mk, by, bch in C:
                    for side in sides:
                        ask = A[mk][side]; off = sm & np.isfinite(ask) & np.isfinite(bch); take = off & take_mask(side, bch, ask)
                        r = cell_stats(arr, off, take, side, ask, A[mk]["p"], rs, A[mk]["yes"] >= CAP, two_way=(ti == 0)); r.update(block=block, set=sname, lead=int(L), ti=int(ti), maker=mk, buyer=by, side=side, **(tag or {})); rows.append(r)
    return rows
def skill_frame(d, block, rows, tag):
    """Brier score and log loss of each chance against outcomes, with year-block intervals. Not a money result."""
    y = d.hit.values.astype(np.float64); fin = np.isfinite(y); held_ = d.held.values.astype(bool); lab = d.label.values
    P = {"E0": d.E0.values.astype(np.float64), "F " + BLOCKS[block]["g"]: d.F_m0.values.astype(np.float64), "F NBE": d.F_nbe.values.astype(np.float64)}
    for L in sorted(np.unique(d.lead.values)):
        for sname, sf in SETS:
            base = (d.ti.values == 0) & (d.lead.values == L) & fin & sf(held_)
            for nm, p in P.items():
                m = base & np.isfinite(p)
                if m.sum() < 50: continue
                pc = np.clip(p[m], 1e-4, 1 - 1e-4); e0 = np.clip(P["E0"][m], 1e-4, 1 - 1e-4); yy = y[m]; br = (pc - yy) ** 2; ll = -(yy * np.log(pc) + (1 - yy) * np.log(1 - pc)); br0 = (e0 - yy) ** 2; ll0 = -(yy * np.log(e0) + (1 - yy) * np.log(1 - e0))
                r = dict(block=block, set=sname, lead=int(L), chance=nm, n=int(m.sum()), hit_rate=float(yy.mean()), mean_chance=float(pc.mean()), **tag)
                for k, v in (("brier", br), ("logloss", ll), ("brier_minus_E0", br - br0), ("logloss_minus_E0", ll - ll0)):
                    g = gap_boot(v, lab[m]); r[k] = g["mean"]; r[k + "_lo"] = g["lo"]; r[k + "_hi"] = g["hi"]
                rows.append(r)
    return rows
SLIM = ["station", "held", "hazard", "hz", "w", "start", "label", "month", "ti", "lead", "E0", "n", "E3", "hit", "F_m0", "F_m12", "F_m24", "F_m48", "F_m12q", "F_m24q", "F_m48q", "F_nbe"]
def blocks_present(): return [b for b in BLOCKS if any(os.path.exists(f"{WORK}/chance/{BLOCKS[b]['g']}_{h}_{w}.parquet") for h in HZ3 for w in BLOCKS[b]["wd"])]
def pooled_frame(b, ti=0):
    ds = []
    for h in HZ3:
        for w in BLOCKS[b]["wd"]:
            d = load_block(b, h, w)
            if d is not None: ds.append(d.loc[d.ti == ti, SLIM]); del d; gc.collect()
    return pd.concat(ds, ignore_index=True) if ds else None
if __name__ == "__main__":
    os.makedirs(RES, exist_ok=True); trials = 0; t0 = time.time()
    for b in blocks_present():
        rows = []; sk = []; meta = dict(block=b, guidance=BLOCKS[b]["g"], groups={})
        for h in HZ3:
            for w in BLOCKS[b]["wd"]:
                d = load_block(b, h, w)
                if d is None: continue
                meta["groups"][f"{h}_{w}"] = dict(rows=len(d), labels=sorted(int(v) for v in d.label.unique()), stations=int(d.station.nunique()), nbe_rows=int(d.F_nbe.notna().sum()), nbe_labels=sorted(int(v) for v in d.label[d.F_nbe.notna()].unique()))
                score_frame(d, b, ("hazard", "w"), rows, tag=dict(hazard=h, w=int(w))); skill_frame(d, b, sk, dict(hazard=h, w=int(w))); say("scored", b, h, w, len(d), int(time.time() - t0), "s"); del d; gc.collect()
        p = pooled_frame(b)
        if p is not None: score_frame(p, b, (), rows, tis=[0], tag=dict(hazard="all", w=0)); skill_frame(p, b, sk, dict(hazard="all", w=0)); del p
        json.dump(dict(meta=meta, rows=rows), open(f"{RES}/score_{b}.json", "w"), default=float); json.dump(sk, open(f"{RES}/skill_{b}.json", "w"), default=float); trials += len(rows) + len(sk); say("block done", b, "row groups", len(rows), "skill rows", len(sk))
    json.dump(dict(trials=trials), open(f"{RES}/trials.json", "w"))
    tf = os.environ.get("A13_TRIALS", f"{HERE}/results/TRIALS.tsv")
    if tf != "none":
        L = [l for l in open(tf).read().splitlines() if l.strip()]; body = [l for l in L[1:] if not l.startswith("total\t") and not l.startswith("A13 ")]; tagp = "A13 part 2 (block S and buyer B3)" if PART == 2 else "A13 part 1 (block X, buyers B0-B2)"; body = [l for l in L[1:] if not l.startswith("total\t") and not l.startswith(tagp) and not l.startswith("A13 forecast")]; line = f"{tagp} forecast pick-off: scored row groups (maker x buyer x block x lead x hazard x window x station set x target x side) and skill rows, simulated\t{trials}"
        tot = sum(int(l.split("\t")[1]) for l in body) + trials; open(tf, "w").write("\n".join([L[0]] + body + [line, f"total\t{tot}"]) + "\n")
    print("A13-SCORE-DONE", trials, flush=True)
