# A10 run. PROVISIONAL until the pinned era5 arm reports. Usage: mt_run.py <tag> <arms, comma list>. Fails closed on any set, clock or known-answer problem. Resumes block by block.
import json, os, re, subprocess, sys, time, datetime as dt
import numpy as np, pandas as pd, pyarrow.parquet as pq
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from lib import *
from mt_lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
TAG, ARMS = sys.argv[1], sys.argv[2].split(","); OUTD = f"{HERE}/results/mt_{TAG}"; os.makedirs(OUTD, exist_ok=True); LAPGOV = os.path.expanduser("~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh"); BK = f"{ROOT}/book"
FEE = float(re.search(r"export const FEE = ([0-9.]+)", open(os.path.expanduser("~/Desktop/weather-insurance/apps/demo/engine.js")).read()).group(1)); assert FEE == .01, FEE
KEY = ["city", "hazard", "label", "st"]; COLS = ["city", "hazard", "label", "st", "month", "ti", "end_i", "E0", "E3", "E4", "E5h", "n", "hit", "line"]; LABELS = list(range(2015, 2027)); START = {"E": dt.date(2000, 1, 1), "EP": dt.date(2000, 1, 1), "P": dt.date(1981, 1, 1)}; TWIN = {"E": "E21", "EP": "EP21", "P": "P21"}
BUYERS = ["E3", "E5h", "E9b"]; SEEDS = 5; REF = {"no capital limit (reference, not a tier)": dict(lev=1e9)}; TT = {**TIERS, **REF}
def say(*a): print(time.strftime("%H:%M:%SZ", time.gmtime()), *a, flush=True)
def stop(*a): print("MT-FAIL-CLOSED", *a, flush=True); sys.exit(4)
def gate():
    while subprocess.call([LAPGOV], stdout=subprocess.DEVNULL) != 0: say("lapgov wait"); time.sleep(60)
CITY33 = sorted(f[2:-8] for f in os.listdir(BK) if f.startswith("E_"))
if len(CITY33) != 33: stop("arm E cities", len(CITY33))
def read(arm, base, patch):
    ds = []
    for c in CITY33:
        f = f"{BK}/{arm.replace('EP', 'E') if os.environ.get('MT_TEST_EP_AS_E') else arm}_{c}.parquet"  # path test only: EP books don't exist yet
        if not os.path.exists(f): stop("missing book", f)
        x = pd.read_parquet(f, columns=COLS, filters=[("ti", "==", 0), ("label", ">=", 2015)]); x = x[x.line.notna() & x.hit.notna() & (x.n >= 5)]; ds.append(x.drop(columns=["ti", "line"]))
    d = pd.concat(ds, ignore_index=True); del ds
    for k in ("city", "hazard"): d[k] = d[k].astype(str)
    if base == "P": d = a1_filter(d)
    if d.duplicated(KEY).any(): stop("duplicate keys", arm)
    if sorted(d.label.unique().tolist()) != LABELS: stop("labels", arm, sorted(d.label.unique().tolist()))
    if sorted(d.city.unique().tolist()) != CITY33: stop("cities", arm, d.city.nunique())
    want = 10 if base == "P" else 12
    if d.hazard.nunique() != want: stop("hazards", arm, d.hazard.nunique())
    days = d.hazard.map(lambda h: HAZ[h]["days"]).astype(int).values; start_i = d.end_i.values - days + 1; day0 = pd.Timestamp(START[base]); ds_ = day0 + pd.to_timedelta(start_i, unit="D")
    badm = (ds_.month != d.month.values) | (ds_.year != d.label.values) | (ds_.day != np.array([STARTS[s][1] for s in d.st.values]))
    if badm.any(): stop("clock", arm, int(badm.sum()), "of", len(d))
    d["start_day"] = (ds_ - pd.Timestamp("2000-01-01")).days; d["sale"] = d.start_day - 30; d["end"] = d.start_day + days - 1
    d["ask"] = q4(d.E0, days.astype(float), 30, 10000, d.hazard, .25, 0, shift=21) if patch else quote(d.E0, d.n, 30, 10000, d.hazard); d = d[np.isfinite(d.ask)]
    for e in ("E3", "E4", "E5h"): d[e] = d[e].astype(float).fillna(d.E0.astype(float))
    d["E9b"] = (10 * d.E0.astype(float) + 30 * d.E4) / 40; return d.drop(columns=["end_i", "E4", "n"])
def cell_of(d, band=True):
    k = d.label.astype(str) + "|" + d.month.astype(str) + "|" + d.hazard
    if band: k = k + "|" + np.floor(d.ask.values / .02).astype(int).astype(str)
    return pd.factorize(k)[0]
def flows(d, buyer_cols, rs):
    """Returns name -> list of masks. Seeds fixed per block, so a rerun gives the same draws."""
    ask = d.ask.values; F = {"all": [np.ones(len(d), bool)]}; u = rs.random(len(d)); F["hedge50"] = [u < .5]
    cell = cell_of(d); cell0 = cell_of(d, False)
    for b in buyer_cols:
        t = d[b].values > ask * (1 + FEE); F[f"sel:{b}"] = [t]; F[f"sel50:{b}"] = [t & (rs.random(len(d)) < .5)]; F[f"mix:{b}"] = [t | F["hedge50"][0]]
        for nm, ce in ((f"match:{b}", cell), (f"match0:{b}", cell0)):
            want = np.bincount(ce[t], minlength=ce.max() + 1); ms = []
            for _ in range(SEEDS):
                r = pd.Series(rs.random(len(d))).groupby(ce).rank(method="first").values; ms.append(r <= want[ce])
            F[nm] = ms
    return F
def run_flow(d, order_by_year, mask, tier, eq0, tiers_name):
    A = dict(cash={}, prem={}, paid={}, fills={}, hits={}, wanted=0, blocked=0, wiped=0, short=0.0, low={})
    for y, (ix, arrs) in order_by_year.items():
        m = mask[ix]; s = sim(arrs["sale"][m], arrs["end"][m], arrs["ask"][m], arrs["hit"][m], arrs["city"][m], arrs["haz"][m], arrs["fam"][m], tier, eq0)
        A["cash"][y] = s["cash"]; A["prem"][y] = s["prem"]; A["paid"][y] = s["paid"]; A["fills"][y] = s["fills"]; A["hits"][y] = s["hits"]; A["wanted"] += s["wanted"]; A["blocked"] += s["blocked"]; A["wiped"] += int(s["wiped"]); A["short"] = max(A["short"], s["shortfall"]); A["low"][y] = s["low"]
    return A
def boot(prem, paid, B=4000, seed=7):
    x = np.array([prem, paid]).T; r = np.random.default_rng(seed); ix = r.integers(0, len(x), (B, len(x))); s = x[ix].sum(1); z = np.where(s[:, 0] > 0, s[:, 1] / np.maximum(s[:, 0], 1e-9), np.nan); return float(np.nanquantile(z, .025)), float(np.nanquantile(z, .975))
def summary(A):
    Y = sorted(A["cash"]); pr = [A["prem"][y] for y in Y]; pa = [A["paid"][y] for y in Y]; c = [A["cash"][y] for y in Y]; f = sum(A["fills"].values()); r = dict(fills=f, wanted=A["wanted"], blocked=A["blocked"], premium=sum(pr), paid=sum(pa), cash=sum(c), cash_per_100_premium=(100 * sum(c) / sum(pr) if sum(pr) else None), payout_rate=(sum(A["hits"].values()) / f if f else None), wiped_years=A["wiped"], worst_shortfall=A["short"], loss_years=sum(x < 0 for x in c), years=len(Y), thin_years=sum(A["fills"][y] < 30 for y in Y), annual_cash={str(y): round(A["cash"][y], 2) for y in Y}, annual_fills={str(y): A["fills"][y] for y in Y})
    if sum(pr) > 0:
        r["lr"] = sum(pa) / sum(pr); r["lo"], r["hi"] = boot(pr, pa); r["word"] = "maker lost" if r["lo"] > 1 else ("maker made a margin" if r["hi"] < 1 else "can't tell")
    w = int(np.argmin(c)); r["worst_year"] = Y[w]; r["worst_cash"] = c[w]; return r
def mean_annual(As):
    Y = sorted(As[0]["cash"]); out = {k: {y: float(np.mean([A[k][y] for A in As])) for y in Y} for k in ("cash", "prem", "paid", "fills", "hits")}; out.update(wanted=int(np.mean([A["wanted"] for A in As])), blocked=int(np.mean([A["blocked"] for A in As])), wiped=float(np.mean([A["wiped"] for A in As])), short=float(np.max([A["short"] for A in As])), low={}); return out
def paired(a, b, B=4000, seed=11):
    Y = sorted(a["cash"]); x = np.array([[a["prem"][y], a["paid"][y], b["prem"][y], b["paid"][y], a["cash"][y] - b["cash"][y]] for y in Y]); ix = np.random.default_rng(seed).integers(0, len(Y), (B, len(Y))); s = x[ix].sum(1); g = s[:, 1] / np.maximum(s[:, 0], 1e-9) - s[:, 3] / np.maximum(s[:, 2], 1e-9); t = x.sum(0); fa, fb = sum(a["fills"].values()), sum(b["fills"].values())
    return dict(cash_gap=float(t[4]), cash_lo=float(np.quantile(s[:, 4], .025)), cash_hi=float(np.quantile(s[:, 4], .975)), lr_gap=float(t[1] / max(t[0], 1e-9) - t[3] / max(t[2], 1e-9)), lr_lo=float(np.quantile(g, .025)), lr_hi=float(np.quantile(g, .975)), picked_off_pts=(100 * (sum(a["hits"].values()) / fa - sum(b["hits"].values()) / fb) if fa and fb else None))
def years(d):
    d = d.reset_index(drop=True); rs = np.random.default_rng(3); tie = rs.random(len(d)); ci = pd.factorize(d.city)[0]; hi = pd.factorize(d.hazard)[0]; fi = pd.factorize(d.hazard.map(FAM))[0]; O = {}
    for y in LABELS:
        ix = np.where(d.label.values == y)[0]; ix = ix[np.lexsort((tie[ix], d.sale.values[ix]))]; O[y] = (ix, dict(sale=d.sale.values[ix], end=d.end.values[ix], ask=d.ask.values[ix], hit=(d.hit.values[ix] > .5), city=ci[ix], haz=hi[ix], fam=fi[ix]))
    return d, O
def known_answers(d, O):
    rs = np.random.default_rng(19); t0 = TT["no capital limit (reference, not a tier)"]; eq = 1e12; ora = run_flow(d, O, d.hit.values > .5, t0, eq, ""); pay = sum(ora["hits"].values()) / sum(ora["fills"].values())
    if abs(pay - 1) > 1e-9: stop("oracle payout", pay)
    cell = cell_of(d); cell0 = cell_of(d, False); res = {}
    for b in BUYERS:
        v = []
        for s in range(5):
            sh = d[b].groupby(cell0).transform(lambda x: rs.permutation(x.values)).values; t = sh > d.ask.values * (1 + FEE); want = np.bincount(cell[t], minlength=cell.max() + 1); r = pd.Series(rs.random(len(d))).groupby(cell).rank(method="first").values; a, m = run_flow(d, O, t, t0, eq, ""), run_flow(d, O, r <= want[cell], t0, eq, ""); v.append(100 * (sum(a["hits"].values()) / sum(a["fills"].values()) - sum(m["hits"].values()) / sum(m["fills"].values())))
        res[b] = dict(mean=float(np.mean(v)), min=float(np.min(v)), max=float(np.max(v)))
    json.dump(dict(oracle_payout=pay, shuffled_picked_off_pts=res), open(f"{OUTD}/known_answers.json", "w"), indent=1); print("KNOWN-ANSWERS oracle", pay, "shuffled picked-off pts", {k: round(v["mean"], 2) for k, v in res.items()}, flush=True)
    for b, v in res.items():
        if abs(v["mean"]) > 1: stop("shuffled signal not within 1 point", b, v, "FROZEN-CONTROL-FAILED, nothing read")
def block(name, d, buyers, sens):
    f = f"{OUTD}/{re.sub('[^A-Za-z0-9]+', '_', name)}.json"
    if os.path.exists(f): say("skip", name); return json.load(open(f))
    gate(); say("block", name, len(d)); t0 = time.time(); d, O = years(d); rs = np.random.default_rng(101); F = flows(d, buyers, rs); R = dict(block=name, provisional=True, contracts=len(d), cities=int(d.city.nunique()), hazards=int(d.hazard.nunique()), tiers={})
    for tn, tier in TT.items():
        eq = 1e12 if tn.startswith("no capital") else 100000.0; rows = {}; keep = {}
        for fl, ms in F.items():
            if fl.startswith("match0:") and not (tn == "T0 1x" or tn.startswith("no capital")): continue
            As = [run_flow(d, O, m, tier, eq, tn) for m in ms]; A = As[0] if len(As) == 1 else mean_annual(As); rows[fl] = summary(A); keep[fl] = A
            if len(As) > 1: rows[fl]["seed_lr"] = [round(sum(a["paid"].values()) / max(sum(a["prem"].values()), 1e-9), 4) for a in As]
        for b in buyers: rows[f"sel:{b}"]["vs_match"] = paired(keep[f"sel:{b}"], keep[f"match:{b}"]); rows[f"sel:{b}"].update({"vs_match0": paired(keep[f"sel:{b}"], keep[f"match0:{b}"])} if f"match0:{b}" in keep else {}); rows[f"mix:{b}"]["vs_hedge50"] = paired(keep[f"mix:{b}"], keep["hedge50"]); rows[f"sel:{b}"]["vs_all_cash_per_100"] = (rows[f"sel:{b}"]["cash_per_100_premium"] or 0) - (rows["all"]["cash_per_100_premium"] or 0)
        R["tiers"][tn] = rows
    if sens:
        R["equity_25k"] = {tn: {fl: summary(run_flow(d, O, F[fl][0], tier, 25000.0, tn)) for fl in ["all"] + [f"sel:{b}" for b in buyers]} for tn, tier in TIERS.items()}
    t = f + ".tmp"; json.dump(R, open(t, "w"), indent=1, default=float); os.replace(t, f); say("done", name, int(time.time() - t0), "s"); return R
if __name__ == "__main__":
    print("PROVISIONAL until the pinned era5 arm reports. Simulation only: no real maker, buyer, fill or trade.", flush=True); say("arms", ARMS); gate(); dem = {a: read(a, a, False) for a in ARMS}; dates = {}
    for a, d in dem.items(): dates[a] = d.set_index(KEY).start_day
    for a in ARMS[1:]:
        j = dates[ARMS[0]].to_frame("a").join(dates[a].to_frame("b"), how="inner")
        if (j.a != j.b).any() or not len(j): stop("arms disagree on dates", a)
    print("CLOCK-AND-SETS-OK", {a: len(d) for a, d in dem.items()}, flush=True); pat = {a: read(TWIN[a], a, True) for a in ARMS}
    g = dem["E"][dem["E"].hazard.notna()].copy(); d, O = years(g); known_answers(d, O); del d, O
    m2 = None
    if "P" in ARMS:
        p = pd.read_parquet(f"{BK}/preds_P.parquet", columns=KEY + ["ti", "M2"], filters=[("ti", "==", 0), ("label", ">=", 2015)]); p = p.astype({"city": str, "hazard": str, "label": "int32", "st": "int8"}); p = p[p.city.isin(CITY33)].drop(columns=["ti"]); m2 = p
    sh = {}
    for nm, books in (("demo", dem), ("patch", pat)):
        k = None
        for a in ARMS: k = books[a][KEY] if k is None else k.merge(books[a][KEY], on=KEY)
        sh[nm] = k; print("shared", nm, len(k), "cities", k.city.nunique(), "hazards", k.hazard.nunique(), flush=True)
    OUT = {}
    for nm, books in (("demo", dem), ("patch", pat)):
        for a in ARMS:
            if a != "P": OUT[f"A {a} {nm}"] = block(f"A {a} {nm}", books[a], BUYERS, True)
        for a in ARMS:
            d = books[a].merge(sh[nm], on=KEY); bu = list(BUYERS)
            if a == "P" and m2 is not None and nm == "demo":  # M2 was scored on demo lines; patch lines differ, so it isn't valid on patch rows (A11)
                d = d.merge(m2.astype({"st": d.st.dtype, "label": d.label.dtype}), on=KEY, how="left"); d["M2"] = d.M2.astype(float); n0 = d.M2.isna().sum()
                if n0 > .01 * len(d): stop("M2 missing", int(n0), len(d))
                d["M2"] = d.M2.fillna(d.E0.astype(float)); bu.append("M2")
            OUT[f"B {a} {nm}"] = block(f"B {a} {nm}", d, bu, False)
    t = f"{OUTD}/all.json.tmp"; json.dump(OUT, open(t, "w"), default=float); os.replace(t, f"{OUTD}/all.json"); print("MT-DONE", TAG, flush=True)
