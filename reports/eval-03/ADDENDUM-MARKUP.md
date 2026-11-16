# EVAL-03 addendum: after-cost hedge effectiveness with a modelled premium (markup table)

**Frozen at: 2026-11-13T03:28:01Z** (UTC, from `date -u`). Frozen before any after-cost number was computed.

Why: the local residual contract has no market price. Our written answer to the grader was that in the backtest
its price is its average past payout plus a markup, shown at 0 %, 10 %, 25 % and 50 %. This addendum fixes how
that table is computed before it is run. `PREREG.md`, `RESULTS.md`, `results.json`, `tables.md` and every
existing script stay unchanged. Code: `scripts/eval03_markup.py` (imports `wi.eval03` loaders, designs,
metrics and bootstrap; changes none of them). Output: `MARKUP.md`, `markup.json` in this folder.

## Designs and pairs (from RESULTS.md / results.json, run of 2026-10-02T08:27:30Z)

- Station leg = design **D0** (H_S, the settlement-station payout).
- Local residual leg = design **G1-P** (per-cell PRISM spread, r = H(P[c(b)]) − H(P[c(S)])), for both hazards.
  - Heat (daily temperature payout): G1-P is the best design, pooled median ΔHE +0.061 [0.044, 0.075] over
    37 pairs. It FAILS P1 (nothing survives for heat), so "surviving design" in the brief means "best design" here.
  - Weekly rain: G1-P is the winner and survives, ΔHE +0.229 [0.119, 0.318] over 26 pairs.
- Pairs: eval-03's ≤ 50 km truth pairs (37 temperature, 26 rain), the `available` rows of `run_variable`, as in
  `bakeoff`.

## Windows

- Train (premium only): 2024-01-01..2024-12-31; for rain, Mon-Sun weeks fully inside it (eval-03 `unit_windows`).
- Test (every reported number): 2025-01-01..2026-08-31 (608 days; Mon-Sun weeks fully inside it).
- Units: heat = calendar day, rain = Mon-Sun week. Payouts exactly as eval-03 (trailing point-in-time strike
  K_t, cap 6 per day; weekly rain capped at 3.00 in).

## Rules

1. **Markups** m ∈ {0.00, 0.10, 0.25, 0.50}. No other value is tried.
2. **Premium per period** for a leg at a pair = mean of that leg's payout over the train units of the same pair
   where that leg's value is present, times (1 + m).
   - Station leg: π_S = mean_train(H_S) × (1 + m).
   - Residual leg: π_r = mean_train(r) × (1 + m) if mean_train(r) > 0, else π_r = 0; those pairs are counted
     and listed.
   - A leg with no train units present gets premium 0 and is counted and listed.
   - The premium is a constant per (pair, leg, markup) over the whole test window; nothing from the test
     window enters it.
3. **After-cost HE** = eval-01's HE_ladder, verbatim (`src/wi/eval/hedge.py`, docstring and `day_sums`:
   `R2 = E - (X - prem - fee)`; `he_ladder = 1 - var(R2)/var(E)`):

   ```
   HE_after = 1 − var(E − (X − π − fee)) / var(E)
   ```

   In words: one minus the variance of the exposure net of what the hedge paid out minus what was paid for it,
   divided by the variance of the bare exposure. Here fee = 0 (no exchange fee on a modelled premium).
   - (a) station leg alone: X = H_S, π = π_S.
   - (b) station leg plus local residual: X = H_S + r, π = π_S + π_r.
   - Computed per pair on eval-03's test units where E, H_S and r are all present (the same days as eval-03's
     ΔHE for G1-P, so (a) and (b) are on identical days). eval-01 pooled by demeaning within city; eval-03 pools
     by taking the median of per-pair values. We follow eval-03's pooling (per-pair variance, median over pairs).
4. **Reported per hazard and markup**: pooled median over pairs of HE_after(a), of HE_after(b), and of the
   per-pair gain (b) − (a) (median of per-pair gains, as eval-03's pooled ΔHE); a 95 % percentile interval for
   the pooled median gain from eval-03's joint circular block bootstrap (`wi.eval03.metrics.circular_block_counts`
   on the test units: 14-day blocks for heat, 2-week blocks for rain, 2,000 draws, seed 20260930, same resampled
   calendar for every pair); the share of pairs with gain > 0.
5. **Pass mark** per (hazard, markup): pooled median gain ≥ +0.10 and the interval's lower bound > 0 (eval-03 P1,
   applied after cost). Stated for all 8 cells; reported whatever it shows. Pass/fail is decided on unrounded values.
6. **Before-cost check, first**: the same code path with π = 0 must reproduce eval-03's G1-P pooled ΔHE to 3
   decimals: +0.061 [0.044, 0.075] heat, +0.229 [0.119, 0.318] rain. If not, the script stops and reports the
   difference before any after-cost number.

## Expectation written before running (algebra, not a number)

Under rule 2 the premium is a constant per pair over the test window, and rule 3's formula takes a variance
within each pair. Var(E − X + π) = Var(E − X) for a constant π, so the after-cost HE should equal the
before-cost HE at every markup, up to floating-point error. The markup changes the buyer's average cost, not
the swings. The run will check this rather than assume it.

## Descriptive, not gating

Per hazard and markup, the median over pairs of the buyer's mean net cost per period on the test window,
mean(π − X), for (a) and (b), and the residual premium as a share of the total premium. These show where the
markup does bite (the average price), and carry no pass rule.
