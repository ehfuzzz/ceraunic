# Capital (stream K) and needed-price tables. Year-level block resampling: one label year is drawn for all cities together.
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import datetime as dt
from scipy import stats
arm = sys.argv[1] if len(sys.argv) > 1 else "P"
cols = ["city", "hazard", "label", "st", "month", "ti", "end_i", "line", "E0", "n", "hit", "z30", "E2", "E4", "E5", "E5h", "E6", "E7", "E1", "E3", "E4b"]
D = load(arm, cols); D = D[D.line.notna() & D.hit.notna() & (D.n >= 5)].copy()
START = dt.date(1981, 1, 1) if arm in ("P", "P21") else dt.date(1951, 1, 1)
if arm in ("P", "P21"): D = a1_filter(D); first, last = 1991, 2025
elif arm in ("S", "S21"): first, last = 1961, 2025
D = D[(D.label >= first) & (D.label <= last)].reset_index(drop=True)
end = pd.to_datetime(str(START)) + pd.to_timedelta(D.end_i, unit="D"); D["mb"] = np.where(end.dt.year > D.label, 11, end.dt.month - 1)
CITY = sorted(D.city.unique()); HZ = sorted(D.hazard.unique()); LB = list(range(first, last + 1)); ci = {c: i for i, c in enumerate(CITY)}; hi = {h: i for i, h in enumerate(HZ)}
D["ci"] = D.city.map(ci); D["hi"] = D.hazard.map(hi); D["li"] = D.label - first
PEAK = {h: int(np.ceil((HAZ[h]["days"] + 30) / 15.2)) for h in HZ}
regions = {c: CM[c]["region"] for c in CITY}
def matrices(d, ask, pay):
    """PNL[city,hazard,label,month], COUNT[city,hazard,label], PREM same."""
    P = np.zeros((len(CITY), len(HZ), len(LB), 12)); C = np.zeros((len(CITY), len(HZ), len(LB))); Q = np.zeros_like(C); A = np.zeros_like(C)
    np.add.at(P, (d.ci.values, d.hi.values, d.li.values, d.mb.values), ask - pay); np.add.at(C, (d.ci.values, d.hi.values, d.li.values), 1.0); np.add.at(Q, (d.ci.values, d.hi.values, d.li.values), ask); np.add.at(A, (d.ci.values, d.hi.values, d.li.values), pay)
    return P, C, Q, A
RS = np.random.default_rng(42)
def ruin_K(B, draws=4000, years=1, rs=RS):
    """B[label,month] book cash. K: quantile of worst cumulative shortfall. Returns dict of K at r."""
    n = len(B); idx = rs.integers(0, n, (draws, years)); path = B[idx].reshape(draws, years * 12); w = np.minimum(0, np.cumsum(path, axis=1).min(axis=1)); return -w
def book_stats(cs, hs_mask, Mats, draws=4000):
    P, C, Q, A = Mats; sel = np.ix_(cs, np.where(hs_mask)[0]); Pb = P[sel]; Cb = C[sel]; Qb = Q[sel]; Ab = A[sel]
    B = Pb.sum(axis=(0, 1)); nper = Cb.sum(axis=(0, 1)); yrs = nper > 0
    if yrs.sum() < 10: return None
    n_year = float(nper[yrs].mean()); peak = sum(Cb[i, j, yrs].mean() / 24 * PEAK[HZ[np.where(hs_mask)[0][j]]] for i in range(Cb.shape[0]) for j in range(Cb.shape[1])); peak = max(peak, 1e-9)
    B = B[yrs]; w1 = ruin_K(B, draws, 1); w5 = ruin_K(B, draws, 5)
    annual = B.sum(1); lr = Ab.sum() / max(Qb.sum(), 1e-9)
    Bz = B - annual.mean() / 12; wz = ruin_K(Bz, draws, 1); wz5 = ruin_K(Bz, draws, 5)
    r = dict(kz1_1y=float(np.quantile(wz, .99)), kz5_1y=float(np.quantile(wz, .95)), kz5_5y=float(np.quantile(wz5, .95)), n_year=n_year, peak=peak, lr=float(lr), margin_per_cover=float(annual.mean() / n_year), annual_sd=float(annual.std() / n_year), worst_year=float(annual.min()), k1_1y=float(np.quantile(w1, .99)), k5_1y=float(np.quantile(w1, .95)), k5_5y=float(np.quantile(w5, .95)), p_loss_year=float((annual < 0).mean()))
    return r
def indep_K(cs, hs_mask, Mats, draws=4000, rs=RS):
    P = Mats[0][np.ix_(cs, np.where(hs_mask)[0])].sum(axis=1); ny = P.shape[1]  # city,label,month
    paths = np.zeros((draws, 12))
    for i in range(P.shape[0]): paths += P[i, rs.integers(0, ny, draws)]
    w = -np.minimum(0, np.cumsum(paths, axis=1).min(axis=1)); return float(np.quantile(w, .99)), float(np.quantile(w, .95))
def summarize(rows, key):
    t = pd.DataFrame(rows); r = dict(book=key, books=len(t))
    for c, a in (("k1_1y", "peak"), ("k5_1y", "peak"), ("k5_5y", "peak"), ("kz1_1y", "peak"), ("kz5_1y", "peak"), ("kz5_5y", "peak")):
        v = t[c] / t[a]; r[c + "_peak_med"] = float(v.median()); r[c + "_peak_p90"] = float(v.quantile(.9)); r[c + "_sold_med"] = float((t[c] / t.n_year).median())
    r["lr_med"] = float(t.lr.median()); r["margin_med"] = float(t.margin_per_cover.median()); r["p_loss_year_med"] = float(t.p_loss_year.median()); r["worst_per_peak_med"] = float((-t.worst_year / t.peak).median()); r["n_year_med"] = float(t.n_year.median()); r["peak_med"] = float(t.peak.median())
    if "k1i" in t: r["k1_indep_peak_med"] = float((t.k1i / t.peak).median()); r["k5_indep_peak_med"] = float((t.k5i / t.peak).median()); r["k_ratio_real_vs_indep"] = float((t.k1_1y / t.k1i.replace(0, np.nan)).median()); r["k5_ratio_real_vs_indep"] = float((t.k5_1y / t.k5i.replace(0, np.nan)).median())
    return r
def all_books(Mats, draws=4000, seed=9):
    rs = np.random.default_rng(seed); out = []; all_h = np.ones(len(HZ), bool); res = []
    rows = []
    for c in range(len(CITY)):
        for h in range(len(HZ)):
            m = np.zeros(len(HZ), bool); m[h] = True; s = book_stats([c], m, Mats, draws // 2)
            if s and s["n_year"] >= 12: rows.append(s)
    res.append(summarize(rows, "one city, one hazard"))
    rows = [s for c in range(len(CITY)) if (s := book_stats([c], all_h, Mats, draws // 2))]; res.append(summarize(rows, "one city, all hazards"))
    rg = {}
    for c in CITY: rg.setdefault(regions[c], []).append(ci[c])
    rows = []
    for _ in range(120):
        ok = [k for k, v in rg.items() if len(v) >= 5]; k = ok[rs.integers(len(ok))]; cs = list(rs.choice(rg[k], 5, replace=False)); s = book_stats(cs, all_h, Mats, draws // 2)
        if s: s["k1i"], s["k5i"] = indep_K(cs, all_h, Mats, draws // 2, rs); rows.append(s)
    res.append(summarize(rows, "5 cities, one region"))
    rows = []
    for _ in range(120):
        ks = rs.choice(list(rg), 5, replace=False); cs = [int(rs.choice(rg[k])) for k in ks]; s = book_stats(cs, all_h, Mats, draws // 2)
        if s: s["k1i"], s["k5i"] = indep_K(cs, all_h, Mats, draws // 2, rs); rows.append(s)
    res.append(summarize(rows, "5 cities, 5 regions"))
    rows = []
    for _ in range(60):
        cs = list(rs.choice(len(CITY), min(20, len(CITY)), replace=False)); s = book_stats(cs, all_h, Mats, draws // 2)
        if s: s["k1i"], s["k5i"] = indep_K(cs, all_h, Mats, draws // 2, rs); rows.append(s)
    res.append(summarize(rows, "20 cities"))
    # small vault: 5 cities, 15 city+hazard lines, about 45 open
    P0, C0, Q0, A0 = Mats; rows = []
    for _ in range(150):
        cs = list(rs.choice(len(CITY), 5, replace=False)); keep = np.zeros((len(CITY), len(HZ)), bool); opts = [(c, h) for c in cs for h in range(len(HZ))]; pick = rs.choice(len(opts), 15, replace=False)
        for i in pick: keep[opts[i]] = True
        M2 = (P0 * keep[:, :, None, None], C0 * keep[:, :, None], Q0 * keep[:, :, None], A0 * keep[:, :, None]); s = book_stats(cs, all_h, M2, draws // 2)
        if s and s["n_year"] >= 60: s["k1i"], s["k5i"] = indep_K(cs, all_h, M2, draws // 2, rs); rows.append(s)
    if rows: res.append(summarize(rows, "small vault: 5 cities, 15 lines"))
    for h in ("heat", "monsoon", "rain", "cold"):
        if h not in hi: continue
        m = np.zeros(len(HZ), bool); m[hi[h]] = True; rows = []
        for _ in range(40):
            cs = list(rs.choice(len(CITY), min(20, len(CITY)), replace=False)); s = book_stats(cs, m, Mats, draws // 2)
            if s: s["k1i"], s["k5i"] = indep_K(cs, m, Mats, draws // 2, rs); rows.append(s)
        if rows: res.append(summarize(rows, f"{h} only, 20 cities"))
    cs = list(range(len(CITY))); s = book_stats(cs, all_h, Mats, draws); s["k1i"], s["k5i"] = indep_K(cs, all_h, Mats, draws, rs); res.append(summarize([s], f"all {len(CITY)} cities"))
    return res
def evt(annual, n_cover):
    """Annual result of a book per cover sold: GEV fit, 1 in 100 and 1 in 200 loss. Labelled extrapolation."""
    x = -annual / n_cover
    try:
        c, loc, sc = stats.genextreme.fit(x); return dict(emp_worst=float(x.max()), yr100=float(stats.genextreme.ppf(.99, c, loc, sc)), yr200=float(stats.genextreme.ppf(.995, c, loc, sc)), shape=float(c), n=int(len(x)))
    except Exception as e: return dict(err=str(e))
def q4(p, days, lead, size, hz, lam, rarity, side="yes", years=10, shift=7, base_scale=1.0):
    p = np.asarray(p, float); lane = np.isin(np.asarray(hz), list(LANE)); lead = min(lead, 45); neff = years * (1 + 2 * shift / np.asarray(days, float)); sample = lam * np.sqrt(np.clip(p * (1 - p), 0, None) / neff); rar = rarity * .02 * (1 - 2 * np.minimum(p, 1 - p)); best = np.full(p.shape, np.inf); sign = 1 if side == "yes" else -1
    for b0, ap0, lim0, haslane, b1, ap1, lim1 in MAKERS:
        base = np.where(lane & haslane, b1, b0) * base_scale; ap = np.where(lane & haslane, ap1, ap0); lim = np.where(lane & haslane, lim1, lim0); sz = .02 * np.minimum(size / lim, 2); half = base + ap * (sample + .0003 * lead + rar + sz); mid = p + sign * .25 * ap * sz
        ok = lim >= min(size, 500000); px = np.round(np.clip(mid + half, .02, .99), 3) if side == "yes" else 1 - np.round(np.clip(mid - half, .01, .98), 3); best = np.where(ok & (px < best), px, best)
    return best
if __name__ == "__main__":
    res = {"arm": arm, "cities": len(CITY), "years": len(LB)}; Y = D[D.ti == 0].copy(); Y["ask"] = quote(Y.E0, Y.n, 30, 10000, Y.hazard)
    if arm in ("P21", "S21"):
        days = Y.hazard.map(lambda h: HAZ[h]["days"]); out = {}
        for nm, (l, b) in {"patch lam=.25 base=1": (.25, 1), "thin lam=0 base=.5": (0, .5)}.items():
            a = q4(Y.E0, days, 30, 10000, Y.hazard, l, 0, shift=21, base_scale=b); out[nm] = all_books(matrices(Y, a, Y.hit.values), draws=4000, seed=21)
        res["patch"] = out; json.dump(res, open(f"{HERE}/results/q3_{arm}.json", "w"), indent=1, default=float)
        show = ["book", "n_year_med", "peak_med", "lr_med", "margin_med", "p_loss_year_med", "k1_1y_peak_med", "k1_1y_peak_p90", "k5_1y_peak_med", "k5_5y_peak_med", "k1_1y_sold_med", "kz1_1y_peak_med", "k_ratio_real_vs_indep"]
        for k, v in out.items(): print("--", k); print(pd.DataFrame(v)[show].round(3).to_string())
        sys.exit(0)
    allm = matrices(Y, Y.ask.values, Y.hit.values); res["hedger_demo"] = all_books(allm)
    R = D[D.ti.isin([1, 2])].copy(); R["ask"] = quote(R.E0, R.n, 30, 10000, R.hazard); res["rare_demo"] = all_books(matrices(R, R.ask.values, R.hit.values))
    P, C, Q, A = allm; ann = P.sum(axis=(0, 1, 3)); nc = C.sum(axis=(0, 1)).mean(); res["evt_all"] = evt(ann, nc); res["annual_all"] = {int(l): float(v / nc) for l, v in zip(LB, ann)}
    hedge_margin = float(ann.mean() / nc); res["evt_all_zero"] = evt(ann - ann.mean(), nc)
    # worst years for a mid book, for the plain table
    evs = []; rs0 = np.random.default_rng(5)
    for _ in range(40):
        c_ = list(rs0.choice(len(CITY), 5, replace=False)); a_ = P[c_].sum(axis=(0, 1, 3)); n_ = C[c_].sum(axis=(0, 1)).mean(); e0 = evt(a_, n_); e1 = evt(a_ - a_.mean(), n_); evs.append((e0.get("emp_worst", np.nan), e0.get("yr100", np.nan), e1.get("yr100", np.nan), e1.get("emp_worst", np.nan)))
    res["evt_5city_median"] = dict(zip(("worst_year_per_sold", "yr100_per_sold", "zero_margin_yr100_per_sold", "zero_margin_worst"), np.nanmedian(np.array(evs), axis=0).tolist()))
    corr = np.corrcoef(P.sum(axis=(1, 3))); iu = np.triu_indices(len(CITY), 1); res["city_year_corr"] = dict(mean=float(np.nanmean(corr[iu])), p90=float(np.nanquantile(corr[iu], .9)))
    # spread grid on E0, flat half-spread
    grid = []
    for c in (0, .005, .01, .014, .02, .03, .04, .05, .07):
        a = np.clip(Y.E0.values.astype(float) + c, .02, .99); rows = all_books(matrices(Y, a, Y.hit.values), draws=2000, seed=11)
        for r in rows: r["half"] = c; grid.append(r)
    res["spread_grid"] = grid
    if arm == "P":
        pr = pd.read_parquet(f"{ROOT}/book/preds_P.parquet", columns=["city", "hazard", "label", "st", "ti", "M2"]); pr = pr[(pr.ti == 0) & (pr.label <= last)]
        Y2 = Y.merge(pr, on=["city", "hazard", "label", "st", "ti"]); inf = Y2[Y2.M2.astype(float) > Y2.ask * 1.01]
        res["informed"] = dict(share_of_flow=float(len(inf) / len(Y2)), lr=float(inf.hit.sum() / inf.ask.sum()), base_lr=float(Y2.hit.sum() / Y2.ask.sum()), ci=lr_boot(inf.hit.values, inf.ask.values, inf.label.values)); res["informed_haz"] = [dict(hazard=h, n=len(g), lr=float(g.hit.sum() / g.ask.sum())) for h, g in inf.groupby("hazard")]
        res["informed_books"] = all_books(matrices(inf, inf.ask.values, inf.hit.values), draws=2000, seed=12)
    json.dump(res, open(f"{HERE}/results/q3_{arm}.json", "w"), indent=1, default=float)
    show = ["book", "books", "n_year_med", "peak_med", "lr_med", "margin_med", "p_loss_year_med", "worst_per_peak_med", "k1_1y_peak_med", "k1_1y_peak_p90", "k5_1y_peak_med", "k5_5y_peak_med", "k1_1y_sold_med", "kz1_1y_peak_med", "kz5_1y_peak_med", "kz5_5y_peak_med", "k_ratio_real_vs_indep", "k5_ratio_real_vs_indep"]
    for k in ("hedger_demo", "rare_demo") + (("informed_books",) if arm == "P" else ()):
        print("--", k); print(pd.DataFrame(res[k])[show].round(3).to_string())
    print(res["evt_all"], res["evt_all_zero"], res["evt_5city_median"], res["city_year_corr"], res.get("informed", {}).get("lr"), res.get("informed", {}).get("share_of_flow"), res.get("informed_haz"))
