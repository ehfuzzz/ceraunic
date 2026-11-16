# z anomaly at any lead, same formula as core.run_city's zscore, vectorised. pd_check confirms it reproduces the book's z30 on every row.
import warnings
import numpy as np
from core import anomaly_field, ord_idx, STARTS
def zmat(t, hz, labels, lead, span=30):
    F = t[anomaly_field(hz)]; cF = np.r_[0.0, np.cumsum(np.where(np.isfinite(F), F, 0.0))]; cN = np.r_[0, np.cumsum(np.isfinite(F))]; base = np.array([[ord_idx(t, y, m, d) for (m, d) in STARTS] for y in labels]); b = base - lead; a = b - span; ok = (a >= 0) & (b <= len(F)); W = np.full(b.shape, np.nan); bb = np.clip(b, 0, len(F)); aa = np.clip(a, 0, len(F)); c = cN[bb] - cN[aa]; g = ok & (c >= span * .8); W[g] = (cF[bb[g]] - cF[aa[g]]) / c[g]; Z = np.full(b.shape, np.nan)
    with np.errstate(all="ignore"):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            for yi in range(len(labels)):
                H = W[max(0, yi - 10):yi]
                if not len(H): continue
                s = np.nanstd(H, axis=0); mn = np.nanmean(H, axis=0); g = (np.isfinite(H).sum(0) >= 3) & (s > 1e-9) & np.isfinite(W[yi]); Z[yi, g] = (W[yi, g] - mn[g]) / s[g]
    return Z
