# A11 run. PROVISIONAL until EP33. Usage: dm_run.py <tag> <arms> [check]. Fails closed. Resumes by block. Reuses A10's accounting and summaries unchanged.
import json, os, re, sys, time, datetime as dt
TAG = sys.argv[1]; ARMSTR = sys.argv[2]; MODE = sys.argv[3] if len(sys.argv) > 3 else "run"; _a = sys.argv; sys.argv = ["mt_run.py", "dm_" + TAG, ARMSTR]
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import mt_run as mt
from mt_run import *
sys.argv = _a; OUTD = mt.OUTD; ALL = list(range(2010, 2027)); SCORED = list(range(2015, 2027)); ROT = ["E3", "E5h", "E9b"]; OUTSIDE = ["E6", "E7", "Zrec"]; GRID = [0, 1, 2, 3, 4, 6, 8, 10, 15, 20]; TGRID = [1, 2, 3, 4, 6, 8, 12, 20]; DM_COLS = ["city", "hazard", "label", "st", "month", "ti", "end_i", "E0", "E3", "E4", "E5h", "E6", "E7", "z30", "n", "hit", "line"]
SIGN = dict(heat=1, cold=-1, rain=1, monsoon=1, dry=-1, drought=-1, snow=1, wind=1, calm=-1, swing=0, burst1h=1, burst3h=1); TT2 = {k: v for k, v in TT.items() if k != "2x no caps"}
def read2(arm, base, patch):
    ds = []
    for c in CITY33:
        f = f"{BK}/{arm.replace('EP', 'E') if os.environ.get('MT_TEST_EP_AS_E') else arm}_{c}.parquet"
        if not os.path.exists(f): stop("missing book", f)
        x = pd.read_parquet(f, columns=DM_COLS, filters=[("ti", "==", 0), ("label", ">=", 2010)]); x = x[x.line.notna() & x.hit.notna() & (x.n >= 5)]; ds.append(x.drop(columns=["ti", "line"]))
    d = pd.concat(ds, ignore_index=True); del ds
    for k in ("city", "hazard"): d[k] = d[k].astype(str)
    if base == "P": d = a1_filter(d)
    if d.duplicated(KEY).any(): stop("duplicate keys", arm)
    if sorted(d.label.unique().tolist()) != ALL or sorted(d.city.unique().tolist()) != CITY33: stop("sets", arm)
    days = d.hazard.map(lambda h: HAZ[h]["days"]).astype(int).values; ds_ = pd.Timestamp(START[base]) + pd.to_timedelta(d.end_i.values - days + 1, unit="D")
    if ((ds_.month != d.month.values) | (ds_.year != d.label.values) | (ds_.day != np.array([STARTS[s][1] for s in d.st.values]))).any(): stop("clock", arm)
    d["start_day"] = (ds_ - pd.Timestamp("2000-01-01")).days; d["sale"] = d.start_day - 30; d["end"] = d.start_day + days - 1
    d["base"] = q4(d.E0, days.astype(float), 30, 10000, d.hazard, .25, 0, shift=21) if patch else quote(d.E0, d.n, 30, 10000, d.hazard); d = d[np.isfinite(d.base)].copy()
    for e in ("E0", "E3", "E4", "E5h", "E6", "E7"): d[e] = d[e].astype(float)
    for e in ("E3", "E4", "E5h", "E6", "E7"): d[e] = d[e].fillna(d.E0)
    d["E9b"] = (10 * d.E0 + 30 * d.E4) / 40; d["hit"] = d.hit.astype(float); return d.drop(columns=["end_i", "E4", "n"]).reset_index(drop=True)
def add_zrec(d, seed_hit=None):
    """Delta from dev years only. Returns the delta so the check can see it doesn't move when scored hits do."""
    hit = d.hit.values if seed_hit is None else seed_hit; sz = d.z30.astype(float).values * d.hazard.map(SIGN).values; dev = d.label.values <= 2014; D = {}
    for h in d.hazard.unique():
        m = dev & (d.hazard.values == h) & (sz > 1); D[h] = max(0.0, float(np.mean(hit[m] - d.E0.values[m]))) if m.sum() and SIGN[h] else 0.0
    return D, d.E0.values + np.where(sz > 1, d.hazard.map(D).values, 0.0)
def price(d, known, s):
    base = d.base.values; top = d.E0.values.copy()
    for k in known: top = np.maximum(top, d[k].values)
    return np.clip(top + (base - d.E0.values) + s / 100, .02, .99)
def disagree(d, known):
    hi = d.E0.values.copy(); lo = hi.copy()
    for k in known: hi = np.maximum(hi, d[k].values); lo = np.minimum(lo, d[k].values)
    return hi - lo
def lr_buyer(d, ask, b, keep=None):
    t = d[b].values > ask * (1 + FEE)
    if keep is not None: t = t & keep
    p = ask[t].sum(); return (d.hit.values[t].sum() / p if p > 0 else 0.0), int(t.sum())
def choose(dev, known):
    """Only K and dev rows. Every j in K scored against a defence from K minus j."""
    rows = []; s_pick = None
    for s in GRID:
        w = max(lr_buyer(dev, price(dev, [k for k in known if k != j], s), j)[0] for j in known); rows.append((s, w))
        if w <= 1 and s_pick is None: s_pick = s
    flagged = s_pick is None; s_pick = GRID[-1] if flagged else s_pick; best = None; keepall = disagree(dev, known)
    for t in TGRID:
        share = float((keepall <= t / 100).mean())
        if share < .5: continue
        w = max(lr_buyer(dev, price(dev, [k for k in known if k != j], s_pick), j, disagree(dev, [k for k in known if k != j]) <= t / 100)[0] for j in known)
        if best is None or w <= best[1]: best = (t, w, share)
    return dict(s=s_pick, flagged=flagged, t=(best[0] if best else None), dev_worst_lr_at_s=dict(rows)[s_pick], dev_worst_lr_at_t=(best[1] if best else None), dev_keep=(best[2] if best else None), trials=len(GRID) + len(TGRID))
def years2(d):
    d = d.reset_index(drop=True); rs = np.random.default_rng(3); tie = rs.random(len(d)); ci = pd.factorize(d.city)[0]; hi = pd.factorize(d.hazard)[0]; fi = pd.factorize(d.hazard.map(FAM))[0]; O = {}
    for y in SCORED:
        ix = np.where(d.label.values == y)[0]; ix = ix[np.lexsort((tie[ix], d.sale.values[ix]))]; O[y] = (ix, dict(sale=d.sale.values[ix], end=d.end.values[ix], hit=(d.hit.values[ix] > .5), city=ci[ix], haz=hi[ix], fam=fi[ix]))
    return O
def with_ask(O, ask): return {y: (ix, dict(a, ask=ask[ix])) for y, (ix, a) in O.items()}
def band_cell(d, ask): return pd.factorize(d.label.astype(str) + "|" + d.month.astype(str) + "|" + d.hazard + "|" + np.floor(ask / .02).astype(int).astype(str))[0]
def match_masks(d, ask, t, offered, rs, n=SEEDS):
    ce = band_cell(d, ask); want = np.bincount(ce[t], minlength=ce.max() + 1); out = []
    for _ in range(n):
        r = pd.Series(rs.random(len(d))).where(offered).groupby(ce).rank(method="first").values; out.append(np.nan_to_num(r, nan=1e12) <= want[ce])
    return out
def price_stats(d, ask, off):
    return dict(offered=int(off.sum()), offered_share=float(off.mean()), mean_ask=float(ask[off].mean()), mean_base=float(d.base.values[off].mean()), rise_c=float(100 * (ask[off] - d.base.values[off]).mean()), rise_pct=float(100 * (ask[off].mean() / d.base.values[off].mean() - 1)), ask_over_payout=float(ask[off].mean() / d.hit.values[off].mean()), ask_over_chance=float(ask[off].mean() / d.E0.values[off].mean()))
def variant(d, O, ask, off, b, hedge, rs):
    t = (d[b].values > ask * (1 + FEE)) & off; A = with_ask(O, ask); ms = match_masks(d, ask, t, off, rs); out = dict(stats=price_stats(d, ask, off), tiers={})
    for tn, tier in TT2.items():
        eq = 1e12 if tn.startswith("no capital") else 100000.0; rows = {}; keep = {}
        for fl, masks in (("sel", [t]), ("all", [off]), ("hedge50", [hedge & off]), ("mix", [t | (hedge & off)]), ("match", ms)):
            As = [run_flow(d, A, m, tier, eq, tn) for m in masks]; X = As[0] if len(As) == 1 else mean_annual(As); rows[fl] = summary(X); keep[fl] = X
        rows["sel"]["vs_match"] = paired(keep["sel"], keep["match"]); out["tiers"][tn] = rows
    return out
def block(name, full, buyers, extra_known=None):
    f = f"{OUTD}/{re.sub('[^A-Za-z0-9]+', '_', name)}.json"
    if os.path.exists(f): say("skip", name); return json.load(open(f))
    gate(); say("block", name); t0 = time.time(); dev = full[full.label <= 2014].reset_index(drop=True); d = full[full.label >= 2015].reset_index(drop=True); O = years2(d); R = dict(block=name, provisional=True, contracts=len(d), cities=int(d.city.nunique()), hazards=int(d.hazard.nunique()), rotations={})
    for b in buyers:
        known = [k for k in ROT if k != b] + (extra_known or []); ch = choose(dev, known); rs = np.random.default_rng(101); hedge = rs.random(len(d)) < .5; base = d.base.values; off0 = np.ones(len(d), bool); v1 = price(d, known, ch["s"]); keep = (disagree(d, known) <= ch["t"] / 100) if ch["t"] is not None else off0
        r = dict(known=known, choice=ch, V0=variant(d, O, base, off0, b, hedge, rs), V1=variant(d, O, v1, off0, b, hedge, rs))
        if ch["t"] is not None: r["V2"] = variant(d, O, v1, keep, b, hedge, rs)
        A0 = with_ask(O, base); c = {}
        for s in GRID:
            ask = price(d, known, s); t = d[b].values > ask * (1 + FEE); A = with_ask(O, ask); c[str(s)] = dict(stats=price_stats(d, ask, off0), **{tn: summary(run_flow(d, A, t, TT2[tn], 100000.0, tn)) for tn in ("T0 1x", "T1 1.5x")})
        r["curve"] = c; R["rotations"][b] = r
    t = f + ".tmp"; json.dump(R, open(t, "w"), indent=1, default=float); os.replace(t, f); say("done", name, int(time.time() - t0), "s"); return R
def checks(full, name):
    d = full.reset_index(drop=True); dev = d[d.label <= 2014].reset_index(drop=True); sc = d.label.values >= 2015; rs = np.random.default_rng(5)
    for b in ROT:
        known = [k for k in ROT if k != b]; a = price(d, known, 3); e = d.copy(); e[b] = rs.permutation(e[b].values); v1 = price(e, known, 3); ca = choose(dev, known); dd = e[e.label <= 2014].reset_index(drop=True); cb = choose(dd, known)
        if not np.array_equal(a, v1) or ca != cb: stop("left-out buyer leaks into the defence", b)
    h2 = d.hit.values.copy(); h2[sc] = rs.permutation(h2[sc]); D1, _ = add_zrec(d); D2, _ = add_zrec(d, h2)
    if D1 != D2: stop("Zrec delta moves with scored hits")
    for b in ROT:
        ask = price(d, [b], 0); fires = float((d[b].values > ask * (1 + FEE)).mean())
        if fires > .005: stop("buyer inside the defence still fires", b, fires)
    print(f"CHECKS-OK {name}: leave-one-out, scored-hit shuffle, inside buyer", flush=True)
def shuffled(full, name):
    d = full[full.label >= 2015].reset_index(drop=True); O = years2(d); cell0 = cell_of(d.assign(ask=d.base), False); rs = np.random.default_rng(19); t0 = TT["no capital limit (reference, not a tier)"]; res = {}
    for b in ROT + OUTSIDE:
        known = [k for k in ROT if k != b]; ask = price(d, known, 2); A = with_ask(O, ask); v = []; n = 0; off = np.ones(len(d), bool)
        for s in range(5):
            sh = d[b].groupby(cell0).transform(lambda x: rs.permutation(x.values)).values; t = sh > ask * (1 + FEE); n = int(t.sum()); m = match_masks(d, ask, t, off, rs, 1)[0]
            if n < 2000: break
            a, c = run_flow(d, A, t, t0, 1e12, ""), run_flow(d, A, m, t0, 1e12, ""); v.append(100 * (sum(a["hits"].values()) / sum(a["fills"].values()) - sum(c["hits"].values()) / sum(c["fills"].values())))
        res[b] = dict(fires=n, mean=(float(np.mean(v)) if v else None))
        if v and abs(np.mean(v)) > 1: stop("shuffled left-out signal not within 1 point", name, b, res[b])
    print("SHUFFLED-OK", name, {k: (v["fires"], None if v["mean"] is None else round(v["mean"], 2)) for k, v in res.items()}, flush=True); return res
if __name__ == "__main__":
    print("PROVISIONAL until EP33. Simulation only: no real maker, buyer, fill or trade.", flush=True); ARMS = ARMSTR.split(","); gate(); dem = {a: read2(a, a, False) for a in ARMS}; pat = {a: read2(TWIN[a], a, True) for a in ARMS}
    m2 = pd.read_parquet(f"{BK}/preds_P.parquet", columns=KEY + ["ti", "M2"], filters=[("ti", "==", 0), ("label", ">=", 2010)]); m2 = m2.astype({"city": str, "hazard": str, "label": "int32", "st": "int8"}); m2 = m2[m2.city.isin(CITY33)].drop(columns=["ti"])
    def pop(books, a, shared): return books[a] if not shared else books[a].merge(shared, on=KEY)
    def shared_keys(books):
        k = None
        for a in ARMS: k = books[a][KEY] if k is None else k.merge(books[a][KEY], on=KEY)
        return k
    sd, sp = shared_keys(dem), shared_keys(pat); OUT = {}; ctr = {}
    for nm, books, sh in (("demo", dem, sd), ("patch", pat, sp)):
        for a in ARMS:
            d = books[a] if a != "P" else books[a].merge(sh, on=KEY); d = d.reset_index(drop=True); bu = ROT + OUTSIDE
            if a == "P" and nm == "demo":
                d = d.merge(m2.astype({"st": d.st.dtype, "label": d.label.dtype}), on=KEY, how="left"); nn = int(d.M2.isna().sum())
                if nn > .01 * len(d): stop("M2 missing", nn)
                d["M2"] = d.M2.astype(float).fillna(d.E0); bu = ROT + ["M2"] + OUTSIDE
            _, z = add_zrec(d); d["Zrec"] = z; pname = {"E": "E", "P": "POWER", "EP": "EP"}[a]; checks(d, f"{pname} {nm}"); ctr[f"{pname} {nm}"] = shuffled(d, f"{pname} {nm}")
            if MODE == "check": continue
            OUT[f"{pname} {nm}"] = block(f"{pname} {nm}", d, bu)
            if a == "P" and nm == "demo": OUT[f"{pname} {nm} (M2 in defence, not clean)"] = block(f"{pname} {nm} M2 in defence", d, [b for b in ROT + OUTSIDE], ["M2"])
    json.dump(ctr, open(f"{OUTD}/controls.json", "w"), indent=1)
    if MODE == "check": print("DM-CHECK-DONE", flush=True); sys.exit()
    t = f"{OUTD}/all.json.tmp"; json.dump(OUT, open(t, "w"), default=float); os.replace(t, f"{OUTD}/all.json"); print("DM-DONE", TAG, flush=True)
