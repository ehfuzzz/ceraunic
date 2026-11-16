# A12 checks before scoring. Exit nonzero on the first failure. Usage: pd_check.py [tag]. Writes results/pd_support_<tag>.json: the leads the books support.
import datetime as dt, json, os, sys
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from core import *
from mt_lib import sim, TIERS
from pd_lib import sim2
TAG = sys.argv[1] if len(sys.argv) > 1 else "current"; LEADS = (60, 90, 180); T2 = {**TIERS, "ref": dict(lev=1e9)}
def fail(*a): print("CHECK-FAIL", *a, flush=True); sys.exit(4)
def eq(a, b, what):
    if abs(a - b) > 1e-6: fail(what, a, b)
# 1. One-leg packs reproduce sim exactly, every tier, on random books dense enough to bind every rule.
r = np.random.default_rng(1)
for seed in range(6):
    n = 2500; sale = np.sort(r.integers(0, 330, n)); days = r.choice([7, 30, 90], n); end = sale + 30 + days - 1; ask = r.uniform(.05, .6, n); hit = r.random(n) < ask * (1.3 if seed % 2 else .6); ci = r.integers(0, 12, n); hz = r.integers(0, 10, n); fm = hz % 4
    for tn, t in T2.items():
        for eq0 in (100000.0, 25000.0):
            a = sim(sale, end, ask, hit, ci, hz, fm, t, eq0); o = list(range(n)); b = sim2(o, sale.tolist(), list(range(n + 1)), end.tolist(), ask.tolist(), hit.tolist(), ci.tolist(), hz.tolist(), fm.tolist(), [1000.0] * n, t, eq0)
            for k in ("fills", "blocked", "prem", "paid", "cash", "wiped", "low", "shortfall", "peak", "hits"):
                if abs(float(a[k]) - float(b[k])) > 1e-6: fail("one-leg parity", tn, k, a[k], b[k])
# 2. Hand cases. Pack of 3 legs, ask .2, size 10: worst 8 each, 24 together, equity 40 at 1x. Pack A fits; pack B has free 40 + 6 premium - 24 = 22 < 24, so no leg fills. By day 20 A's first two legs have ended, one paid 10: equity 36, margin held 8, free 28, pack C fits.
t = dict(lev=1.0); T = [1, 2, 20]; ps = [0, 3, 6, 9]; end = [5, 5, 50, 60, 60, 60, 70, 70, 70]; ask = [.2] * 9; hit = [1, 0, 0, 1, 1, 1, 0, 0, 1]; c = [0] * 9; h = [0, 1, 2] * 3; f = [0] * 9; sz = [10.0] * 9; x = sim2([0, 1, 2], T, ps, end, ask, hit, c, h, f, sz, t, 40.0)
eq(x["packs"], 2, "atomic packs"); eq(x["fills"], 6, "atomic legs"); eq(x["blocked"], 1, "atomic blocked"); eq(x["prem"], 12, "premium"); eq(x["paid"], 20, "paid: one leg in A, one in C"); eq(x["hits"], 2, "hits"); eq(x["notional"], 60, "notional")
# 3. Tier cap blocks a whole pack: cap 10% of base 100 = 10 per city-hazard; second leg of the same pair breaks it, so nothing fills.
x = sim2([0], [1], [0, 2], [9, 9], [.2, .2], [0, 0], [0, 0], [0, 0], [0, 0], [8.0, 8.0], dict(lev=1.0, cap=.1), 100.0); eq(x["fills"], 0, "tier cap atomic")
# 4. Buyer caps: property on a random book, and k accounts = cap times k.
n = 4000; sale = np.sort(r.integers(0, 330, n)); end = sale + 40; ask = r.uniform(.05, .6, n); hit = r.random(n) < .2; ci = r.integers(0, 12, n); hz = r.integers(0, 10, n); fm = hz % 4; arrs = [sale.tolist(), list(range(n + 1)), end.tolist(), ask.tolist(), hit.tolist(), ci.tolist(), hz.tolist(), fm.tolist(), [1000.0] * n]
for bud in ((50000.0, 10000.0, 20000.0), (25000.0, 5000.0, 10000.0), (10000.0, 1e9, 1e9), (1e9, 3000.0, 1e9), (1e9, 1e9, 3000.0)):
    x = sim2(list(range(n)), *arrs, dict(lev=1e9), 1e12, bud, [True] * n)
    # recount from a slower, separate walk through the same rule
    by = 0.0; bc = {}; bh = {}; legs = 0
    for j in range(n):
        w = 1000 * (1 - ask[j])
        if by + w > bud[0] + 1e-9 or bc.get(ci[j], 0) + w > bud[1] + 1e-9 or bh.get(hz[j], 0) + w > bud[2] + 1e-9: continue
        by += w; bc[ci[j]] = bc.get(ci[j], 0) + w; bh[hz[j]] = bh.get(hz[j], 0) + w; legs += 1
    eq(x["fills"], legs, "cap recount"); eq(x["sold_worst"], by, "cap worst")
    if by > bud[0] + 1e-6 or max(bc.values()) > bud[1] + 1e-6 or max(bh.values()) > bud[2] + 1e-6: fail("cap exceeded", bud)
a = sim2(list(range(n)), *arrs, dict(lev=1e9), 1e12, (250000.0, 50000.0, 100000.0), [True] * n); b = sim2(list(range(n)), *arrs, dict(lev=1e9), 1e12, tuple(5 * v for v in (50000.0, 10000.0, 20000.0)), [True] * n); eq(a["fills"], b["fills"], "k accounts")
print("PD-SIM-OK", flush=True)
# 5. z formula against the book, every row, arms E and P. Then delete-the-future for guard and z at lead.
from pd_check_z import zmat
ARMS = {"E": (load_era5, 2000, ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing", "burst1h", "burst3h"]), "P": (load_power, 1981, ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"])}
BK = f"{ROOT}/book"; C33 = sorted(f[2:-8] for f in os.listdir(BK) if f.startswith("E_")); bad = 0; tot = 0
for arm, (ld, first, HP) in ARMS.items():
    for cid in C33:
        t = ld(cid); x = pd.read_parquet(f"{BK}/{arm}_{cid}.parquet", columns=["hazard", "label", "st", "ti", "z30"], filters=[("ti", "==", 0), ("label", ">=", 2010)]); labels = np.arange(first, 2027)
        for hid, g in x.groupby(x.hazard.astype(str)):
            Z = zmat(t, HAZ[hid], labels, 30); v = Z[g.label.values - first, g.st.values]; b = g.z30.values.astype(float); tot += len(g); m = np.isfinite(v) != np.isfinite(b); bad += int(m.sum()); f = np.isfinite(v) & np.isfinite(b); bad += int((np.abs(v[f] - b[f]) > 2e-4 * np.maximum(1, np.abs(b[f]))).sum())
if bad: fail("z formula differs from the book", bad, "of", tot)
print("PD-Z-OK rows", tot, flush=True)
COLS = ("E0", "E3", "E4", "E5h", "E6", "E7", "line", "n"); K = ["city", "hazard", "label", "st", "ti"]; support = {str(L): True for L in LEADS}; detail = {}
for arm, (ld, first, HP) in ARMS.items():
    for cid in ("london", "singapore"):
        t = ld(cid); a = run_city(cid, t, [], HP, first, range(2019, 2022), t["n"]); a = a[a.ti == 0]; labels = np.arange(first, 2027)
        for kd in (dt.date(2019, 12, 2), dt.date(2020, 3, 2), dt.date(2020, 7, 5), dt.date(2020, 10, 1)):
            k = (kd - t["start"]).days; c2 = {x: (v.copy() if isinstance(v, np.ndarray) else v) for x, v in t.items()}
            for x, v in c2.items():
                if isinstance(v, np.ndarray): v[k:] = np.nan
            b = run_city(cid, c2, [], HP, first, range(2019, 2022), t["n"]); b = b[b.ti == 0]; j = a.set_index(K).join(b.set_index(K), rsuffix="_b", how="left"); i = j.index.to_frame(index=False); days = i.hazard.map(lambda h: HAZ[h]["days"]).values; G = np.array([(dt.date(y - 1, *STARTS[s]) - t["start"]).days for y, s in zip(i.label, i.st)]) + SH + days - 1; safe = G < k; seen = 0
            for col in COLS:
                u = j[col].astype(float).values; v = j[col + "_b"].astype(float).values; diff = ~np.isclose(u, v, equal_nan=True)
                if (diff & safe).any(): detail[f"{arm} {cid} {kd} {col}"] = int((diff & safe).sum()); fail("delete-the-future: a guarded leg changed", arm, cid, kd, col, int((diff & safe).sum()))
                seen += int((diff & ~safe).sum())
            if not seen: fail("delete-the-future can't see a leak", arm, cid, kd)
            for L in LEADS:
                for hid in HP:
                    Z0 = zmat(t, HAZ[hid], labels, L); Z1 = zmat(c2, HAZ[hid], labels, L); base = np.array([[ord_idx(t, y, m, d) for (m, d) in STARTS] for y in labels]); m = (base - L <= k) & (labels[:, None] <= 2022)
                    if (~np.isclose(Z0[m], Z1[m], equal_nan=True)).any(): fail("z at lead reads past its sale", arm, cid, kd, L, hid)
        print("PD-DELETE-OK", arm, cid, flush=True)
# 6. Calendar guard at each lead: every hazard, every start, leap and normal years.
for L in LEADS:
    for y in (2019, 2020, 2021, 2024):
        for hid, hz in HAZ.items():
            for (m, d) in STARTS:
                if not dt.date(y - 1, m, d) + dt.timedelta(days=SH + hz["days"] - 1) < dt.date(y, m, d) - dt.timedelta(days=L): support[str(L)] = False
print("PD-LEADS", support, flush=True); json.dump(dict(leads=support), open(f"{HERE}/results/pd_support_{TAG}.json", "w")); print("PD-CHECK-DONE", flush=True)
