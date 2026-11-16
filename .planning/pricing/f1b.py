# F1 again with the patch's shift of 21: does widening the pool remove the selection effect on data with no trend?
import sys, os, json
os.environ["PRICE_SHIFT"] = "21"
src = open(os.path.dirname(os.path.abspath(__file__)) + "/fake.py").read(); i = src.index("out = {}"); exec(src[:i].replace("os.path.abspath(__file__)", repr(os.path.abspath(__file__))))
rows = [run_city(f"f{k}", synth(100 + k), [], HP, 1981, range(1991, 2027), synth(100 + k)["n"]) for k in range(6)]; F = pd.concat(rows); f = F[(F.ti == 0) & F.hit.notna()]; print("F1b", len(f), "hit", round(f.hit.mean(), 4), "p", round(f.E0.mean(), 4), "gap", round(f.hit.mean() - f.E0.mean(), 4)); print({h: round(float(g.hit.mean() - g.E0.mean()), 4) for h, g in f.groupby("hazard")})
