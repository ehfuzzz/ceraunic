#!/opt/anaconda3/bin/python3
"""A15 fail-closed checks. Exit 4 with a CHECK-FAIL line on the first failure. Prints no scored number.
Usage: a15_check.py pre    before the A15 fit: clock on every run the A15 makers and B6 read (rule as A15 writes it), B5/B7 run = newest at or before the sale,
                           join check for B5 and B7 with counts, every stored F4 model uses the A14b rule 2 fill
       a15_check.py post   after the A15 fit, before any score: rows and parity, clock on the chance file, B6 fit audit, delete-the-future on fresh M4,
                           stale M4 and B6 chances, accounting, shuffled control for each K1 buyer"""
import json, os, subprocess, sys
from a15_lib import *
import a14_check
P = sys.executable; K1B = ["B3", "B5", "B6", "B7"]
def same(a, b, tol=2e-6): return np.isclose(np.asarray(a, np.float64), np.asarray(b, np.float64), equal_nan=True, rtol=0, atol=tol).all()
def groups(): return [(h, w) for h in HZ3 for w in WD if os.path.exists(f"{A14_WORK}/chance/{h}_{w}.parquet")]
def stations(): return [st for st in STATIONS if os.path.exists(f"{A14_WORK}/feat/{st}.parquet")]
def clock_runs(run, sale, back, hours, what):
    run = np.asarray(run, np.float64); m = np.isfinite(run) & (run >= 0); r = run[m].astype(np.int64)
    if (r > sale[m] - back).any(): stop("clock: a run later than A15's rule allows", what, int((r > sale[m] - back).sum()))
    if not np.isin(r % 24, hours).all(): stop("clock: run hour not in the frozen list", what)
    return int(m.sum())
def pre():
    sts = stations()
    if not sts: stop("no A14 feature tables")
    # 1. Clock on the inputs: A14 NBE roles (fresh n0, stale n12/24/48, B6's nb) and MEX xb; part 2 MEX m-roles (M4 fresh and stale) and MAV m0 (B7).
    n = 0; newest = 0
    for st in sts:
        f = pd.read_parquet(f"{A14_WORK}/feat/{st}.parquet", columns=["start", "lead"] + [f"{r}_run" for r in RULE15]); sale = sale_h(f.start.values, f.lead.values)
        for role, back in RULE15.items(): n += clock_runs(f[f"{role}_run"].values, sale, back, RUN_HOURS["MEX" if role == "xb" else "NBE"], f"{st} A14 role {role}")
        import pyarrow.parquet as pq
        names = pq.read_schema(f"{SRC}/feat/{st}.parquet").names; cols = [c for c in [f"MEX_m{s}_run" for s in S4] + ["MAV_m0_run"] if c in names]
        o = pd.read_parquet(f"{SRC}/feat/{st}.parquet", columns=["start", "lead"] + cols); so = sale_h(o.start.values, o.lead.values)
        for s in S4: n += clock_runs(o[f"MEX_m{s}_run"].values, so, MEXRULE[s], RUN_HOURS["MEX"], f"{st} part 2 MEX m{s}")
        for g in ("MEX", "MAV"):
            c = f"{g}_m0_run"
            if c not in o: continue
            if g == "MAV": n += clock_runs(o[c].values, so, 6, RUN_HOURS["MAV"], f"{st} part 2 MAV m0")
            rh = load_g(st, g)["run_h"]; run = o[c].values.astype(np.float64); m = np.isfinite(run) & (run >= 0)  # NaN where the product has no feature for this window or lead
            if not m.any(): continue
            nw = rh[np.clip(np.searchsorted(rh, so[m], "right") - 1, 0, None)]
            if (nw != run[m].astype(np.int64)).any(): stop("clock: the saved", g, "chance did not read the newest run at or before the sale", st, int((nw != run[m]).sum()))
            newest += int(m.sum())
    print("CLOCK-OK A15 run columns checked", n, "(Blend run + 2 h + staleness, MEX run + 6 h + staleness, B6 runs at or before the sale, MAV run + 6 h); B5/B7 saved runs equal the newest run at or before the sale on", newest, "rows", flush=True)
    # 2. Join check for B5 and B7: unique keys on both sides, so each saved chance joins to at most one scored row.
    tot = {"MEX": [0, 0, 0], "MAV": [0, 0, 0]}
    for h, w in groups():
        s = pd.read_parquet(f"{A14_WORK}/chance/{h}_{w}.parquet", columns=K5)
        if s.duplicated(K5).any(): stop("join: duplicate keys in A14's scored rows", h, w)
        line = [f"{h} {w}d scored {len(s)}"]
        for g in ("MEX", "MAV"):
            f = f"{SRC}/chance/{g}_{h}_{w}.parquet"
            if not os.path.exists(f): line.append(f"{g} no file"); continue
            x = pd.read_parquet(f, columns=K5 + ["cov_m0"])
            if x.duplicated(K5).any(): stop("join: a saved", g, "chance has duplicate keys", h, w, int(x.duplicated(K5).sum()))
            j = s.merge(x, on=K5, how="inner"); cv = int((np.nan_to_num(j.cov_m0.values.astype(np.float64)) > 0).sum())
            tot[g][0] += len(x); tot[g][1] += len(j); tot[g][2] += cv; line.append(f"{g} saved {len(x)} joined {len(j)} covered {cv}")
        print("  join", " | ".join(line), flush=True)
    print("JOIN-OK B5 (MEX) saved/joined/covered", tot["MEX"], "B7 (MAV) saved/joined/covered", tot["MAV"], "(each saved chance joins to at most one scored row)", flush=True)
    # 3. Fill: every stored F4 model was fitted with A14b rule 2.
    M4 = load_m4(); bad = [(k, Y) for k, mm in M4.items() for Y, m in mm.items() if m["fills"].get("mode") != "feature"]
    if bad: stop("fill: stored F4 models without the A14b rule 2 fill", bad[:5], len(bad))
    if sorted(M4) != sorted(f"{h}_{w}" for h, w in groups()): stop("fill: F4 model groups and A14 chance groups differ", sorted(M4))
    print("FILL-OK every stored F4 model uses A14b rule 2 (feature):", sum(len(v) for v in M4.values()), "models", flush=True); print("A15-CHECK-PRE-OK", flush=True)
def post():
    import a15_score as sc
    from a13_score import take_mask, match_draws, band_cells, sums
    M4 = load_m4(); M6 = json.load(open(f"{A15_WORK}/fit/models15.json"))
    # 4. Rows, keys and parity.
    n = 0
    for h, w in groups():
        f = f"{A15_WORK}/chance/{h}_{w}.parquet"
        if not os.path.exists(f): stop("no A15 chance file", h, w)
        x = pd.read_parquet(f, columns=K5 + ["F4", "M4r"]); n14 = pd.read_parquet(f"{A14_WORK}/chance/{h}_{w}.parquet", columns=["lead"]).shape[0]
        if len(x) != n14 or x.duplicated(K5).any(): stop("keys: A15 rows differ from A14's scored rows", h, w, len(x), n14)
        if x.F4.isna().any(): stop("parity: a scored row has no F4", h, w)
        dif = np.abs(x.M4r.values.astype(np.float64) - x.F4.values.astype(np.float64))
        if not (dif <= 2e-6).all(): stop("parity: fresh M4 differs from A14's saved F4", h, w, int((~(dif <= 2e-6)).sum()))
        n += len(x)
    print("PARITY-OK fresh M4 (Blend run + 2 h, MEX run + 6 h) equals A14's saved F4 on", n, "scored rows (largest gap under 2e-6)", flush=True)
    # 5. Clock on the chance file's run columns (every run a fresh or stale M4, B5, B6 or B7 chance read).
    n = 0; RC = {**{f"n{s}_run": (2 + s, "NBE") for s in S4}, **{f"mx{s}_run": (6 + s, "MEX") for s in S4}, "nb_run": (0, "NBE"), "xb_run": (0, "MEX"), "mav_run": (6, "MAV")}
    for h, w in groups():
        x = pd.read_parquet(f"{A15_WORK}/chance/{h}_{w}.parquet", columns=["sale_h"] + list(RC)); sale = x.sale_h.values.astype(np.int64)
        for c, (back, g) in RC.items(): n += clock_runs(x[c].values, sale, back, RUN_HOURS[g], f"{h} {w} {c}")
    print("CLOCK-OK A15 chance-file run columns checked", n, flush=True)
    # 6. B6 fit audit, as F4's.
    for k, mmL in M6.items():
        for L, mm in mmL.items():
            for Y, m in mm.items():
                if len(m["years"]) < 3 or max(m["years"]) >= int(Y) or m["fills"].get("mode") != "feature": stop("B6 fit audit: years or fill", k, L, Y, m["years"])
    h, w = "heat", 7; d = a14_fit.load_f4_rows(h, w); _, m1 = fit_b6(d, h); Ls = [L for L in sorted(m1) if m1[L]][:2]
    if not Ls: stop("B6 fit audit: no model")
    for L in Ls:
        for Y in sorted(m1[L])[:2]:
            y2 = d.hit.values.astype(np.float64).copy(); late = (d.start.values + d.w.values - 1 >= first_sale_day(Y)) | d.held.values; rs = np.random.default_rng(7); y2[late] = (rs.random(int(late.sum())) < .5).astype(float)
            r = d.lead.values == L; _, m2 = a14_fit.fit_f4(d[r].reset_index(drop=True), h, hit=y2[r])
            if not np.allclose(m1[L][Y]["b"], m2[Y]["b"], rtol=0, atol=1e-12) or m1[L][Y]["fills"] != m2[Y]["fills"]: stop("B6 fit audit: later or held-out outcomes move the model", h, w, L, Y)
            if json.dumps(M6[f"{h}_{w}"][str(L)][str(Y)]["b"]) != json.dumps(m1[L][Y]["b"]): stop("B6 fit audit: stored model differs from a refit", h, w, L, Y)
    del d; print("FIT-AUDIT-OK B6", h, w, "leads", Ls, "models", sum(len(mm) for v in M6.values() for mm in v.values()), flush=True)
    # 7. Delete-the-future: features rebuilt from tables cut at the sale give the stored fresh M4, every stale M4 and every B6 chance.
    ncmp = 0; MX = {f"MEX_m{s}_{k}": f"mx{s}_{k}" for s in S4 for k in ("stat", "cov")}
    for st, S in a14_check.future_cases():
        t2, G2, c2, f13, f2 = a14_check.rebuilt(st, S)
        x = c2.merge(f2, on=["station", "hazard", "w", "start"]).merge(f13[["hazard", "w", "start", "lead"] + [c for c in MX if c in f13]].rename(columns=MX), on=["hazard", "w", "start", "lead"], how="left")
        for (h, w), xx in x.groupby(["hazard", "w"]):
            f = f"{A15_WORK}/chance/{h}_{w}.parquet"
            if not os.path.exists(f): continue
            ch = pd.read_parquet(f, filters=[("station", "==", st)]); ch = ch[(ch.start.values.astype(np.int64) - ch.lead.values) == S]
            xx = xx.merge(ch[K5], on=K5).sort_values(K5).reset_index(drop=True); ch = ch.sort_values(K5).reset_index(drop=True)
            if len(xx) != len(ch): stop("delete-the-future: stored chance rows and the cut rebuild differ", st, S, h, w, len(xx), len(ch))
            if not len(xx): continue
            for c in [v for v in MX.values() if v not in xx]: xx[c] = np.nan
            g = M4[f"{h}_{w}"]
            if not same(f4_apply(g, xx, h, "n0", "mx0"), ch.M4r): stop("delete-the-future: fresh M4 chance moved", st, S, h, w)
            for s in SST:
                if not same(f4_apply(g, xx, h, f"n{s}", f"mx{s}", s / 24.0), ch[f"M4s{s}"]): stop("delete-the-future: stale M4 chance moved", st, S, h, w, s)
            if not same(b6_apply(M6.get(f"{h}_{w}", {}), xx, h), ch.B6): stop("delete-the-future: B6 chance moved", st, S, h, w)
            ncmp += len(xx)
    if ncmp < 20: stop("delete-the-future: too few chances compared", ncmp)
    print("DELETE-THE-FUTURE-CHANCE-OK scored rows compared", ncmp, "(each: fresh M4, stale M4 at 12, 24, 48 h, B6) station-years", a14_check.station_years(), flush=True)
    # 8. Accounting as A14: the lane's known-answer cases, then the simulator against the scorer's sums on M4 and M4h asks.
    if subprocess.run([P, f"{HERE}/mt_check.py", "accounting"], capture_output=True, text=True).stdout.count("ACCOUNTING-OK") != 1: stop("mt_check accounting cases")
    from mt_lib import sim
    p, _ = sc.pooled(); L = 7; checked = 0
    for st in sorted(p.station.unique())[:3]:
        c = p[(p.station == st) & (p.lead == L) & p.hit.notna() & (p.n >= 5)].sort_values("start").reset_index(drop=True)
        pc = np.clip(c.F4.values.astype(np.float64), .01, .99); a4 = quote(pc, c.n.values.astype(np.float64), L, SIZE, c.hazard.values)
        for nm, ask in (("M4", a4), ("M4h", half(pc, a4, "yes"))):
            tk = np.isfinite(ask) & (c.E3.values.astype(np.float64) > ask * (1 + FEE)); x = c[tk]; a = ask[tk]
            if len(x) < 20: stop("accounting: too few rows", st, nm, len(x))
            r = sim((x.start.values - L), (x.start.values + x.w.values - 1), a, x.hit.values > .5, np.zeros(len(x), int), pd.factorize(x.hazard)[0], np.zeros(len(x), int), dict(lev=1e9), 1e12, SIZE); pa, pr = sums(x.hit.values.astype(np.float64), a)
            if r["fills"] != len(x) or abs(r["paid"] - pa) > 1e-6 * max(1, pa) or abs(r["prem"] - pr) > 1e-6 * max(1, pr): stop("accounting: simulator and scorer sums differ", st, nm)
            checked += 1
    print("ACCOUNTING-OK station x maker cases", checked, flush=True)
    # 9. Shuffled control for each K1 buyer against M4@0h and M4h@0h (A14b rows): mean picked-off points within 1 where every shuffle takes 2,000+.
    A = sc.makers(p); arr = dict(hit=p.hit.values.astype(np.float64), label=p.label.values.astype(np.int64), month=p.month.values.astype(np.int64), hz=p.hz.values.astype(np.int64)); fin = np.isfinite(arr["hit"])
    grp = pd.factorize(pd.MultiIndex.from_arrays([p.label.values, p.month.values, p.hz.values, p.w.values, p.lead.values]))[0]; rs = np.random.default_rng(19); out = {}
    for by in K1B:
        bch = sc.buyer_chance(p, by)
        for mk in ("M4@0h", "M4h@0h"):
            ask = A[mk]["yes"]
            for L in sorted(np.unique(p.lead.values)):
                off = (p.lead.values == L) & fin & np.isfinite(ask) & np.isfinite(bch); v = []; n = 0  # as A14's control: capped asks not removed here
                if off.sum() < 2000: out[f"{mk} {by} lead {L}"] = dict(fires=0, mean=None); continue
                idx = np.flatnonzero(off); gi = grp[idx]
                for s in range(5):
                    o = np.lexsort((rs.random(len(idx)), gi)); o2 = np.lexsort((rs.random(len(idx)), gi)); sh = np.full(len(p), np.nan); sh[idx[o]] = bch[idx[o2]]
                    take = off & take_mask("yes", sh, ask); n = int(take.sum())
                    if n < 2000: v = []; break
                    m = match_draws(band_cells(arr["label"], arr["month"], arr["hz"], ask), take, off, rs, 1)[0]; v.append(100 * (arr["hit"][take].mean() - arr["hit"][m].mean()))
                out[f"{mk} {by} lead {L}"] = dict(fires=n, mean=(float(np.mean(v)) if v else None))
                if v and abs(np.mean(v)) > 1: json.dump(out, open(f"{A15_RES}/control.json", "w"), indent=1); stop("shuffled control not within 1 point", mk, by, "lead", L, "mean points", round(float(np.mean(v)), 2), "fires", n)
    json.dump(out, open(f"{A15_RES}/control.json", "w"), indent=1); used = [k for k, v in out.items() if v["mean"] is not None]
    print("CONTROL-OK cells with 2,000+ fires:", len(used), "of", len(out), "largest absolute mean, points:", (round(max(abs(out[k]["mean"]) for k in used), 2) if used else "n/a"), flush=True); print("A15-CHECK-POST-OK", flush=True)
if __name__ == "__main__":
    os.makedirs(A15_RES, exist_ok=True); {"pre": pre, "post": post}[sys.argv[1]]()
