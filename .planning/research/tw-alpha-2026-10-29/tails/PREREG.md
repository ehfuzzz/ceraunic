# tw-alpha tails: per-season tail table (pre-registration)

Frozen 2026-10-29T21:06:29Z (UTC, `date -u`), before any number of this lane was produced. Asked for by TWITTER-ALPHA-TAKEAWAYS-2026-10-29 item 4. Script: `tails.py` in this folder (`uv run python .planning/research/tw-alpha-2026-10-29/tails/tails.py`), deterministic, seed 20260930. It writes only into this folder. No new data, no network: it re-cuts the Phase 4 heat book (`scripts/eval04.py`, `scripts/eval04_junior.py`, caches in `data/cache/eval04/`) and the Phase 4 rain book (`scripts/eval04_rain.py`, re-run in memory with its output paths pointed at a scratch folder so no existing file changes).

What I had read before freezing: the Phase 4 / junior / rain summaries and RESULTS, the junior and rain scripts, 14-03-SUMMARY, the T5 cost stack header. Known numbers going in: C_30 $412k, J0 $206k, worst modelled summer 2009 weather loss $731k, rain C_30 $1.08M (joint) / $1.47M (station leg, long), rain J0 $835k.

## Books
- **Heat:** Phase 4 primary book (2 % participation, central priors, station + residual legs, Kalshi hedge capped at 5 units per city-day). Season = May 1 - Sep 30 (153 days).
- **Rain:** Phase 4 rain book (station leg = daily wet-day binaries, residual = PRISM per-cell weekly wet-day spread, Kalshi hedge capped at the depth proxy). Season = May 1 - Sep 30 (primary, same calendar as heat); calendar year reported as a second row set.
- **Combined:** heat + rain, same dates.

## Two kinds of season
1. **Observed (Kalshi era, simulated auctions on real quotes):** heat 2023-2026 from `auction_primary.parquet`; rain May-Sep 2025 and 2026 from the rain run (station + residual). Combined only for 2025 and 2026.
2. **Modelled (long history):** heat = Phase 4 capital scenario (deploy fit 1951-2025, detrended, both legs), seasons 2000-2025 with <= 5 missing book days (26 seasons, as the junior add-on). Rain = the rain long history, station leg 1999-2025, scenario fair = Markov proxy; the rain residual has no long history, so each modelled rain season gets the mean May-Sep residual P&L of 2024-2025 as a constant (the rain junior method). Combined modelled = heat + rain on the same years (2000-2025).
   Modelled daily P&L = weather P&L of the average book at scenario fair + deterministic per-calendar-month terms from the Kalshi-era run (risk margin, hedge cost), exactly as `eval04_junior.model_based` / `eval04_rain.model_junior`.

## Columns per season
premium in (station leg), payouts (station leg), residual-leg P&L, hedge P&L (Kalshi), net pool P&L = premium - payouts + residual + hedge, treasury (10 % of station margin), senior coupon (20 % of kept margin = SPEC v0 rule `margin_t10`), junior P&L = net - treasury - senior, junior after the waterfall (floored at 0, senior pays below), senior P&L, max drawdown (peak-to-trough of cumulative pool P&L inside the season, start = 0), and capital need (see below).
Modelled premium/payout split: premium and station margin are the per-month deterministic means; payouts = premium - station margin - station weather P&L of the house fills. So modelled premium is the same every season and payouts carry the weather.

## Distribution
Percentiles 1/5/25/50/75/95/99 of (i) season pool P&L and (ii) 30-day pool P&L (rolling 30-day windows inside a season), heat, rain and combined, from three sources: the historical modelled seasons (empirical), a calendar-aligned 7-day block bootstrap (10,000 seasons, the junior add-on's primary) and a 30-day block bootstrap (its sensitivity). 30-day percentiles also from the 7-day joint-date bootstrap of `wi.pool.capital.h_day_losses`. Observed seasons are listed, not turned into percentiles (2-4 seasons).

## Large-loss threshold (fixed now)
- **Season:** pool P&L (net, before treasury/senior) <= -0.5 x J0 of that book. Heat J0 = $206,315 (handoff), rain J0 = the rain run's two-leg ES95_30, combined J0 = heat J0 + rain J0.
- **30-day period:** per season, the single worst 30-day window; flagged if its loss >= 0.5 x J0. One window per season, so overlapping windows are not double counted.
- Applied to every observed and every historical modelled season. Bootstrap seasons are not listed.

## Tagging rule (fixed now)
Each flagged season or period is split into components of its loss:
- **(a) hedge never covered the risk:** residual-leg P&L (basis between the business location and the station; Kalshi lists nothing on it) and, observed only, the residual pricing model's drift (the NYC climatology residual). Also any station-leg loss on a station Kalshi does not hedge (EWR/TTN heat: no hedge by rule).
- **(b) hedge covered it but was too thin or too late:** station-leg weather loss on the house's position at a station whose Kalshi ladder (heat) or daily rain market (rain) settles on the same value. The ladder pays on the same number, so a deep enough hedge placed at the same cutoff would have offset it. Sub-tags: **b-depth** (5-unit heat cap; rain depth proxy) for the primary book; **b-late** = the extra loss when the cover is priced before the ladder lists (the Phase 4 climatology-priced sensitivity, `unit_matrices(pricing="clim")`), reported for heat as a separate row set.
- Deterministic terms (margin earned, hedge spread + fee) are reported but not tagged; they are not tail drivers.
- Tag = **(a)** if (a) components are >= 50 % of the sum of the losing components; else **(b)** (with sub-tag). Shares are printed so the reader can see close calls.

## Capital definition (fixed now)
- Capital need of a season = max(0, - min over days t of cumulative pool P&L from the season start), pool P&L after treasury and senior coupon (coupons assumed paid out). The pool survives the season if its starting capital >= this number.
- **Worst observed season:** max of the need over the Kalshi-era observed seasons, and separately over the historical modelled seasons.
- **1-in-20 / 1-in-50 season:** 95th / 98th percentile of the need. Primary = the largest of (historical empirical, 7-day block bootstrap, 30-day block bootstrap), because shorter blocks cut season-long persistence (junior D1) and 26 seasons cannot show a 1-in-50 directly. All three are printed.
- Compared against current sizing: heat C_30 $412,109 (J0 $206,315 + S0 $205,793) and the season write-cap basis (worst modelled summer weather loss $731k, 0.22 per $ notional); rain C_30 $1.08M (two-leg joint) / $1.47M (station long). Combined has no current sizing; the sum of the two books' C_30 is the reference.
- No idle-USDC yield, no fee income outside the book's margin (10 bps notional fee left out, as in the junior add-on's junior line).

## Known weak spots, stated before the run
- Modelled seasons use a persistence-forecast fair value; the market forecasts better (M5 rejected as too conservative), so modelled station-leg tails are probably too fat, not too thin.
- The rain residual has 2 joint-window years only; its tail is not in the long seasons.
- 26 heat seasons: the 1-in-50 is a bootstrap number, not an observation.
- Hedge P&L in modelled seasons is the capped hedge only; it is tiny by construction.
