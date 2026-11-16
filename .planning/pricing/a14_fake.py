#!/opt/anaconda3/bin/python3
"""A14 fake-data rehearsal. Made-up weather with a known answer, in A14's own folder (never A13's fake folder).
  noedge: forecasts know nothing about the day (A13's no-edge maker). B4 and B2 must show no edge against M3 and M3e. Required.
  edge:   forecasts are the truth plus noise. Recorded, not required, except that every check passes.
  plant:  the edge tables with the n0 role allowed to read a run 12 h after the sale. The clock check must stop it.
Runs A13's book and fit on the fake tables (part 2 settings), then the A14 pipeline. Usage: a14_fake.py [noedge|edge|plant|all]. Prints A14-FAKE-OK or stops."""
import json, os, shutil, subprocess, sys, datetime as dt
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); P = "/opt/anaconda3/bin/python3"
BASE = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a14/fake"); RESB = f"{HERE}/results/a14_fake"; FST = "FKA FKB FKC FKD FKE FKF FKG FKH".split()
def env(case, tables=None):
    root = f"{BASE}/{tables or case}"
    return dict(os.environ, A13_ROOT=root, A13_RES=f"{RESB}/{case}", A14_RES=f"{RESB}/{case}", A14_WORK=f"{BASE}/{case}/a14", A13_STATIONS=" ".join(FST), A13_FAKE="1", A13_TRIALS="none", A14_TRIALS="none", OMP_NUM_THREADS="1", A13_GUIDANCE="MAV,MEX,NBE", A13B_NBE_RAIN_NO_SPREAD="1", A13_PART="2")
# Copy of a13_fake.make's weather and forecast generator (same seeds, same rules), writing under A14's fake folder.
COVER = {"MAV": {0: dict(H=[0, 1, 2], L=[1, 2], R=[0, 1]), 12: dict(H=[1, 2], L=[1, 2, 3], R=[1, 2])}, "MEX": {0: dict(H=range(0, 8), L=range(1, 8), R=range(0, 6)), 12: dict(H=range(1, 8), L=range(1, 9), R=range(1, 6))},
         "NBE": {1: dict(H=range(0, 11), L=range(1, 11), R=range(0, 10)), 13: dict(H=range(1, 11), L=range(1, 12), R=range(1, 11))}}
NOISE = {"MAV": (.8, .5), "MEX": (1.0, .5), "NBE": (.6, .35)}
def ar1(rs, n, phi, sd):
    e = rs.normal(0, sd, n); a = np.zeros(n)
    for i in range(1, n): a[i] = phi * a[i - 1] + e[i]
    return a
def make(case):
    sys.path.insert(0, HERE)
    import a13_lib as L
    root = f"{BASE}/{case}"; assert root.startswith(BASE + "/") and "/a14/fake/" in root, root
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
    e = env(case, tables); e.update(extra or {})
    r = subprocess.run([P] + list(cmd), cwd=HERE, env=e, capture_output=True, text=True); out = (r.stdout + r.stderr).strip().splitlines()
    print(f"[{case}]", " ".join(cmd), "rc", r.returncode, "|", " | ".join(t for t in out if "-OK" in t or "FAIL" in t or "DONE" in t or "Error" in t)[:900], flush=True)
    if must and r.returncode: print("\n".join(out[-30:])); sys.exit(f"A14-FAKE-FAILED {case} {cmd}")
    return r.returncode, out
def need(cond, what, got):
    print(("  ok   " if cond else "  WRONG ") + what + " | got " + str(got), flush=True)
    if not cond: sys.exit("A14-FAKE-FAILED: " + what)
    return dict(expected=what, got=got)
def pipeline(case):
    make(case)
    for cmd in (["a13_book.py"], ["a13_fit.py"]): run(case, *cmd)
    for cmd in (["a14_feat.py"], ["a14_check.py", "pre"], ["a14_fit.py"], ["a14_check.py", "post"], ["a14_score.py"]): run(case, *cmd)
    return pd.DataFrame(json.load(open(f"{RESB}/{case}/score.json"))["rows"])
def expect(case, R):
    out = []; b = R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard == "all")]; c = R[(R.set == "all") & (R.ti == 0) & (R.side == "yes") & (R.hazard != "all")]
    win = lambda x: x[(x.fires >= 100) & (x.lo > 1)]
    b4 = b[(b.buyer == "B4") & b.maker.isin(["M3@0h", "M3e@0h"])]; b2 = b[b.buyer == "B2"]; b3 = b[(b.buyer == "B3") & (b.maker == "M3@0h")]
    rec = dict(b4_cells=len(b4), b4_firing_100=int((b4.fires >= 100).sum()), b4_lo_max=(round(float(b4.lo.max()), 3) if b4.lo.notna().any() else None), b4_pick_max=(round(float(b4.picked_off_pts.max()), 2) if b4.picked_off_pts.notna().any() else None),
               b2_cells=len(b2), b2_firing_100=int((b2.fires >= 100).sum()), b2_lo_max=(round(float(b2.lo.max()), 3) if b2.lo.notna().any() else None),
               per_cell_b4_lost=int(len(win(c[(c.buyer == "B4") & c.maker.isin(["M3@0h", "M3e@0h"])]))), per_cell_b2_lost=int(len(win(c[c.buyer == "B2"]))), per_cells=int(len(c[c.buyer.isin(["B4", "B2"])])))
    if case == "noedge":
        out.append(need(len(win(b4)) == 0 and not ((b4.fires >= 1000) & (b4.picked_off_pts > 5)).any(), "no edge (A14c): B4 against M3 and M3e, every lead, hazards pooled: never 100+ taken with lower bound above 100%; picked-off points under 5 wherever 1,000+ are taken", rec))
        out.append(need(len(b2) >= 18 and len(win(b2)) == 0, "no edge: B2 (newest run) against M3 and M3e at 12, 24, 48 h, every lead, hazards pooled: never a lower bound above 100% on 100+ taken", rec))
    else:
        s48 = b2[(b2.maker == "M3@48h") & (b2.lead == 1)].iloc[0]
        out.append(dict(expected="recorded, edge: B2 against M3 left open 48 h at lead 1", got=(int(s48.fires), None if not s48.fires else round(float(s48.lo), 3))))
        out.append(dict(expected="recorded, edge: B4 against M3 and M3e", got=rec))
    out.append(need(int(b3.fires.max()) == 0, "B3 (the maker's own run) never fires on M3 with capped quotes left out", int(b3.fires.max())))
    return out
if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"; res = {}
    if os.path.exists(f"{RESB}/a14_fake.json"): res = json.load(open(f"{RESB}/a14_fake.json"))
    for case in (["noedge", "edge"] if which == "all" else [which] if which != "plant" else []):
        R = pipeline(case); res[case] = expect(case, R); res[case + "_control"] = json.load(open(f"{RESB}/{case}/control.json"))
    if which in ("feature", "feature_edge"):
        # A14b-PROPOSED.md section 2: the same rehearsal with the alternative fill reading for F4 (missing guidance's feature, not its statistic, takes the fitting mean).
        tb = "noedge" if which == "feature" else "edge"; x = dict(A14_F4_FILL="feature")
        for cmd in (["a14_feat.py"], ["a14_check.py", "pre"], ["a14_fit.py"], ["a14_check.py", "post"], ["a14_score.py"]): run(which, *cmd, tables=tb, extra=x)
        R = pd.DataFrame(json.load(open(f"{RESB}/{which}/score.json"))["rows"]); res[which] = expect(tb, R); res[which + "_control"] = json.load(open(f"{RESB}/{which}/control.json"))
    if which in ("all", "plant"):
        if not os.path.exists(f"{BASE}/edge/tab"): make("edge")
        x = dict(A14_PLANT="clock"); shutil.rmtree(f"{BASE}/plant", ignore_errors=True)
        run("plant", "a14_feat.py", tables="edge", extra=x); rc, out = run("plant", "a14_check.py", "pre", tables="edge", must=False, extra=x)
        res["plant"] = [need(rc == 4 and any("CHECK-FAIL clock" in l for l in out), "planted leak (n0 may read a run 12 h after the sale): the clock check stops it", [l for l in out if "CHECK-FAIL" in l][:1])]
    os.makedirs(RESB, exist_ok=True); json.dump(res, open(f"{RESB}/a14_fake.json", "w"), indent=1, default=str); print("A14-FAKE-OK", flush=True)
