#!/opt/anaconda3/bin/python3
"""A14 feature tables, one station at a time: NBE maker roles n0..n60 (run + 2 h + staleness at or before the sale), n6 (A13's 6-hour rule), nb and xb (buyer B4).
Windows = part 2's book windows (offered contracts only). No fitting, no outcome read. Usage: a14_feat.py [station ...]"""
import json, os, sys
from a14_lib import *
def build(st, C=None, G=None):
    if C is None: C = pd.read_parquet(f"{SRC}/book/{st}.parquet", columns=["hazard", "w", "start"])
    if G is None: G = {g: load_g(st, g) for g in ("NBE", "MEX")}
    W = C[["hazard", "w", "start"]].drop_duplicates(); out = []
    for (h, w), x in W.groupby(["hazard", "w"], sort=False):
        s = np.sort(x.start.values.astype(np.int64))
        for lead in LEADS:
            f = dict(station=st, hazard=h, w=np.int8(w), start=s.astype(np.int32), lead=np.int8(lead)); f.update(feat_rows(G, h, int(w), s, lead)); f = pd.DataFrame(f)
            out.append(f[keep_rows(f)])
    return pd.concat(out, ignore_index=True) if out else None
if __name__ == "__main__":
    os.makedirs(f"{A14_WORK}/feat", exist_ok=True)
    for st in (sys.argv[1:] or STATIONS):
        F = build(st)
        if F is None or not len(F): say("no rows", st); continue
        if F.duplicated(KW).any(): stop("keys: duplicate A14 feature rows", st)
        f = f"{A14_WORK}/feat/{st}.parquet"; F.to_parquet(f + ".tmp"); os.replace(f + ".tmp", f); say("a14 feat", st, len(F))
    print("A14-FEAT-DONE", flush=True)
