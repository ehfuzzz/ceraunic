"""A15 shared rules. Simulation only. A15.md is the frozen rule text; A15-NOTES.md says how each open detail became code.
Reads A13 part 2's and A14's work folders read-only (through a13_lib / a14_lib) and writes only to the A15 folders.
Import this module before any a13_/a14_ module: it fixes the environment those modules read at import."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("A13_PART", "2")
A15_RES = os.path.expanduser(os.environ.get("A15_RES", f"{HERE}/results/a15"))
os.environ.setdefault("A14_RES", A15_RES); os.environ.setdefault("A13_RES", A15_RES)  # anything an a13/a14 module might write lands in A15's results, never in A13's or A14's
if os.environ.setdefault("A14_F4_FILL", "feature") != "feature":  # A14b rule 2: the only fill A14 was fitted with on real data
    print("CHECK-FAIL A15 needs A14_F4_FILL=feature (A14b rule 2), got", os.environ["A14_F4_FILL"], flush=True); sys.exit(4)
sys.path.insert(0, HERE)
from a14_lib import *  # noqa: F401,F403
import a14_lib, a14_fit
assert a14_fit.F4_FILL == "feature" and a14_lib.F4_FILL == "feature"
A15_WORK = os.path.expanduser(os.environ.get("A15_WORK", "~/Desktop/weather-insurance/data/cache/wxprice/a15"))
SST = [12, 24, 48]
# Hours the run must sit at or before the sale, as A15 writes it (the clock check reads these, never ROLE14, so a planted leak fails).
RULE15 = {"n0": 2, "n12": 14, "n24": 26, "n48": 50, "nb": 0, "xb": 0}
MEXRULE = {s: 6 + s for s in S4}
PLANT15 = os.environ.get("A15_PLANT", "")  # fake rehearsal only: "stale" lets n12 read a run 12 h after the sale, "b6" lets nb do the same
if PLANT15:
    if not os.environ.get("A13_FAKE"): stop("A15_PLANT is allowed only in the fake rehearsal")
    ROLE14[{"stale": "n12", "b6": "nb"}[PLANT15]] = ("NBE", -12)
def f4_apply(models, d, h, nrole, xrole, add=0.0):
    """Stored F4-type models (dict label -> model with stored fills) on chosen roles of frame d.
    nrole: NBE column prefix (n0, n12, nb...); xrole: MEX column prefix (mx0, mx12, xb...). Lead feature = lead + add (days).
    Neither guidance covers a window day -> E0 (F4's rule). Label with no model -> NaN. Not clipped."""
    x = pd.DataFrame(dict(nb_stat=d[f"{nrole}_stat"].values, nb_cov=np.nan_to_num(d[f"{nrole}_cov"].values.astype(np.float64)), nb_spr=d[f"{nrole}_spr"].values,
                          xb_stat=d[f"{xrole}_stat"].values, xb_cov=np.nan_to_num(d[f"{xrole}_cov"].values.astype(np.float64)), line=d.line.values, E0=d.E0.values, lead=d.lead.values.astype(np.float64) + add))
    lab = d.label.values; e0 = d.E0.values.astype(np.float64); out = np.full(len(d), np.nan)
    for Y in np.unique(lab):
        m = models.get(str(int(Y)))
        if m is None: continue
        if m["fills"].get("mode") != "feature": stop("fill: a stored model does not use the A14b rule 2 fill", h, Y)
        r = lab == Y; X, anyc = f4_X(x[r], h, m["fills"]); p = e0[r].copy(); p[anyc] = predict(m, X[anyc]); out[r] = p
    return out
def fit_b6(d, h, hit=None):
    """B6: F4's walk-forward fit run on one lead's rows at a time (a14_fit.fit_f4 on the subset). The lead column is constant inside a lead,
    so fit_logit drops it (weight 0): the same model as one fitted without the lead term. Returns (chance, NaN where no model; {lead: {label: model}})."""
    out = np.full(len(d), np.nan); models = {}; lead = d.lead.values
    for L in sorted(np.unique(lead)):
        r = lead == L; p, mm = a14_fit.fit_f4(d[r].reset_index(drop=True), h, hit=None if hit is None else hit[r]); out[r] = p; models[int(L)] = mm
    return out, models
def b6_apply(M6g, d, h):
    """Stored B6 models ({lead: {label: model}}) on the buyer roles nb, xb of frame d."""
    out = np.full(len(d), np.nan); lead = d.lead.values
    for L in np.unique(lead):
        r = lead == L; out[r] = f4_apply(M6g.get(str(int(L)), {}), d[r], h, "nb", "xb")
    return out
def load_m4(): return json.load(open(f"{A14_WORK}/fit/models14.json"))
def half(p, ask, side):
    """M4h: half of M4's markup on that side. p: M4's clipped YES chance; ask: M4's YES ask or NO price."""
    fair = p if side == "yes" else 1 - p; return fair + 0.5 * (ask - fair)
