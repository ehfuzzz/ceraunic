#!/opt/anaconda3/bin/python3
"""A13 fail-closed checks. Exit 4 with a CHECK-FAIL line on the first failure. Prints no scored number.
Usage: a13_check.py pre    before any fit: accounting, clock, delete-the-future, units, keys, climate-rule parity
       a13_check.py post   after the fit, before any score: shuffled control, delete-the-future on the fitted chance, fit audit"""
import csv, glob, gzip, io, json, os, subprocess, sys, datetime as dt
import numpy as np, pandas as pd
from a13_lib import *
import a13_book, a13_fit
FAKE = bool(os.environ.get("A13_FAKE")); P = sys.executable
def have(): return [st for st in STATIONS if os.path.exists(f"{WORK}/book/{st}.parquet")]
def station_years(k=3, seed=13):
    """Three station-years, seeded, from station-labels that have guidance features."""
    rs = np.random.default_rng(seed); pool = []
    for st in have():
        lab = pd.read_parquet(f"{WORK}/book/{st}.parquet", columns=["label"]).label.unique()
        pool += [(st, int(y)) for y in sorted(lab)[1:]]
    return [pool[i] for i in rs.choice(len(pool), size=min(k, len(pool)), replace=False)]
def cut_tables(st, S):
    """Tables as they were at 18Z on sale day S: outcomes on or after S blanked, forecast runs issued after the sale removed."""
    t, G = a13_book.load_tables(st); i = (date_of(S) - t["start"]).days; t2 = dict(t)
    for k in ("tmax", "tmin", "rain"): a = t[k].copy(); a[max(i, 0):] = np.nan; t2[k] = a
    G2 = {}
    for g, x in G.items():
        if g not in scope(): continue
        m = x["run_h"] <= S * 24 + 18; G2[g] = {k: (v[m] if k != "run_h" else v[m]) for k, v in x.items()}
    return t2, G2
def future_cases(seed=13, per=6):
    rs = np.random.default_rng(seed + 1); out = []
    for st, y in station_years(seed=seed):
        a, b = day(dt.date(y, 1, 1)), day(dt.date(y, 12, 31)); out += [(st, int(S)) for S in rs.integers(a, b - 20, per)]
    return out
def rows_at_sale(st, S, t2, G2):
    """Contracts and features sold on day S, rebuilt from the cut tables."""
    C = []; F = []
    for h in HZ3:
        for w in WD:
            starts = [date_of(S + L) for L in LEADS if (S + L) % w == 0]
            if not starts: continue
            c, _ = climate_rows(st, t2, h, w, starts, t2["first_label"], t2["last"]); C.append(c)
            for L in LEADS:
                if (S + L) % w: continue
                f = dict(hazard=h, w=w, start=S + L, lead=L)
                for g in G2:
                    if w not in GRID[g]["wd"] or L not in GRID[g]["leads"]: continue
                    for role in ROLES[g]:
                        stat, cov, spr, run = features(G2[g], h, np.array([S + L]), w, L, role); f[f"{g}_{role}_stat"] = stat[0]; f[f"{g}_{role}_cov"] = cov[0]; f[f"{g}_{role}_run"] = run[0]
                        if g == "NBE": f[f"{g}_{role}_spr"] = spr[0]
                if len(f) > 4: F.append(f)
    return pd.concat(C, ignore_index=True), pd.DataFrame(F)
def same(a, b): return np.isclose(np.asarray(a, np.float64), np.asarray(b, np.float64), equal_nan=True, rtol=0, atol=1e-6).all()
def pre():
    sts = have()
    if not sts: stop("no book")
    # 1. Accounting. The lane's known-answer cases, then the same simulator against this book's sums.
    if subprocess.run([P, f"{HERE}/mt_check.py", "accounting"], capture_output=True, text=True).stdout.count("ACCOUNTING-OK") != 1: stop("mt_check accounting cases")
    from mt_lib import sim
    from a13_score import sums, take_mask
    for st in sts[:3]:
        c = pd.read_parquet(f"{WORK}/book/{st}.parquet"); c = c[(c.ti == 0) & c.hit.notna() & (c.n >= 5)].sort_values("start").reset_index(drop=True); L = 7
        ask = quote(c.E0.values.astype(np.float64), c.n.values.astype(np.float64), L, SIZE, c.hazard.values); tk = np.isfinite(ask) & take_mask("yes", c.E3.values.astype(np.float64), ask); x = c[tk]; a = ask[tk]
        if len(x) < 20: stop("accounting: too few rows on this book", st, len(x))
        r = sim((x.start.values - L), (x.start.values + x.w.values - 1), a, x.hit.values > .5, np.zeros(len(x), int), pd.factorize(x.hazard)[0], np.zeros(len(x), int), dict(lev=1e9), 1e12, SIZE); pa, pr = sums(x.hit.values.astype(np.float64), a)
        if r["fills"] != len(x) or abs(r["paid"] - pa) > 1e-6 * max(1, pa) or abs(r["prem"] - pr) > 1e-6 * max(1, pr): stop("accounting: simulator and scorer sums differ on this book", st)
    print("ACCOUNTING-OK on", len(sts[:3]), "stations", flush=True)
    # 2. Clock. Every forecast row used: maker run + 6 h + staleness <= sale, buyer run <= sale, and only the allowed run hours.
    nrows = 0
    for st in sts:
        f = pd.read_parquet(f"{WORK}/feat/{st}.parquet"); sale = (f.start.values.astype(np.int64) - f.lead.values) * 24 + 18
        for g in ROLES:
            for role in ROLES[g]:
                c = f"{g}_{role}_run"
                if c not in f: continue
                run = f[c].values.astype(np.float64); m = np.isfinite(run) & (run >= 0); run = run[m].astype(np.int64); nrows += int(m.sum())
                lim = sale[m] if role == "b" else sale[m] - 6 - int(role[1:])
                if (run > lim).any(): stop("clock: a run later than allowed", st, g, role, int((run > lim).sum()))
                if not np.isin(run % 24, RUN_HOURS[g]).all(): stop("clock: run hour not in the frozen list", st, g)
                if role != "b" and int(role[1:]) == 0 and ((lim - run) < 0).any(): stop("clock sign", st)
    print("CLOCK-OK forecast rows checked", nrows, flush=True)
    # 3. Delete-the-future on three station-years: with everything after the sale removed, line, E0, n, E3 and every guidance feature are unchanged.
    ncmp = 0
    for st, S in future_cases():
        t2, G2 = cut_tables(st, S); c2, f2 = rows_at_sale(st, S, t2, G2)
        c = pd.read_parquet(f"{WORK}/book/{st}.parquet"); f = pd.read_parquet(f"{WORK}/feat/{st}.parquet"); K5 = ["hazard", "w", "start", "ti"]; K4 = ["hazard", "w", "start", "lead"]; K3 = ["hazard", "w", "start"]
        # A13e.md (2026-11-11, before any fit): the book keeps guidance features only for windows with an offered contract, so the rebuilt features are cut to the
        # rebuilt offered windows too. Both directions are now compared: the book may hold no contract or feature row for this sale that the cut rebuild lacks.
        f2 = f2.merge(c2[K3].drop_duplicates(), on=K3); cand = pd.DataFrame([(h, w, S + L) for h in HZ3 for w in WD for L in LEADS if (S + L) % w == 0], columns=K3).drop_duplicates()
        if len(c.merge(cand, on=K3)) != len(c2): stop("delete-the-future: the book and the cut rebuild offer different contracts", st, S, len(c.merge(cand, on=K3)), len(c2))
        if int((f.start.values.astype(np.int64) - f.lead.values.astype(np.int64) == S).sum()) != len(f2): stop("delete-the-future: the book and the cut rebuild hold different feature rows", st, S)
        a = c.merge(c2[K5], on=K5).sort_values(K5).reset_index(drop=True); b = c2.sort_values(K5).reset_index(drop=True)
        if len(a) != len(b) or len(b) == 0: stop("delete-the-future: contract sets differ", st, S, len(a), len(b))
        for col in ("line", "E0", "n", "E3"):
            if not same(a[col], b[col]): stop("delete-the-future: climate column moved", st, S, col)
        fa = f.merge(f2[K4], on=K4).sort_values(K4).reset_index(drop=True); fb = f2.sort_values(K4).reset_index(drop=True)
        if len(fa) != len(fb): stop("delete-the-future: feature sets differ", st, S)
        for col in [x for x in fb.columns if x not in K4]:
            if col in fa and not same(fa[col], fb[col]): stop("delete-the-future: forecast feature moved", st, S, col)
        ncmp += len(b) + len(fb)
    print("DELETE-THE-FUTURE-OK rows compared", ncmp, "cases", len(future_cases()), flush=True)
    # 4. Units: 30 random station-days, raw report value re-read from the cached file and converted by hand.
    if FAKE: print("UNITS-SKIPPED fake data has no raw report", flush=True)
    else:
        rs = np.random.default_rng(29); done = 0; tries = 0
        while done < 30 and tries < 3000:
            tries += 1; st = sts[rs.integers(len(sts))]; files = sorted(glob.glob(f"{ROOT}/raw/cli/{st}_*.csv.gz"))
            if not files: stop("units: no raw file", st)
            recs = list(csv.DictReader(io.StringIO(gzip.open(files[rs.integers(len(files))], "rt").read())))
            if not recs: continue
            r = recs[rs.integers(len(recs))]; z = np.load(f"{WORK}/tab/{st}_cli.npz"); i = (dt.date.fromisoformat(r["valid"][:10]) - dt.date.fromisoformat(str(z["start"]))).days; good = 0
            for raw, col, kind in ((r["high"], "tmax", "t"), (r["low"], "tmin", "t"), (r["precip"], "rain", "p")):
                raw = raw.strip()
                if raw in ("", "M"):
                    if np.isfinite(z[col][i]): stop("units: missing in the report but a value in the table", st, r["valid"], col)
                    continue
                exact = 0.0 if raw == "T" else ((float(raw) - 32.0) * 5.0 / 9.0 if kind == "t" else float(raw) * 25.4)
                if not abs(float(z[col][i]) - exact) <= .05 + 1e-6: stop("units: table value is not the report value converted", st, r["valid"], col)
                good += 1
            if good == 3: done += 1
        if done < 30: stop("units: could not find 30 complete station-days")
        print("UNITS-OK station-days", done, flush=True)
    # 5. Keys: no duplicate station, run, valid-time rows in the archive files; no duplicate contracts.
    for st in sts:
        if not FAKE:
            m = json.load(open(f"{WORK}/tab/meta_{st}.json"))
            if m["cli_dups"]: stop("keys: duplicate CLI days", st, m["cli_dups"])
            for g in scope():
                # A13 as written: any repeat fails. A13D_DROP_IDENTICAL_REPEATS=1 is set only if an addendum accepts A13d-PROPOSED.md: identical repeats are dropped and counted, repeats that disagree still fail.
                relaxed = os.environ.get("A13D_DROP_IDENTICAL_REPEATS") == "1"
                if m.get(g) and ((m[g]["dups_in_file"] and not relaxed) or m[g].get("dups_used_conflicts", 0) or m[g]["boundary_conflicts"]): stop("keys: duplicate station, run, valid-time rows", st, g, "repeats in the archive files", m[g]["dups_in_file"], "repeats that disagree, among rows used", m[g].get("dups_used_conflicts", 0), "year-boundary conflicts", m[g]["boundary_conflicts"])
        if pd.read_parquet(f"{WORK}/book/{st}.parquet", columns=["station", "hazard", "w", "start", "ti"]).duplicated().any(): stop("keys: duplicate contracts", st)
        if pd.read_parquet(f"{WORK}/feat/{st}.parquet", columns=["station", "hazard", "w", "start", "lead"]).duplicated().any(): stop("keys: duplicate feature rows", st)
        for g in scope():
            G = load_g(st, g)
            if len(G["run_h"]) and (np.diff(G["run_h"]) <= 0).any(): stop("keys: runs not unique", st, g)
    print("KEYS-OK stations", len(sts), flush=True)
    # 6. Parity of the climate rule: this book's code on a POWER city gives the main book's line, E0, n, E3 and outcome, row for row.
    import core
    cid = "newyork"; t = core.load_power(cid); a = core.run_city(cid, t, [], HZ3, 1981, range(2010, 2020), t["n"]); a = a[a.ti.isin(TI) & a.line.notna()].copy(); a["start"] = [day(dt.date(int(y), core.STARTS[s][0], core.STARTS[s][1])) for y, s in zip(a.label, a.st)]
    b = pd.concat([climate_rows(cid, t, h, 7, [dt.date(y, m, d) for y in range(2010, 2020) for (m, d) in core.STARTS], 1981, t["n"])[0] for h in HZ3]); m = a.merge(b, on=["hazard", "start", "ti"], suffixes=("_c", "_m"), how="outer", indicator=True)
    if len(m) < 1500 or (m._merge != "both").any(): stop("parity: contract sets differ")
    for col in ("line", "E0", "n", "E3", "hit"):
        if not same(m[col + "_c"], m[col + "_m"]): stop("parity: column differs from the main book", col)
    print("PARITY-OK rows", len(m), flush=True); print("A13-CHECK-PRE-OK", flush=True)
def post():
    import a13_score as sc
    blocks = sc.blocks_present()
    if not blocks: stop("no fitted chance files")
    models = json.load(open(f"{WORK}/fit/models.json"))
    # 7. Fit audit: every model used label years before its own only, at least three of them.
    for k, mm in models.items():
        for Y, m in mm.items():
            if len(m["years"]) < 3 or max(m["years"]) >= int(Y): stop("fit audit: years", k, Y, m["years"])
    # 8. The fit cannot see the future or the held-out stations: scramble both, refit, same numbers.
    g = BLOCKS[blocks[0]]["g"]; h = "heat"; w = max(GRID[g]["wd"]); d = a13_fit.load_rows(g, h, w)
    if d is None: stop("fit audit: no rows", g)
    _, m1 = a13_fit.fit_group(d.copy(), g); Ys = sorted(m1)[:2]
    if not Ys: stop("fit audit: no model", g, h, w)
    for Y in Ys:
        y2 = d.hit.values.astype(np.float64).copy(); late = (d.start.values + d.w.values - 1 >= first_sale_day(Y)) | d.held.values; rs = np.random.default_rng(7); y2[late] = (rs.random(int(late.sum())) < .5).astype(float)
        _, m2 = a13_fit.fit_group(d.copy(), g, hit=y2)
        if not np.allclose(m1[Y]["b"], m2[Y]["b"], rtol=0, atol=1e-12): stop("fit audit: later or held-out outcomes move the model", g, h, w, Y)
        if json.dumps(models[f"{g}_{h}_{w}"][str(Y)]["b"]) != json.dumps(m1[Y]["b"]): stop("fit audit: stored model differs from a refit", g, h, w, Y)
    print("FIT-AUDIT-OK", g, h, w, Ys, flush=True)
    # 9. Delete-the-future on the fitted chance: features rebuilt with the future removed, pushed through the stored model, give the stored chance.
    ncmp = 0
    for st, S in future_cases():
        t2, G2 = cut_tables(st, S); c2, f2 = rows_at_sale(st, S, t2, G2); x = c2.merge(f2, on=["hazard", "w", "start"])
        for g in G2:
            for (h, w), xx in x.groupby(["hazard", "w"]):
                f = f"{WORK}/chance/{g}_{h}_{w}.parquet"
                if not os.path.exists(f) or w not in GRID[g]["wd"]: continue
                ch = pd.read_parquet(f, filters=[("station", "==", st)]); mm = models[f"{g}_{h}_{w}"]; xx = xx[xx.lead.isin(GRID[g]["leads"])]
                for role in ROLES[g]:
                    for _, r in xx.iterrows():
                        m = mm.get(str(int(r.label)))
                        if m is None: continue
                        cov = r[f"{g}_{role}_cov"]; spr = r.get(f"{g}_{role}_spr", np.nan) if g == "NBE" else None
                        if g == "NBE" and not np.isfinite(spr): spr = m["fill"]
                        p = float(r.E0) if not cov > 0 else float(predict(m, xmat([r[f"{g}_{role}_stat"]], [r.line], [cov], [r.E0], [r.lead], None if spr is None else [spr]))[0])
                        got = ch[(ch.start == r.start) & (ch.ti == r.ti) & (ch.lead == r.lead)]
                        if len(got) != 1:
                            if r[f"{g}_{FIT_ROLE[g]}_run"] >= 0: stop("delete-the-future: chance row missing", st, S, g, h, w)
                            continue
                        if abs(float(got[f"F_{role}"].iloc[0]) - p) > 2e-6: stop("delete-the-future: fitted chance moved", st, S, g, h, w, role)
                        if role[0] == "m" and role != "m0":
                            pq = float(r.E0) if not cov > 0 else float(predict(m, xmat([r[f"{g}_{role}_stat"]], [r.line], [cov], [r.E0], [r.lead + int(role[1:]) / 24.0], None if spr is None else [spr]))[0])
                            if abs(float(got[f"F_{role}q"].iloc[0]) - pq) > 2e-6: stop("delete-the-future: fitted stale chance moved", st, S, g, h, w, role)
                        ncmp += 1
    if ncmp < 20: stop("delete-the-future: too few chances compared", ncmp)
    print("DELETE-THE-FUTURE-CHANCE-OK chances compared", ncmp, flush=True)
    # 10. Shuffled control (as dm_run.shuffled): buyer's chance shuffled inside label, month, hazard, window and lead; 5 shuffles; mean within 1 point where every shuffle fires on 2,000+.
    out = {}
    for b in blocks:
        p = sc.pooled_frame(b); A = sc.asks(p); arr = dict(hit=p.hit.values.astype(np.float64), label=p.label.values.astype(np.int64), month=p.month.values.astype(np.int64), hz=p.hz.values.astype(np.int64)); fin = np.isfinite(arr["hit"])
        grp = pd.factorize(pd.MultiIndex.from_arrays([p.label.values, p.month.values, p.hz.values, p.w.values, p.lead.values]))[0]; rs = np.random.default_rng(19)
        for mk, by, bch in sc.combos(p, b):
            ask = A[mk]["yes"]
            for L in sorted(np.unique(p.lead.values)):
                off = (p.lead.values == L) & fin & np.isfinite(ask) & np.isfinite(bch); v = []; n = 0
                if off.sum() < 2000: continue
                idx = np.flatnonzero(off); gi = grp[idx]
                for s in range(5):
                    o = np.lexsort((rs.random(len(idx)), gi)); o2 = np.lexsort((rs.random(len(idx)), gi)); sh = np.full(len(p), np.nan); sh[idx[o]] = bch[idx[o2]]
                    take = off & sc.take_mask("yes", sh, ask); n = int(take.sum())
                    if n < 2000: v = []; break
                    m = sc.match_draws(sc.band_cells(arr["label"], arr["month"], arr["hz"], ask), take, off, rs, 1)[0]; v.append(100 * (arr["hit"][take].mean() - arr["hit"][m].mean()))
                out[f"{b} {mk} {by} lead {L}"] = dict(fires=n, mean=(float(np.mean(v)) if v else None))
                if v and abs(np.mean(v)) > 1: json.dump(out, open(f"{RES}/control.json", "w"), indent=1); stop("shuffled control not within 1 point", b, mk, by, "lead", L, "mean points", round(float(np.mean(v)), 2), "fires", n)
    os.makedirs(RES, exist_ok=True); json.dump(out, open(f"{RES}/control.json", "w"), indent=1); used = [k for k, v in out.items() if v["mean"] is not None]
    print("CONTROL-OK cells with 2,000+ fires:", len(used), "of", len(out), "largest absolute mean, points:", (round(max(abs(out[k]["mean"]) for k in used), 2) if used else "n/a"), flush=True); print("A13-CHECK-POST-OK", flush=True)
if __name__ == "__main__":
    {"pre": pre, "post": post}[sys.argv[1]]()
