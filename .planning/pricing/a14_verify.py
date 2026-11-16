"""Seat's own re-check of A14's headline cells, written apart from the scorer. Reads the chance files and score.json; prints both side by side.
Pooled rows: all hazards and windows, 15% line (ti 0), all stations, YES side, capped asks left out, A14b rows only."""
import json, os, sys, glob
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if "/pricing" in os.path.abspath(__file__) else os.path.expanduser("~/Desktop/weather-insurance/.planning/pricing"))
os.environ.setdefault("A13_PART", "2")
from core import quote
W = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a14"); SRC = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a13/part2")
RES = os.path.expanduser("~/Desktop/weather-insurance/.planning/pricing/results/a14"); CAP = .99 - 1e-9
ds = []
for f in sorted(glob.glob(f"{W}/chance/*.parquet")):
    d = pd.read_parquet(f); d = d[d.ti == 0]; ds.append(d)
d = pd.concat(ds, ignore_index=True); n_all = len(d)
last = {st: int(np.load(f"{SRC}/tab/{st}_NBE.npz")["run_h"][-1]) for st in d.station.unique()}
live = d.sale_h.values <= d.station.map(last).values; print("rows ti0", n_all, "left out after archive end", int((~live).sum()), "share", round(float((~live).mean()), 4)); d = d[live].reset_index(drop=True)
hit = d.hit.values.astype(float); fin = np.isfinite(hit); lead = d.lead.values; n = d.n.values.astype(float); hz = d.hazard.values.astype(object)
def ask_of(p):
    out = np.full(len(d), np.nan)
    for L in np.unique(lead):
        m = lead == L; out[m] = quote(p[m], n[m], int(L), 1000.0, hz[m], "yes")
    return out
A = {"M3@0h": ask_of(np.clip(d.P0.values.astype(float), .01, .99)), "M3e@0h": ask_of(d.EY0.values.astype(float))}
S = pd.DataFrame(json.load(open(f"{RES}/score.json"))["rows"]); S = S[(S.set == "all") & (S.ti == 0) & (S.side == "yes") & (S.hazard == "all")]
def srow(mk, by, L):
    x = S[(S.maker == mk) & (S.buyer == by) & (S.lead == L)]; return x.iloc[0] if len(x) == 1 else None
bad = 0
for mk, a in A.items():
    for L in sorted(int(v) for v in np.unique(lead)):
        base = fin & (lead == L) & np.isfinite(a) & (a < CAP)
        for by, ch in (("BE", None), ("B4", d.F4.values.astype(float)), ("B0", d.E3.values.astype(float))):
            take = base if ch is None else base & np.isfinite(ch) & (ch > a * 1.01)
            k = int(take.sum()); lr = float(hit[take].sum() / a[take].sum()) if k else float("nan"); r = srow(mk, by, L)
            sk = int(r.fires) if r is not None else -1; slr = float(r.lr) if r is not None and r.fires else float("nan")
            ok = (k == sk) and (not k or abs(lr - slr) < 5e-4); bad += (not ok)
            print(f"{mk:7s} {by:2s} lead {L:2d} mine: taken {k:7d} lr {lr:6.3f} | scorer: taken {sk:7d} lr {slr:6.3f} lo {float(r.lo) if r is not None and r.fires else float('nan'):6.3f} hi {float(r.hi) if r is not None and r.fires else float('nan'):6.3f} {'OK' if ok else 'DIFF'}")
age = d.sale_h.values - d.n0_run.values
for L in sorted(int(v) for v in np.unique(lead)):
    m = lead == L; print(f"lead {L:2d} rows {int(m.sum()):7d} fresh Blend run older than 24 h: {100 * float((age[m] > 24).mean()):.2f}%  no run: {100 * float((d.n0_run.values[m] < 0).mean()):.2f}%  M3 at cap {100 * float((A['M3@0h'][m] >= CAP).mean()):.2f}%  M3e at cap {100 * float((A['M3e@0h'][m] >= CAP).mean()):.2f}%")
print("labels", sorted(int(v) for v in d.label.unique()), "rows by label", d.groupby("label").size().to_dict())
print("VERIFY", "ALL-MATCH" if bad == 0 else f"DIFFS {bad}")
