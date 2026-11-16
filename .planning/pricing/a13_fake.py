#!/opt/anaconda3/bin/python3
"""A13 fake-data test. Permanent. Runs the real scripts (book, checks, fit, checks, scorer) on seeded made-up weather with a known answer.
  edge:    forecasts are the truth plus noise that grows with lead. A forecast buyer must beat the climate quote at short leads, a stale
           forecast quote must lose to a newer run, and the forecast must score better than climate.
  noedge:  forecasts are climate plus noise that knows nothing about the truth. No buyer may beat the climate quote; skill must equal climate's.
Also two hand cases: where a forecast row lands in the tables, and which run each role may read.
Usage: a13_fake.py [edge|noedge|both|drivers]. 'both' also runs the real driver script three ways on the edge tables (part 1, part 2, and a spoiled table that must stop). Prints A13-FAKE-OK or stops on the first wrong answer. Results in results/a13_fake.json."""
import json, os, shutil, subprocess, sys, datetime as dt
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); P = "/opt/anaconda3/bin/python3"
BASE = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a13_fake"); FST = "FKA FKB FKC FKD FKE FKF FKG FKH".split()
def env(case): return dict(os.environ, A13_ROOT=f"{BASE}/{case}", A13_RES=f"{HERE}/results/a13_fake/{case}", A13_STATIONS=" ".join(FST), A13_FAKE="1", A13_TRIALS="none", OMP_NUM_THREADS="1", A13_GUIDANCE="MAV,MEX,NBE", A13B_NBE_RAIN_NO_SPREAD="1")
COVER = {"MAV": {0: dict(H=[0, 1, 2], L=[1, 2], R=[0, 1]), 12: dict(H=[1, 2], L=[1, 2, 3], R=[1, 2])}, "MEX": {0: dict(H=range(0, 8), L=range(1, 8), R=range(0, 6)), 12: dict(H=range(1, 8), L=range(1, 9), R=range(1, 6))},
         "NBE": {1: dict(H=range(0, 11), L=range(1, 11), R=range(0, 10)), 13: dict(H=range(1, 11), L=range(1, 12), R=range(1, 11))}}
NOISE = {"MAV": (.8, .5), "MEX": (1.0, .5), "NBE": (.6, .35)}
def ar1(rs, n, phi, sd):
    e = rs.normal(0, sd, n); a = np.zeros(n)
    for i in range(1, n): a[i] = phi * a[i - 1] + e[i]
    return a
def make(case):
    sys.path.insert(0, HERE)
    import a13_lib as L  # pure helpers only; the folders below come from env(case), never from the module
    e = env(case); root = e["A13_ROOT"]; assert root.startswith(BASE + "/") and "a13_fake" in root, root
    shutil.rmtree(root, ignore_errors=True); os.makedirs(f"{root}/tab"); shutil.rmtree(e["A13_RES"], ignore_errors=True); edge = case == "edge"
    d0 = dt.date(2008, 1, 1); d1 = dt.date(2021, 12, 31); n = (d1 - d0).days + 1; g0 = dt.date(2012, 1, 1); doy = (np.arange(n) % 365.25)
    edges = np.array([0.005, 0.095, 0.245, 0.495, 0.995, 1.995]); mids = np.array([L.QMID_IN[i] for i in range(7)])
    for si, st in enumerate(FST):
        rs = np.random.default_rng(1000 + si); clim = 18 + rs.normal(0, 3) + 12 * np.sin(2 * np.pi * (doy - 110) / 365.25)
        tmax = np.round(clim + ar1(rs, n, .7, 4.0), 1); tmin = np.round(tmax - 9 + rs.normal(0, 1.5, n), 1); rain = np.round(np.where(ar1(rs, n, .5, 1.0) > .6, rs.gamma(.8, 9.0, n), 0.0), 1)
        np.savez_compressed(f"{root}/tab/{st}_cli.npz", start=str(d0), last=n, first_label=2008, tmax=tmax, tmin=tmin, rain=rain)
        for g, cov in COVER.items():
            a, b = NOISE[g]; rd = np.arange(L.day(g0), L.day(d1) + 1); rh = np.sort(np.r_[[rd * 24 + h for h in cov]].ravel()); rh = rh[rs.random(len(rh)) > .01]; nr = len(rh)
            i0 = rh // 24 - L.day(d0); hr = rh % 24; out = {v: np.full((nr, L.K + 1), np.nan, np.float32) for v in ("H", "L", "R", "SH", "SL")}
            for h, cv in cov.items():
                m = hr == h
                for v, truth, base in (("H", tmax, clim), ("L", tmin, clim - 9), ("R", rain, None)):
                    for k in cv[v]:
                        idx = i0[m] + k; ok = idx < n; ii = np.clip(idx, 0, n - 1); sd = a + b * k
                        if v != "R": val = np.round((truth[ii] + rs.normal(0, sd, m.sum())) if edge else (base[ii] + rs.normal(0, 5.6, m.sum())), 1)
                        else:
                            other = rain[rs.integers(0, n, m.sum())]; val = np.where(rs.random(m.sum()) < .04 + .02 * k, other, truth[ii] * np.exp(rs.normal(0, .3 + .08 * k, m.sum()))) if edge else other
                            val = np.round(val, 1) if g == "NBE" else L.in2mm(mids[np.searchsorted(edges, val / 25.4)])
                        col = out[v][m]; col[:, k] = np.where(ok, val, np.nan); out[v][m] = col
                        if v != "R" and g == "NBE": s = out["S" + v][m]; s[:, k] = np.where(ok, sd * rs.uniform(.8, 1.2, m.sum()), np.nan); out["S" + v][m] = s
            keep = dict(run_h=rh.astype(np.int64), H=out["H"], L=out["L"], R=out["R"])
            if g == "NBE": keep.update(SH=out["SH"], SL=out["SL"])
            np.savez_compressed(f"{root}/tab/{st}_{g}.npz", **keep)
    return root
def run(case, *cmd):
    r = subprocess.run([P] + list(cmd), cwd=HERE, env=env(case), capture_output=True, text=True); tail = (r.stdout + r.stderr).strip().splitlines()[-6:]
    print(f"[{case}]", " ".join(cmd), "rc", r.returncode, "|", " | ".join(t for t in tail if "OK" in t or "FAIL" in t or "DONE" in t or "Error" in t), flush=True)
    if r.returncode: print(r.stdout[-3000:], r.stderr[-3000:]); sys.exit(f"A13-FAKE-FAILED {case} {cmd}")
def need(cond, what, got):
    print(("  ok   " if cond else "  WRONG ") + what + " | got " + str(got), flush=True)
    if not cond: sys.exit("A13-FAKE-FAILED: " + what)
    return dict(expected=what, got=got)
def hand_cases():
    """Where one forecast row lands, and which run each role reads. Worked by hand, not read from the code."""
    sys.path.insert(0, HERE)
    import a13_lib as L, a13_parse as PZ
    out = []
    df = pd.DataFrame(dict(station="KXXX", runtime="2024-07-01 12:00:00", ftime=["2024-07-02 12:00:00", "2024-07-03 00:00:00", "2024-07-03 12:00:00", "2024-07-04 00:00:00"], n_x=[65, 83, 66, 90], q12=[1, 2, 0, 3]))
    G, cnt = PZ.parse_mos_text("MEX", [df]); r = L.day(dt.date(2024, 7, 1))
    # 12Z run on 1 July. Low of 2 July = 65 F = 18.3 C. High of 2 July = the 00Z 3 July row = 83 F = 28.3 C. Rain of 2 July = category 2 + category 0 = 0.17 in = 4.3 mm. Low of 3 July = 66 F = 18.9 C. High of 3 July = 90 F = 32.2 C. Rain of 3 July needs the 12Z 4 July row: missing.
    got = [float(G["L"][0, 1]), float(G["H"][0, 1]), float(G["R"][0, 1]), float(G["L"][0, 2]), float(G["H"][0, 2]), bool(np.isnan(G["R"][0, 2])), int(G["run_h"][0]) == r * 24 + 12]
    out.append(need(np.allclose(got[:5], [18.3, 28.3, 4.3, 18.9, 32.2], atol=1e-4) and got[5] and got[6], "parser: one MEX run lands as low 18.3, high 28.3, rain 4.3 mm for 2 July; low 18.9, high 32.2, rain missing for 3 July", got))
    # Runs every 12 hours with the high for day offset k set to 100 x run number + k. Window day D, lead 2, sale 18Z on D-2.
    D = L.day(dt.date(2024, 7, 10)); S = D - 2; rh = np.array([(S - 2) * 24 + 12, (S - 1) * 24, (S - 1) * 24 + 12, S * 24, S * 24 + 12, (S + 1) * 24]); H = np.array([[100 * i + k for k in range(L.K + 1)] for i in range(len(rh))], np.float32); G2 = dict(run_h=rh, H=H, L=H, R=H)
    want = {"m0": 4, "m12": 3, "m24": 2, "m48": 0, "b": 4}; got = {}
    for role, i in want.items():
        stat, cov, spr, run = L.features(G2, "heat", np.array([D]), 1, 2, role); got[role] = (float(stat[0]), int(run[0])); k = D - rh[i] // 24
        if not (stat[0] == 100 * i + k and run[0] == rh[i]): need(False, f"clock: role {role} reads run number {i}", got[role])
    out.append(need(True, "clock: maker reads the 12Z sale-day run, 12/24/48 h stale makers read the runs 12/24/48 h older, buyer reads the latest run at or before 18Z, nobody reads the next day's 00Z run", got))
    rh13 = np.array([S * 24 + 1, S * 24 + 13]); G3 = dict(run_h=rh13, H=H[:2], L=H[:2], R=H[:2]); a = int(L.features(G3, "heat", np.array([D]), 1, 2, "m0")[3][0]); b = int(L.features(G3, "heat", np.array([D]), 1, 2, "b")[3][0])
    out.append(need(a == S * 24 + 1 and b == S * 24 + 13, "clock: on 01Z/13Z runs the maker reads 01Z (13Z + 6 h is after the sale) and the buyer reads 13Z", (a - S * 24, b - S * 24)))
    return out
def rows_of(case, block):
    d = json.load(open(f"{HERE}/results/a13_fake/{case}/score_{block}.json"))["rows"]; return pd.DataFrame(d)
def pick(R, **kw):
    m = np.ones(len(R), bool)
    for k, v in kw.items(): m &= (R[k] == v).values
    x = R[m]; assert len(x) == 1, (kw, len(x)); return x.iloc[0]
def expect(case):
    X = rows_of(case, "X"); S = rows_of(case, "S"); sk = pd.DataFrame(json.load(open(f"{HERE}/results/a13_fake/{case}/skill_X.json"))); out = []
    base = dict(set="all", ti=0, side="yes", hazard="all", w=0)
    b1 = pick(X, lead=1, maker="M0", buyer="B1", **base); b14 = pick(X, lead=14, maker="M0", buyer="B1", **base); same = X[(X.maker == "M2@0h") & (X.buyer == "B1") & (X.ti == 0) & (X.side == "yes") & (X.hazard == "all")]
    st48 = pick(X, lead=1, maker="M2@48h", buyer="B2", **base); b3 = pick(X, lead=1, maker="M0", buyer="B3", **base); ho = pick(X, lead=1, maker="M0", buyer="B1", **dict(base, set="held-out")); s1 = pick(S, lead=1, maker="M0", buyer="B1", **base)
    sr3 = pick(S, lead=3, maker="M0", buyer="B1", set="all", ti=0, side="yes", hazard="rain", w=1); k1 = pick(sk, lead=1, chance="F MEX", set="all", hazard="all", w=0); k14 = pick(sk, lead=14, chance="F MEX", set="all", hazard="all", w=0)
    out.append(need(b14.fires == 0, "MEX does not reach lead 14, so the chance is E0 and B1 never fires on the climate quote", int(b14.fires)))
    capf = same[same.cap_fires > 0]
    out.append(need(int(same.fires.max()) == 0 and (len(capf) == 0 or capf.cap_ask_sel.min() >= .99 - 1e-9), "A13b 4: with capped quotes left out, a buyer on the maker's own run never fires; any fire it had was at an ask of 0.99", (int(same.fires.max()), int(same.cap_fires.sum()))))
    tw = X[(X.ti == 0) & (X.fires >= 100) & (X.set == "all")]; t3 = X[(X.ti != 0)]
    out.append(need(tw.lo2.notna().mean() > .99 and not (tw.lo2 > tw.lr + 1e-9).any() and not (tw.hi2 < tw.lr - 1e-9).any() and "lo2" not in t3.dropna(axis=1, how="all").columns, "A13b 5: 15%-line cells with 100+ taken carry a second interval (stations and years together) that brackets the loss ratio (over 99% of cells; lib.lr_boot gives none when a resample has no taken contracts, shown as blank); ladder rows carry none", (len(tw), int(tw.lo2.isna().sum()), round(float((tw.hi2 - tw.lo2).median()), 3), round(float((tw.hi - tw.lo).median()), 3))))
    if case == "edge":
        sys.path.insert(0, HERE); os.environ.update({k: v for k, v in env(case).items() if k.startswith("A13")})
        import a13_table as TB
        c = pick(S, lead=1, maker="M2@0h", buyer="B1", set="all", ti=0, side="yes", hazard="heat", w=1); M = TB.marks(S, "S", True); badb1 = [x for L in (1, 2, 3) for x in M["P2"][(L, "bad")] if x[2] == "B1"]
        out.append(need(c.incl_fires >= 100 and c.incl_lo > 1 and c.cap_fires == c.incl_fires and c.fires == 0 and not badb1, "A13b 4, edge: block S heat 1-day lead 1, M2 against B1: with capped quotes put back it fires 100+ times with lower bound above 100% (would fail P2); with them left out it does not fire and no B1 cell fails P2", (int(c.incl_fires), round(float(c.incl_lo), 4), int(c.fires), len(badb1))))
    out.append(need(sr3.fires == 0, "MAV has no rain at lead 3 from the 12Z run, so B1 never fires there", int(sr3.fires)))
    out.append(need(abs(k14.brier_minus_E0) < 1e-12, "at lead 14 the forecast chance is E0, so the Brier gap is exactly zero", float(k14.brier_minus_E0)))
    m0all = pick(X, lead=7, maker="M0", buyer="B0", set="all", ti=0, side="yes", hazard="heat", w=7)
    out.append(need(.5 < m0all.lr_all < 1.5, "a buyer of every climate-priced contract pays about what it gets back (loss ratio near 100%)", round(float(m0all.lr_all), 3)))
    if case == "edge":
        out.append(need(b1.fires >= 2000 and b1.lo > 1 and b1.picked_off_pts > 5, "edge: at lead 1 B1 fires 2,000+ times, lower bound above 100%, picked-off points above 5", (int(b1.fires), round(float(b1.lo), 3), round(float(b1.picked_off_pts), 1))))
        out.append(need(ho.fires >= 100 and ho.lo > 1, "edge: the same on held-out stations alone", (int(ho.fires), round(float(ho.lo), 3))))
        out.append(need(b3.fires >= 2000 and b3.lo > 1, "edge: the better guidance (B3) also beats the climate quote at lead 1", (int(b3.fires), round(float(b3.lo), 3))))
        out.append(need(s1.fires >= 2000 and s1.lo > 1, "edge: block S (short-range guidance) shows the same at lead 1", (int(s1.fires), round(float(s1.lo), 3))))
        out.append(need(st48.fires >= 100 and st48.lo > 1, "edge: a forecast quote left open 48 hours loses to a buyer on the newest run at lead 1", (int(st48.fires), round(float(st48.lo), 3))))
        out.append(need(k1.brier_minus_E0_hi < -.01, "edge: forecast Brier score is better than climate's at lead 1, interval below zero", round(float(k1.brier_minus_E0_hi), 4)))
    else:
        # The made-up forecast here is the true seasonal mean plus noise. It knows nothing about the day's weather, but it does know the climate better than ten noisy years do, so model F may recalibrate E0 a little. What it must not show is a forecast edge.
        M = json.load(open(f"{BASE}/{case}/fit/models.json")); ME = json.load(open(f"{BASE}/edge/fit/models.json")) if os.path.exists(f"{BASE}/edge/fit/models.json") else None; wn = max(abs(m["b"][1]) for m in M["MEX_heat_1"].values())
        out.append(need(wn < .3 and (ME is None or min(abs(m["b"][1]) for m in ME["MEX_heat_1"].values()) > 2), "no edge: weight on the forecast feature is under 0.3 (edge case: above 2)", (round(wn, 3), None if ME is None else round(min(abs(m["b"][1]) for m in ME["MEX_heat_1"].values()), 3))))
        out.append(need(not (b1.fires >= 100 and b1.lo > 1) and b1.picked_off_pts < 5, "no edge: B1 does not beat the climate quote (lower bound not above 100%) and picked-off points are under 5", (None if b1.fires == 0 else round(float(b1.lo), 3), round(float(b1.picked_off_pts), 1))))
        out.append(need(not (b3.fires >= 100 and b3.lo > 1), "no edge: B3 the same", (int(b3.fires), None if b3.fires == 0 else round(float(b3.lo), 3))))
        st = X[(X.buyer == "B2") & (X.set == "all") & (X.ti == 0) & (X.side == "yes") & (X.hazard == "all") & (X.fires >= 100)]; lit = st[st.maker.str.startswith("M2L")]; st = st[~st.maker.str.startswith("M2L")]
        out.append(need(len(st) >= 9 and not (st.lo > 1).any(), "no edge: no stale forecast quote (12, 24, 48 h) loses to the newest run at any lead, hazards pooled", (len(st), round(float(st.lo.max()), 3))))
        out.append(dict(expected="recorded, not required: the literal reading (old run, sale lead) on the same no-edge data; a lower bound above 1 here is the false alarm that made it a sensitivity", got=(len(lit), round(float(lit.lo.max()), 3), round(float((lit.hit_sel - lit.chance_sel).mean() * 100), 1))))
        out.append(need(abs(k1.brier_minus_E0) < .01, "no edge: forecast Brier score is within 0.01 of climate's", round(float(k1.brier_minus_E0), 5)))
    return out
def drive(name, part, marker, spoil=False):
    """The real driver script on the edge case's made-up tables, in its own folders. Returns (finish word, results folder, work folder)."""
    root = f"{BASE}/{name}"; res = f"{HERE}/results/a13_fake/{name}"; assert root.startswith(BASE + "/"); shutil.rmtree(root, ignore_errors=True); shutil.rmtree(res, ignore_errors=True); shutil.copytree(f"{BASE}/edge/tab", f"{root}/tab"); open(f"{root}/{marker}", "w").write("rehearsal\n")
    if spoil:
        z = dict(np.load(f"{root}/tab/FKA_MEX.npz")); z["run_h"][5] = z["run_h"][4]; np.savez_compressed(f"{root}/tab/FKA_MEX.npz", **z)  # one run listed twice: the keys check must stop the run
    e = dict(os.environ, A13_ROOT=root, A13_RES=res, A13_LOG=f"{res}.log", A13_PIDF=f"{res}.pid", A13_PART=str(part), A13_STATIONS=" ".join(FST), A13_FAKE="1", A13_TRIALS="none", OMP_NUM_THREADS="1")
    if os.path.exists(f"{res}.log"): os.remove(f"{res}.log")
    subprocess.run(["/bin/bash", f"{HERE}/a13_driver.sh"], cwd=HERE, env=e, capture_output=True); fin = "A13-PART2-FINISHED" if part == 2 else "A13-PART1-FINISHED"
    word = open(f"{res}/{fin}").read().strip() if os.path.exists(f"{res}/{fin}") else "no marker"; print(f"[driver {name}] part {part} ->", word, "|", open(f"{res}.log").read().strip().splitlines()[-1][:200], flush=True); return word, res, root
def drivers():
    """A13b and A13c paths through the real driver: part 1 (MEX only), part 2 (block S and buyer B3), and a spoiled table that must stop before any score."""
    out = []
    w, res, root = drive("part1", 1, "COMPLETE-MEX"); X = pd.DataFrame(json.load(open(f"{res}/score_X.json"))["rows"]); rep = open(f"{res}/REPORT-A13.md").read()
    out.append(need(w == "DONE" and not os.path.exists(f"{res}/score_S.json") and int(X[X.buyer == "B3"].offered.sum()) == 0 and set(X[X.offered > 0].buyer) == {"B0", "B1", "B2"} and "read on buyer B1 alone" in rep[:900] and "weaker than A13 intended" in rep[:900],
                    "part 1 driver: ends DONE, scores block X with buyers B0, B1, B2 only, no block S, and the report's first lines say P1 and P2 are read on B1 alone and that this is weaker than intended", (w, sorted(set(X[X.offered > 0].buyer)))))
    w, res, root = drive("part2", 2, "PULL-DONE"); X = pd.DataFrame(json.load(open(f"{res}/score_X.json"))["rows"]); S = pd.DataFrame(json.load(open(f"{res}/score_S.json"))["rows"]); M = json.load(open(f"{root}/fit/models.json"))
    s1 = pick(S, lead=1, maker="M0", buyer="B1", set="all", ti=0, side="yes", hazard="all", w=0); s3 = pick(S, lead=1, maker="M0", buyer="B3", set="all", ti=0, side="yes", hazard="all", w=0); xr = pick(X, lead=1, maker="M0", buyer="B3", set="all", ti=0, side="yes", hazard="rain", w=1)
    out.append(need(w == "DONE" and os.path.exists(f"{res}/REPORT-A13-PART2.md") and set(X.buyer) == {"B3"}, "part 2 driver: ends DONE, writes REPORT-A13-PART2.md, and block X holds buyer B3 rows only", (w, sorted(set(X.buyer)))))
    out.append(need(s1.fires >= 2000 and s1.lo > 1 and s3.fires >= 2000 and s3.lo > 1, "part 2, edge: in block S (MAV maker) both B1 and the NBE buyer B3 beat the climate quote at lead 1", (int(s1.fires), round(float(s1.lo), 3), int(s3.fires), round(float(s3.lo), 3))))
    sw = max(abs(m["b"][5]) for k in ("NBE_rain_1", "NBE_rain_3", "NBE_rain_7") for m in M[k].values()); hw = max(abs(m["b"][5]) for m in M["NBE_heat_1"].values())
    out.append(need(sw == 0.0 and hw > 0 and xr.fires >= 100 and xr.lo > 1, "part 2, edge: the NBE rain model has exactly zero weight on spread (it has none), the NBE heat model has a spread weight, and B3 on 1-day rain beats the climate quote at lead 1", (sw, round(hw, 4), int(xr.fires), round(float(xr.lo), 3))))
    w, res, root = drive("spoiled", 1, "COMPLETE-MEX", spoil=True); log = open(f"{res}.log").read()
    out.append(need(w == "STOPPED" and "CHECK-FAIL keys" in log and not os.path.exists(f"{res}/score_X.json") and not os.path.exists(f"{root}/chance"), "a table with one run listed twice: the driver ends STOPPED on the keys check, with nothing fitted and nothing scored", (w, [l for l in log.splitlines() if "CHECK-FAIL" in l][:1])))
    return out
if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "both"; res = dict(hand=hand_cases())
    if which.startswith("expect:"): expect(which[7:]); sys.exit()
    if which == "drivers": drivers(); sys.exit()
    if which == "finish":  # re-read both cases' existing results, run the driver rehearsals, write the summary
        res.update(edge=expect("edge"), noedge=expect("noedge"), drivers=drivers()); json.dump(res, open(f"{HERE}/results/a13_fake.json", "w"), indent=1, default=str); print("A13-FAKE-OK", flush=True); sys.exit()
    for case in (["edge", "noedge"] if which == "both" else [which]):
        make(case)
        for cmd in (["a13_book.py"], ["a13_check.py", "pre"], ["a13_fit.py"], ["a13_check.py", "post"], ["a13_score.py"]): run(case, *cmd)
        res[case] = expect(case); res[case + "_control"] = json.load(open(f"{HERE}/results/a13_fake/{case}/control.json"))
    if which == "both": res["drivers"] = drivers(); json.dump(res, open(f"{HERE}/results/a13_fake.json", "w"), indent=1, default=str)
    print("A13-FAKE-OK", flush=True)
