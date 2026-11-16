# Experiment log

Written 2026-10-29T21:15:40Z (`date -u`). One entry per research run. Every field is copied from the run's own PREREG / RESULTS / SUMMARY file (paths given). Nothing here is a new result except the tw-alpha tails entry, which points to its own files.

## Rule: held-out seasons (read this first)

Sealed from 2026-10-29T21:15:40Z.

1. The held-out sets H1-H4 below are not to be loaded, plotted, summarised, fitted, tuned or looked at by any research run until that run's final scoring step.
2. Recording is fine. The order-book recorder, CLI archive pulls and Kalshi caches may keep collecting this data. Research code must drop held-out rows by date and station before any computation, and assert that none are left.
3. Final scoring goes in this order: freeze the PREREG (thresholds, method, code hash, `date -u` stamp), run once on the held-out set, and report the result whatever it shows, quoting the verdict. A re-run after seeing held-out numbers is allowed only to fix a bug. It is logged as a deviation with the before and after numbers.
4. Each use goes in this file, in the run's "held-out used" field. After a set has scored one run, every later run that uses it is labelled "not blind".
5. Rolling forward: when H1 or H2 has been scored, the next unseen season of the same kind becomes the new forward set, and this file records the swap.

### The held-out sets

| id | set | what it covers | why it is unseen |
|---|---|---|---|
| H1 | **Summer 2027**: 2027-05-01..2027-09-30 at NYC (Central Park), MDW, MIA, EWR, TTN, plus the O'Hare rain gauge | heat and rain books, Kalshi ladders, daily rain markets, recorder books, CLI | It is in the future. It is the primary set for any redo of the hedge, capital or pool numbers. |
| H2 | **Cold season 2026-27**: 2026-11-01..2027-04-30, same stations | rain book, any cold cover, ladder calibration out of the warm season | No run has data after 2026-10-28; the settlement lane stops there. |
| H3 | **Houston Hobby (CLIHOU), summers 2024 and 2025**: Kalshi daily-high ladder + CLI | a station-leg hedge-quality and tail test on a city no run has touched | Not in any local cache (`data/cache/kalshi/markets.parquet` holds NY, CHI, MIA, EWR, TTN only). The CME runs used Houston **Bush IAH** (`data/raw/acis/`), not Hobby. The Kalshi series is named in CME-KALSHI-WEATHER-FACTS §3 [read]. Its listing start date is not checked here, so check it with metadata only, with no prices or outcomes, before using it. |
| H4 | **Central Park warm seasons 1900-1950** (GHCN-D USW00094728, May-Sep) | a long-history tail test of the station-leg capital (it includes the 1930s heat) | The data is on disk (`data/cache/eval04/ghcnd_tmax.parquet` starts in 1869), but every run filters it out: Phase 4 uses 1951-2025 (reports/eval-04-05/PREREG.md, "Weather history for capital"), the rain book 1999-2025, T5 35 years before 2023, Phase 5 ACIS from 1990, CME ACIS from 1985. Detrending must be fitted on 1951-2025 only. Station leg only, since no residual network exists that early. |

### Which seasons earlier runs already used (so they cannot be held out)

| data | used by |
|---|---|
| Kalshi daily-high ladders, NY/CHI 2021-08..2026-09-28, MIA 2023-05.., EWR/TTN 2026-08-27.. | Phase 2 (all), Phase 4 (May-Sep 2023-2026), T5 (May-Sep 2023-2026), Phase 5 (ladder quotes), tw-alpha settlement (2026-06-01..~10-28), tw-alpha tails |
| Kalshi daily rain, KXRAINNYC 2021-09.., KXRAIN 2026-07-15.. | Phase 2, Phase 4 rain book (2025-01..2026-09), T5 (CHI rain) |
| PRISM / nClimGrid / IEM ASOS, 2024-01-01..2026-08-31 | Phase 3 (train 2024, test 2025-01..2026-08), Phase 4 rain (joint 2024-01..2026-08) |
| GHCN-D TMAX 1951-2025 at the 5 stations + residual network | Phase 4 capital (1959-2025 station leg, 1999-2025 two legs; backtest fit 1951-2020), junior add-on, T5 burn, tw-alpha tails |
| GHCN-D PRCP 1998/1999-2025 | Phase 4 rain book, tw-alpha tails |
| Sales data 2022-07..2026-06, CLI 2023-01.., ACIS KNYC/KMDW 1990.. | Phase 5 |
| CME HDD/CDD 2022-10..2026-10; ACIS 1985-2026 at the 13 CME stations (incl. LGA, ORD, CVG, ATL, BOS, DFW, LAS, MSP, PHL, IAH) | CME first look, CME redo |

So every Kalshi-era season (2021-2026) at the five book stations has been looked at, and so has every summer from 1951 to 2025. A clean past held-out set has to be a different station (H3) or an earlier era (H4). Otherwise it has to wait for the future (H1, H2).

---

## Entries

### E-P2: Phase 2 / EVAL-01, station hedge quality
- **Question:** How well do Kalshi station ladders replicate a capped-linear daily heat payout, and do daily rain binaries price a wet day, bought at real asks with fees 24/12/2 h before close? What does it cost, and how often can it not be bought? (reports/eval-01/PREREG.md §1)
- **Data window:** every settled city-day of KXHIGHNY/CHI (2021-08 →), KXHIGHMIA (2023-05 →), KXHIGHTEWR/TTTN (2026-08 →) to 2026-09-28; daily rain binaries; monthly rain ladders. That is 4,462 liquid city-days, 68 thin, and 1,053 daily rain markets (02-SUMMARY).
- **Splits:** none (descriptive over all years); post-hoc "liquid 2025+" pool, descriptive only (deviation 6).
- **Pre-set thresholds:** T1 HE_cover ≥ 0.85 and overround ≤ 20 %; T2 thin ladders fail if overround > 100 %; T3 rain Brier gain ≥ 0.02; T4 no-offer ≤ 10 % every city-year 2024+ (PREREG §7, frozen 13:22:08Z).
- **Result:** HE_cover 0.95, overround 24.6 %; EWR 241 %, TTN 266 %; Brier gain 0.141; no-offer 12.3-13.7 % in 2024.
- **Verdict:** T1 FAIL (price, driven by 2023-24); T2 FAIL (both); T3 PASS; T4 FAIL (2024).
- **Named failure mode:** price, not payoff shape. The ladder replicates the payout (HE_cover 0.95) but cost too much in 2023-24, and the thin ladders cost 2.4-2.7 times payout. HE_ladder is low (−0.32 pooled) because the 24 h ask already prices the forecast.
- **Sub-run:** trace = dry sensitivity (02-TRACE-SENSITIVITY-SUMMARY.md). It is labelled a sensitivity, not a deviation; T3 still PASSES.
- **Files:** reports/eval-01/{PREREG.md, RESULTS.md, results.json, tables.md}; .planning/phases/02-station-hedge-quality/02-SUMMARY.md; scripts/eval02.py.
- **Held-out used:** none.

### E-P3: Phase 3 / EVAL-02 + EVAL-03, geography basis and residual bake-off
- **Question:** How much local variance does the station leg alone remove at nearby points? Which residual designs add hedge effectiveness out of sample, and are they settleable? (reports/eval-03/PREREG.md)
- **Data window:** calendar days 2024-01-01..2026-08-31; IEM ASOS/AWOS within 50 km, PRISM, nClimGrid, CLI.
- **Splits:** train 2024-01-01..2024-12-31 (weights, PCA, fitted β only); test 2025-01-01..2026-08-31 (608 days, about 86 weeks). Every pass/fail metric is test-window.
- **Pre-set thresholds:** P1 pooled median ΔHE ≥ +0.10 with CI lower bound > 0; P2 ΔHE > 0 at ≥ 70 % of pairs and in ≥ 4 of 5 markets (rain ≥ 3); P3 median η ≥ 0.5; P4 settleable (frozen 15:40:52Z).
- **Result:** temperature best ΔHE G1-P +0.061 [0.044, 0.075]; rain G1-P +0.229 [0.119, 0.318] on 26 pairs, R-A +0.110 (after the 2026-10-02 PRISM re-pull).
- **Verdict:** temperature: **nothing survives** (all fail P1); C1-N and R-P KILLED. Rain: G1-P and R-A survive, winner G1-P. PC1 not adopted.
- **Named failure mode:** within 50 km the station leg already carries most of the temperature signal (HE 0.81), so residuals add at most about 0.06. G1-P's rain lead over the best failing design is not significant (+0.062 [−0.008, 0.229]).
- **Open:** deviation 6, PRISM tmax 2026-08-01 gap-fill (03-SUMMARY).
- **Files:** reports/eval-03/{PREREG.md, RESULTS.md, results.json, deviations.json, residual-spec.md}; .planning/phases/03-geography-residual-bakeoff/{03-SUMMARY.md, 03-REPULL-SUMMARY.md}; scripts/eval03.py.
- **Held-out used:** none.

### E-P4: Phase 4 / EVAL-04 + EVAL-05, netting and pool economics
- **Question:** How much opposite-sign exposure nets at station/ZIP/metro? What does one call auction per market-day leave for the pool? How much capital per $ of notional, and does the capital model survive a Kalshi-era backtest? What do house fills earn after the Kalshi hedge? How often does CLI revision move a payout? (reports/eval-04-05/PREREG.md)
- **Data window:** hedge days = May-Sep Kalshi events with ≥ 6 rungs (NYC/MDW/MIA from May 2023; EWR/TTN September 2026 only); capital history GHCN-D 1951-2025 (joint 5-station from 1959; two legs 2000-2025, 26 seasons); ZBP 2023 population.
- **Splits:** capital model calibrated on 1951-2020 for the M5 backtest on Kalshi-era days; deployable numbers re-fit on 1951-2025, labelled separately.
- **Pre-set thresholds:** M1 NR ≥ 0.25 at ≥ 3 of 5 stations; M2 null NR < 0.10 → "pitch must not lead with netting"; M3 C_30 / notional ≤ 0.35; M4 revisions ≤ 2 % of units; M5 Kupiec two-sided at 5 % (frozen 13:26:00Z).
- **Result:** M1 3 of 5 (NYC 0.36, MDW 0.32, MIA 0.65); M2 0.019; M3 0.126 (C_30 $412k; station leg alone 0.25; climatology-priced 0.36); M4 0 of 4,573; M5 1 exceedance in 599 days, p = 0.011.
- **Verdict:** M1 MATERIAL (the minimum); M2 the pitch must not lead with netting; M3 LEVERAGE STORY HOLDS (fragile); M4 ACCEPTABLE; M5 REJECTED, model too conservative.
- **Named failure mode:** netting is an artefact of the sector priors (gone under the null). The house markout is a pricing artefact: the NYC residual priced on long climatology picks up Central Park's cool-bias drift (+$1,382/day falls to +$484/day on a trailing 5-year price). The station legs net to about zero.
- **Files:** reports/eval-04-05/{PREREG.md, RESULTS.md, results.json, handoff.json, tables.md}; .planning/phases/04-netting-pool-economics/04-SUMMARY.md; scripts/eval04.py.
- **Held-out used:** none.

### E-P4J: eval-04-05 add-on, junior return and premium split
- **Question:** What does the junior tranche earn under the SPEC waterfall on the Phase 4 book, and does it pass 14-RESEARCH §2.4 (1-in-20 year positive over three years)? (reports/eval-04-05/PREREG-junior.md)
- **Data window:** observed 2023-2026 (`auction_primary`); modelled 26 seasons 2000-2025 (Phase 4 capital scenario).
- **Splits:** none; 7-day calendar-aligned block bootstrap, 10,000 seasons; 30-day and whole-season blocks added as deviation D1.
- **Pre-set threshold:** 3-season sum p5 > 0 (frozen 14:23Z).
- **Result:** SPEC rule (senior 20 % of gross premium): junior loses in 97 % of modelled seasons. Margin rule (senior 20 % of kept margin, 10 % cut): median +43 %, p5 −144 %, worst −332 % (2009), 3-season p5 −190 %.
- **Verdict:** FAILS in every split. The SPEC senior rule is unworkable (later ruled to 30 bps, 14-03-SUMMARY).
- **Named failure mode:** thin margin. Station premium is $2.63M a season with $39.8k (1.5 %) of margin in it, so any weather swing swamps the margin.
- **Files:** reports/eval-04-05/{PREREG-junior.md, junior_returns.json, junior_returns.md}; .planning/phases/04-netting-pool-economics/04-JUNIOR-SUMMARY.md; scripts/eval04_junior.py.
- **Held-out used:** none.

### E-P4R: eval-04-05 add-on, weekly rain two-leg book
- **Question:** Netting, leverage, residual capital, Kalshi depth and junior return for a wet-day rain book (reports/eval-04-05/PREREG-rain.md).
- **Data window:** observed Kalshi rain 2025-01..2026-09 (KXRAINNYC; KXRAIN from 2026-07-15); joint two-leg window 2024-01-01..2026-08-31; station leg long 1999-2025.
- **Splits:** none (in-sample Markov fair and in-sample residual mean, labelled).
- **Pre-set thresholds:** R1 NR ≥ 0.25 at ≥ 3 of 5; R2 CPC ≤ 0.35; R3 two-leg / station C_30 ≤ 1.25; R4 depth ≥ 0.5 of need in ≥ 3 cities; R5 3-season p5 > 0 (frozen 18:45:48Z).
- **Result:** NR 0.003; CPC 0.166 (C_30 $1.08M); ratio 1.002; depth 0.0005-0.009 of need; R5 margin_t10 −236 %.
- **Verdict:** R1 NOT MATERIAL; R2 LEVERAGE HOLDS; R3 RESIDUAL CHEAP TO CARRY; R4 THE HOUSE CARRIES IT; R5 FAIL under every split.
- **Named failure mode:** nearly every sector loses on wet days, so nothing nets, and Kalshi's daily rain markets are about 300 times too thin to lay it off.
- **Files:** reports/eval-04-05/{PREREG-rain.md, rain_book.json, rain_book.md}; .planning/phases/04-netting-pool-economics/{04-RAIN-SUMMARY.md, 04-RAIN-PLACE-SUMMARY.md}; scripts/eval04_rain.py.
- **Held-out used:** none.

### E-P5: Phase 5 / EVAL-06, elasticity learning
- **Question:** Can a business's weather elasticity be learned from its sales, and does a hedge sized from it beat nothing at real asks? (reports/eval-06/PREREG.md)
- **Data window:** sales 2022-07-01..2026-06-30 (bikeshare), TLC to 2024-12-31; G1 NYC-bike, G2 CHI-bike, G3 CTA, G4 CHI-taxi, G5 NYC-taxi; CLI weather 2023-01 →, ACIS 1990 →.
- **Splits:** primary origin 2025-01-01, n = 365 (G5: 2024-01-01); replication origin 2024-01-01; learning-curve origins {2024-07-01, 2025-01-01, 2025-07-01}.
- **Pre-set thresholds:** T1 group priors significant; T2 median HE_cover(heat+rain) ≥ 0.20 with LB > 0; T3 HE_ladder > 0 with LB > 0 and cost ≤ 25 % of payout; T4 shrinkage gain ≥ 0.02; P1 placebo insignificant (frozen 13:22:04Z).
- **Result:** T2 G1 0.072, G2 0.053; T3 HE_ladder 0.006 / 0.001; oracle reaches only 0.115 / 0.063.
- **Verdict:** mostly FAIL (T1 fails for G1; T2, T3, T4 fail; P1 fails by the DL interval). Portal elasticity is **advisory only**. The decks cannot claim that a learned hedge beats nothing at the 0.20 bar.
- **Named failure mode:** the instruments (a heat call above K plus a wet binary) are the limit, not the estimator. The DL interval treats units as independent when they share weather days (placebo flaw).
- **Files:** reports/eval-06/{PREREG.md, RESULTS.md, results.json, priors.json}; .planning/phases/05-elasticity-learning/{05-SUMMARY.md, 05-SEAT-RULINGS.md}; scripts/eval05.py.
- **Held-out used:** none.

### E-T5: ORFE T5, weather cost stack
- **Question:** Per demo cover and city-month: where does the premium dollar go, and can the Kalshi ladder hedge the cover at all? (reports/orfe-t5/COST-STACK.md, "Pre-registration", frozen from the T5 brief 2026-10-01)
- **Data window:** warm-season 6-rung ladders May-Sep 2023-2026 (CHI, MIA, NYC; CHI rain); burn from the 35 years before each cover year; demo window 2026-07-16..09-28 for engine quotes.
- **Splits:** none (per city-month, no look-ahead in the burn).
- **Pre-set thresholds:** (1) superhedge / burn ≤ 1.15 everywhere → hedge is not the problem; (2) ≥ 1.5 in tail buckets → stop buying them; (3) over half of the day's variance resolved before listing by both proxies → a cover sold a week ahead is not hedgeable.
- **Result:** ≤ 1.15 in 13 of 123 rows; pooled ratio 1.887 (demo covers 3.429); tail buckets 2.2-6.8; variance resolved at listing: ladder proxy 0.56-0.90, persistence proxy 0.06-0.16.
- **Verdict:** rule 1 FAIL ("the hedge IS a cost problem"); rule 2 TRIGGERED for all four covers; rule 3 NOT TRIGGERED.
- **Named failure mode:** a superhedge has to pay the bucket's worst case on every outcome in the bucket. That, plus spread and fees in the thin tail and end rungs, pushes ladder cost to 2-7 times burn there.
- **Files:** reports/orfe-t5/{COST-STACK.md, COST-STACK.json}; scripts/orfe_t5_cost_stack.py.
- **Held-out used:** none.

### E-CME1: CME first look (facts pass, original section 8)
- **Question (owner):** Does the CME weather settle reflect how the weather turns out, or participants' need to hedge? (CME-KALSHI-WEATHER-FACTS.md §7)
- **Data window:** 2022-10..2026-10, 26 US monthly HDD/CDD roots (Databento statistics + trades); GHCN/ACIS outcomes; the 2016-26 noise-floor check.
- **Splits:** by class: trade days (cleared volume > 0), window marks, stale marks.
- **Pre-set threshold (§7(b)):** "hedging pressure" if Tier-1 mean(e) has the same sign in ≥ 2 of 3 cities, CI excludes 0, and beats the MOS benchmark bias by ≥ 2 SE; "prices the outcome" if bias within ±1 SE and RMSE(settle) ≤ RMSE(benchmark ii).
- **Result:** most recent settles are not market prices (87 Globex trades in 4 years; about 96 % of traded volume is blocks). The original §8 table reported trade-day CDD −8.9 (SE 2.4) against the trend baseline.
- **Verdict:** the first look could not answer the question with free data. The original §8 "trades lean cold" claim was **withdrawn** by the redo.
- **Named failure mode:** a settle on a no-trade day measures Speedwell's forecast, not what participants paid. The original run used the wrong trade class (no window and no settle-moved test), extracted finals wrong (19 flagged), and clustered SEs by month instead of season.
- **Files:** .planning/research/CME-KALSHI-WEATHER-FACTS.md §1-8; .planning/research/cme-first-look/{premium.py, premium_summary.json, premium_rows.csv, bench.py, bench.csv, dd.py, validate.json}.
- **Held-out used:** none.

### E-CME2: CME redo
- **Question:** the same owner question, with the first look's flaws repaired (cme-first-look/REDO-PREREG.txt, written 2026-10-24 17:55 ET; marked "NOT blind": the first-look numbers and both reviews were read first).
- **Data window:** delivery months Oct 2022..Sep 2026, 492 complete-outcome contracts (230 HDD / 262 CDD); ACIS outcomes; GFS extended MOS (MEX) at 13 stations.
- **Splits:** class A (activity in window and settle moved) / B (window mark); fixed leads L = 7 and L = 1; original 3 cities primary, 13 cities secondary; SEs clustered by season (4 clusters per index).
- **Pre-set thresholds:** the §7(b) rules, with deviations 1-6 listed in REDO-PREREG.txt.
- **Result:** activity-day HDD +9.7 DD (SE 18.6), CDD −3.2 (SE 8.4); MDE 77.6 HDD / 34.9 CDD; only HDD L=7 meets "prices the outcome" descriptively; every paired squared-error CI includes zero.
- **Verdict:** **inconclusive.** No reliable premium is demonstrated, and no forecasting gain is established. Kalshi design 2 stays a research idea.
- **Named failure mode:** underpowered. There are four season clusters per index, the fixed-lead activity class has one HDD L=7 row, and marks are not block prices.
- **Files:** .planning/research/cme-first-look/{REDO-PREREG.txt, REDO.md, redo.py, redo-summary.json, redo-rows.csv, redo-validation.txt, redo-feed-audit.json}; CME-KALSHI-WEATHER-FACTS.md §8 (corrected rerun).
- **Held-out used:** none.

### E-TW-S: tw-alpha settlement (Kalshi settled value vs NWS CLI, before and after the TWC source change) [placeholder]
- **Question:** Does Kalshi's settled bracket match the NWS CLI daily max after the series switched to The Weather Company? (tw-alpha-2026-10-29/settlement/PREREG.md, frozen 2026-10-29T21:05:27Z)
- **Data window:** event dates 2026-06-01..latest settled (~2026-10-28), five daily-high ladders.
- **Splits / threshold / result / verdict / failure mode:** see that PREREG; the run was in progress when this file was written. Fill from its RESULTS when it lands.
- **Files:** .planning/research/tw-alpha-2026-10-29/settlement/.
- **Held-out used:** none planned. Its window ends before H2 starts (2026-11-01); keep it that way.

### E-TW-T: tw-alpha tails (per-season tail table and capital)
- **Question:** the full per-season P&L and capital distribution of the cover book + pool, with each large loss tagged (a) never hedged or (b) hedged but too thin / too late (tw-alpha-2026-10-29/tails/PREREG.md, frozen 2026-10-29T21:06:29Z).
- **Data window:** a re-cut of E-P4, E-P4J and E-P4R: heat observed 2023-2026, modelled 2000-2025; rain observed May-Sep 2025-2026, modelled 1999-2025.
- **Splits:** none; historical seasons plus 7-day and 30-day block bootstraps.
- **Pre-set threshold:** large loss = loss ≥ 0.5 × J0 per season or worst 30-day window; tag (a) if (a) parts ≥ 50 % of losing parts; capital need = deepest point below season start; 1-in-20 / 1-in-50 = p95 / p98, largest of the three estimates.
- **Result:** heat need $685k worst season (2009), $613k 1-in-20, $651k 1-in-50, against C_30 $412k. Rain May-Sep $1.59M / $1.96M; combined $2.11M / $2.14M. The junior is lost by season end in 5 of 26 historical seasons. All 109 modelled and 2 observed flagged periods are tag (b).
- **Verdict:** current C_30 sizing **does not cover** the 1-in-20 season. The season write-cap basis ($731k) does.
- **Named failure mode:** depth. The ladder settles on the same number, but the house can hedge 5 units against about 1,100. A full hedge at today's cost loses money every modelled season.
- **Files:** .planning/research/tw-alpha-2026-10-29/tails/{PREREG.md, RESULTS.md, tables.md, tails.json, tails.py, render.py}.
- **Held-out used:** none (all data before 2026-10; no Hobby; no pre-1951).

### E-TW-C: tw-alpha calibration (ladder calibration, consistency, forecast-release timing) [placeholder]
- **Question:** TWITTER-ALPHA-TAKEAWAYS items 2, 3 and 6: is the ladder-implied TMAX well calibrated by lead time, is the ladder consistent with itself, and when does price move? (tw-alpha-2026-10-29/calibration/PREREG.md, frozen 2026-10-29T21:07:02Z)
- **Data window:** settled KXHIGHNY/CHI/MIA/TEWR/TTTN ladders in the local cache, "all" (2022-2026 as available) and "2025+" periods.
- **Splits / threshold / result / verdict / failure mode:** see that PREREG. The run was in progress when this file was written. Fill from its RESULTS when it lands.
- **Files:** .planning/research/tw-alpha-2026-10-29/calibration/.
- **Held-out used:** none planned (local cache ends about 2026-09-28).

### E-TW-V: tw-alpha venues [placeholder]
- The folder .planning/research/tw-alpha-2026-10-29/venues/ exists but had no PREREG when this file was written. Add the fields when it does.

### E-TW-x: later lanes
Any later tw-alpha lane that wants a blind score should use H1 or H2 (H3 for a cross-city check, H4 for long-history tails). Add an entry here when its PREREG is frozen.
