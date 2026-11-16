"""For each example quote: how the model chance compares with plain counts of past years (same calendar window, same grid cell).
Reads the local venue's price answer (its `history` list). Measured on NASA POWER grid data; nothing here is a traded price."""
import json, urllib.request, urllib.parse
B = "http://localhost:8797/api"
def get(path, **q):
    with urllib.request.urlopen(B + path + "?" + urllib.parse.urlencode(q), timeout=120) as r: return json.load(r)
WIN = {"Austin, Texas": dict(start="2027-03-12", days=3), "Seattle": dict(window="2027M01"), "Park City, Utah": dict(window="2027Q1"), "Chicago": dict(window="2027M01"), "Des Moines, Iowa": dict(window="2027Q3"), "Boston": dict(window="2027M01")}
out = []
for q in json.load(open("industry_quotes.json")):
    c = q["cell"]; pid = get("/places/resolve", q=f"{c['lat']},{c['lon']}")["places"][0]["id"]
    r = get(f"/markets/{urllib.parse.quote(q['market'])}/price", place=pid, line=q["trigger"], **WIN[q["place"]])
    h = sorted(r["history"], key=lambda x: x["year"]); paid = [(x["year"], (x["hit"] if q["side"] == "yes" else not x["hit"])) for x in h]
    last20 = paid[-20:]; w = [0.5 ** ((2027 - y) / 7) for y, _ in last20]
    row = dict(who=q["who"], place=q["place"], years=f"{paid[0][0]} to {paid[-1][0]}", all_years=f"{sum(p for _, p in paid)} of {len(paid)}", share_all=round(sum(p for _, p in paid) / len(paid), 3),
               last20=f"{sum(p for _, p in last20)} of {len(last20)}", share_last20=round(sum(p for _, p in last20) / len(last20), 3),
               share_last20_recent_weighted=round(sum(wi for wi, (_, p) in zip(w, last20) if p) / sum(w), 3),
               model_chance=q["chance_buyer_paid"], price=q["price_per_1"], price_over_share_all=round(q["price_per_1"] / (sum(p for _, p in paid) / len(paid)) - 1, 3) if any(p for _, p in paid) else None,
               paid_years=[y for y, p in paid if p])
    out.append(row); print(json.dumps(row))
json.dump(out, open("history_check.json", "w"), indent=1)
