# EVAL-03 markup table: hedge effectiveness after paying a modelled premium

Rules frozen first in `ADDENDUM-MARKUP.md` (2026-11-13T03:28:01Z, sha256 `a9e007b7…6e5351`, logged in
`deviations.json`). Code: `scripts/eval03_markup.py`. Numbers: `markup.json`. Every number below is
**measured, backtest** (test window 2025-01-01..2026-08-31, pairs within 50 km, station leg D0, local leg G1-P).

## Answer

**The markup does not change hedge effectiveness at all, at any of the four markups.** Heat stays at a gain of
+0.061 and fails the +0.10 mark. Weekly rain stays at +0.229 and passes. These are the same numbers as before
cost, to every decimal shown.

This is arithmetic, not luck. We wrote it down as the expected result before the run. The premium is fixed in
advance from the 2024 average, so over the test window it is the same amount every day (or week). Hedge
effectiveness measures how much the buyer's result *swings*. Subtracting the same fixed amount every period
moves the average and leaves the swings unchanged. The run confirms it: the largest difference from the
before-cost value at any pair and markup is 4.4e-16 (rounding noise).

What the markup does change is the **average cost** to the buyer (the descriptive table below). So the honest
answer to the grader is that the premium decides whether the hedge is worth its price, not whether it steadies
the result.

## Main table (measured, backtest)

HE(a) = station contract alone, after cost. HE(b) = station contract plus local contract, after cost.
Gain = median over pairs of HE(b) − HE(a). The interval is eval-03's 95 % block bootstrap (14-day blocks for heat,
2-week blocks for rain, 2,000 draws, seed 20260930). Pass = gain ≥ +0.10 and lower bound > 0.

| hazard | markup | pairs | HE(a) | HE(b) | gain | 95 % interval | pairs with gain > 0 | pass |
|---|---|---|---|---|---|---|---|---|
| heat (daily) | 0 % | 37 | 0.807 | 0.875 | +0.061 | [0.044, 0.075] | 1.000 | **fail** |
| heat (daily) | 10 % | 37 | 0.807 | 0.875 | +0.061 | [0.044, 0.075] | 1.000 | **fail** |
| heat (daily) | 25 % | 37 | 0.807 | 0.875 | +0.061 | [0.044, 0.075] | 1.000 | **fail** |
| heat (daily) | 50 % | 37 | 0.807 | 0.875 | +0.061 | [0.044, 0.075] | 1.000 | **fail** |
| weekly rain | 0 % | 26 | 0.491 | 0.808 | +0.229 | [0.119, 0.318] | 0.962 | **pass** |
| weekly rain | 10 % | 26 | 0.491 | 0.808 | +0.229 | [0.119, 0.318] | 0.962 | **pass** |
| weekly rain | 25 % | 26 | 0.491 | 0.808 | +0.229 | [0.119, 0.318] | 0.962 | **pass** |
| weekly rain | 50 % | 26 | 0.491 | 0.808 | +0.229 | [0.119, 0.318] | 0.962 | **pass** |

Heat fails because the gain is under +0.10. Its interval is well above 0. Rain passes on both counts.
This is eval-03's P1 test only. The other eval-03 rules (breadth, efficiency, settleability) are not re-run here.

## Before-cost check (measured, backtest)

Run first, on the same code path, before any after-cost number. It reproduced:

| hazard | this run | eval-03 results.json | reproduced to 3 decimals |
|---|---|---|---|
| heat | +0.061 [0.044, 0.075], 37 pairs | +0.061 [0.044, 0.075], 37 pairs | yes |
| weekly rain | +0.229 [0.119, 0.318], 26 pairs | +0.229 [0.119, 0.318], 26 pairs | yes |

## Where the markup does bite: average cost (measured, backtest; descriptive, no pass rule)

Median over pairs of the buyer's average net cost per period in the test window: premium paid minus payout
received. Positive means the buyer pays more than it gets back. Units: $ per unit-day (heat), $ per unit-week (rain).

| hazard | markup | station premium (median) | local premium (median) | net cost, station alone | net cost, station + local |
|---|---|---|---|---|---|
| heat | 0 % | 2.295 | 0.000 | +0.004 | +0.083 |
| heat | 10 % | 2.525 | 0.000 | +0.200 | +0.341 |
| heat | 25 % | 2.869 | 0.000 | +0.534 | +0.727 |
| heat | 50 % | 3.443 | 0.000 | +1.093 | +1.347 |
| weekly rain | 0 % | 0.822 | 0.008 | +0.040 | +0.087 |
| weekly rain | 10 % | 0.904 | 0.009 | +0.122 | +0.172 |
| weekly rain | 25 % | 1.027 | 0.010 | +0.239 | +0.301 |
| weekly rain | 50 % | 1.232 | 0.013 | +0.442 | +0.511 |

Plain reading:
- The local contract's own premium is small. In rain it is about 1 % of the total premium (median 0.009 of a
  0.9 total at 10 %). Most of what the buyer pays goes to the station contract.
- For heat, the local contract's 2024 average payout was zero or negative at 23 of 37 pairs. By the frozen rule
  its premium there is 0. Those pairs are listed below. A residual that can pay out negative means the
  buyer sometimes owes money on it. A real product would need a two-way price there, not a floor at zero.
- At 0 % markup the "station + local" cost is a little above zero even though the price is a fair average. That
  is because 2025-26 paid out a bit less than 2024 did, and because of the floor at zero above.

## Pairs where the local leg's 2024 average payout was ≤ 0 (premium set to 0)

- Heat (23 of 37): EWR:CDW, EWR:JFK, EWR:JRB, EWR:LGA, EWR:MMU, EWR:NYC, EWR:TEB, MDW:06C, MDW:DPA, MDW:GYY,
  MDW:IGQ, MDW:LOT, MDW:ORD, MDW:PWK, MIA:FLL, MIA:FXE, MIA:HST, MIA:OPF, NYC:FRG, NYC:HPN, NYC:JFK, NYC:LGA,
  TTN:CKZ. The 2024 means are in `markup.json` (`resid_train_mean_raw`).
- Weekly rain (10 of 26): EWR:JFK, EWR:JRB, EWR:NYC, MDW:DPA, MDW:LOT, MDW:ORD, MDW:PWK, MIA:OPF, NYC:FRG, NYC:JRB.

No pair lacked 2024 data for either leg (366 train days, 52 train weeks).

## Method notes

- Formula: eval-01's `HE_ladder` (`src/wi/eval/hedge.py`), 1 − var(E − (X − premium − fee))/var(E), fee 0.
  Computed per pair on eval-03's test days for G1-P (days where the exposure, station leg and local leg are
  all present), so (a) and (b) use identical days. Pooled by the median over pairs, as eval-03 does.
- Premium = 2024 average payout of that leg at that pair × (1 + markup), taken only from 2024 data.
- "Surviving local design" for heat: nothing survives for heat in eval-03. G1-P is the best heat design, and
  its +0.061 is what we used.
- Run: `python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_markup.py`, local caches only,
  peak memory 749 MB (limit 800).
