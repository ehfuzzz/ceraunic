# A10 checks that run before any read. Exit nonzero on the first failure. Known answers are hand-worked, not read from the code.
import datetime as dt, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from mt_lib import *
def arr(*a): return [np.array(x) for x in a]
def eq(a, b, what):
    if abs(a - b) > 1e-6: print("CHECK-FAIL", what, a, b); sys.exit(4)
# 1. Two contracts at 20c, $10 payout, equity 100, 1x. Margin 8 each. One pays. Cash = 4 premium - 10 paid.
sale, end, ask, hit, c, h, f = arr([1, 2], [5, 6], [.2, .2], [1, 0], [0, 0], [0, 1], [0, 0]); r = sim(sale, end, ask, hit, c, h, f, TIERS["T0 1x"], 100.0, 10.0); eq(r["fills"], 2, "fills"); eq(r["cash"], -6.0, "cash"); eq(r["low"], 94.0, "low")
# 2. Margin blocks: equity 100, margin 8 at 1x. Premium counts toward equity after each sale, +2. Free after k sales = 100 + 2k - 8k, needs >= 8: k = 15 passes (10), k = 16 fails (4). So 16 fills of 20.
n = 20; sale, end, ask, hit, c, h, f = arr(list(range(n)), [99] * n, [.2] * n, [0] * n, list(range(n)), [0] * n, [0] * n); r = sim(sale, end, ask, hit, c, h, f, TIERS["T0 1x"], 100.0, 10.0); eq(r["fills"], 16, "margin block")
# 3. Same at 2x, margin 4: free = 100 + 2k - 4k, always >= 4 up to k = 48. All 20 fill. Margin relief is real and nothing else moved.
r = sim(sale, end, ask, hit, c, h, f, TIERS["2x no caps"], 100.0, 10.0); eq(r["fills"], 20, "2x fills")
# 4. T1 cap: base 100 x 1.5 = 150, cap 15 worst-case in one city + hazard. Each worst-case is 8: 1 sale fits, the second (16) doesn't. Other city still sells.
sale, end, ask, hit, c, h, f = arr([1, 2, 3], [9, 9, 9], [.2, .2, .2], [0, 0, 0], [0, 0, 1], [0, 0, 0], [0, 0, 0]); r = sim(sale, end, ask, hit, c, h, f, TIERS["T1 1.5x"], 100.0, 10.0); eq(r["fills"], 2, "cap"); assert list(r["filled"]) == [True, False, True]
# 5. Wipe: equity 10, 5x, 50c, payout 10. Margin 1 each. 3 sold days 1-3, all pay on day 5: equity 10 + 15 - 30 = -5. Day 9 sale is refused. Peak worst-case 15. Shortfall 5/15 per 100 = 33.33.
sale, end, ask, hit, c, h, f = arr([1, 2, 3, 9], [5, 5, 5, 20], [.5] * 4, [1, 1, 1, 0], [0, 1, 2, 3], [0, 0, 0, 0], [0, 0, 0, 0]); r = sim(sale, end, ask, hit, c, h, f, TIERS["5x no caps"], 10.0, 10.0); eq(r["fills"], 3, "wipe stops sales"); assert r["wiped"]; eq(r["low"], -5.0, "low"); eq(r["shortfall"], 500 / 15, "shortfall")
# 6. Settlement order: a contract ending on the sale day is not yet released (end < sale is needed). Equity 8, 1x, 20c, payout 10: first margin 8. Second sale on the end day: free 8 + 2 - 8 = 2, refused. Third, a day later: released, sold.
sale, end, ask, hit, c, h, f = arr([1, 5, 6], [5, 20, 20], [.2] * 3, [0] * 3, [0, 1, 2], [0] * 3, [0] * 3); r = sim(sale, end, ask, hit, c, h, f, TIERS["T0 1x"], 8.0, 10.0); assert list(r["filled"]) == [True, False, True], r["filled"]
# 7. Open-count rule: T2 at 1.5x below 40 open. One 20c contract, equity 100, payout 100, worst-case 80: margin 53.33. A second needs 53.33 of free = 100 + 20 - 53.33 = 66.67: passes. A third: 140 - 106.67 = 33.33, refused. At a flat 2x (margin 40) it would pass, so this fails if the rule is dropped. Cap off here because base 200 x .1 = 20 < 80, so cities differ and the cap is on hazards: use a tier copy without cap.
t = dict(TIERS["T2 2x"]); t.pop("cap"); sale, end, ask, hit, c, h, f = arr([1, 2, 3], [9] * 3, [.2] * 3, [0] * 3, [0, 1, 2], [0, 1, 2], [0] * 3); r = sim(sale, end, ask, hit, c, h, f, t, 100.0, 100.0); assert list(r["filled"]) == [True, True, False], r["filled"]
print("ACCOUNTING-OK")
if len(sys.argv) > 1 and sys.argv[1] == "accounting": sys.exit()
# Delete-the-future on a real city through the real book code.
import pandas as pd
from core import *
cid = "london"; t = load_era5(cid); HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing", "burst1h", "burst3h"]; k = (dt.date(2020, 1, 1) - t["start"]).days; c2 = {a: (b.copy() if isinstance(b, np.ndarray) else b) for a, b in t.items()}
for a in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h", "swing"): c2[a][k:] = np.nan
a = run_city(cid, t, [], HP, 2000, range(2010, 2020), t["n"]); b = run_city(cid, c2, [], HP, 2000, range(2010, 2020), t["n"]); KEY = ["city", "hazard", "label", "st", "ti"]; a = a[(a.end_i < k) & (a.ti == 0)].set_index(KEY).sort_index(); b = b[(b.end_i < k) & (b.ti == 0)].set_index(KEY).sort_index(); assert len(a) > 1000 and a.index.equals(b.index), "index"
for col in ("E0", "E3", "E4", "E5h", "line", "n", "hit"):
    d = (~np.isclose(a[col].astype(float), b[col].astype(float), equal_nan=True)).sum()
    if d: print("CHECK-FAIL delete-the-future", col, d); sys.exit(4)
print("DELETE-THE-FUTURE-OK rows", len(a))
