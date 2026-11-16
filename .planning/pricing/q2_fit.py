# Fit M1 logistic stack, M2 LightGBM, M3 small MLP, C1 isotonic, walk-forward by test year. Output: per-row predictions for labels 2001+ in arm P.
import sys, os, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import datetime as dt
import lightgbm as lgb
from sklearn.linear_model import LogisticRegression
from sklearn.isotonic import IsotonicRegression
EST = ["E0", "E1", "E2", "E3", "E4", "E4b", "E5", "E5h", "E6", "E7", "E8"]
cols = ["city", "hazard", "label", "st", "month", "ti", "end_i", "line", "hit", "slope", "z30"] + EST + ["n"]
ARM = sys.argv[1] if len(sys.argv) > 1 else "P"
D = load(ARM, cols); D = D[D.line.notna()].copy()
# A1 data rule
D["end_date"] = pd.to_datetime("1981-01-01") + pd.to_timedelta(D.end_i, unit="D")
RAINFAM = ["rain", "dry", "monsoon", "drought", "snow"]
D = D[~((D.hazard.isin(RAINFAM)) & (D.end_date >= "2026-01-01")) & (D.end_date < "2026-10-01")]
D = D[D.hit.notna()].reset_index(drop=True)
for c in ("city", "hazard"): D[c + "_c"] = D[c].astype("category").cat.codes
D["region_c"] = D.city.map(lambda c: CM[c]["region"]).astype("category").cat.codes; D["climate_c"] = D.city.map(lambda c: CM[c]["climate"]).astype("category").cat.codes
D["alat"] = D.city.map(lambda c: abs(CM[c]["lat"])); D["days"] = D.hazard.map(lambda h: HAZ[h]["days"]); D["mon_s"] = np.sin(2 * np.pi * D.month / 12); D["mon_c"] = np.cos(2 * np.pi * D.month / 12)
D["held_place"] = D.city.map(held_out_place)
lg = lambda p: np.log(np.clip(p, .005, .995) / (1 - np.clip(p, .005, .995)))
for e in EST: D["l" + e] = lg(D[e].astype(float).fillna(D.E0.astype(float)).values)
LE = ["l" + e for e in EST]; Fg = LE + ["slope", "z30", "alat", "days", "mon_s", "mon_c", "ti", "hazard_c", "region_c", "climate_c"]
hz_dum = pd.get_dummies(D.hazard_c, prefix="h").astype(np.float32)
Xlin = np.c_[D[LE].values, hz_dum.values]
Xlgb = D[Fg].astype(np.float32).fillna(0).values
mu, sg = np.nanmean(Xlgb[:, :11], 0), np.nanstd(Xlgb[:, :11], 0)
Xnn = np.c_[(Xlgb[:, :11] - mu) / sg, np.clip(D.slope.fillna(0).values[:, None] * 50, -3, 3), np.clip(D.z30.fillna(0).values[:, None], -4, 4), D.alat.values[:, None] / 60, np.log(D.days.values[:, None]) / 4.5, D.mon_s.values[:, None], D.mon_c.values[:, None], hz_dum.values, pd.get_dummies(D.ti).astype(np.float32).values, pd.get_dummies(D.region_c).astype(np.float32).values, pd.get_dummies(D.climate_c).astype(np.float32).values].astype(np.float32)
y = D.hit.values.astype(np.float32)
for m in ("M1", "M2", "M3", "C1"): D[m] = np.nan
out_times = []
labels = sorted(l for l in D.label.unique() if l >= 2001)
for Y in labels:
    t0 = time.time(); cut = pd.Timestamp(f"{Y-1}-10-01")
    tr = np.where((D.end_date < cut) & (~D.held_place))[0]; te = np.where(D.label == Y)[0]
    if len(tr) > 1500000: tr = np.random.default_rng(Y).choice(tr, 1500000, replace=False)
    # sample for linear models
    trs = tr if len(tr) < 400000 else np.random.default_rng(Y + 1).choice(tr, 400000, replace=False)
    m1 = LogisticRegression(C=1.0, max_iter=300).fit(Xlin[trs], y[trs]); D.loc[te, "M1"] = m1.predict_proba(Xlin[te])[:, 1]
    iso = IsotonicRegression(out_of_bounds="clip", y_min=.002, y_max=.998).fit(D.E0.values[trs], y[trs]); D.loc[te, "C1"] = iso.predict(D.E0.values[te])
    
    ds = lgb.Dataset(Xlgb[tr], y[tr], feature_name=Fg, categorical_feature=["hazard_c", "region_c", "climate_c"], free_raw_data=True)
    g = lgb.train(dict(objective="binary", learning_rate=.05, num_leaves=15, min_data_in_leaf=500, feature_fraction=.8, bagging_fraction=.7, bagging_freq=1, lambda_l2=10, verbose=-1, num_threads=int(os.environ.get("N_JOBS", "5"))), ds, 150)
    D.loc[te, "M2"] = g.predict(Xlgb[te])
    print("fit", Y, len(tr), len(te), int(time.time() - t0), "s", flush=True)
if ARM == "P": np.savez(f"{ROOT}/book/nn_inputs.npz", Xnn=Xnn, y=y, label=D.label.values.astype(np.int32), end=D.end_date.values.astype("datetime64[D]").astype(np.int32), held=D.held_place.values)
keep = ["city", "hazard", "label", "st", "month", "ti", "end_i", "line", "hit", "n", "held_place", "slope", "z30"] + EST + ["M1", "M2", "M3", "C1"]
D = D[D.label >= 2001][keep]
for c in D.select_dtypes("float64").columns: D[c] = D[c].astype("float32")
D.to_parquet(f"{ROOT}/book/preds_{ARM}.parquet"); print("FIT-DONE", len(D), flush=True)
