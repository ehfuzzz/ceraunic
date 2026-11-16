# Settlement check redone on NASA POWER. Adapted from backtest.py (left unchanged). Rules: .planning/SETTLEMENT-BACKTEST-POWER-RULES.md.
# python3 -I backtest_power.py <apps/demo-cleared> <apps/demo-next/data/backtest.json (read only)> <out backtest.json> <out compare.json>
# Only the grid source changes. Stations come from the pricing lane's caches on disk; one city is in memory at a time.
import json, sys, os, math
import numpy as np, pandas as pd
APP, OLDF, OUT, CMP = sys.argv[1:5]
ROOT = os.path.abspath(os.path.join(APP, '..', '..', 'data', 'cache', 'wxprice'))
cities = {c['id']: c for c in json.load(open(f'{APP}/data/cities.json'))}
OLD = json.load(open(OLDF))
OLD_PICK = {s['city']: s['station_id'] for s in OLD['stations'] if not s.get('sensitivity')}
IDX = pd.date_range('2015-01-01', '2025-10-31'); N = len(IDX)
YM = np.array(IDX.strftime('%Y-%m')); UYM, YMI = np.unique(YM, return_inverse=True)
REPS = 2000
LIM = {'TMAX': (-90, 60), 'TMIN': (-90, 60), 'PRCP': (0, 2000), 'SNOW': (0, 3000)}
MAX_KM = 40

def hav(a, b, c, d):
    a, b, c, d = map(math.radians, (a, b, c, d)); h = math.sin((c - a) / 2) ** 2 + math.cos(a) * math.cos(c) * math.sin((d - b) / 2) ** 2
    return round(6371 * 2 * math.asin(math.sqrt(h)), 1)

def station_meta(ids):
    out = {}
    with open(f'{ROOT}/raw/ghcnd-stations.txt') as f:
        for l in f:
            if l[:11] in ids: out[l[:11]] = {'id': l[:11], 'lat': float(l[12:20]), 'lon': float(l[21:30]), 'elev': float(l[31:37]), 'name': l[41:71].strip()}
    return out

def load_stations(cid):
    """Both station groups for one city, cut to the window, with the first study's range limits."""
    f = f'{ROOT}/ghcn_ncei/{cid}.npz'
    if not os.path.exists(f): f = f'{ROOT}/ghcn/{cid}.npz'
    z = np.load(f)
    s0 = pd.Timestamp(str(z['start'])); off = (IDX[0] - s0).days
    V, dropped = {}, {}
    for k, col in (('TMAX', 'tmax'), ('TMIN', 'tmin'), ('PRCP', 'rain'), ('SNOW', 'snow')):
        a = np.round(z[col][off:off + N].astype(np.float64), 1)
        assert len(a) == N
        lo, hi = LIM[k]; bad = np.isfinite(a) & ((a < lo) | (a > hi))
        dropped[k] = int(bad.sum()); a[bad] = np.nan; V[k] = a
    return V, dropped, str(z['st']), str(z['sp']), os.path.basename(os.path.dirname(f))

def load_model(cid):
    d = json.load(open(f'{APP}/data/power/{cid}.json'))
    off = (IDX[0] - pd.Timestamp(d['start'])).days
    assert off >= 0 and off + N <= d['n']
    M = {k: np.array([np.nan if x is None else x for x in d[k][off:off + N]], float) for k in ('tmax', 'tmin', 'rain', 'snow')}
    # POWER grid cell (MERRA-2, 0.5 x 0.625 degrees) that holds the point the data came from.
    lat, lon = d['dataLat'], d['dataLon']
    grid = {'lat': round(lat, 3), 'lon': round(lon, 3), 'cell_centre': [round(round((lat + 90) / .5) * .5 - 90, 3), round(round((lon + 180) / .625) * .625 - 180, 3)], 'cell_deg': [0.5, 0.625], 'elev_m': None}
    return M, grid

def roll7(a): return pd.Series(a).rolling(7, min_periods=7).sum().values
def shift_station(a, k):
    out = np.full(N, np.nan)
    if k == 0: out[:] = a
    elif k > 0: out[:-k] = a[k:]
    else: out[-k:] = a[:k]
    return out
CON = {'heat': ('tmax', 'TMAX'), 'cold': ('tmin', 'TMIN'), 'wet': ('rain', 'PRCP'), 'dry': ('rain', 'PRCP'), 'snow': ('snow', 'SNOW')}
GROUP = {'heat': 't', 'cold': 't', 'wet': 'p', 'dry': 'p', 'snow': 'p'}
def pays(con, vals, th):
    if con == 'dry':
        r = roll7(vals); return r <= 1, ~np.isnan(r)
    ok = ~np.isnan(vals)
    if con == 'heat': return vals >= th, ok
    if con == 'cold': return vals <= th, ok
    return vals >= th, ok
def counts(m, s, ok):
    f = lambda x: np.bincount(YMI, x.astype(float), len(UYM))
    return np.stack([f(ok), f(ok & (m != s)), f(ok & s), f(ok & m), f(ok & s & m)])
def stats(c):
    n, dis, sp, mp, both = c
    if n == 0: return None
    return {'n_days': int(n), 'base_rate_model': round(mp / n, 4), 'base_rate_station': round(sp / n, 4), 'mismatch': round(dis / n, 4),
            'p_model_given_station': round(both / sp, 4) if sp else None, 'p_station_given_model': round(both / mp, 4) if mp else None,
            'n_station_pays': int(sp), 'n_model_pays': int(mp), 'n_both_pay': int(both),
            'mismatch_share_of_pay_days': round(dis / (sp + mp - both), 4) if sp + mp - both else None,
            'mismatch_if_independent': round(mp / n * (1 - sp / n) + sp / n * (1 - mp / n), 4)}
def boot(C, seed):
    rng = np.random.default_rng(seed); idx = rng.integers(0, C.shape[1], (REPS, C.shape[1]))
    A = C[:, idx].sum(2)
    with np.errstate(all='ignore'):
        mis = A[1] / A[0]; pms = A[4] / A[2]; psm = A[4] / A[3]
    q = lambda x: [round(float(v), 4) for v in np.nanpercentile(x, [2.5, 97.5])] if np.isfinite(x).any() else None
    return {'mismatch_ci': q(mis), 'p_model_given_station_ci': q(pms), 'p_station_given_model_ci': q(psm)}
def sanity(mr, sr):
    both = ~np.isnan(mr) & ~np.isnan(sr)
    F = {}
    F['wet_days_per_year_station'] = round(float((sr[both] >= 1).mean() * 365.25), 1); F['wet_days_per_year_model'] = round(float((mr[both] >= 1).mean() * 365.25), 1)
    F['wet_day_ratio_station_over_model'] = round(float((sr[both] >= 1).sum() / max(1, (mr[both] >= 1).sum())), 3)
    F['rain_total_ratio_station_over_model'] = round(float(sr[both].sum() / max(.1, mr[both].sum())), 3)
    F['zero_share_station'] = round(float((sr[both] == 0).mean()), 3); F['zero_share_model_under_0p1'] = round(float((mr[both] < .1).mean()), 3)
    df = pd.DataFrame({'ym': YM, 'm': mr, 's': sr, 'b': both})[lambda x: x.b]
    g = df.groupby('ym').agg(m=('m', 'sum'), s=('s', 'sum'), n=('s', 'count'))
    wet = g[(g.m >= 50) & (g.n >= 20)]
    F['wet_months_checked'] = int(len(wet)); F['wet_months_station_under_1mm'] = int((wet.s < 1).sum())
    F['wet_month_zero_share'] = round(float((wet.s < 1).mean()), 3) if len(wet) else None
    big = both & (mr >= 20)
    sp = np.vstack([shift_station(sr, -1), sr, shift_station(sr, 1)])
    allz = np.nan_to_num(sp, nan=-1).max(axis=0) == 0
    F['model_ge20mm_days'] = int(big.sum()); F['station_exact_zero_on_those_days'] = round(float((sr[big] == 0).mean()), 3) if big.any() else None
    F['station_zero_all_of_day_before_same_after'] = round(float(allz[big].mean()), 3) if big.any() else None
    miss = np.isnan(sr) & ~np.isnan(mr); pres = both
    F['model_rain_mean_on_station_missing_days'] = round(float(mr[miss].mean()), 2) if miss.any() else None
    F['model_rain_mean_on_station_present_days'] = round(float(mr[pres].mean()), 2)
    reasons = []
    if F['wet_day_ratio_station_over_model'] < .6: reasons.append('station reports far fewer wet days than the model')
    if F['rain_total_ratio_station_over_model'] < .5: reasons.append('station rain total under half the model total')
    if (F['wet_month_zero_share'] or 0) >= .05: reasons.append('station shows about zero rain in months the model has 50+ mm')
    if F['model_rain_mean_on_station_missing_days'] and F['model_rain_mean_on_station_missing_days'] > 1.5 * F['model_rain_mean_on_station_present_days'] and miss.sum() > 30: reasons.append('station gaps fall on wetter model days')
    if big.sum() >= 20 and F['station_zero_all_of_day_before_same_after'] >= .10: reasons.append('station shows zero across day before, same day and day after on 10%+ of days the model has 20+ mm')
    F['flag_reasons'] = reasons; F['flagged'] = bool(reasons)
    return F
def corr(a, b):
    ok = ~np.isnan(a) & ~np.isnan(b)
    if ok.sum() < 100: return None
    return float(pd.Series(a[ok]).corr(pd.Series(b[ok]), method='spearman'))

rows = []; stn = []; mats = {}
seed = 100
for cid in OLD_PICK:  # same city order as the first study
    c = cities[cid]
    M, grid = load_model(cid)
    V, drop, st_id, sp_id, src = load_stations(cid)
    meta = station_meta({st_id, sp_id})
    use = {}
    for gk, sid in (('t', st_id), ('p', sp_id)):
        m = meta.get(sid)
        km = hav(c['lat'], c['lon'], m['lat'], m['lon']) if m else None
        use[gk] = {**(m or {'id': sid, 'name': sid, 'elev': None}), 'km': km, 'same_as_first_study': sid == OLD_PICK[cid], 'within_40km': km is not None and km <= MAX_KM}
    base = {'city': cid, 'name': c['name'], 'country': c['country'], 'model_grid': grid}
    cov = {k: round(float((~np.isnan(V[k])).mean()), 4) for k in V}
    san = sanity(M['rain'], V['PRCP']) if cov['PRCP'] >= .05 and use['p']['within_40km'] else None
    stn.append({'city': cid, 'cache': src, 'temperature_station': use['t'], 'rain_station': use['p'], 'first_study_station': OLD_PICK[cid], 'coverage': cov, 'range_drops': drop, 'prcp_sanity': san})
    snow_days = max(int(np.nansum(M['snow'] >= 1)), int(np.nansum(V['SNOW'] >= 1)))
    th0 = {'heat': float(np.nanquantile(V['TMAX'], .9)) if cov['TMAX'] else None, 'cold': float(np.nanquantile(V['TMIN'], .1)) if cov['TMIN'] else None, 'wet': 10.0, 'dry': 1.0, 'snow': 1.0}
    for con, (mk, sk) in CON.items():
        seed += 1
        u = use[GROUP[con]]
        r = {**base, 'contract': con, 'station_id': u['id'], 'station_name': u['name'], 'distance_km': u['km'], 'station_elev_m': u['elev'],
             'same_station_as_first_study': u['same_as_first_study'],
             'threshold': None if th0[con] is None else round(th0[con], 1), 'unit': 'C' if con in ('heat', 'cold') else 'cm' if con == 'snow' else 'mm', 'element_coverage': cov[sk], 'flags': []}
        if not u['same_as_first_study']: r['flags'].append('different station from the first study')
        if not u['within_40km']:
            r.update(status='not_enough_data', reason=f'no station within {MAX_KM} km on disk (nearest on disk {u["km"]} km)'); rows.append(r); continue
        if u['km'] > 20: r['flags'].append('station over 20 km from city point')
        if con == 'snow' and snow_days < 11:
            r.update(status='not_applicable', reason=f'fewer than 11 snow days in sample (model or station; max {snow_days})'); rows.append(r); continue
        if cov[sk] < .7:
            r.update(status='not_enough_data', reason=f'{sk} coverage {cov[sk]:.0%} under 70%'); rows.append(r); continue
        th = th0[con]
        mp, mok = pays(con, M[mk], th)
        res = {}; C = {}; cor = {}
        for k in (-1, 0, 1):
            sv = shift_station(V[sk], k)
            sp, sok = pays(con, sv, th); ok = mok & sok
            C[k] = counts(mp, sp, ok); res[str(k)] = stats(C[k].sum(1)); cor[k] = corr(M[mk], sv)
        wc = round(int(C[0][0].sum()) / N, 4)
        r['contract_day_coverage'] = wc
        if wc < .7:
            r.update(status='not_enough_data', reason=f'only {wc:.0%} of days have a complete input window'); rows.append(r); continue
        r['status'] = 'ok'
        r.update(res['0']); r.update(boot(C[0], seed))
        r['shift_test'] = res; r['value_corr_by_shift'] = {str(k): None if v is None else round(v, 3) for k, v in cor.items()}
        ak = max(cor, key=lambda k: cor[k] if cor[k] is not None else -9)
        r['aligned_shift'] = ak; r['aligned'] = {**res[str(ak)], **boot(C[ak], seed + 5000)}
        r['lowest_mismatch_shift'] = int(min(res, key=lambda k: res[k]['mismatch']))
        both = ~np.isnan(M[mk]) & ~np.isnan(shift_station(V[sk], ak))
        r['value_bias_model_minus_station'] = round(float(np.mean(M[mk][both] - shift_station(V[sk], ak)[both])), 2)
        if con in ('heat', 'cold'):
            q = .9 if con == 'heat' else .1
            th_m = float(np.nanquantile(M[mk], q)); mp2, _ = pays(con, M[mk], th_m)
            sp2, sok2 = pays(con, shift_station(V[sk], ak), th)
            mats.setdefault('own_' + con, []).append((cid, counts(mp2, sp2, mok & sok2), None, False, 0))
            r['extra_model_own_percentile'] = {'model_threshold': round(th_m, 1), **stats(counts(mp2, sp2, mok & sok2).sum(1))}
        if con in ('wet', 'dry') and san and san['flagged']: r['flags'].append('station rain failed a sanity check: ' + '; '.join(san['flag_reasons']))
        fl = any('sanity' in f for f in r['flags'])
        mats.setdefault(con, []).append((cid, C[0], C[ak], fl, r['aligned_shift'], u['same_as_first_study']))
        rows.append(r)
    del M, V

def pool(items, which, flag_ok=True, seed=1):
    arr = [it[which] for it in items if flag_ok or not it[3]]
    if not arr: return None
    X = np.stack(arr)
    tot = X.sum((0, 2)); out = stats(tot); out['n_cities'] = len(arr)
    rng = np.random.default_rng(seed); nc, _, nm = X.shape
    idx = rng.integers(0, nm, (REPS, nm)); A = X.sum(0)[:, idx].sum(2)
    cs = rng.integers(0, nc, (REPS, nc)); idx2 = rng.integers(0, nm, (REPS, nm))
    B = np.stack([X[cs[i]].sum(0)[:, idx2[i]].sum(1) for i in range(REPS)], 1)
    with np.errstate(all='ignore'):
        f = lambda Z: {'mismatch': [round(float(v), 4) for v in np.nanpercentile(Z[1] / Z[0], [2.5, 97.5])], 'p_model_given_station': [round(float(v), 4) for v in np.nanpercentile(Z[4] / Z[2], [2.5, 97.5])], 'p_station_given_model': [round(float(v), 4) for v in np.nanpercentile(Z[4] / Z[3], [2.5, 97.5])], 'mismatch_share_of_pay_days': [round(float(v), 4) for v in np.nanpercentile(Z[1] / (Z[2] + Z[3] - Z[4]), [2.5, 97.5])]}
        out['ci_year_month'] = f(A); out['ci_city_and_year_month'] = f(B)
    out['per_city_p_model_given_station_and_mismatch'] = [(it[0], round(float(it[which][4].sum() / it[which][2].sum()), 3) if it[which][2].sum() else None, round(float(it[which][1].sum() / it[which][0].sum()), 3)) for it in items if flag_ok or not it[3]]
    return out
P = {}; LFL = {}
for con, it in mats.items():
    if con.startswith('own_'):
        P[con] = pool(it, 1); continue
    P[con] = {'shift0': pool(it, 1), 'aligned': pool(it, 2), 'shift0_no_flagged': pool(it, 1, False), 'aligned_no_flagged': pool(it, 2, False)}
    same = [x for x in it if x[5]]
    LFL[con] = {'cities': [x[0] for x in same], 'shift0': pool(same, 1), 'aligned': pool(same, 2)}
extra = {con: P.pop('own_' + con) for con in ('heat', 'cold') if 'own_' + con in P}

# Old numbers on the like-for-like set, from the old rows' own counts (point estimates only).
def old_pool(con, cids, aligned):
    n = dis = sp = mp = both = 0
    for r in OLD['rows']:
        if r['contract'] != con or r['city'] not in cids or r['status'] != 'ok': continue
        x = r['aligned'] if aligned else r
        n += x['n_days']; dis += round(x['mismatch'] * x['n_days']); sp += x['n_station_pays']; mp += x['n_model_pays']; both += x['n_both_pay']
    return stats(np.array([n, dis, sp, mp, both], float)) if n else None
cmp = {con: {'cities': v['cities'], 'old_shift0': old_pool(con, v['cities'], False), 'new_shift0': v['shift0'] and {k: v['shift0'][k] for k in ('n_days', 'mismatch', 'mismatch_share_of_pay_days', 'p_model_given_station', 'p_station_given_model', 'base_rate_model', 'base_rate_station', 'n_cities')},
              'old_aligned': old_pool(con, v['cities'], True), 'new_aligned': v['aligned'] and {k: v['aligned'][k] for k in ('n_days', 'mismatch', 'mismatch_share_of_pay_days', 'p_model_given_station', 'p_station_given_model', 'n_cities')},
              'new_ci_shift0': v['shift0'] and v['shift0']['ci_year_month']} for con, v in LFL.items()}

meta = {'simulated_demo_only': True, 'window': ['2015-01-01', '2025-10-31'], 'n_days': N, 'bootstrap': f'{REPS} draws, year-month blocks',
        'shift_meaning': 'k = station day D+k compared with model day D',
        'model_source': 'NASA POWER daily (MERRA-2 / GEOS-IT), grid of 0.5 x 0.625 degrees (about 50 km), local solar day',
        'model_grid_note': 'Coarser than the first run, which used a finer grid at the city point. One POWER cell is compared with one station.',
        'station_source': 'GHCN-Daily (NCEI by-station files), empty quality flag only',
        'rules': '.planning/SETTLEMENT-BACKTEST-POWER-RULES.md (the first study\'s rules, unchanged; only the grid source changes)',
        'not_redone': ['rain-burst check (needs hourly data; NASA POWER is daily)', 'second-station control (stations not on disk)', 'Miami airport sensitivity (station not on disk)'],
        'caveats': ['reanalysis with a lag of days, not a real-time product', 'radar not tested', 'one grid cell (about 50 km) vs one station', 'daily values only', 'some stations differ from the first run', 'a mismatch does not say which source is right']}
json.dump({'meta': meta, 'pooled': P, 'extra_heat_cold_model_own_percentile': extra, 'stations': stn, 'rows': rows, 'rain_burst': None},
          open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), allow_nan=False)
json.dump({'like_for_like': cmp, 'old_pooled': OLD['pooled'], 'new_pooled': P, 'old_extra': OLD['extra_heat_cold_model_own_percentile'], 'new_extra': extra}, open(CMP, 'w'), separators=(',', ':'), allow_nan=False)
print('rows', len(rows), 'ok', sum(r['status'] == 'ok' for r in rows))
for con in ('heat', 'cold', 'wet', 'dry', 'snow'):
    if con in P: print(con, P[con]['shift0']['n_cities'], P[con]['shift0']['mismatch_share_of_pay_days'], P[con]['shift0']['p_model_given_station'], P[con]['shift0']['ci_year_month']['p_model_given_station'])
