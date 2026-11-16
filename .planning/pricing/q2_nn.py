# M3 small MLP, separate process: torch and lightgbm hang together on this Mac.
import os, sys, time
import numpy as np, pandas as pd, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice")
torch.set_num_threads(int(os.environ.get("N_JOBS", "5")))
z = np.load(f"{ROOT}/book/nn_inputs.npz"); Xnn, y, lab, end, held = z["Xnn"], z["y"], z["label"], z["end"], z["held"]
pred = np.full(len(y), np.nan, dtype=np.float32)
class Net(torch.nn.Module):
    def __init__(s, d): super().__init__(); s.n = torch.nn.Sequential(torch.nn.Linear(d, 64), torch.nn.ReLU(), torch.nn.Linear(64, 64), torch.nn.ReLU(), torch.nn.Linear(64, 1))
    def forward(s, x): return s.n(x).squeeze(-1)

for Y in sorted(int(l) for l in np.unique(lab) if l >= 2001):
    t0 = time.time(); cut = (np.datetime64(f"{Y-1}-10-01") - np.datetime64("1970-01-01")).astype(int)
    tr = np.where((end < cut) & (~held))[0]; te = np.where(lab == Y)[0]
    if len(tr) > 1500000: tr = np.random.default_rng(Y).choice(tr, 1500000, replace=False)
    torch.manual_seed(Y); net = Net(Xnn.shape[1]); opt = torch.optim.Adam(net.parameters(), 2e-3, weight_decay=1e-5); loss = torch.nn.BCEWithLogitsLoss()
    X_ = torch.from_numpy(Xnn[tr]); Y_ = torch.from_numpy(y[tr]); bs = 4096
    for ep in range(4):
        pm = torch.randperm(len(tr))
        for i in range(0, len(tr), bs):
            ii = pm[i:i + bs]; opt.zero_grad(); l = loss(net(X_[ii]), Y_[ii]); l.backward(); opt.step()
    with torch.no_grad(): pred[te] = torch.sigmoid(net(torch.from_numpy(Xnn[te]))).numpy()
    print("nn", Y, len(tr), int(time.time() - t0), "s", flush=True)
d = pd.read_parquet(f"{ROOT}/book/preds_P.parquet"); d["M3"] = pred[lab >= 2001]; d.to_parquet(f"{ROOT}/book/preds_P.parquet"); print("NN-DONE", flush=True)
