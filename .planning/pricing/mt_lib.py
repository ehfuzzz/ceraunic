# A10 maker-tier simulator. Pure accounting: no pricing or data reads here, so the known-answer checks exercise exactly what the run uses.
import heapq
import numpy as np
FAM = dict(rain="wet", monsoon="wet", burst1h="wet", burst3h="wet", snow="wet", dry="dry", drought="dry", heat="temp", cold="temp", swing="temp", wind="wind", calm="wind")
TIERS = {"T0 1x": dict(lev=1.0), "T1 1.5x": dict(lev=1.5, cap=.10), "T2 2x": dict(lev=2.0, low=1.5, cap=.10, open_min=40), "T3 3x": dict(lev=3.0, low=2.0, lowest=1.5, cap=.10, open_min=40, city_min=5, city=.25, fam=.40), "2x no caps": dict(lev=2.0), "5x no caps": dict(lev=5.0)}
def sim(sale, end, ask, hit, city, haz, fam, tier, eq0=100000.0, size=1000.0):
    """Rows must be in sale order. Returns fill mask and the year's numbers. Margin fixed at sale; wiped at equity <= 0 on a settlement."""
    n = len(sale); filled = np.zeros(n, bool); equity = eq0; used = 0.0; h = []; wiped = False; lo = eq0; prem = paid = 0.0; worst_open = peak = 0.0; base = eq0 * tier["lev"]
    ch = {}; cc = {}; cf = {}; open_city = {}; n_open = 0; cap = tier.get("cap"); cci = tier.get("city"); cfa = tier.get("fam"); om = tier.get("open_min"); cm = tier.get("city_min"); blocked = 0
    def settle(item):
        nonlocal equity, used, wiped, lo, paid, worst_open, n_open
        _, j, m, w = item; used -= m; worst_open -= w; n_open -= 1; k = city[j]; ch[(k, haz[j])] -= w; cc[k] -= w; cf[fam[j]] -= w; open_city[k] -= 1
        if open_city[k] == 0: del open_city[k]
        if hit[j]: equity -= size; paid += size
        lo = min(lo, equity)
        if equity <= 0: wiped = True
    for i in range(n):
        s = sale[i]
        while h and h[0][0] < s: settle(heapq.heappop(h))
        if wiped: blocked += 1; continue
        w = size * (1 - ask[i]); k = city[i]; hz = haz[i]; f = fam[i]
        if cap is not None and ch.get((k, hz), 0.0) + w > cap * base + 1e-9: blocked += 1; continue
        if cci is not None and cc.get(k, 0.0) + w > cci * base + 1e-9: blocked += 1; continue
        if cfa is not None and cf.get(f, 0.0) + w > cfa * base + 1e-9: blocked += 1; continue
        lev = tier["lev"]
        if om is not None and n_open < om: lev = tier.get("lowest", tier["low"])
        elif cm is not None and len(open_city) < cm: lev = tier["low"]
        m = w / lev
        if equity - used < m: blocked += 1; continue
        equity += size * ask[i]; prem += size * ask[i]; used += m; worst_open += w; peak = max(peak, worst_open); n_open += 1; filled[i] = True
        ch[(k, hz)] = ch.get((k, hz), 0.0) + w; cc[k] = cc.get(k, 0.0) + w; cf[f] = cf.get(f, 0.0) + w; open_city[k] = open_city.get(k, 0) + 1
        heapq.heappush(h, (end[i], i, m, w))
    while h: settle(heapq.heappop(h))
    return dict(filled=filled, fills=int(filled.sum()), wanted=n, blocked=blocked, prem=prem, paid=paid, cash=prem - paid, wiped=bool(wiped), low=lo, shortfall=(max(0.0, -lo) / peak * 100 if peak else 0.0), peak=peak, hits=int(hit[filled].sum()))
