# PREREG: walk-forward test of the Ceraunic demo's simulated prices

Written 2026-11-03 before any price, hit rate or loss ratio was computed in this lane. Report only. Nothing live, no real money, no keys, no paid data. No real market maker exists; "maker" below means the demo's made-up makers. Any number produced is a simulation on free weather data.

What I already knew before writing this (so it is not blind on these): MM-TIERS-AND-INSTALMENTS.md says prices from 2015-2019 tested on 2020-2025 hit 22.3% vs 19.8% priced, heat 26.1% vs 17.4%, 1-hour bursts 24.1% vs 15.0%; drought and dry went the other way. wxmaker and wxalpha reports say resting Kalshi weather quotes showed no positive cell and a station-corrected forecast lost to the market. Those are not redone.

## Data arms
- **P, primary: NASA POWER daily** (the demo's own fallback, `tableFromNasaDaily`, same parameter list and same conversions: wind x3.6, snow mm treated as cm, gust = daily top wind, no burst columns, values rounded to 0.1). 1981-01-01 to 2026-10-31. All 64 cities in `cities.py`, 5 cells each (city and 1 degree N/S/E/W). Reason it is primary: Open-Meteo's free daily limit was already used up on this address when this lane began (429, resets 2026-11-04 00:00Z), and POWER gives 45 years per point so a real 10-year trailing window can be walked forward. Limit: 0.5 degree cells, not the demo's first-choice source. 10 of 12 hazards (no burst1h, no burst3h, "wind" is top sustained wind not gust).
- **D: the demo's own tables on disk** (apps/demo/data, 16 cities, 2015-01-01..2025-10-31, 12 hazards). Too short for a 10-year trailing window, so test years 2020-2025 price from all earlier years in the table (5 to 10 years). Only arm with bursts and real gust. Read as a weak check on hazards P can't see.
- **S: GHCN-Daily stations** (rule in pull_ghcn.py: nearest within 100 km with records from 1985 or earlier to 2025; temperature and rain may be different stations). Labels 1951-2026, test years 1961-2026, windows >20% missing are void. Heat, cold, rain, dry, snow, monsoon, drought only. Read as: same formula on real instruments and longer year blocks.
- **E, optional: Open-Meteo archive, same request as the demo, 2000-2026**, pulled after the reset by pull_era5.py with a 9,500-unit budget. Not part of tonight's verdict unless it lands; if it does, it gets the same code and rules, reported as arm E, no re-choosing of anything chosen on P.
- Data rule: stop adding data if free disk < 5 GB; total under 3 GB. No AWS unless truly needed (not expected).

## City mix (frozen)
cities.py, 64 cities: demo's 16 plus 48, all regions and 5 broad climate labels. Regions and climates are hand labels from cities.py. Held-out places: sha256(id) first byte mod 3 == 0, never used to fit any model or calibration map.

## Contract grid, Book W (the market-maker quote book)
- Hazards: arm P heat, cold, rain, dry, snow, wind, calm, monsoon, drought, swing. Arm D adds burst1h, burst3h. Window = the hazard's defaultWindowDays (7, 30 or 90). Starts on the 1st and the 15th of every month. Single-window, single-outcome contracts, no dows.
- Test-year label Y = calendar year of the window start. Arm P labels 1991..2026 (window must end by 2026-10-31).
- **History for a price in label Y:** labels Y-10..Y-1, start shifted +/- 7 days, exactly as `contractClimate` (the demo's table is about 10.8 years). Every window in that set ends before the sale date (checked by test F3, not assumed).
- **Line:** on the hazard's slider grid (min, max, step from engine.js HAZARDS), the line whose history chance is closest to the target, lowest line first on ties, the `betterLine` rule. Primary target 15% within 5%-60%, the demo's LINE_TARGET and range. Ladder targets 3, 5, 10, 25, 40% within the demo's 2%-80% (LINE_TOO_RARE / LINE_TOO_COMMON). No-side arm: line whose chance of NOT happening is closest to 15%. No line in range = contract not offered, counted.
- **Price:** quoteRFQ's formula with p = E0 below, n = valid windows, thin = 1, drawMid and drawDecline at their neutral value (noise +/-0.002 is mean zero; Maker D's 25% declines ignored, it is almost never best). Best quote among makers able to fill the full size, the replayQuotePrice rule. Primary: buyer takes YES at the best ask, $10,000 size, lead 30 days. Variants: lead 7, 14, 60, 90; size $1,000, $100,000; no-side buyer at 1 - best bid. Fee goes to the venue, so maker collects the ask only.
- Leads under 16 days: the live page would blend a forecast; history of ensembles is not free tonight. These rows are climate-only quotes, as the demo's replay uses, and say nothing about being picked off by a forecast. Lead only changes the spread in this arm since climate does not depend on lead.
- Outcome: exact window in label Y, no shift, `evaluate` rules, void if >20% missing.

## Questions and measures
**Q1.** Loss ratio LR = sum paid / sum collected. Calibration: hit rate vs chance priced, by hazard, rarity, region, climate, lead, era. Intervals: 95% from resampling whole test years (2,000 draws); a wider one resampling cities and years for "cities in general".
- Main cell: YES, target 15%, lead 30, $10k, all arm P cities and hazards, labels 1991-2026, equal weight per contract. Also labels 2015-2026 and the fresh block (windows starting 2025-11-01 or later priced from a table frozen at 2025-10-31, as the real demo's table is).
- Verdict words, main cell and each hazard: "maker lost" if LR lower bound > 100%; "maker made a margin" if upper bound < 100%; "can't tell" otherwise. Benjamini-Hochberg at 5% across hazards, on one-sided year-block p values.
- **Does using all 10 years overstate quality?** Same contracts, same test years: (a) in-sample as the page does it: line and price from labels Y-9..Y including the test year; (b) walk-forward. Report LR gap and hit-minus-price gap with year-block interval. Also the literal page replay: tables ending 2025-10-31, line and price from them, last 10 rows.
- **Trend.** hit minus chance priced per test year, slope and era split (1991-2004, 2005-2014, 2015-2026) by hazard; heat and cold by latitude band; a stale-table variant where history is labels Y-12..Y-3, since the real demo table does not refresh.
- Informed-buyer check (lower bound on adverse selection, buyer only uses data available at the sale): buyer takes YES only if the trend-aware estimator chosen in Q2, or last-30-days anomaly rule, says chance > ask x 1.01. Report LR on that filtered flow.
- A hedger who only picks the hazard he needs is the main flow; informed is not the main flow but a real risk.

**Q2.** Chance estimators, all from data before the sale:
- E0 demo 10y +/-7. E1 all years +/-7. E2 30y +/-7. E3 10y +/-21. E4 all years +/-21. E4b 30y +/-21.
- E5 trend shift: 30y +/-7 with values moved to year Y by a city+hazard slope from labels Y-31..Y-2 (additive for heat and cold, multiplicative otherwise); E5h same with half the slope.
- E6 pooled trend: E2 + (last-10y minus prior-20y hit rate in the same city, hazard and target, labels up to Y-1 pooled over all starts).
- E7 tail fit: GPD (probability-weighted moments, 80th percentile threshold, shape capped at +/-0.5) on 30y +/-21 for lines beyond the threshold, else E4b.
- E8 neighbours: E2 + mean over 4 neighbour cells of (their last-10y rate at their own 30y quantile of the same rarity, minus that rarity). E8h average of E8 and E0.
- E9a, E9b linear shrink (10 x E0 + k x E4) / (10 + k), k = 10, 30.
- M1 logistic stack on logit(estimators) + hazard, walk-forward. M2 LightGBM. M3 small MLP (torch, 2 hidden layers, <=64 units). Inputs also: month, absolute latitude, window length, region, climate, target, recent anomaly at lead 30. Fit once per test year on rows ending before 1 October of Y-1 from non-held-out places. Calibration map C1: isotonic of E0 on the same rows.
- **Choosing.** Dev test labels 2001-2014; held-out test labels 2015-2026. Rank by mean log loss on dev, all ladder rows, equal weight. A model replaces the best simple estimator only if it beats it on dev with a 95% year-block interval below 0. Choice is written as an addendum with its own sha256 before held-out estimator scores are computed. All candidates are then shown on held-out, one pass, no re-pick.
- **Spread.** Families: S1 flat half-spread c; S2 proportional loading m, ask = p(1+m); S3 c + lambda x sqrt(p(1-p)/years). Grids c in 0,.005,.01,.02,.03,.04,.05,.07; m in 0,.1,.2,.3,.4,.5,.75,1; lambda in 0,.25,.5,1,1.5,2. Parameter chosen on dev, confirmed on held-out.
- **Needed price** is stated per book: spread at which LR = 100% (break even); spread at which, with capital K in 0.1, 0.25, 0.5, 1.0 per $ of peak open cover, one-year ruin chance is at or below 1% and 5%; and margin needed to pay 10% and 20% a year on K.

**Q3.** Capital. Books: one city + one hazard; one city all hazards; 5 cities one region; 5 cities across regions; 20 cities; all 64. Equal $1 payouts, lead 30, walk-forward prices. Cash by month, premium counted when the contract settles (conservative). Year-block resampling: a draw picks a label year for all cities together. K = smallest capital with P(cumulative < -K at any month) <= r; r = 1%, 5% over 1 year, 5% over 5 years. Compared with the wrong version where each city draws its own year. Also the worst real year, GPD on annual book results for 1-in-100, labelled as extrapolation, and arm S's longer blocks. The sample cannot see beyond about 1 in (number of test years) by itself and the report must say so. Flows: random hedger at demo spread; random at the proposed spread; rare lines only (targets 3%, 5%); informed-buyer flow. Reported per $ of peak open cover and per $ of cover sold a year, next to full collateral.

**Q4.** 50% rule. Book H: `fallbackHedges` from apps/demo/src/fallback.js with `suggestThresholds` on the trailing table: one keyword per rule plus the generic set, every city in arm P, every label in 2006-2025 (subsample by every other year if too slow; not outcome-dependent). The real engine.js in Node, the app.js logic ported exactly: too rare or common -> betterLine; overCostLimit -> fitCostLine; else warn. Sale 30 days before the season. Also Book W lines at each target with the same rule. Report: share untouched, moved for rarity, moved for cost, warned, by hazard, by perDay. Covered share = payout at final line / business loss at the requested line, walk-forward. Loss = lossPerEvent per qualifying event at the requested line, the demo's own loss model; severity version as a sensitivity (loss grows with overshoot above the line in units of history's standard deviation). Same counts when the patch's prices are used. The LLM path can't be replayed: no keys used, fallback templates stand in, and the report says so.

## Fake-data checks (must run; failures block the claim they touch)
- F1. iid years with no trend, known hit chances: hit minus price must match the known small selection effect, with interval covering; LR close to p/(p+s).
- F2. Planted warming (+0.5 C per decade): heat bias must appear with the expected size; E5 must remove most of it; cold must go the other way.
- F3. No look-ahead by mutation: change all values on or after each sale date (test year, future years) to wild numbers; every price, line and estimator for that contract must be unchanged to the last digit.
- F4. Fidelity: at least 5,000 random contracts, real engine.js fairValue and quoteRFQ with rng fixed at 0.5 versus the Python p, n, bid, ask. Max allowed gap 1e-6 on p; 0.0011 on rounded quotes.
- F5. Shuffled years within each city (same shuffle for all cities) keep cross-city correlation and remove trend: trend signal must vanish. Independent shuffles per city must drop capital needed for wide books.
- F6. A second code path: full Node recomputation on real engine.js for 3 cities must match Python LR to the 4th decimal.
- F7. Feed fidelity: POWER vs demo ERA5 tables vs GHCN on the overlap: correlation, mean gap, hit agreement at the 15% line, by year, to find breaks (POWER changes its source from MERRA-2 to GEOS-IT near the end, and the demo's source changes models).

## Trials
Every estimator, spread family and parameter, and book counted in results/TRIALS.tsv. Anything added after this file is an addendum with its own hash and the reason.

## Not claimable, whatever comes out
No real maker exists. No customer exists. Prices are climate-only with no forecast pick-off measured. Model settlement disagrees with stations (SETTLEMENT-BACKTEST.md). Year blocks are few; zero ruin is not safety.
