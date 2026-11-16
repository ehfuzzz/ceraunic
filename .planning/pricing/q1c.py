# Literal page replay vs walk-forward. Table frozen 2015-01-01..2025-10-31, line and price from it, last 10 yearly rows. Then patch on the demo's own tables, arm D21.
import sys, os, json, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
src = open(f"{HERE}/q3.py").read(); i = src.index("def q4("); j = src.index('if __name__ == "__main__":'); exec(src[i:j])
out = {}
def page(t, hz_list, cid):
    rows = []; labels = np.arange(2015, 2026); d0 = (dt.date(2015, 1, 1) - t["start"]).days; d1 = (dt.date(2025, 10, 31) - t["start"]).days + 1
    tb = {k: (v[d0:d1] if isinstance(v, np.ndarray) else v) for k, v in t.items()}; tb["start"] = dt.date(2015, 1, 1); tb["n"] = d1 - d0
    for h in hz_list:
        hz = HAZ[h]; ge = hz["op"] == ">="
        if h not in ("burst1h", "burst3h") or np.isfinite(tb.get(hz["field"], np.array([np.nan]))).sum() > 365:
            V, _ = build_V(tb, hz, labels); g = np.array([round(hz["min"] + i * hz["step"], 3) for i in range(int(round((hz["max"] - hz["min"]) / hz["step"])) + 1)])
            for st in range(24):
                s = S(V[:, st, SH - 7:SH + 8].ravel(), ge)
                if s.n < 5: continue
                k = pick(g, s.grid(g), .15, .05, .6, "yes")
                if k is None: continue
                ln = g[k]; ex = V[:, st, SH]; ok = np.isfinite(ex); yrs = labels[ok][-10:]; hits = ((ex[ok] >= ln) if ge else (ex[ok] <= ln))[-10:]
                rows.append(dict(city=cid, hazard=h, st=st, p=float(s.p(ln)), n=s.n, rows=len(yrs), hits=int(hits.sum())))
    return rows
HP = ["heat", "cold", "rain", "dry", "snow", "wind", "calm", "monsoon", "drought", "swing"]
for arm, loader, cids, hz in (("P", load_power, [c[0] for c in CITIES], HP), ("D", load_demo, sorted(DEMO16), HP + ["burst1h", "burst3h"])):
    R = pd.DataFrame([r for c in cids for r in page(loader(c), hz, c)]); R["ask"] = quote(R.p, R.n, 30, 10000, R.hazard)
    lr_page = R.hits.sum() / (R.ask * R.rows).sum(); W = load(arm); W = W[(W.ti == 0) & W.line.notna() & W.hit.notna() & (W.n >= 5)]
    if arm == "P": W = a1_filter(W); W = W[W.label.between(2016, 2025)]
    W_ask = quote(W.E0, W.n, 30, 10000, W.hazard); b = lr_boot(W.hit.values, W_ask, W.label.values)
    out[arm] = dict(contracts=len(R), page_lr=float(lr_page), page_hit=float(R.hits.sum() / R.rows.sum()), page_p=float((R.p * R.rows).sum() / R.rows.sum()), page_ask=float((R.ask * R.rows).sum() / R.rows.sum()), wf_lr=float(b["lr"]), wf_lo=b["lo"], wf_hi=b["hi"], wf_hit=float(W.hit.mean()), wf_p=float(W.E0.mean()), wf_years=f"{int(W.label.min())}-{int(W.label.max())}", by_hazard=[dict(hazard=h, page_lr=float(g.hits.sum() / (g.ask * g.rows).sum()), wf_lr=float(W[W.hazard == h].hit.sum() / W_ask[(W.hazard == h).values].sum())) for h, g in R.groupby("hazard")])
# patch on demo's own tables
d = load("D21"); d = d[(d.ti == 0) & d.line.notna() & d.hit.notna() & (d.n >= 5)].copy(); d["days"] = d.hazard.map(lambda h: HAZ[h]["days"]); a = q4(d.E0, d.days, 30, 10000, d.hazard, .25, 0, shift=21); b = lr_boot(d.hit.values, a, d.label.values, d.city.values)
out["D_patch"] = dict(contracts=len(d), hit=float(d.hit.mean()), p=float(d.E0.mean()), ask=float(a.mean()), lr=b["lr"], lo=b["lo"], hi=b["hi"], lo2=b["lo2"], hi2=b["hi2"], by_hazard={h: float(g.hit.sum() / a[(d.hazard == h).values].sum()) for h, g in d.groupby("hazard")})
json.dump(out, open(f"{HERE}/results/q1c.json", "w"), indent=1, default=float); print(json.dumps({k: {a: (round(b, 3) if isinstance(b, float) else b) for a, b in v.items() if a != "by_hazard"} for k, v in out.items()}, indent=0)); print({k: round(v, 3) for k, v in out["D_patch"]["by_hazard"].items()}); print([(r["hazard"], round(r["page_lr"], 3), round(r["wf_lr"], 3)) for r in out["D"]["by_hazard"]])
