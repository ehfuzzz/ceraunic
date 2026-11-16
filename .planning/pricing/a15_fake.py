#!/opt/anaconda3/bin/python3
"""A15 fake-data rehearsal, in A15's own folders (data/cache/wxprice/a15/fake, results/a15_fake), never A13's or A14's.
  noedge: forecasts know nothing about the day. Marks read as A14c (pooled cells, 15% line, YES, all stations): for B3, B5, B6, B7 against M4@0h and M4h@0h,
          and B2 against M4 and M4h at 12, 24, 48 h: no cell with 100+ taken and lower bound above 100%, no cell with 1,000+ taken and picked-off points above 5.
          B4 never fires on M4@0h. Required.
  edge:   forecasts are the truth plus noise. Recorded; every check must still pass.
  plant:  edge tables with a stale-M4 role (n12) or B6's role (nb) allowed to read a run 12 h after the sale. a15_check pre must stop each with CHECK-FAIL clock.
Per case: made-up tables, A13 book and fit (part 2 settings), A14 feat and fit (A14_F4_FILL=feature), then a15_check pre, a15_fit, a15_check post, a15_score.
Usage: a15_fake.py [noedge|edge|plant|all]. Prints A15-FAKE-OK or exits non-zero with the failing cells."""
import json, os, shutil, subprocess, sys, datetime as dt
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); P = "/opt/anaconda3/bin/python3"; sys.path.insert(0, HERE)
from a14_fake import COVER, NOISE, ar1, FST  # same made-up world as A14's rehearsal
BASE = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a15/fake"); RESB = f"{HERE}/results/a15_fake"
def env(case, tables=None):
    root = f"{BASE}/{tables or case}"
    return dict(os.environ, A13_ROOT=root, A13_RES=f"{RESB}/{case}", A14_RES=f"{RESB}/{case}/a14", A14_WORK=f"{BASE}/{case}/a14", A15_WORK=f"{BASE}/{case}/a15", A15_RES=f"{RESB}/{case}", A15_LOG=f"{RESB}/{case}/log",
                A13_STATIONS=" ".join(FST), A13_FAKE="1", A13_TRIALS="none", A14_TRIALS="none", A15_TRIALS="none", OMP_NUM_THREADS="1", A13_GUIDANCE="MAV,MEX,NBE", A13B_NBE_RAIN_NO_SPREAD="1", A13_PART="2", A14_F4_FILL="feature")
def make(case):
    """Copy of a14_fake.make (itself a copy of a13_fake.make): same seeds, same rules, writing only under A15's fake folder."""
    import a13_lib as L
    root = f"{BASE}/{case}"; assert root.startswith(BASE + "/") and "/a15/fake/" in root, root
    shutil.rmtree(root, ignore_errors=True); os.makedirs(f"{root}/tab"); shutil.rmtree(f"{RESB}/{case}", ignore_errors=True); edge = case == "edge"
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
def run(case, *cmd, tables=None, must=True, extra=None):
    e = env(case, tables); e.update(extra or {}); os.makedirs(e["A15_RES"], exist_ok=True)
    r = subprocess.run([P] + list(cmd), cwd=HERE, env=e, capture_output=True, text=True); out = (r.stdout + r.stderr).strip().splitlines()
    print(f"[{case}]", " ".join(cmd)[:80], "rc", r.returncode, "|", " | ".join(t for t in out if "-OK" in t or "FAIL" in t or "DONE" in t or "Error" in t)[:900], flush=True)
    if must and r.returncode: print("\n".join(out[-30:])); sys.exit(f"A15-FAKE-FAILED {case} {cmd}")
    return r.returncode, out
PLANT_FEAT = "import a15_lib, runpy; runpy.run_path('a14_feat.py', run_name='__main__')"  # a15_lib moves the planted role in a14_lib's table before a14_feat builds
def pipeline(case):
    make(case)
    for cmd in (["a13_book.py"], ["a13_fit.py"], ["a14_feat.py"], ["a14_fit.py"], ["a15_check.py", "pre"], ["a15_fit.py"], ["a15_check.py", "post"], ["a15_score.py"]): run(case, *cmd)
    return pd.DataFrame(json.load(open(f"{RESB}/{case}/score.json"))["rows"])
def show(x):
    return [dict(maker=r.maker, buyer=r.buyer, lead=int(r.lead), taken=int(r.fires), loss_ratio=(None if not np.isfinite(r.get("lr", np.nan)) else round(float(r.lr), 3)), lo=(None if not np.isfinite(r.get("lo", np.nan)) else round(float(r.lo), 3)),
                 hi=(None if not np.isfinite(r.get("hi", np.nan)) else round(float(r.hi), 3)), points=(None if not np.isfinite(r.get("picked_off_pts", np.nan)) else round(float(r.picked_off_pts), 2))) for _, r in x.iterrows()]
def expect(case, R):
    for c in ("lo", "picked_off_pts", "lr", "hi"):
        if c not in R: R[c] = np.nan
    b = R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard == "all")]
    k1 = b[b.buyer.isin(["B3", "B5", "B6", "B7"]) & b.maker.isin(["M4@0h", "M4h@0h"])]; b2 = b[b.buyer == "B2"]; both = pd.concat([k1, b2])
    bad = both[((both.fires >= 100) & (both.lo > 1)) | ((both.fires >= 1000) & (both.picked_off_pts > 5))]
    b4 = R[(R.buyer == "B4") & (R.maker == "M4@0h") & (R.side == "yes")]; b4no = R[(R.buyer == "B4") & (R.maker == "M4@0h") & (R.side == "no")]  # NO side recorded only: where F4 < 0.0001 the maker's floor of 0.01 lets it fire legitimately
    rec = dict(k1_cells=len(k1), k1_firing_100=int((k1.fires >= 100).sum()), k1_lo_max=(round(float(k1.lo.max()), 3) if k1.lo.notna().any() else None), k1_pick_max_1000=(round(float(k1[k1.fires >= 1000].picked_off_pts.max()), 2) if (k1.fires >= 1000).any() else None),
               b2_cells=len(b2), b2_firing_100=int((b2.fires >= 100).sum()), b2_lo_max=(round(float(b2.lo.max()), 3) if b2.lo.notna().any() else None), b4_fires_max=int(b4.fires.max()) if len(b4) else None, b4_no_side_fires_max=int(b4no.fires.max()) if len(b4no) else None,
               fired_by_buyer={by: int(k1[k1.buyer == by].fires.sum()) for by in ("B3", "B5", "B6", "B7")})
    out = [dict(case=case, recorded=rec, failing_cells=show(bad))]
    if case == "noedge":
        ok = len(bad) == 0 and len(k1) >= 2 * 4 * 6 and len(b2) >= 2 * 3 * 6  # every K1 buyer x fresh maker and B2 x stale maker at 6+ leads
        print(("  ok   " if ok else "  WRONG ") + "no edge (A14c reading): B3, B5, B6, B7 against M4@0h and M4h@0h, B2 against stale M4 and M4h, pooled: no 100+ taken with lower bound above 100%, no 1,000+ taken with picked-off points above 5 | " + json.dumps(rec), flush=True)
        for c in show(bad): print("  FAILING CELL", json.dumps(c), flush=True)
        if not ok: return out, False
    ok4 = len(b4) > 0 and int(b4.fires.max()) == 0
    print(("  ok   " if ok4 else "  WRONG ") + "B4 never fires on fresh M4, YES side (any set, line, cell) | max taken " + str(rec["b4_fires_max"]), flush=True)
    if not ok4: print("  FAILING CELLS", json.dumps(show(b4[b4.fires > 0].head(20))), flush=True)
    return out, ok4
if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"; os.makedirs(RESB, exist_ok=True); res = json.load(open(f"{RESB}/a15_fake.json")) if os.path.exists(f"{RESB}/a15_fake.json") else {}; good = True
    for case in (["noedge", "edge"] if which == "all" else [which] if which in ("noedge", "edge") else []):
        if case == "noedge" and os.path.exists(f"{RESB}/NOEDGE-OK"): os.remove(f"{RESB}/NOEDGE-OK")
        R = pipeline(case); res[case], ok = expect(case, R); res[case + "_control"] = json.load(open(f"{RESB}/{case}/control.json")); good &= ok
        if case == "noedge" and ok: open(f"{RESB}/NOEDGE-OK", "w").write("A15 no-edge rehearsal passed (A14c reading)\n")
    if which in ("all", "plant"):
        if os.path.exists(f"{RESB}/PLANT-OK"): os.remove(f"{RESB}/PLANT-OK")
        if not os.path.exists(f"{BASE}/edge/feat"): make("edge"); run("edge", "a13_book.py"); run("edge", "a13_fit.py")
        res["plant"] = []
        for kind in ("stale", "b6"):
            case = f"plant_{kind}"; x = dict(A15_PLANT=kind); shutil.rmtree(f"{BASE}/{case}", ignore_errors=True); os.makedirs(f"{BASE}/{case}/a14", exist_ok=True)
            run(case, "-c", PLANT_FEAT, tables="edge", extra=x); rc, out = run(case, "a15_check.py", "pre", tables="edge", must=False, extra=x)
            ok = rc == 4 and any("CHECK-FAIL clock" in l for l in out); good &= ok
            print(("  ok   " if ok else "  WRONG ") + f"planted leak ({'stale M4 role n12' if kind == 'stale' else 'B6 role nb'} may read a run 12 h after the sale): the clock check stops it | rc {rc} " + str([l for l in out if "CHECK-FAIL" in l][:1]), flush=True)
            res["plant"].append(dict(kind=kind, rc=rc, stopped_by_clock=ok, line=[l for l in out if "CHECK-FAIL" in l][:1]))
        if all(p["stopped_by_clock"] for p in res["plant"]): open(f"{RESB}/PLANT-OK", "w").write("A15 planted clock leaks stopped by the clock check\n")
    json.dump(res, open(f"{RESB}/a15_fake.json", "w"), indent=1, default=str)
    if not good: sys.exit("A15-FAKE-FAILED: a mark failed (failing cells printed above and saved in results/a15_fake/a15_fake.json)")
    print("A15-FAKE-OK", flush=True)
