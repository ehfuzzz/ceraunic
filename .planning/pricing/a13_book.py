#!/opt/anaconda3/bin/python3
"""A13 contract book, one station at a time. Contracts (line, E0, n, E3, outcome) are lead-free; guidance features are per window x lead x run role.
No fitting here. Usage: a13_book.py [station ...]. Skips a station whose book exists unless A13_FORCE=1."""
import json, os, sys, datetime as dt
import numpy as np, pandas as pd
from a13_lib import *
def book_station(st, t, G, out_dir=None):
    """t: climate table; G: {guidance: compact arrays}. Returns (contracts, features, counts)."""
    firsts = [int(g["run_h"][0]) // 24 for g in G.values() if len(g["run_h"])]
    if not firsts: return None, None, dict(station=st, note="no guidance")
    d0 = date_of(min(firsts)); d1 = t["start"] + dt.timedelta(days=t["last"] - 1); C = []; counts = dict(station=st, not_offered={}, windows={})
    for h in HZ3:
        for w in WD:
            df, miss = climate_rows(st, t, h, w, window_starts(w, d0, d1), t["first_label"], t["last"]); C.append(df); counts["not_offered"][f"{h}_{w}"] = int(miss); counts["windows"][f"{h}_{w}"] = int(df[["start"]].drop_duplicates().shape[0])
    C = pd.concat(C, ignore_index=True)
    for c, ty in (("w", "int8"), ("start", "int32"), ("label", "int16"), ("month", "int8"), ("ti", "int8"), ("line", "float32"), ("E0", "float32"), ("n", "int16"), ("E3", "float32"), ("hit", "float32"), ("val", "float32")): C[c] = C[c].astype(ty)
    W = C[["hazard", "w", "start"]].drop_duplicates().reset_index(drop=True); F = []
    for (h, w), x in W.groupby(["hazard", "w"], sort=False):
        for lead in LEADS:
            f = dict(station=st, hazard=h, w=np.int8(w), start=x.start.values.astype(np.int32), lead=np.int8(lead)); any_ = False
            for g in G:
                if w not in GRID[g]["wd"] or lead not in GRID[g]["leads"]: continue
                for role in ROLES[g]:
                    stat, cov, spr, run = features(G[g], h, x.start.values, w, lead, role); p = f"{g}_{role}_"; f[p + "stat"] = stat; f[p + "cov"] = cov; f[p + "run"] = run; any_ = True
                    if g == "NBE": f[p + "spr"] = spr
            if any_: F.append(pd.DataFrame(f))
    F = pd.concat(F, ignore_index=True)
    return C, F, counts
def load_tables(st): return load_cli(st), {g: load_g(st, g) for g in scope()}
if __name__ == "__main__":
    os.makedirs(f"{WORK}/book", exist_ok=True); os.makedirs(f"{WORK}/feat", exist_ok=True)
    for st in (sys.argv[1:] or STATIONS):
        fb = f"{WORK}/book/{st}.parquet"
        if os.path.exists(fb) and not os.environ.get("A13_FORCE"): say("skip", st); continue
        t, G = load_tables(st); C, F, counts = book_station(st, t, G)
        if C is None: say("no guidance for", st); continue
        if C.duplicated(["station", "hazard", "w", "start", "ti"]).any() or F.duplicated(["station", "hazard", "w", "start", "lead"]).any(): stop("duplicate contracts", st)
        F.to_parquet(f"{WORK}/feat/{st}.parquet"); json.dump(counts, open(f"{WORK}/book/{st}.json", "w")); C.to_parquet(fb + ".tmp"); os.replace(fb + ".tmp", fb); say("book", st, "contracts", len(C), "feature rows", len(F))
    print("A13-BOOK-DONE", flush=True)
