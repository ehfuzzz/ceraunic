# A12 run. PROVISIONAL until EP33. Usage: pd_run.py <tag> <arms> [check]. Fails closed. Resumes by block. Reuses A10's and A11's summaries; pack and cap accounting in pd_lib.
import json, os, re, sys, time, datetime as dt
TAG = sys.argv[1]; ARMSTR = sys.argv[2]; MODE = sys.argv[3] if len(sys.argv) > 3 else "run"; _a = sys.argv; sys.argv = ["dm_run.py", TAG, ARMSTR]
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import dm_run as dm
from dm_run import *
from pd_lib import sim2
from pd_check_z import zmat
sys.argv = _a; TAG = _a[1]; ARMSTR = _a[2]; MODE = _a[3] if len(_a) > 3 else "run"; PDD = f"{HERE}/results/pd_{TAG}"; os.makedirs(PDD, exist_ok=True); A11D = f"{HERE}/results/mt_dm_{TAG}"; LEADS = [30, 60, 90, 180]; REFN = "no capital limit (reference, not a tier)"; PT = ["CY", "CS", "HRS", "HRY"]; WORST = 10000.0; MS = 3; D0 = dt.date(2000, 1, 1); CMAP = {c[0]: c[4] for c in CITIES}; LVL = {"Loose": (1.0, .15, .30), "Mid": (.5, .10, .20), "Tight": (.25, .05, .10)}; KS = (1, 5, 20); FLAT = (1, 2, 3, 4); DEF = (0, 1, 2, 3, 4)
READC = dm.DM_COLS
def read3(arm, base, patch):
    ds = []
    for c in CITY33:
        f = f"{BK}/{arm.replace('EP', 'E') if os.environ.get('MT_TEST_EP_AS_E') else arm}_{c}.parquet"
        if not os.path.exists(f): stop("missing book", f)
        x = pd.read_parquet(f, columns=READC, filters=[("ti", "==", 0), ("label", ">=", 2010)]); x = x[x.line.notna() & x.hit.notna() & (x.n >= 5)]; ds.append(x.drop(columns=["ti", "line"]))
    d = pd.concat(ds, ignore_index=True); del ds
    for k in ("city", "hazard"): d[k] = d[k].astype(str)
    if base == "P": d = a1_filter(d)
    if d.duplicated(KEY).any(): stop("duplicate keys", arm)
    if sorted(d.label.unique().tolist()) != ALL or sorted(d.city.unique().tolist()) != CITY33: stop("sets", arm)
    days = d.hazard.map(lambda h: HAZ[h]["days"]).astype(int).values; ds_ = pd.Timestamp(START[base]) + pd.to_timedelta(d.end_i.values - days + 1, unit="D")
    if ((ds_.month != d.month.values) | (ds_.year != d.label.values) | (ds_.day != np.array([STARTS[s][1] for s in d.st.values]))).any(): stop("clock", arm)
    d["days"] = days; d["start_day"] = (ds_ - pd.Timestamp("2000-01-01")).days; d["sale"] = d.start_day - 30; d["end"] = d.start_day + days - 1
    d["base"] = q4(d.E0, days.astype(float), 30, 10000, d.hazard, .25, 0, shift=21) if patch else quote(d.E0, d.n, 30, 10000, d.hazard); d = d[np.isfinite(d.base)].copy()
    for e in ("E0", "E3", "E4", "E5h", "E6", "E7"): d[e] = d[e].astype(float)
    for e in ("E3", "E4", "E5h", "E6", "E7"): d[e] = d[e].fillna(d.E0)
    d["E9b"] = (10 * d.E0 + 30 * d.E4) / 40; d["hit"] = d.hit.astype(float); d["n"] = d.n.astype(float); d.attrs["patch"] = patch; return d.drop(columns=["end_i", "E4"]).reset_index(drop=True)
def base_at(d, lead, patch):
    """The engine's own lead term per row. lead: array of days. The engine caps at 45 itself; here, too, so identical leads group."""
    lead = np.minimum(np.asarray(lead), 45); out = np.full(len(d), np.nan); e0 = d.E0.values.astype("float32"); nn = d.n.values; dy = d.days.values.astype(float); hz = d.hazard.values
    for L in np.unique(lead):
        m = lead == L; out[m] = q4(e0[m], dy[m], int(L), 10000, hz[m], .25, 0, shift=21) if patch else quote(e0[m], nn[m], int(L), 10000, hz[m])
    return out
def add_z(d, arm_base):
    """z at each lead and z ending at each pack's T, from the daily tables, same formula as the book. Rows in, columns out."""
    if arm_base == "EP" and not os.environ.get("MT_TEST_EP_AS_E"):
        import run_book_ep; ld = run_book_ep.load_ep  # read-only, after EP33-DONE
    else: ld = {"E": load_era5, "EP": load_era5, "P": load_power}[arm_base]
    first = 1981 if arm_base == "P" else 2000; labels = np.arange(first, 2027); n = len(d); O = {f"z{L}": np.full(n, np.nan) for L in LEADS[1:]}; O["zq"] = np.full(n, np.nan); O["zy"] = np.full(n, np.nan); gr = d.groupby(["city", "hazard"], sort=False).indices; q0 = 6 * ((d.month.values - 1) // 3)
    for c in CITY33:
        t = ld(c)
        for h in d.hazard.unique():
            ix = gr.get((c, h))
            if ix is None: continue
            yi = d.label.values[ix] - first; st = d.st.values[ix]
            for L in LEADS[1:]: O[f"z{L}"][ix] = zmat(t, HAZ[h], labels, L)[yi, st]
            Z = zmat(t, HAZ[h], labels, 30); O["zq"][ix] = Z[yi, q0[ix]]; O["zy"][ix] = Z[yi, 0]
    for k, v in O.items(): d[k] = v
    return d
def zrec_from(d, zcol, hit=None):
    h = d.hit.values if hit is None else hit; sz = d[zcol].astype(float).values * d.hazard.map(SIGN).values; dev = d.label.values <= 2014; D = {}
    for z in d.hazard.unique():
        m = dev & (d.hazard.values == z) & (sz > 1); D[z] = max(0.0, float(np.mean(h[m] - d.E0.values[m]))) if m.sum() and SIGN[z] else 0.0
    return D, d.E0.values + np.where(sz > 1, d.hazard.map(D).values, 0.0)
# ---- Packs
def dayn(y, m, a=1): return (dt.date(int(y), int(m), int(a)) - D0).days
def packs(d, ptype, patch):
    d = d.copy(); d["q"] = (d.month.values - 1) // 3; d["region"] = d.city.map(CMAP); yr = ptype in ("CY", "HRY"); firstm = np.ones(len(d), int) if yr else 3 * d.q.values + 1; lab = d.label.values
    T = np.array([dayn(y, m) for y, m in zip(lab, firstm)]) - 30; G = np.array([dayn(y - 1, *STARTS[s]) for y, s in zip(lab, d.st.values)]) + SH + d.days.values - 1; keep = G < T; n0 = len(d); d = d[keep].copy(); T = T[keep]; lead = d.start_day.values - T
    if (lead < 30).any(): stop("pack leg sold under 30 days", ptype)
    d["T"] = T; d["ask0"] = base_at(d, lead, patch); d = d[np.isfinite(d.ask0)].copy()
    key = {"CY": d.city, "CS": d.city + "|" + d.q.astype(str), "HRS": d.hazard + "|" + d.region + "|" + d.q.astype(str), "HRY": d.hazard + "|" + d.region}[ptype]; d["key"] = key; pid = key + "|" + d.label.astype(str); cnt = pid.map(pid.value_counts()); dropped_thin = int(pid[cnt < 4].nunique()); d = d[cnt >= 4].copy(); d["pid"] = pd.factorize(d.key + "|" + d.label.astype(str))[0]; d = d.sort_values(["T", "pid", "sale"], kind="stable").reset_index(drop=True)
    d["pid"] = pd.factorize(d.pid)[0]; ps = np.r_[np.flatnonzero(np.r_[True, d.pid.values[1:] != d.pid.values[:-1]]), len(d)]; st0 = ps[:-1]
    P = dict(d=d, ps=ps, T=d["T"].values[st0], label=d.label.values[st0], key=d.key.values[st0], q=d.q.values[st0], hazard=d.hazard.values[st0], nl=np.diff(ps), type=ptype, kept_share=float(keep.mean()), legs_in=n0, thin_dropped=dropped_thin)
    P["city"] = pd.factorize(d.city)[0].tolist(); P["haz"] = pd.factorize(d.hazard)[0].tolist(); P["fam"] = pd.factorize(d.hazard.map(FAM))[0].tolist(); P["end"] = d.end.values.tolist(); P["hit"] = (d.hit.values > .5).tolist(); P["Tl"] = P["T"].tolist(); P["psl"] = ps.tolist()
    P["scored"] = np.where(P["label"] >= 2015)[0]; P["tie"] = np.random.default_rng(3).random(len(P["T"])); P["by"] = {int(y): np.where(P["label"] == y)[0] for y in SCORED}; return P
def psum(P, x): return np.add.reduceat(x, P["ps"][:-1])
def prep(P, ask, worst=WORST):
    w = psum(P, 1 - ask); size = np.repeat(worst / w, P["nl"]); return dict(ask=ask, asks=ask.tolist(), size=size, sizes=size.tolist(), sumask=psum(P, ask), notional=psum(P, size), prem=psum(P, size * ask), paid=psum(P, size * P["d"].hit.values))
def run_p(P, Q, mask, tier, eq, prio=None):
    A = dict(cash={}, prem={}, paid={}, fills={}, hits={}, wanted=0, blocked=0, wiped=0, short=0.0, low={}, notional={}, paid_k={}, packs={}); pr = P["tie"] if prio is None else prio
    for y, ix in P["by"].items():
        ch = ix[mask[ix]]; o = ch[np.lexsort((P["tie"][ch], pr[ch], P["T"][ch]))].tolist(); s = sim2(o, P["Tl"], P["psl"], P["end"], Q["asks"], P["hit"], P["city"], P["haz"], P["fam"], Q["sizes"], tier, eq)
        A["cash"][y] = s["cash"]; A["prem"][y] = s["prem"]; A["paid"][y] = s["paid"]; A["fills"][y] = s["fills"]; A["hits"][y] = s["hits"]; A["wanted"] += s["wanted"]; A["blocked"] += s["blocked"]; A["wiped"] += int(s["wiped"]); A["short"] = max(A["short"], s["shortfall"]); A["low"][y] = s["low"]; A["notional"][y] = s["notional"]; A["paid_k"][y] = s["paid"]; A["packs"][y] = s["packs"]
    return A
def mean_p(As):
    X = mean_annual(As)
    for k in ("notional", "paid_k", "packs"): X[k] = {y: float(np.mean([a[k][y] for a in As])) for y in As[0][k]}
    return X
def pick_row(a, b):
    return paired({**a, "fills": a["notional"], "hits": a["paid_k"]}, {**b, "fills": b["notional"], "hits": b["paid_k"]})
def tier_eq(tn): return 1e12 if tn.startswith("no capital") else 100000.0
def pack_cells(P, Q):
    k = pd.Series(P["label"].astype(str)); t = P["type"]
    if t in ("CS", "HRS"): k = k + "|" + pd.Series(P["q"].astype(str))
    if t in ("HRS", "HRY"): k = k + "|" + pd.Series(P["hazard"])
    k = k + "|" + pd.Series(np.floor((Q["sumask"] / P["nl"]) / .02).astype(int).astype(str)); return pd.factorize(k)[0]
def pack_match(P, Q, t, rs, n=MS):
    ce = pack_cells(P, Q); s = np.zeros(len(t), bool); s[P["scored"]] = True; want = np.bincount(ce[t & s], minlength=ce.max() + 1); out = []
    for _ in range(n):
        r = pd.Series(rs.random(len(t))).where(s).groupby(ce).rank(method="first").values; out.append(np.nan_to_num(r, nan=1e12) <= want[ce])
    return out
def fire_stats(P, Q, t):
    s = P["scored"]; m = t[s]; pr = Q["prem"][s][m].sum(); return dict(packs_fired=int(m.sum()), packs_offered=len(s), lr_nocap=(float(Q["paid"][s][m].sum() / pr) if pr else None))
def pack_variant(P, Q, buyers, rs, hedge, full=True, cache=None):
    """buyers: name -> pack-level take mask and edge. Shared flows are run once per price."""
    out = dict(buyers={}, all={}, hedge50={}); off = np.ones(len(P["T"]), bool); keep = {}
    if cache is not None and "all" in cache: out["all"] = cache["all"]; out["hedge50"] = cache["hedge50"]; keep = cache["keep"]
    else:
        for tn, tier in TT2.items():
            eq = tier_eq(tn); a = run_p(P, Q, off, tier, eq); h = run_p(P, Q, hedge, tier, eq); keep[tn] = h; out["all"][tn] = {**summary(a), "packs": sum(a["packs"].values())}; out["hedge50"][tn] = {**summary(h), "packs": sum(h["packs"].values())}
        if cache is not None: cache.update(all=out["all"], hedge50=out["hedge50"], keep=keep)
    for b, (t, edge) in buyers.items():
        rows = {}; ms = pack_match(P, Q, t, rs); prio = -np.where(t, edge, -1e9)
        for tn, tier in TT2.items():
            eq = tier_eq(tn); use_match = full or tn in ("T0 1x", "T1 1.5x") or tn.startswith("no capital"); se = run_p(P, Q, t, tier, eq, prio); mx = run_p(P, Q, t | hedge, tier, eq, prio); r = dict(sel={**summary(se), "packs": sum(se["packs"].values()), "premium_by_year": {str(y): se["prem"][y] for y in se["prem"]}}, mix={**summary(mx), "packs": sum(mx["packs"].values())})
            if use_match:
                As = [run_p(P, Q, m, tier, eq) for m in ms]; X = mean_p(As); r["sel"]["vs_match"] = pick_row(se, X); r["match_lr"] = summary(X).get("lr")
            rows[tn] = r
        out["buyers"][b] = dict(tiers=rows, fire=fire_stats(P, Q, t))
    return out
def n_eff(P, Q):
    """Descriptive: packs per year and effective independent packs per year."""
    x = pd.DataFrame(dict(key=P["key"], label=P["label"], nl=P["nl"], v=Q["paid"] / Q["notional"] - Q["sumask"] / P["nl"])); per = float(x[x.label >= 2015].groupby("label").size().median()); w = x.pivot_table(index="label", columns="key", values="v"); w = w.loc[:, w.notna().sum() >= 10]; groups = {}
    for k in w.columns: groups.setdefault(0 if P["type"] in ("CY", "HRY") else int(str(k).split("|")[-1]), []).append(k)
    ne = 0.0; rhos = []
    for g, ks in groups.items():
        n = len(ks)
        if n < 2: ne += n; continue
        c = w[ks].corr(min_periods=8).values; rho = float(np.nanmean(c[np.triu_indices(n, 1)])); rhos.append(rho); ne += n / (1 + (n - 1) * max(rho, 0.0))
    return dict(packs_per_year_median=per, mean_legs_per_pack=float(P["nl"].mean()), legs_per_year_median=float(x[x.label >= 2015].groupby("label").nl.sum().median()), rho=(float(np.mean(rhos)) if rhos else None), n_eff_per_year=float(ne))
def pack_shuffled(P, name):
    """A12b: row signal shuffled inside label, month and hazard, 20 seeds, no early stop: pack picked-off within 1 point where mean fires reach 50 packs."""
    d = P["d"]; Q = prep(P, d.ask0.values); cell0 = pd.factorize(d.label.astype(str) + "|" + d.month.astype(str) + "|" + d.hazard)[0]; rs = np.random.default_rng(19); res = {}; sc = P["scored"]; rate = Q["paid"] / Q["notional"]; W = Q["notional"]
    for b in ROT + ["E6", "E7", "Zrec"]:
        v = []; fs = []
        for s in range(20):
            sh = d[b].groupby(cell0).transform(lambda x: rs.permutation(x.values)).values; t = psum(P, sh) > Q["sumask"] * (1 + FEE); ts = np.zeros(len(t), bool); ts[sc] = t[sc]; fs.append(int(ts.sum()))
            if not ts.any(): continue
            m = pack_match(P, Q, ts, rs, 1)[0]; v.append(100 * ((Q["paid"][ts].sum() / W[ts].sum()) - (Q["paid"][m].sum() / W[m].sum())))
        nf = float(np.mean(fs)); res[b] = dict(fires=nf, mean=(float(np.mean(v)) if v and nf >= 50 else None))
        if res[b]["mean"] is not None and abs(res[b]["mean"]) > 1: stop("shuffled pack signal not within 1 point", name, b, res[b], "FROZEN-CONTROL-FAILED, nothing read")
    return res
def dev_lr(P, Q, chance):
    s = P["label"] <= 2014; t = (psum(P, chance) > Q["sumask"] * (1 + FEE)) & s; pr = Q["prem"][t].sum(); return float(Q["paid"][t].sum() / pr) if pr > 0 else 0.0
def choose_pack(P, known):
    d = P["d"]; base = d.ask0.values; rows = {"flat": {}, "def": {}}; out = {}
    for s in FLAT:
        Q = prep(P, np.clip(base + s / 100, .02, .99)); rows["flat"][s] = max(dev_lr(P, Q, d[j].values) for j in known)
    for s in DEF:
        def price_for(kn):
            top = d.E0.values.copy()
            for k in kn: top = np.maximum(top, d[k].values)
            return np.clip(top + (base - d.E0.values) + s / 100, .02, .99)
        rows["def"][s] = max(dev_lr(P, prep(P, price_for([k for k in known if k != j])), d[j].values) for j in known)
    for nm in rows:
        ok = [s for s, w in rows[nm].items() if w <= 1]; out[nm] = dict(s=(ok[0] if ok else max(rows[nm])), flagged=not ok, dev_worst=rows[nm][ok[0] if ok else max(rows[nm])])
    return out
def pack_state(bu, v, patch):
    t = v["tiers"]; rf = t[REFN]["sel"]; n = rf.get("fills", 0); pk = rf.get("packs", 0)
    if patch and bu == "E3": return "not a test"
    if n < 100 or pk < 30: return f"barely fires ({n} legs, {pk} packs)"
    fail = [tn for tn in ("T0 1x", "T1 1.5x") if t[tn]["sel"].get("fills") and t[tn]["sel"].get("lo", 0) > 1]; return "FAIL " + ",".join(fail) if fail else "pass"
def arm1(name, d, patch, m2):
    f = f"{PDD}/{re.sub('[^A-Za-z0-9]+', '_', name)}_packs.json"
    if os.path.exists(f): say("skip", name, "packs"); return json.load(open(f))
    gate(); say("block", name, "packs"); t0 = time.time(); R = dict(block=name, provisional=True, types={})
    for pt in PT:
        P = packs(d, pt, patch); D = P["d"]; zc = "zy" if pt in ("CY", "HRY") else "zq"; dl, z = zrec_from(D, zc); D["Zrec"] = z; dlt, _ = zrec_from(D, zc, np.random.default_rng(5).permutation(D.hit.values) * (D.label.values >= 2015) + D.hit.values * (D.label.values < 2015))
        if dl != dlt: stop("pack Zrec delta moves with scored hits", pt)
        ctl = pack_shuffled(P, f"{name} {pt}"); say(" shuffled ok", pt, {k: (v["fires"], None if v["mean"] is None else round(v["mean"], 2)) for k, v in ctl.items()}); base = D.ask0.values; Q = prep(P, base); ne = n_eff(P, Q); buyers = {}
        for b in ROT + ["E6", "E7", "Zrec"] + (["M2 peek"] if m2 else []):
            ch = psum(P, D["M2" if b == "M2 peek" else b].values); buyers[b] = (ch > Q["sumask"] * (1 + FEE), ch / Q["sumask"] - 1 - FEE)
        ss = np.zeros(len(P["T"]), bool); ss[P["scored"]] = True
        rs = np.random.default_rng(101); hedge = rs.random(len(P["T"])) < .5; buyers = {b: (t & ss, e) for b, (t, e) in buyers.items()}; V0 = pack_variant(P, Q, buyers, rs, hedge & ss); r = dict(stats=dict(ne, legs_kept_after_guard=P["kept_share"], thin_dropped=P["thin_dropped"], mean_ask=float(base[np.repeat(ss, P["nl"])].mean()), mean_base30=float(D.base.values[np.repeat(ss, P["nl"])].mean()), ask_over_payout=float(base[np.repeat(ss, P["nl"])].mean() / D.hit.values[np.repeat(ss, P["nl"])].mean()), ask_over_chance=float(base[np.repeat(ss, P["nl"])].mean() / D.E0.values[np.repeat(ss, P["nl"])].mean())), control=ctl, zrec_delta=dl, V0=V0)
        Q5 = prep(P, base, 5000.0); r["size_5k"] = {b: {tn: {**summary(x := run_p(P, Q5, t, TT2[tn], 100000.0, -np.where(t, e, -1e9))), "packs": sum(x["packs"].values())} for tn in ("T0 1x", "T1 1.5x")} for b, (t, e) in buyers.items()}; r["size_5k_all"] = {tn: {**summary(x := run_p(P, Q5, ss, TT2[tn], 100000.0)), "packs": sum(x["packs"].values())} for tn in ("T0 1x", "T1 1.5x")}
        st = {b: pack_state(b, V0["buyers"][b], patch) for b in buyers if b != "M2 peek"}; r["state"] = st
        if any(s.startswith("FAIL") for s in st.values()):
            r["arm4"] = {}
            for b in ROT + ["E6", "E7", "Zrec"]:
                known = [k for k in ROT if k != b]; ch = choose_pack(P, known)
                if b == ROT[0]:
                    Dh = D.copy(); sc = Dh.label.values >= 2015; Dh.loc[sc, "hit"] = np.random.default_rng(6).permutation(Dh.hit.values[sc])
                    if choose_pack(dict(P, d=Dh), known) != ch: stop("pack spread choice moves with scored hits", pt)
                e0 = D.E0.values; top = e0.copy()
                for k in known: top = np.maximum(top, D[k].values)
                for nm, ask in (("flat", np.clip(base + ch["flat"]["s"] / 100, .02, .99)), ("def", np.clip(top + (base - e0) + ch["def"]["s"] / 100, .02, .99))):
                    Qa = prep(P, ask); c = psum(P, D[b].values); t = (c > Qa["sumask"] * (1 + FEE)) & ss; rs2 = np.random.default_rng(101); h2 = (rs2.random(len(t)) < .5) & ss; V = pack_variant(P, Qa, {b: (t, c / Qa["sumask"] - 1 - FEE)}, rs2, h2, full=False); leg = np.repeat(ss, P["nl"]); r["arm4"].setdefault(nm, {})[b] = dict(choice=ch[nm], known=known, rise_c=float(100 * (ask[leg] - base[leg]).mean()), rise_pct=float(100 * (ask[leg].mean() / base[leg].mean() - 1)), mean_ask=float(ask[leg].mean()), ask_over_chance=float(ask[leg].mean() / e0[leg].mean()), V=V, state=pack_state(b, V["buyers"][b], patch))
        R["types"][pt] = r; say(" type", pt, int(time.time() - t0), "s")
    t = f + ".tmp"; json.dump(R, open(t, "w"), indent=1, default=float); os.replace(t, f); say("done", name, "packs", int(time.time() - t0), "s"); return R
# ---- Lead
def arm2(name, d, patch, m2):
    f = f"{PDD}/{re.sub('[^A-Za-z0-9]+', '_', name)}_lead.json"
    if os.path.exists(f): say("skip", name, "lead"); return json.load(open(f))
    sup = json.load(open(f"{HERE}/results/pd_support_{TAG}.json"))["leads"]; gate(); say("block", name, "lead"); t0 = time.time(); R = dict(block=name, provisional=True, leads={}, left_out=[str(L) for L in LEADS[1:] if not sup[str(L)]]); A11 = json.load(open(f"{A11D}/{re.sub('[^A-Za-z0-9]+', '_', name)}.json"))["rotations"]
    for L in LEADS:
        if L != 30 and not sup[str(L)]: continue
        x = d.copy(); x["sale"] = x.start_day - L; x["base"] = x.base if L == 30 else base_at(x, np.full(len(x), L), patch)
        if not np.isfinite(x.base).all(): stop("lead quote", L)
        if L == 30: _, z = add_zrec(x)
        else:
            Dz, z = zrec_from(x, f"z{L}"); Dz2, _ = zrec_from(x, f"z{L}", np.random.default_rng(5).permutation(x.hit.values) * (x.label.values >= 2015) + x.hit.values * (x.label.values < 2015))
            if Dz != Dz2: stop("lead Zrec delta moves with scored hits", L)
        x["Zrec"] = z; s = x[x.label >= 2015].reset_index(drop=True); O = years2(s); base30 = d[d.label >= 2015].base.values; bu = ROT + (["M2"] if m2 and L == 30 else []) + OUTSIDE + (["M2 peek"] if m2 and L != 30 else []); off = np.ones(len(s), bool); r = dict(stats=dict(price_stats(s, s.base.values, off), rise_vs_30_c=float(100 * (s.base.values - base30).mean())), buyers={}); A = with_ask(O, s.base.values); keep_all = {}
        if m2 and L != 30: s["M2 peek"] = s["M2"]
        for b in bu:
            rs = np.random.default_rng(101); hedge = rs.random(len(s)) < .5; t = s[b].values > s.base.values * (1 + FEE); ms = match_masks(s, s.base.values, t, off, rs); rows = {}
            for tn, tier in TT2.items():
                eq = tier_eq(tn); keep = {}; rw = {}
                for fl, masks in (("sel", [t]), ("mix", [t | hedge]), ("match", ms)):
                    As = [run_flow(s, A, m, tier, eq, tn) for m in masks]; X = As[0] if len(As) == 1 else mean_annual(As); rw[fl] = summary(X); keep[fl] = X
                rw["sel"]["vs_match"] = paired(keep["sel"], keep["match"])
                if tn not in keep_all: keep_all[tn] = dict(all=summary(run_flow(s, A, off, tier, eq, tn)), hedge50=summary(run_flow(s, A, hedge, tier, eq, tn)))
                rw.update(keep_all[tn]); rows[tn] = rw
            r["buyers"][b] = dict(tiers=rows)
            if L == 30:
                v = A11[b]["V0"]["tiers"]
                for tn in TT2:
                    for fl in ("sel", "all", "mix"):
                        p, q = rows[tn][fl], v[tn][fl]
                        if p.get("fills") != q.get("fills") or abs((p.get("cash") or 0) - (q.get("cash") or 0)) > 1e-3: stop("lead 30 control doesn't match A11", name, b, tn, fl, p.get("fills"), q.get("fills"))
        if L != 30:
            cell0 = cell_of(s.assign(ask=s.base), False); rsc = np.random.default_rng(19); ctl = {}; t0m = TT[REFN]
            for b in ROT + OUTSIDE:
                vv = []; nn = 0
                for k in range(3):
                    sh = s[b].groupby(cell0).transform(lambda q: rsc.permutation(q.values)).values; t = sh > s.base.values * (1 + FEE); nn = int(t.sum())
                    if nn < 2000: break
                    m = match_masks(s, s.base.values, t, off, rsc, 1)[0]; a_, c_ = run_flow(s, A, t, t0m, 1e12, ""), run_flow(s, A, m, t0m, 1e12, ""); vv.append(100 * (sum(a_["hits"].values()) / sum(a_["fills"].values()) - sum(c_["hits"].values()) / sum(c_["fills"].values())))
                ctl[b] = dict(fires=nn, mean=(float(np.mean(vv)) if vv else None))
                if vv and abs(np.mean(vv)) > 1: stop("shuffled lead signal not within 1 point", name, L, b, ctl[b], "FROZEN-CONTROL-FAILED, nothing read")
            r["control"] = ctl
        R["leads"][str(L)] = r; say(" lead", L, int(time.time() - t0), "s"); gate()
    if "30" not in R["leads"]: stop("no control")
    say(" LEAD-30-MATCHES-A11", name); t = f + ".tmp"; json.dump(R, open(t, "w"), indent=1, default=float); os.replace(t, f); say("done", name, "lead", int(time.time() - t0), "s"); return R
# ---- Caps
def arm3(name, d, m2):
    f = f"{PDD}/{re.sub('[^A-Za-z0-9]+', '_', name)}_caps.json"
    if os.path.exists(f): say("skip", name, "caps"); return json.load(open(f))
    gate(); say("block", name, "caps"); t0 = time.time(); x = d.copy(); _, z = add_zrec(x); x["Zrec"] = z; dev = x[x.label <= 2014].reset_index(drop=True); s = x[x.label >= 2015].reset_index(drop=True); O = years2(s); ask = s.base.values; asl = ask.tolist(); w = 1000 * (1 - ask); yd = {}; ci = pd.factorize(s.city)[0]; hi = pd.factorize(s.hazard)[0]; fi = pd.factorize(s.hazard.map(FAM))[0]; R = dict(block=name, provisional=True, buyers={}, wants={})
    for y, (ix, a) in O.items(): yd[y] = dict(ix=ix, T=a["sale"].tolist(), ps=list(range(len(ix) + 1)), end=a["end"].tolist(), ask=ask[ix].tolist(), hit=a["hit"].tolist(), city=ci[ix].tolist(), haz=hi[ix].tolist(), fam=fi[ix].tolist(), size=[1000.0] * len(ix))
    def run(mask, tier, eq, bud, capped=None):
        A = dict(cash={}, prem={}, paid={}, fills={}, hits={}, wanted=0, blocked=0, wiped=0, short=0.0, low={})
        for y, q in yd.items():
            m = mask[q["ix"]]; o = np.flatnonzero(m).tolist(); cp = capped[q["ix"]].tolist() if capped is not None else [True] * len(q["ix"]); r = sim2(o, q["T"], q["ps"], q["end"], q["ask"], q["hit"], q["city"], q["haz"], q["fam"], q["size"], tier, eq, bud, cp)
            A["cash"][y] = r["cash"]; A["prem"][y] = r["prem"]; A["paid"][y] = r["paid"]; A["fills"][y] = r["fills"]; A["hits"][y] = r["hits"]; A["wanted"] += r["wanted"]; A["blocked"] += r["blocked"]; A["wiped"] += int(r["wiped"]); A["short"] = max(A["short"], r["shortfall"]); A["low"][y] = r["low"]
        return A
    def B_of(tn, tier): return 100000.0 if tn.startswith("no capital") else 100000.0 * tier["lev"]
    for b in ROT + (["M2"] if m2 else []) + OUTSIDE:
        rs = np.random.default_rng(101); hedge = rs.random(len(s)) < .5; e = s[b].values / ask - 1 - FEE; t = e > 0; dev_e = dev[b].values / dev.base.values - 1 - FEE; dev_w = 1000 * (1 - dev.base.values); o = np.argsort(-dev_e); cw = np.cumsum(dev_w[o]) / 5; ms = match_masks(s, ask, t, np.ones(len(s), bool), rs, MS); res = {}; R["wants"][b] = float(w[t].sum() / 12)
        def thresh(budget):
            k = np.searchsorted(cw, budget, "right") - 1
            return max(0.0, float(dev_e[o][k])) if k >= 0 else float("inf")
        for lv, (ys, cs, hs) in LVL.items():
            for beh in ("naive", "ration"):
                for k in KS:
                    rows = {}
                    for tn, tier in TT2.items():
                        eq = tier_eq(tn); B = B_of(tn, tier); bud = (ys * B * k, cs * B * k, hs * B * k); h = thresh(ys * B * k) if beh == "ration" else 0.0; tt = e > h; se = run(tt, tier, eq, bud); rw = dict(sel=summary(se), h=(h if np.isfinite(h) else None))
                        if k == 1:
                            ms2 = match_masks(s, ask, tt, np.ones(len(s), bool), np.random.default_rng(202), MS) if beh == "ration" else ms; X = mean_annual([run(m, tier, eq, bud) for m in ms2]); rw["sel"]["vs_match"] = paired(se, X)
                            if beh == "naive": rw["mix"] = summary(run(tt | hedge, tier, eq, bud, tt & ~hedge))
                        rows[tn] = rw
                    res[f"{lv} {beh} k{k}"] = rows
        R["buyers"][b] = res; say(" caps", b, int(time.time() - t0), "s"); gate()
    t = f + ".tmp"; json.dump(R, open(t, "w"), indent=1, default=float); os.replace(t, f); say("done", name, "caps", int(time.time() - t0), "s"); return R
if __name__ == "__main__":
    print("PROVISIONAL until EP33. Simulation only: no real maker, buyer, fill or trade.", flush=True); ARMS = ARMSTR.split(","); gate(); dem = {a: read3(a, a, False) for a in ARMS}; pat = {a: read3(TWIN[a], a, True) for a in ARMS}
    m2 = pd.read_parquet(f"{BK}/preds_P.parquet", columns=KEY + ["ti", "M2"], filters=[("ti", "==", 0), ("label", ">=", 2010)]); m2 = m2.astype({"city": str, "hazard": str, "label": "int32", "st": "int8"}); m2 = m2[m2.city.isin(CITY33)].drop(columns=["ti"])
    def shared_keys(books):
        k = None
        for a in ARMS: k = books[a][KEY] if k is None else k.merge(books[a][KEY], on=KEY)
        return k
    sd, sp = shared_keys(dem), shared_keys(pat); OUT = {}
    for nm, books, sh in (("demo", dem, sd), ("patch", pat, sp)):
        for a in ARMS:
            d = books[a] if a != "P" else books[a].merge(sh, on=KEY); d = d.reset_index(drop=True); useM2 = a == "P" and nm == "demo"
            if useM2:
                d = d.merge(m2.astype({"st": d.st.dtype, "label": d.label.dtype}), on=KEY, how="left"); nn = int(d.M2.isna().sum())
                if nn > .01 * len(d): stop("M2 missing", nn)
                d["M2"] = d.M2.astype(float).fillna(d.E0)
            d = add_z(d, a); pname = {"E": "E", "P": "POWER", "EP": "EP"}[a]; name = f"{pname} {nm}"; patch = nm == "patch"
            if MODE == "check":
                print("CHECK-READ", name, len(d), flush=True); P = packs(d, "CY", patch); print(" CY legs kept", round(P["kept_share"], 3), "packs/yr", len(P["T"]) / 17, flush=True); continue
            OUT[name] = dict(lead=arm2(name, d, patch, useM2), caps=arm3(name, d, useM2), packs=arm1(name, d, patch, useM2))
    if MODE == "check": print("PD-CHECK-RUN-DONE", flush=True); sys.exit()
    t = f"{PDD}/all.json.tmp"; json.dump(OUT, open(t, "w"), default=float); os.replace(t, f"{PDD}/all.json"); print("PD-DONE", TAG, flush=True)
