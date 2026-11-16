import json, urllib.request, urllib.parse, time
B = "http://localhost:8797/api"
def get(path, **q):
    u = B + path + ("?" + urllib.parse.urlencode(q) if q else "")
    with urllib.request.urlopen(u, timeout=120) as r: return json.load(r)
# (who, place name, lat, lon, market, window query, side, target chance of the BUYER being paid)
S = [
 ("Outdoor festival (3-day weekend)", "Austin, Texas", 30.27, -97.74, "RAIN", dict(start="2027-03-12", days=3), "yes", 0.15),
 ("Builder (wet month stops work)", "Seattle", 47.61, -122.33, "RAIN", dict(window="2027M01"), "yes", 0.15),
 ("Ski resort (poor snow season)", "Park City, Utah", 40.65, -111.50, "SNOW", dict(window="2027Q1"), "no", 0.20),
 ("Delivery firm (big one-day snowfall)", "Chicago", 41.88, -87.63, "SNOW-1DMAX", dict(window="2027M01"), "yes", 0.15),
 ("Farm (dry growing season)", "Des Moines, Iowa", 41.59, -93.62, "DRY", dict(window="2027Q3"), "yes", 0.15),
 ("Heating supplier (hard freeze)", "Boston", 42.36, -71.06, "COLD", dict(window="2027M01"), "yes", 0.15),
]
out = []
for who, name, lat, lon, mk, win, side, target in S:
    pl = get("/places/resolve", q=f"{lat},{lon}")["places"][0]; pid = pl["id"]
    d = get(f"/markets/{urllib.parse.quote(mk)}", place=pid, **win); g = d["lineGrid"]; lines = sorted(l["line"] for l in d["lines"])
    # scan the grid for the trigger whose chance of paying the buyer is nearest the target
    best = None; lo, hi, step = g["min"], g["max"], g["step"]
    cands = sorted(set([l for l in lines] + [round(lo + k * step, 4) for k in range(0, int((hi - lo) / step) + 1, max(1, int((hi - lo) / step / 60)))]))
    for ln in cands:
        try: r = get(f"/markets/{urllib.parse.quote(mk)}/price", place=pid, line=ln, **win)
        except Exception as e: continue
        if r.get("chance") is None or r.get("ask") is None or r.get("bid") is None: continue
        pay = r["chance"] if side == "yes" else 1 - r["chance"]
        if best is None or abs(pay - target) < abs(best[1] - target): best = (ln, pay, r)
    # refine around the best coarse trigger with single steps
    ln0 = best[0]
    for k in range(-30, 31):
        ln = round(ln0 + k * step, 4)
        if ln < lo or ln > hi: continue
        try: r = get(f"/markets/{urllib.parse.quote(mk)}/price", place=pid, line=ln, **win)
        except Exception: continue
        if r.get("chance") is None or r.get("ask") is None or r.get("bid") is None: continue
        pay = r["chance"] if side == "yes" else 1 - r["chance"]
        if abs(pay - target) < abs(best[1] - target): best = (ln, pay, r)
    ln, pay, r = best; price = r["ask"] if side == "yes" else 1 - r["bid"]
    hy, ty = r.get("hitYears"), r.get("totalYears"); paid_years = hy if side == "yes" else (ty - hy if hy is not None else None)
    row = dict(who=who, place=name, cell=pl["cell"], market=mk, window=r.get("window", {}).get("label") or win, unit=d["reading"].get("unit"), trigger=ln, side=side, chance_buyer_paid=round(pay, 4), price_per_1=round(price, 4),
               cost_per_10000=round(price * 10000), fair_per_10000=round(pay * 10000), markup_over_fair=round(price / pay - 1, 3), paid_years=paid_years, total_years=ty, method=r.get("method"), tier=r.get("tier"), plain=r.get("plain"))
    out.append(row); print(json.dumps(row)[:900]); print()
json.dump(out, open("industry_quotes.json", "w"), indent=1)
