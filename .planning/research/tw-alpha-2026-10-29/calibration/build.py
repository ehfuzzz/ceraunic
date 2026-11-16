"""Step 1: build ladders, CLI TMAX and the hourly valid-snapshot panel into out/."""
import time
from common import OUT, load_ladders, load_cli, build_panel, wide

t = time.time()
L = load_ladders(); L.to_parquet(OUT / "ladders.parquet")
cli = load_cli(); cli.to_parquet(OUT / "cli.parquet")
P = build_panel(L); P.to_parquet(OUT / "panel_raw.parquet")
W = wide(P, L); W.to_parquet(OUT / "panel_valid.parquet")
print("ladders", L.event_ticker.nunique(), "rungs", len(L), "by station", L.groupby("station").event_ticker.nunique().to_dict())
print("cli rows", len(cli), "panel rows", len(P), "valid snapshot rows", len(W), "valid snapshots", W.groupby(["event_ticker", "ts"]).ngroups)
print("runtime %.1fs" % (time.time() - t))
