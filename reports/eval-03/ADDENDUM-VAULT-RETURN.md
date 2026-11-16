# EVAL-03 addendum 2: is a grid contract a better hedge than none and than a station contract, when the vault prices it to earn 10 %, 20 % or 30 % a year?

**Frozen at: 2026-11-13T04:16:38Z** (UTC, from `date -u`). Frozen before any number of this test was computed or read.
Measured on past weather (backtest). No real buyer, vault, fill or trade. Research use.

Owner's question, 2026-11-12 (typed): "what if our reserach question is is the hedge better than no hedge, better
than a kalshi hedge, better than a clp quoted hedge with desired vault api of 10% 20% 30% roi." Read by the seat as:
compare three choices for a buyer (no hedge; a Kalshi-style station contract; a contract on the buyer's own grid
cell quoted by the vault), with the grid contract priced so the vault expects to earn 10 %, 20 % or 30 % a year.

`PREREG.md`, `RESULTS.md`, `results.json`, `tables.md`, `ADDENDUM-MARKUP.md`, `MARKUP.md`, `markup.json` and every
existing script stay unchanged. New code: `scripts/eval03_vault_return.py` (imports `wi.eval03` loaders, payouts
and bootstrap; changes none). Output: `VAULT-RETURN.md`, `vault_return.json` in this folder.

## What the seat already knew (so the test is not blind on these)

- eval-03: station contract plus the PRISM local residual (G1-P) beats the station contract alone by +0.061
  [0.044, 0.075] in hedge effectiveness for daily heat (fails the +0.10 mark) and +0.229 [0.119, 0.318] for weekly
  rain (passes).
- The markup table: a fixed premium does not change hedge effectiveness; it only moves the buyer's average cost.
  Station plus residual net cost went 0.08 to 1.35 per unit-day (heat) and 0.09 to 0.51 per unit-week (rain) as
  the markup went 0 % to 50 %.
- eval-01: Kalshi heat ladders cost 24.6 % [21.4 %, 27.9 %] over their average payout at 24 hours, 29.7 % with fees.
- The seat has seen no hedge effectiveness, cost or bad-period number for a stand-alone grid contract, and no
  vault return number of any kind.

## Arms (per pair, on identical test units where E, H_S and the grid payout are all present)

- **A, no hedge.** The buyer bears E.
- **B, station contract (the Kalshi-style hedge).** X = H_S (eval-03 design D0). Premium π_B = mean_train(H_S) x
  (1 + 0.246), the load eval-01 measured. A second row uses 0.297 (with fees). For weekly rain the same 0.246 is
  used unless `reports/EVALUATION.md` holds a measured load for Kalshi rain contracts; if it does, that number is
  the main row and 0.246 a second row. Which was used is stated.
- **C, grid contract on the buyer's own cell (the product).** X = H(P[c(b)]): the same payout rule applied to the
  PRISM value of the cell that holds the buyer's point b. This is not an eval-03 verdict design; it equals
  D0 + G1-P* by construction. Main source PRISM (eval-03's winning source); the same table is repeated with NOAA
  nClimGrid, H(N[c(b)]), as a second source.
- Pairs, units, payout rules, train window (2024) and test window (2025-01-01..2026-08-31): exactly as
  `ADDENDUM-MARKUP.md`.

## The vault's price for arm C

For a target yearly return T on the collateral the vault posts, and a share u of the vault's money that is in use:

- cap = the most one unit can pay in one period (6 per day for heat; the weekly rain cap of eval-03).
- L = days the collateral for one period's contract stays locked: 14 days for a daily heat contract, 21 days for
  a weekly rain contract (sold about a week ahead, held through the window, settled a few days after). Seat's
  assumption.
- a = mean_train(X) for that pair. Posted collateral per contract = cap - premium.
- The markup m that makes the expected yearly return equal T:
  k = T x L / (365 x u);  m = k x (cap - a) / (a x (1 + k));  premium π_C = a x (1 + m).
  A pair with a = 0 gets no price and is counted and listed.
- T in {0.10, 0.20, 0.30}. u in {0.25, 0.50, 1.00}; **u = 0.50 is the main row**, the others are shown beside it.
  No other value is tried. u is an assumption: we have no evidence on how busy a vault would be.
- Shown beside these, without a pass mark: arm C at m = 0, and at the fixed markups 0.10, 0.25, 0.50.

## Measures (per pair, then pooled as eval-03: median over pairs)

1. **Hedge effectiveness** HE = 1 - var(E - X) / var(E), for B and C (no premium in it: a fixed premium cannot
   change it; shown once).
2. **Average cost** = mean_test(π - X) per period, and as a share of mean_test(E).
3. **Bad-period loss**: the mean of the worst 10 % of test periods of the buyer's net loss E - X + π (for A: E).
   Reported for A, B, C; the paired differences A - C and B - C per pair.
4. **Vault book return** (arm C only): the vault writes one unit at every pair. Book profit per period =
   sum over pairs of (π_C - X). Posted collateral = sum over pairs of (cap - π_C) x (L / days per period).
   Realised yearly return = u x mean per-period book profit x periods per year / posted collateral. Also the worst
   calendar quarter of book profit as a share of posted collateral. The priced-for return (T) and the realised
   return are shown side by side.
5. Intervals: eval-03's joint circular block bootstrap (14-day blocks heat, 2-week blocks rain, 2,000 draws, seed
   20260930, same resampled calendar for every pair) for every pooled number above.

## Pass marks (fixed now), per hazard and per T, at u = 0.50

- **H1, better than no hedge:** pooled median of (bad-period loss of A minus bad-period loss of C) > 0 with the
  interval's lower bound > 0.
- **H2, better than the station contract:** pooled median HE(C) - HE(B) >= +0.10 with lower bound > 0 (eval-03's
  P1 size), **and** pooled median of (bad-period loss of B minus bad-period loss of C) > 0 with lower bound > 0.
- **H3, the vault earns its target:** realised yearly book return >= T (point estimate). The interval is shown;
  with 20 months of test data it will be wide.
- **"Works for both sides" at T** = H1 and H2 and H3. Reported for all 6 cells (2 hazards x 3 targets), whatever
  it shows. Pass or fail is decided on unrounded values. The nClimGrid table is reported in full and does not
  change the verdict.

## Checks before any result is read

- With π = 0 and X = H_S + (G1-P residual), the same code path must reproduce eval-03's pooled ΔHE to 3 decimals
  (+0.061 [0.044, 0.075] heat, +0.229 [0.119, 0.318] rain). If not, stop and report.
- Nothing from the test window enters any premium (the script asserts the train mask).
- Buyer cost and vault profit are the same money: for every pair and period, buyer net cost of C plus vault
  profit on it = 0 (asserted).

## Expectations written before running (reasoning, not numbers)

- HE will not move with T or u (algebra, as in the markup table).
- The markup the targets need is probably small (a few percent), because the collateral turns over many times a
  year. If so, the realised vault return will be driven mostly by how far the 2024 average payout sits from the
  2025-2026 payouts, not by the markup. That would mean the vault's risk is its chance estimate, and the test
  will show it as a wide interval on H3.
- A stand-alone grid contract carries its own gap between the grid cell and the buyer's gauge, so H2 may fail,
  most likely for heat.

## Limits stated in advance

- The "loss" E is a weather index at a nearby station, not a business's dollars.
- Pairs are within 50 km of five Kalshi cities in the US. This says nothing about places far from an airport,
  which is where a grid contract should matter most, and nothing outside the US or about NASA's 50 km grid.
- The vault is paid by a buyer who takes every contract. A buyer who picks contracts with a forecast is not in
  this test; the pricing tests A14 and A15 (simulated) found such a buyer wins close to the date.
- One train year and 20 test months. u and L are assumptions. Kalshi's load is taken from eval-01, not re-measured.
