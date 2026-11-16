# Pre-registration: Kalshi TMAX ladder calibration, consistency, forecast-release timing

Frozen 2026-10-29T21:07:02Z (`date -u`), before any number in this folder was produced. Deviations go in RESULTS.md under "Deviations", with the reason.

What was known before freezing (from reading, not from this study): COST-STACK.md (demo TMAX covers cost 3.43x climatological burn; tail buckets 2.4-11x; sum-of-asks overround 0.37 / 0.45 / 0.57 at 30 / 24 / 12 h on warm-season ladders; ladders list 37-40 h before close). A quick data look showed: hourly candles, top-of-book yes bid/ask close per hour, bid 0 = no bid, ask 1.00 = no ask, about 2.5 missing hours per market.

## Data and sample

- Ladders: `data/cache/kalshi/markets.parquet` + `candles.parquet`, series KXHIGHNY (Central Park, CLINYC), KXHIGHCHI (Midway, CLIMDW), KXHIGHMIA (CLIMIA), KXHIGHTEWR (CLIEWR), KXHIGHTTTN (CLITTN). Settled events only.
- A **ladder** is used only if its rungs form a full partition of the integers: exactly one `less`, one `greater`, the `between` rungs contiguous, and exactly one rung settled `yes`. Rung boundaries on the continuous scale: less <K -> (-inf, K-0.5]; between a-b -> [a-0.5, b+0.5]; greater >K -> [K+0.5, inf).
- Realised outcome for bucket scoring = the market `result` (what Kalshi paid). Realised TMAX for mean / variance scoring = the CLI settlement vintage (`wi.oracle.revision.settlement_vintage`, latest final product issued by D+1 12:00Z). Mismatches between the CLI TMAX bucket and the `yes` rung are counted and reported; mean/variance scoring drops mismatched days.
- Periods: **all** = every valid ladder (2022-2026 as available); **2025+** = event date >= 2025-01-01. Stations reported separately and pooled.
- No network, no AWS. Python via `uv run python`.

## Snapshots

- Candle timestamp = end of the hour; quote = `yes_bid_close` / `yes_ask_close` at that time.
- Snapshot at lead L = the hour `floor_hour(close_time) - L h`. A rung's quote at that hour is its latest candle at or before the hour, at most 3 h old (forward fill); older = missing.
- Rung unquoted if bid <= 0 and ask >= 1. A snapshot is valid only if every rung has a quote (forward-filled within 3 h) and no rung is unquoted on both sides.
- Rung mid = (bid + ask) / 2, with a missing side replaced by 0 (bid) or 1 (ask) only when the other side exists.
- Lead buckets: **36, 30, 24, 18, 12, 6, 2 h** before close. Close is ~23:59 local (03-06Z), so 24 h ~ start of the covered day, 12 h ~ local midday of the day, 6 and 2 h ~ evening of the day (high mostly observed). Leads <= 12 h are labelled "nowcast" in the text; 36-18 h are "forecast".

## Job A: calibration

Probabilities: p_b = mid_b / sum(mid) (normalised). Raw sums of mid, ask and bid are reported per lead.

Metrics per station x period x lead (and pooled):
1. Multi-category Brier = sum_b (p_b - o_b)^2 per ladder, averaged.
2. Log-loss = -ln(max(p_yes, 0.005)).
3. Reliability: rung-level (p_b, o_b) pairs, 10 equal-width bins on [0,1]; observed frequency vs mean p, n per bin; binned also on raw mid.
4. Calibration-in-the-large by rung position: rank 0/5 (open ends), 1/4 (tails), 2/3 (centre), and by favourite (highest-p rung) vs non-favourite: mean p - mean o.
5. Implied distribution: discretised-normal fit (mu, sigma) by minimising cross-entropy to p over the rung intervals. Mean bias = mu - TMAX (positive = price too warm). Variance ratio VR = mean((TMAX - mu)^2) / mean(sigma^2 + 1/12) (> 1 = price overconfident). 90 % CI by 7-day block bootstrap (1000 draws, blocks = consecutive event dates per station).
6. Reference (for skill only, not a pass/fail input): Brier of a climatological rung forecast from the CLI TMAX record of the same station, same calendar month, other years in the data (leave-one-year-out).

Decision rules (pooled, all periods, forecast leads 36-18 h; also stated per lead and 2025+):
- **A-calibrated** if all three hold: (i) every reliability bin with n >= 200 has |obs - mean p| <= 0.05; (ii) |mean bias| <= 0.5 F or its 90 % CI includes 0; (iii) VR 90 % CI overlaps [0.8, 1.25].
- **A-biased** otherwise; the text says which rule failed, which side (too warm/cold; tails over/under-priced; over/under-confident) and at which leads.
- **Overround vs bias split.** Per rung-position group (end, tail, centre) and lead: F_total = mean ask / mean o; F_over = mean ask / mean p (spread + overround); F_bias = mean p / mean o (price bias after normalising). The cost is "mostly overround" for a group if |ln F_over| > |ln F_bias|, otherwise "mostly bias". The headline answer uses the 24 h lead (the hedge lead in COST-STACK) and the tail + end groups (where the cover cost sits).
- Secondary: the COST-STACK demo-cover numbers are decomposed from COST-STACK.json into ask-vs-mid (spread + fee), mid-vs-realised payout of the same portfolio (price bias on that portfolio), and the superhedge structural over-payment (bucket-max vs cover payoff). Read-only reuse; no recomputation of that study.

## Job B: ladder consistency

Every hourly snapshot (not just the lead buckets) where all rungs have a candle <= 3 h old.
- Sum of asks S_ask, sum of bids S_bid, sum of mids. Fee per contract f(P) = 0.07 P (1-P) (taker; buying No at 1-bid has the same fee as yes at bid). Two roundings: (a) centicent per-contract (large size, ~ unrounded), (b) whole cent rounded up per 1-lot order.
- **Buy-all-yes arb** edge = 1 - S_ask - sum f(ask_b). **Buy-all-no arb** edge = S_bid - 1 - sum f(bid_b). A **violation** = edge > 0 under rounding (a). Rungs with no ask (ask >= 1) make buy-yes impossible; no bid (bid <= 0) makes buy-no impossible for that rung.
- **Monotonicity.** For 6-rung partitions the mid-implied CDF is monotone by construction (non-negative rung prices); stated, not tested. Tested on legacy threshold events (several `greater`/`less` strikes, same event): violation = ask(P(T>K_low)) < bid(P(T>K_high)) for K_low < K_high, minus fees on both legs.
- **Tradeable vs stale.** A violation "looks tradeable" only if edge >= 0.01 per set after rounding (b), every leg quoted (bid > 0 and ask < 1), and present at two consecutive hourly snapshots. Otherwise "stale/unproven". Candles carry no size, so even "looks tradeable" is labelled unproven.
- **Nearby stations.** NYC vs EWR vs TTN on shared dates (KXHIGHTEWR/TTTN exist only 2026-08-26..10-01; no LGA/JFK ladders in the cache). Per day at 24 h and 12 h: implied mu difference vs realised CLI difference; mean, SD, and count of days where |implied diff - realised diff| > 3 F. Descriptive only; not an arb test (different underlyings).
- **B verdict:** "no tradeable inconsistency" if zero "looks tradeable" cases; else list them all (time, event, edge).

## Job C: forecast-release timing labels

Assumed availability times (UTC, no fetching; standard published schedules, stated as assumptions):
- GFS MOS (MAV) cycles 00/06/12/18Z, available cycle + 4 h -> 04, 10, 16, 22Z.
- NAM MOS (MET) 00/12Z, available ~ cycle + 3 h -> 03, 15Z. (Merged into the label table; the GFS MOS label is primary.)
- ECMWF HRES 00/12Z, available ~ cycle + 7 h -> 07, 19Z.
- NWS forecast office routine package (zone forecast / NDFD / point forecast) ~04:00 and ~16:00 local standard: Eastern ~09Z and 21Z (EST) / 08Z and 20Z (EDT); Central one hour later in UTC.
- NBM hourly is continuous and cannot be labelled; not used.
Each hourly snapshot gets: latest GFS-MOS cycle available, hours since its availability, and a flag `post_release` for each source = the snapshot hour is the first hourly candle end strictly after the availability time (i.e. the window (avail, avail + 1 h]).

Measures: per event, consecutive valid hourly snapshots; |d mu| (moment-based implied mean, rung representative values: between = centre, less <K = K - 1.5, greater >K = K + 1.5; variance includes within-rung 0.25) and d ln(sd). Compare `post_release` hours vs all other hours **within the forecast window only** (lead >= 18 h before close, so the covered day's own observations are not driving moves), by source; also the full hour-of-day profile at all leads.
- Test: ratio of mean |d mu| post-release vs other hours, 90 % CI by event-block bootstrap; Mann-Whitney p as a second view.
- **C verdict:** a source "moves the ladder" if ratio >= 1.25 and the 90 % CI excludes 1. The output is a placement rule ("hedge after X, before Y"), not a signal. If no source passes, say so; the hour-of-day profile is then the timing guide.

## Limits stated up front
Candles are hourly top-of-book closes, not book snapshots: no depth, no exact quote time inside the hour, forward-filled gaps; mid-based probabilities inherit wide spreads on thin rungs; an hour-end quote can be stale.
