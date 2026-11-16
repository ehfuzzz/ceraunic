# A12 pack and per-buyer-cap simulator. Pure accounting: no pricing or data reads here. A pack of one leg must reproduce mt_lib.sim exactly (pd_check).
import heapq
def sim2(order, T, ps, end, ask, hit, city, haz, fam, size, tier, eq0=100000.0, bud=None, capped=None):
    """order: pack ids in the sequence they are offered. T[p]: sale day. Legs of p are ps[p]..ps[p+1]-1. All or nothing. Margin fixed at T, released leg by leg; wiped at equity <= 0 on a settlement.
    bud: (year, city, hazard) worst-case limits in dollars for legs where capped[leg]; cumulative over the call, never freed."""
    equity = eq0; used = 0.0; h = []; wiped = False; lo = eq0; prem = paid = worst_open = peak = 0.0; base = eq0 * tier["lev"]; ch = {}; cc = {}; cf = {}; open_city = {}; n_open = 0; cap = tier.get("cap"); cci = tier.get("city"); cfa = tier.get("fam"); om = tier.get("open_min"); cm = tier.get("city_min"); blocked = 0; packs = legs = hits = 0; notional = 0.0; by = 0.0; bc = {}; bh = {}
    has_caps = cap is not None or cci is not None or cfa is not None
    def settle(item):
        nonlocal equity, used, wiped, lo, paid, worst_open, n_open
        _, j, m, w = item; used -= m; worst_open -= w; n_open -= 1; k = city[j]; ch[(k, haz[j])] -= w; cc[k] -= w; cf[fam[j]] -= w; open_city[k] -= 1
        if open_city[k] == 0: del open_city[k]
        if hit[j]: equity -= size[j]; paid += size[j]
        lo = min(lo, equity)
        if equity <= 0: wiped = True
    for p in order:
        s = T[p]
        while h and h[0][0] < s: settle(heapq.heappop(h))
        if wiped: blocked += 1; continue
        a, b = ps[p], ps[p + 1]; lev = tier["lev"]
        if om is not None and n_open < om: lev = tier.get("lowest", tier["low"])
        elif cm is not None and len(open_city) < cm: lev = tier["low"]
        W = [size[j] * (1 - ask[j]) for j in range(a, b)]; M = sum(W) / lev
        if equity - used < M: blocked += 1; continue
        ok = True
        if has_caps:
            tc = {}; tk = {}; tf = {}
            for j, w in zip(range(a, b), W):
                k = city[j]; hz = haz[j]; f = fam[j]
                if cap is not None:
                    v = tc.get((k, hz), 0.0) + w; tc[(k, hz)] = v
                    if ch.get((k, hz), 0.0) + v > cap * base + 1e-9: ok = False; break
                if cci is not None:
                    v = tk.get(k, 0.0) + w; tk[k] = v
                    if cc.get(k, 0.0) + v > cci * base + 1e-9: ok = False; break
                if cfa is not None:
                    v = tf.get(f, 0.0) + w; tf[f] = v
                    if cf.get(f, 0.0) + v > cfa * base + 1e-9: ok = False; break
            if not ok: blocked += 1; continue
        if bud is not None:
            ty = 0.0; tc = {}; th = {}
            for j, w in zip(range(a, b), W):
                if not capped[j]: continue
                ty += w; k = city[j]; hz = haz[j]; tc[k] = tc.get(k, 0.0) + w; th[hz] = th.get(hz, 0.0) + w
                if by + ty > bud[0] + 1e-9 or bc.get(k, 0.0) + tc[k] > bud[1] + 1e-9 or bh.get(hz, 0.0) + th[hz] > bud[2] + 1e-9: ok = False; break
            if not ok: blocked += 1; continue
            by += ty
            for k, v in tc.items(): bc[k] = bc.get(k, 0.0) + v
            for k, v in th.items(): bh[k] = bh.get(k, 0.0) + v
        packs += 1
        for j, w in zip(range(a, b), W):
            sz = size[j]; m = w / lev; pr = sz * ask[j]; equity += pr; prem += pr; used += m; worst_open += w; n_open += 1; legs += 1; notional += sz; hits += bool(hit[j]); k = city[j]; hz = haz[j]; f = fam[j]
            ch[(k, hz)] = ch.get((k, hz), 0.0) + w; cc[k] = cc.get(k, 0.0) + w; cf[f] = cf.get(f, 0.0) + w; open_city[k] = open_city.get(k, 0) + 1; heapq.heappush(h, (end[j], j, m, w))
        peak = max(peak, worst_open)
    while h: settle(heapq.heappop(h))
    return dict(fills=legs, packs=packs, wanted=len(order), blocked=blocked, prem=prem, paid=paid, cash=prem - paid, wiped=bool(wiped), low=lo, shortfall=(max(0.0, -lo) / peak * 100 if peak else 0.0), peak=peak, hits=hits, notional=notional, sold_worst=by)
