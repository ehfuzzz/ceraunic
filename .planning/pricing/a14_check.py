#!/opt/anaconda3/bin/python3
"""A14 fail-closed checks. Exit 4 with a CHECK-FAIL line on the first failure. Prints no scored number.
Usage: a14_check.py pre    after the A14 feature tables, before F4: A13's own pre checks on part 2, keys, extended clock, units of the spread shift, delete-the-future on features
       a14_check.py post   after F4, before any score: F4 fit audit, parity with part 2's B3, delete-the-future on every chance, accounting, shuffled control"""
import csv, glob, gzip, io, json, os, subprocess, sys, datetime as dt
from a14_lib import *
import a13_check, a14_feat, a14_fit
FAKE = bool(os.environ.get("A13_FAKE")); P = sys.executable
RULE = {**{f"n{s}": 2 + s for s in NS}, "n6": 6, "nb": 0, "xb": 0}  # hours before the sale: A14 M3 run + 2 h + staleness; A13's 6-hour rule; B4 runs at or before the sale
def same(a, b, tol=1e-6): return np.isclose(np.asarray(a, np.float64), np.asarray(b, np.float64), equal_nan=True, rtol=0, atol=tol).all()
def have(): return [st for st in STATIONS if os.path.exists(f"{A14_WORK}/feat/{st}.parquet")]
def station_years(k=3, seed=13):
    """Three station-years, seeded as A13's check, drawn from the station-labels A14 scores (part 2's NBE chance rows), so every case has A14 chances to compare."""
    lab = pd.read_parquet(f"{SRC}/chance/NBE_heat_7.parquet", columns=["station", "label"]).drop_duplicates().sort_values(["station", "label"]); pool = [(r.station, int(r.label)) for r in lab.itertuples()]
    rs = np.random.default_rng(seed); return [pool[i] for i in rs.choice(len(pool), size=min(k, len(pool)), replace=False)]
def future_cases(seed=13, per=6):
    rs = np.random.default_rng(seed + 1); out = []
    for st, y in station_years(seed=seed):
        a, b = day(dt.date(y, 1, 1)), day(dt.date(y, 12, 31)); out += [(st, int(S)) for S in rs.integers(a, b - 20, per)]
    return out
def rebuilt(st, S):
    """Contracts and A14 features for sale day S, from tables cut at 18Z on S (A13's cut: outcomes from S blanked, runs after the sale removed)."""
    t2, G2 = a13_check.cut_tables(st, S); c2, f13 = a13_check.rows_at_sale(st, S, t2, G2); F = []
    for (h, w), x in c2[["hazard", "w", "start"]].drop_duplicates().groupby(["hazard", "w"]):
        for L in LEADS:
            s = np.array(sorted(v for v in x.start.values if v - L == S), np.int64)
            if not len(s): continue
            f = dict(station=st, hazard=h, w=np.int8(w), start=s.astype(np.int32), lead=np.int8(L)); f.update(feat_rows(G2, h, int(w), s, L)); f = pd.DataFrame(f); F.append(f[keep_rows(f)])
    return t2, G2, c2, f13, (pd.concat(F, ignore_index=True) if F else pd.DataFrame(columns=KW))
def pre():
    sts = have()
    if not sts: stop("no A14 feature tables")
    # 1. A13's own pre-fit checks, re-run on part 2's book and tables (read-only; any file they write goes to A14's results).
    r = subprocess.run([P, f"{HERE}/a13_check.py", "pre"], capture_output=True, text=True, env=dict(os.environ, A13_RES=A14_RES))
    lines = [l for l in r.stdout.splitlines() if "-OK" in l or "SKIPPED" in l or "CHECK-FAIL" in l]
    for l in lines: print("  a13_check pre:", l, flush=True)
    if r.returncode or "A13-CHECK-PRE-OK" not in r.stdout: stop("A13's pre checks on part 2", (r.stdout + r.stderr)[-500:])
    # 2. Keys: no duplicate A14 feature rows; nb is part 2's NBE_b and xb reads part 2's MEX m0 run, row for row.
    nrow = 0; nx = 0; xdiff = 0
    for st in sts:
        f = pd.read_parquet(f"{A14_WORK}/feat/{st}.parquet")
        if f.duplicated(KW).any(): stop("keys: duplicate A14 feature rows", st)
        o = pd.read_parquet(f"{SRC}/feat/{st}.parquet", columns=KW + ["NBE_b_stat", "NBE_b_cov", "NBE_b_spr", "NBE_b_run", "MEX_m0_run"]); o = o[o.NBE_b_run >= 0]
        m = o.merge(f[KW + ["nb_stat", "nb_cov", "nb_spr", "nb_run", "xb_run"]], on=KW, how="left")
        if m.nb_run.isna().any(): stop("keys: a part 2 NBE buyer row is missing from the A14 features", st, int(m.nb_run.isna().sum()))
        for a, b in (("nb_stat", "NBE_b_stat"), ("nb_cov", "NBE_b_cov"), ("nb_spr", "NBE_b_spr"), ("nb_run", "NBE_b_run")):
            if not same(m[a], m[b]): stop("keys: A14 nb differs from part 2's NBE_b", st, a)
        z = m.MEX_m0_run.notna(); xdiff += int((m.xb_run[z].values != m.MEX_m0_run[z].values).sum()); nx += int(z.sum()); nrow += len(m)
    if xdiff: stop("keys: B4's MEX run differs from part 2's MEX m0 run", xdiff, "of", nx)
    print("KEYS-OK A14 feature tables", len(sts), "stations; nb equals part 2 NBE_b on", nrow, "rows; xb run equals MEX m0 run on", nx, "rows", flush=True)
    # 3. Extended clock: every new run column at or before (sale - its hours), run hours in the frozen list; part 2's MEX m-roles (M3e piece c) at run + 6 h + staleness.
    n = 0
    for st in sts:
        f = pd.read_parquet(f"{A14_WORK}/feat/{st}.parquet"); sale = sale_h(f.start.values, f.lead.values)
        for role, (g, back) in ROLE14.items():
            run = f[f"{role}_run"].values.astype(np.int64); m = run >= 0; n += int(m.sum())
            lim = sale[m] - RULE[role]  # the rule as A14 writes it, not the code's own role table (a planted leak in ROLE14 must fail here)
            if (run[m] > lim).any(): stop("clock: a run later than its rule allows", st, role, int((run[m] > lim).sum()))
            if not np.isin(run[m] % 24, RUN_HOURS[g]).all(): stop("clock: run hour not in the frozen list", st, role)
        o = pd.read_parquet(f"{SRC}/feat/{st}.parquet", columns=["start", "lead"] + [f"MEX_m{s}_run" for s in S4]); so = sale_h(o.start.values, o.lead.values)
        for s in S4:
            run = o[f"MEX_m{s}_run"].values.astype(np.int64); m = run >= 0; n += int(m.sum())
            if (run[m] + 6 + s > so[m]).any(): stop("clock: MEX piece run later than run + 6 h + staleness allows", st, s)
    print("CLOCK-OK A14 run columns checked", n, "(NBE maker run + 2 h + staleness, 6-hour sensitivity, B4 runs at or before the sale, MEX piece run + 6 h + staleness)", flush=True)
    # 4. Units where touched: the spread used to move the statistic (piece d) is the raw XND in deg F x 5/9.
    if FAKE: print("UNITS-SKIPPED fake data has no raw report", flush=True)
    else:
        rs = np.random.default_rng(31); done = 0; tries = 0
        while done < 30 and tries < 200:
            tries += 1; st = sts[rs.integers(len(sts))]; files = sorted(glob.glob(f"{ROOT}/raw/mos/NBE/{st}_202[1-5].csv.gz"))
            d = pd.read_csv(files[rs.integers(len(files))], low_memory=False, usecols=["runtime", "ftime", "xnd"]); d = d[pd.to_numeric(d.xnd, errors="coerce").notna()]
            rt = pd.to_datetime(d.runtime, format="ISO8601"); ft = pd.to_datetime(d.ftime, format="ISO8601"); d = d[rt.dt.hour.isin((1, 13)).values & ft.dt.hour.isin((0, 12)).values & (ft.dt.minute == 0).values]
            if not len(d): continue
            z = np.load(f"{SRC}/tab/{st}_NBE.npz");
            for _ in range(3):
                r = d.iloc[rs.integers(len(d))]; run = int((pd.Timestamp(r.runtime) - pd.Timestamp(EPOCH)).total_seconds() // 3600); fts = pd.Timestamp(r.ftime); fd = (fts.normalize() - pd.Timestamp(EPOCH)).days
                i = np.searchsorted(z["run_h"], run)
                if i >= len(z["run_h"]) or z["run_h"][i] != run: stop("units: raw NBE run not in the table", st, r.runtime)
                k = fd - 1 - run // 24 if fts.hour == 0 else fd - run // 24; arr = z["SH"] if fts.hour == 0 else z["SL"]
                if not 0 <= k <= K: continue
                if abs(float(arr[i, k]) - float(r.xnd) * 5 / 9) > .006: stop("units: table spread is not raw XND x 5/9", st, r.runtime, r.ftime)
                done += 1
        if done < 30: stop("units: fewer than 30 spread values checked", done)
        print("UNITS-OK raw XND rows checked against the table spread", done, flush=True)
    # 5. Delete-the-future on features: rebuilt from tables cut at the sale, both directions.
    ncmp = 0
    for st, S in future_cases():
        _, _, c2, _, f2 = rebuilt(st, S); f = pd.read_parquet(f"{A14_WORK}/feat/{st}.parquet"); f = f[(f.start.values.astype(np.int64) - f.lead.values) == S]
        if len(f) != len(f2): stop("delete-the-future: the A14 feature table and the cut rebuild hold different rows", st, S, len(f), len(f2))
        a = f.sort_values(KW).reset_index(drop=True); b = f2.sort_values(KW).reset_index(drop=True)
        if not (a[KW].astype(str).values == b[KW].astype(str).values).all(): stop("delete-the-future: feature keys differ", st, S)
        for col in [c for c in b.columns if c not in KW]:
            if not same(a[col], b[col]): stop("delete-the-future: forecast feature moved", st, S, col)
        ncmp += len(b)
    if ncmp < 20: stop("delete-the-future: too few rows compared", ncmp)
    print("DELETE-THE-FUTURE-OK A14 feature rows compared", ncmp, "sale days", len(future_cases()), "station-years", station_years(), flush=True); print("A14-CHECK-PRE-OK", flush=True)
def mex_chance(MM, h, w, G2, start, lead, label, line, e0, s):
    """Part 2's MEX model F on the cut tables, as a13_fit.fit_group: role m{s}, lead + s/24 for s > 0. Returns (chance, covered)."""
    stat, cov, _, _ = features(G2["MEX"], h, start, w, int(lead[0]), f"m{s}"); p = e0.astype(np.float64).copy(); ok = np.zeros(len(p), bool)
    for i in range(len(p)):
        m = MM.get(f"MEX_{h}_{w}", {}).get(str(int(label[i])))
        if m is None or not cov[i] > 0: continue
        p[i] = predict(m, xmat([stat[i]], [line[i]], [cov[i]], [e0[i]], [lead[i] + s / 24.0]))[0]; ok[i] = True
    return p, ok
def post():
    import a14_score as sc
    M = load_models(); M4 = json.load(open(f"{A14_WORK}/fit/models14.json"))
    # 6. F4 fit audit: years before Y only, at least 3; outcomes after the cut and on held-out stations do not move the weights; stored = refit.
    for k, mm in M4.items():
        for Y, m in mm.items():
            if len(m["years"]) < 3 or max(m["years"]) >= int(Y): stop("F4 fit audit: years", k, Y, m["years"])
    h, w = "heat", 7; d = a14_fit.load_f4_rows(h, w); _, m1 = a14_fit.fit_f4(d, h); Ys = sorted(m1)[:2]
    if not Ys: stop("F4 fit audit: no model")
    for Y in Ys:
        y2 = d.hit.values.astype(np.float64).copy(); late = (d.start.values + d.w.values - 1 >= first_sale_day(Y)) | d.held.values; rs = np.random.default_rng(7); y2[late] = (rs.random(int(late.sum())) < .5).astype(float)
        _, m2 = a14_fit.fit_f4(d, h, hit=y2)
        if not np.allclose(m1[Y]["b"], m2[Y]["b"], rtol=0, atol=1e-12) or m1[Y]["fills"] != m2[Y]["fills"]: stop("F4 fit audit: later or held-out outcomes move the model", h, w, Y)
        if json.dumps(M4[f"{h}_{w}"][str(Y)]["b"]) != json.dumps(m1[Y]["b"]): stop("F4 fit audit: stored model differs from a refit", h, w, Y)
    del d; print("FIT-AUDIT-OK F4", h, w, Ys, "models", sum(len(v) for v in M4.values()), flush=True)
    # 7. Parity: M3 fresh (unclipped) equals part 2's saved B3 chance on every scored row.
    n = 0
    for h in HZ3:
        for w in WD:
            f = f"{A14_WORK}/chance/{h}_{w}.parquet"
            if not os.path.exists(f): continue
            x = pd.read_parquet(f, columns=["P0", "F_b", "F4", "label"])
            if x.P0.isna().any() or x.F_b.isna().any(): stop("parity: a scored row has no M3 or no B3 chance", h, w)
            dif = np.abs(x.P0.values.astype(np.float64) - x.F_b.values.astype(np.float64))
            if dif.max() > 2e-6: stop("parity: M3 fresh differs from part 2's B3 chance", h, w, "rows", int((dif > 2e-6).sum()), "largest", float(dif.max()))
            if x.F4.isna().any(): stop("parity: a scored row has no B4 chance", h, w, int(x.F4.isna().sum()))
            n += len(x)
    print("PARITY-OK M3 fresh equals part 2's B3 chance on", n, "scored rows (largest gap under 2e-6)", flush=True)
    # 8. Delete-the-future on every chance: features from cut tables, part 2's models and F4, give the stored M3, M3e and B4 chances.
    ncmp = 0
    for st, S in future_cases():
        t2, G2, c2, _, f2 = rebuilt(st, S); x = c2.merge(f2, on=["station", "hazard", "w", "start"])
        for (h, w), xx in x.groupby(["hazard", "w"]):
            ch = pd.read_parquet(f"{A14_WORK}/chance/{h}_{w}.parquet", filters=[("station", "==", st)]); ch = ch[(ch.start.values.astype(np.int64) - ch.lead.values) == S]
            xx = xx.merge(ch[K5], on=K5).sort_values(K5).reset_index(drop=True); ch = ch.sort_values(K5).reset_index(drop=True)
            if len(xx) != len(ch): stop("delete-the-future: stored chance rows and the cut rebuild differ", st, S, h, w, len(xx), len(ch))
            if not len(xx): continue
            pc = nbe_pieces(xx, M, h, int(w)); e0 = xx.E0.values.astype(np.float64)
            for s in NS + [6]:
                if not same(pc[f"P{s}"], ch[f"P{s}"], 2e-6): stop("delete-the-future: M3 chance moved", st, S, h, w, s)
            for s in S4:
                mex = np.full(len(xx), np.nan); mok = np.zeros(len(xx), bool)
                for L in np.unique(xx.lead.values):
                    r = xx.lead.values == L; p, ok = mex_chance(M, h, int(w), G2, xx.start.values[r].astype(np.int64), xx.lead.values[r].astype(np.float64), xx.label.values[r], xx.line.values[r], e0[r], s); mex[r] = p; mok[r] = ok
                st_m = ch[f"F_m{s}q" if s else "F_m0"].values.astype(np.float64); cm = np.nan_to_num(ch[f"cov_m{s}"].values.astype(np.float64)) > 0
                if not (mok == cm).all() or not same(np.where(mok, mex, np.nan), np.where(cm, st_m, np.nan), 2e-6): stop("delete-the-future: MEX piece moved", st, S, h, w, s)
                ey, en = envelope(pc, mex, mok, e0, s)
                if not same(ey, ch[f"EY{s}"], 2e-6) or not same(en, ch[f"EN{s}"], 2e-6): stop("delete-the-future: M3e envelope moved", st, S, h, w, s)
            p4 = np.full(len(xx), np.nan)
            for Y in np.unique(xx.label.values):
                m = M4.get(f"{h}_{w}", {}).get(str(int(Y)))
                if m is None: continue
                r = xx.label.values == Y; X, anyc = f4_X(xx[r], h, m["fills"]); p = e0[r].copy(); p[anyc] = predict(m, X[anyc]); p4[r] = p
            if not same(p4, ch.F4, 2e-6): stop("delete-the-future: B4 chance moved", st, S, h, w)
            ncmp += len(xx)
    if ncmp < 20: stop("delete-the-future: too few chances compared", ncmp)
    print("DELETE-THE-FUTURE-CHANCE-OK scored rows compared", ncmp, "(each: M3 at 6 runs, the 6-hour row, MEX piece at 4 staleness, M3e both sides at 4 staleness, B4)", flush=True)
    # 9. Accounting: the lane's known-answer cases, then the simulator against the scorer's sums on M3 and M3e asks.
    if subprocess.run([P, f"{HERE}/mt_check.py", "accounting"], capture_output=True, text=True).stdout.count("ACCOUNTING-OK") != 1: stop("mt_check accounting cases")
    from mt_lib import sim
    from a13_score import sums
    p, _ = sc.pooled(live=False); L = 7; checked = 0
    for st in sorted(p.station.unique())[:3]:
        c = p[(p.station == st) & (p.lead == L) & p.hit.notna() & (p.n >= 5)].sort_values("start").reset_index(drop=True)
        for col in ("P0", "EY0"):
            ask = quote(np.clip(c[col].values.astype(np.float64), .01, .99), c.n.values.astype(np.float64), L, SIZE, c.hazard.values); tk = np.isfinite(ask) & take_mask_e3(c, ask); x = c[tk]; a = ask[tk]
            if len(x) < 20: stop("accounting: too few rows", st, col, len(x))
            r = sim((x.start.values - L), (x.start.values + x.w.values - 1), a, x.hit.values > .5, np.zeros(len(x), int), pd.factorize(x.hazard)[0], np.zeros(len(x), int), dict(lev=1e9), 1e12, SIZE); pa, pr = sums(x.hit.values.astype(np.float64), a)
            if r["fills"] != len(x) or abs(r["paid"] - pa) > 1e-6 * max(1, pa) or abs(r["prem"] - pr) > 1e-6 * max(1, pr): stop("accounting: simulator and scorer sums differ", st, col)
            checked += 1
    del p; print("ACCOUNTING-OK station x maker cases", checked, flush=True)
    # 10. Shuffled control: B4's chance shuffled inside label, month, hazard, window and lead; 5 shuffles; mean picked-off points within 1 where every shuffle fires 2,000+.
    out = {}
    for tagname, live in (("as written", False), ("A14b rows", True)):
        p, _ = sc.pooled(live=live); A = sc.makers(p); arr = dict(hit=p.hit.values.astype(np.float64), label=p.label.values.astype(np.int64), month=p.month.values.astype(np.int64), hz=p.hz.values.astype(np.int64)); fin = np.isfinite(arr["hit"])
        grp = pd.factorize(pd.MultiIndex.from_arrays([p.label.values, p.month.values, p.hz.values, p.w.values, p.lead.values]))[0]; rs = np.random.default_rng(19); bch = p.F4.values.astype(np.float64)
        import a13_score as s13
        for mk in ("M3@0h", "M3e@0h"):
            ask = A[mk]["yes"]
            for L in sorted(np.unique(p.lead.values)):
                off = (p.lead.values == L) & fin & np.isfinite(ask) & np.isfinite(bch); v = []; n = 0
                if off.sum() < 2000: out[f"{tagname} {mk} B4 lead {L}"] = dict(fires=0, mean=None); continue
                idx = np.flatnonzero(off); gi = grp[idx]
                for s in range(5):
                    o = np.lexsort((rs.random(len(idx)), gi)); o2 = np.lexsort((rs.random(len(idx)), gi)); sh = np.full(len(p), np.nan); sh[idx[o]] = bch[idx[o2]]
                    take = off & s13.take_mask("yes", sh, ask); n = int(take.sum())
                    if n < 2000: v = []; break
                    m = s13.match_draws(s13.band_cells(arr["label"], arr["month"], arr["hz"], ask), take, off, rs, 1)[0]; v.append(100 * (arr["hit"][take].mean() - arr["hit"][m].mean()))
                out[f"{tagname} {mk} B4 lead {L}"] = dict(fires=n, mean=(float(np.mean(v)) if v else None))
                if v and abs(np.mean(v)) > 1: json.dump(out, open(f"{A14_RES}/control.json", "w"), indent=1); stop("shuffled control not within 1 point", tagname, mk, "lead", L, "mean points", round(float(np.mean(v)), 2), "fires", n)
        del p, A
    os.makedirs(A14_RES, exist_ok=True); json.dump(out, open(f"{A14_RES}/control.json", "w"), indent=1); used = [k for k, v in out.items() if v["mean"] is not None]
    print("CONTROL-OK cells with 2,000+ fires:", len(used), "of", len(out), "largest absolute mean, points:", (round(max(abs(out[k]["mean"]) for k in used), 2) if used else "n/a"), flush=True); print("A14-CHECK-POST-OK", flush=True)
CAP_ = .99 - 1e-9
def take_mask_e3(c, ask): return c.E3.values.astype(np.float64) > ask * (1 + FEE)
if __name__ == "__main__":
    os.makedirs(A14_RES, exist_ok=True); {"pre": pre, "post": post}[sys.argv[1]]()
