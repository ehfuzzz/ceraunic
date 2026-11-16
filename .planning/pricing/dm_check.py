# A11 extra delete-the-future: the columns the defence and outside buyers add to A10's list. mt_check covers the accounting and E0, E3, E4, E5h, line, n, hit.
import datetime as dt, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from core import *
cid = "london"; t = load_era5(cid); HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing", "burst1h", "burst3h"]; k = (dt.date(2020, 1, 1) - t["start"]).days; c2 = {a: (b.copy() if isinstance(b, np.ndarray) else b) for a, b in t.items()}
for a in ("tmax", "tmin", "rain", "snow", "wind", "gust", "r1h", "r3h", "swing"): c2[a][k:] = np.nan
a = run_city(cid, t, [], HP, 2000, range(2010, 2020), t["n"]); b = run_city(cid, c2, [], HP, 2000, range(2010, 2020), t["n"]); K = ["city", "hazard", "label", "st", "ti"]; a = a[(a.end_i < k) & (a.ti == 0)].set_index(K).sort_index(); b = b[(b.end_i < k) & (b.ti == 0)].set_index(K).sort_index(); assert len(a) > 1000 and a.index.equals(b.index)
for col in ("E0", "E3", "E4", "E5h", "E6", "E7", "z30", "line", "n"):
    d = (~np.isclose(a[col].astype(float), b[col].astype(float), equal_nan=True)).sum()
    if d: print("CHECK-FAIL delete-the-future", col, d); sys.exit(4)
print("DM-DELETE-THE-FUTURE-OK rows", len(a))
