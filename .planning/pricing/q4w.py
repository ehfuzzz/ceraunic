# Same rule on Book W single-window lines: a single window's cost share is price x 1.01 when a year paid, else no year paid.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out = []
HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"]
rows = []
for c in CITIES:
    f = f"{ROOT}/book/P_{c[0]}.parquet"
    if not os.path.exists(f): continue
    d = pd.read_parquet(f, columns=["hazard", "label", "st", "ti", "line", "E0", "n", "end_i"]); d = a1_filter(d[d.line.notna() & (d.label >= 2006)]); t = load_power(c[0])
    for h, g in d.groupby("hazard"):
        V, _ = build_V(t, HAZ[h], np.arange(1981, 2027)); ge = HAZ[h]["op"] == ">="
        yi = g.label.values - 1981; st = g.st.values; hist = np.stack([V[yi - k, st, SH] for k in range(1, 11)], 1); ln = g.line.values[:, None]
        hit = (hist >= ln) if ge else (hist <= ln); side_no = g.ti.values == 6
        pay_hist = np.where(side_no[:, None], ~hit & np.isfinite(hist), hit)
        a = quote(g.E0.values, g.n.values, 30, 10000, g.hazard.values)
        an = quote(g.E0.values, g.n.values, 30, 10000, g.hazard.values, "no"); px = np.where(side_no, an, a)
        rows.append(pd.DataFrame(dict(hazard=h, ti=g.ti.values, px=px, none_paid=pay_hist.sum(1) == 0, dear=px * 1.01 > .5)))
R = pd.concat(rows)
for ti, tg in enumerate(TARGETS):
    g = R[R.ti == ti]; out.append(dict(target=f"{int(tg[0]*100)}% {tg[3]}", contracts=len(g), no_year_paid=float(g.none_paid.mean()), over_half=float(g.dear.mean()), trips=float((g.none_paid | g.dear).mean()), mean_price=float(g.px.mean())))
json.dump(out, open(f"{HERE}/results/q4w.json", "w"), indent=1); print(pd.DataFrame(out).round(3).to_string())
hz = R[R.ti == 0].groupby("hazard").agg(no_year_paid=("none_paid", "mean"), over_half=("dear", "mean"), n=("dear", "size")).round(3); print(hz)
