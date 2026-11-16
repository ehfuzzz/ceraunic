# EVAL-03 addendum 3: far from Kalshi's airports, is a NASA grid contract a better hedge than the nearest Kalshi-style contract?

Rules frozen first in `ADDENDUM-FAR.md` (frozen 2026-11-13T04:19:42Z, sha256 `5496fcb6…2f06cfba`, checked by the
script before it ran). Code: `scripts/eval03_far.py`. Numbers and per-point rows: `far.json`. Pulled data:
`data/cache/eval03_far/` with `manifest.csv` (url, utc, http status, bytes, sha256, path per file).
Every number below is **measured, backtest**: past weather only, premiums and fitted sizes from 2024 only, test
window 2025-01-01..2026-08-31. No real buyer, vault, fill or trade.

## Answer (measured, backtest; NASA POWER grid, one unit of each contract)

| hazard | F1 grid helps where Kalshi is far | F2 usable hedge there | F3 gain grows with distance |
|---|---|---|---|
| heat (daily) | **pass** | **pass** | **pass** |
| weekly rain | **pass** | **pass** | **pass** |

- **Heat, F1 pass.** Median gain HE(C) − HE(B): 150-300 km **+0.279 [0.225, 0.314]**; over 300 km **+0.600
  [0.544, 0.676]** (mark: ≥ +0.10 with lower bound > 0, in both bands). Measured, backtest.
- **Heat, F2 pass.** Median HE of the NASA grid contract: 150-300 km **0.776 [0.746, 0.797]**; over 300 km
  **0.767 [0.737, 0.785]** (mark: ≥ 0.50). Measured, backtest.
- **Heat, F3 pass.** Rank correlation of distance with gain, 120 points: **+0.898 [0.855, 0.925]** (mark: > 0 with
  lower bound > 0). Measured, backtest.
- **Weekly rain, F1 pass.** 150-300 km **+0.746 [0.632, 0.898]**; over 300 km **+1.196 [0.956, 1.407]**.
  Measured, backtest. (A gain above 1 is possible because one unit of a far station's rain contract makes the
  buyer's swings bigger: HE(B) is −0.53 there. With the fitted size the gain is +0.592, below.)
- **Weekly rain, F2 pass.** HE(C) 150-300 km **0.714 [0.659, 0.762]**; over 300 km **0.713 [0.653, 0.777]**.
  Measured, backtest.
- **Weekly rain, F3 pass.** Rank correlation **+0.743 [0.610, 0.838]**. Measured, backtest.

What this does and does not say, in plain words:

- Close to a Kalshi airport the station contract is the better heat hedge. Within 50 km the NASA cell loses by
  −0.076 [−0.105, −0.063] (it wins at only 27 % of points). At 50-150 km the grid is a little better, +0.068
  [0.030, 0.078], under the +0.10 size mark. Past about 150 km the grid wins at every one of the 60 points.
  These two near bands do not enter the verdict.
- The NASA cell's own quality hardly changes with distance: its heat HE stays 0.73 to 0.78 in every band. What
  changes is the Kalshi-style contract, which falls from 0.84 near the airport to 0.15 beyond 300 km. The verdict
  comes from Kalshi getting worse, not from the grid getting better.
- Rain went against the expectation written before the run (that NASA's rain would hedge poorly everywhere).
  The NASA cell's weekly rain HE is 0.68 to 0.71 in every band, about level with a station 26 km away.
  `PRECTOTCORR` is corrected with rain-gauge data, which may explain part of this (see Limits).
- The grid contract was not just better on HE. In the two far bands it cut the buyer's bad-period loss against the
  Kalshi-style contract by 1.66 to 2.84 per unit-day (heat) and 0.72 to 0.93 in per unit-week (rain), and it
  cost the buyer less (Kalshi load 24.6 % against a vault markup of about 2-7 %).

nClimGrid (the NOAA second source) was **not run**: the whole pull was estimated at 1,815 MB, over the 200 MB
limit (section 5).

## 1. Per band tables (measured, backtest)

B = Kalshi-style contract (the nearest Kalshi settlement station's weather, own trailing strike), premium = 2024
average payout × 1.246. C = NASA POWER contract on the buyer's own cell, premium from the addendum-2 vault formula
at T = 0.20, u = 0.50. A = no hedge. Gain = median over points of HE(C) − HE(B) per point. Intervals are the 95 %
joint circular block bootstrap of addendum 2 (14-day blocks heat, 2-week blocks rain, 2,000 draws, seed 20260930,
one resampled calendar for every point). Pooled = median over points. Cost = premium minus payout per period
(heat per unit-day, rain in inches per unit-week; A's cost is 0). Bad-period loss = mean of the buyer's worst
10 % of test periods of E − X + premium (A: E). "A − C" and "B − C" are the paired differences in bad-period loss
(positive = C leaves the buyer better off). "C wins" = share of points where HE(C) > HE(B).

Heat bad-period loss for A is 6.000 in every band because the worst 10 % of days all hit the 6-unit cap.

The first two tables are the verdict rows (one unit). The last two are descriptive fitted-size rows: each contract
scaled by cov(E, X) / var(X) fitted on 2024 only; the premium scales with it.

### heat, one unit of each contract (verdict row)

| band | points | median km | HE(B) Kalshi-style | HE(C) NASA grid | gain HE(C) - HE(B) | C wins | cost B | cost C | bad-period A | bad-period B | bad-period C | A - C | B - C |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0-50 | 30 | 26 | 0.842 [0.798, 0.858] | 0.731 [0.681, 0.765] | **-0.076 [-0.105, -0.063]** | 27 % | 0.414 [0.247, 0.556] | -0.052 [-0.204, 0.110] | 6.000 [6.000, 6.000] | 4.722 [4.526, 4.855] | 4.752 [4.587, 4.991] | 1.248 [1.009, 1.411] | -0.096 [-0.277, 0.114] |
| 50-150 | 30 | 117 | 0.705 [0.662, 0.728] | 0.727 [0.678, 0.755] | **0.068 [0.030, 0.078]** | 67 % | 0.505 [0.302, 0.683] | -0.067 [-0.220, 0.133] | 6.000 [6.000, 6.000] | 5.629 [5.450, 5.748] | 4.865 [4.697, 5.027] | 1.135 [0.973, 1.303] | 0.796 [0.639, 0.955] |
| 150-300 | 30 | 242 | 0.463 [0.406, 0.524] | 0.776 [0.746, 0.797] | **0.279 [0.225, 0.314]** | 100 % | 0.553 [0.331, 0.734] | -0.002 [-0.187, 0.193] | 6.000 [6.000, 6.000] | 6.853 [6.464, 6.946] | 4.865 [4.717, 5.012] | 1.135 [0.985, 1.283] | 1.658 [1.496, 1.977] |
| over 300 | 30 | 418 | 0.148 [0.056, 0.222] | 0.767 [0.737, 0.785] | **0.600 [0.544, 0.676]** | 100 % | 0.541 [0.329, 0.714] | -0.053 [-0.213, 0.131] | 6.000 [6.000, 6.000] | 7.833 [7.519, 8.007] | 4.907 [4.747, 5.073] | 1.093 [0.914, 1.249] | 2.843 [2.574, 3.045] |

Rank correlation of distance with gain (120 points): **0.898** [0.855, 0.925].

### weekly rain, one unit of each contract (verdict row)

| band | points | median km | HE(B) Kalshi-style | HE(C) NASA grid | gain HE(C) - HE(B) | C wins | cost B | cost C | bad-period A | bad-period B | bad-period C | A - C | B - C |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0-50 | 30 | 26 | 0.652 [0.565, 0.744] | 0.678 [0.611, 0.760] | **0.010 [-0.058, 0.053]** | 53 % | 0.236 [0.139, 0.299] | 0.136 [0.066, 0.203] | 1.911 [1.577, 2.141] | 1.074 [0.981, 1.266] | 1.166 [1.054, 1.224] | 0.746 [0.477, 0.907] | 0.085 [0.051, 0.162] |
| 50-150 | 30 | 117 | 0.114 [-0.010, 0.290] | 0.682 [0.605, 0.730] | **0.525 [0.372, 0.610]** | 93 % | 0.217 [0.127, 0.287] | 0.123 [0.043, 0.191] | 2.047 [1.821, 2.233] | 1.971 [1.659, 2.013] | 1.430 [1.258, 1.491] | 0.718 [0.499, 0.804] | 0.477 [0.352, 0.553] |
| 150-300 | 30 | 242 | -0.060 [-0.250, 0.077] | 0.714 [0.659, 0.762] | **0.746 [0.632, 0.898]** | 100 % | 0.228 [0.140, 0.334] | 0.115 [0.013, 0.169] | 2.240 [1.987, 2.476] | 2.184 [1.953, 2.349] | 1.443 [1.235, 1.571] | 0.792 [0.587, 0.915] | 0.722 [0.579, 0.824] |
| over 300 | 30 | 418 | -0.528 [-0.765, -0.279] | 0.713 [0.653, 0.777] | **1.196 [0.956, 1.407]** | 100 % | 0.198 [0.104, 0.290] | 0.073 [0.017, 0.141] | 2.348 [1.923, 2.440] | 2.292 [1.963, 2.444] | 1.399 [1.212, 1.465] | 0.782 [0.554, 0.891] | 0.925 [0.715, 1.022] |

Rank correlation of distance with gain (120 points): **0.743** [0.610, 0.838].

### heat, fitted size, 2024 fit (descriptive)

| band | points | median km | HE(B) Kalshi-style | HE(C) NASA grid | gain HE(C) - HE(B) | C wins | cost B | cost C | bad-period A | bad-period B | bad-period C | A - C | B - C |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0-50 | 30 | 26 | 0.844 [0.803, 0.861] | 0.749 [0.705, 0.777] | **-0.072 [-0.100, -0.061]** | 27 % | 0.379 [0.215, 0.489] | -0.048 [-0.163, 0.094] | 6.000 [6.000, 6.000] | 4.678 [4.499, 4.806] | 4.755 [4.601, 4.943] | 1.245 [1.057, 1.397] | -0.102 [-0.267, 0.098] |
| 50-150 | 30 | 117 | 0.720 [0.683, 0.743] | 0.746 [0.703, 0.768] | **0.053 [0.027, 0.064]** | 70 % | 0.429 [0.242, 0.571] | -0.059 [-0.187, 0.117] | 6.000 [6.000, 6.000] | 5.456 [5.324, 5.600] | 4.806 [4.671, 4.958] | 1.194 [1.042, 1.329] | 0.621 [0.499, 0.787] |
| 150-300 | 30 | 242 | 0.539 [0.487, 0.578] | 0.788 [0.760, 0.805] | **0.209 [0.181, 0.250]** | 100 % | 0.382 [0.237, 0.523] | -0.003 [-0.164, 0.169] | 6.000 [6.000, 6.000] | 6.295 [6.051, 6.379] | 4.834 [4.681, 4.952] | 1.166 [1.048, 1.319] | 1.359 [1.179, 1.588] |
| over 300 | 30 | 418 | 0.326 [0.266, 0.366] | 0.779 [0.751, 0.795] | **0.461 [0.411, 0.496]** | 100 % | 0.298 [0.181, 0.394] | -0.048 [-0.193, 0.115] | 6.000 [6.000, 6.000] | 6.858 [6.651, 6.968] | 4.897 [4.737, 5.027] | 1.103 [0.965, 1.260] | 1.920 [1.703, 2.062] |

Rank correlation of distance with gain (120 points): **0.893** [0.843, 0.923].

### weekly rain, fitted size, 2024 fit (descriptive)

| band | points | median km | HE(B) Kalshi-style | HE(C) NASA grid | gain HE(C) - HE(B) | C wins | cost B | cost C | bad-period A | bad-period B | bad-period C | A - C | B - C |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0-50 | 30 | 26 | 0.741 [0.690, 0.809] | 0.719 [0.671, 0.791] | **-0.019 [-0.051, 0.033]** | 47 % | 0.141 [0.088, 0.217] | 0.089 [0.044, 0.167] | 1.911 [1.577, 2.141] | 1.233 [1.093, 1.432] | 1.262 [1.092, 1.317] | 0.699 [0.449, 0.845] | 0.080 [0.023, 0.168] |
| 50-150 | 30 | 117 | 0.317 [0.229, 0.413] | 0.683 [0.636, 0.738] | **0.326 [0.223, 0.371]** | 83 % | 0.106 [0.069, 0.154] | 0.078 [0.031, 0.153] | 2.047 [1.821, 2.233] | 1.863 [1.632, 1.948] | 1.473 [1.302, 1.523] | 0.685 [0.460, 0.761] | 0.343 [0.261, 0.435] |
| 150-300 | 30 | 242 | 0.223 [0.131, 0.289] | 0.728 [0.664, 0.769] | **0.468 [0.418, 0.521]** | 100 % | 0.141 [0.073, 0.197] | 0.095 [0.012, 0.146] | 2.240 [1.987, 2.476] | 2.104 [1.884, 2.230] | 1.470 [1.270, 1.606] | 0.799 [0.550, 0.886] | 0.585 [0.468, 0.666] |
| over 300 | 30 | 418 | 0.060 [0.025, 0.170] | 0.719 [0.670, 0.771] | **0.592 [0.526, 0.655]** | 100 % | 0.065 [0.030, 0.104] | 0.060 [0.014, 0.116] | 2.348 [1.923, 2.440] | 2.145 [1.848, 2.300] | 1.426 [1.243, 1.478] | 0.760 [0.528, 0.845] | 0.683 [0.511, 0.782] |

Rank correlation of distance with gain (120 points): **0.743** [0.613, 0.829].


Per-point values (distance, band, premiums, markup, fitted sizes, HE, cost and bad-period loss for both sizes)
are in `far.json` under `hazards.<hazard>.points`, so any pooled number can be re-checked. No point was dropped
(all 120 had test units and variance in both hazards).

## 2. Kalshi stations used and where the list came from

24 daily-high settlement stations:

- 23 from `prior/hl-mm-ins/reports/ins1/open-weather-markets-2026-09-29.json` (Kalshi's open weather markets on
  2026-09-29, keyless API dump kept in this repo): every market whose rule reads "If the maximum temperature
  recorded at … (CLIxxx)". ATL, AUS, BOS, DCA, DEN, DFW, EWR, HOU (Hobby), LAS, LAX, MDW, MIA, MSY, NYC (Central
  Park), OKC, PHL, PHX, SAN, SAT, SDF, SEA, SFO, TTN.
- MSP (Minneapolis): `data/manifests/kalshi-series.csv` lists the daily-high series `KXHIGHTMIN` (no market was
  open on 2026-09-29), and `.planning/research/CME-KALSHI-WEATHER-FACTS.md` (line 38-39) names its station CLIMSP
  with Kalshi daily high ladders. The script asserts both lines are present.
- Left out: `KXDVHIGH` (Death Valley) and `KXHIGHUS`, because no file in the repo names a settlement station for
  them. `data/cache/kalshi/markets.parquet` holds only five of these (NYC, MDW, MIA, EWR, TTN) because eval-01
  pulled only the series it scoped in; it is a subset, not Kalshi's list, so it was not used.

## 3. Points

Candidates: every station in IEM's `{state}_ASOS` network lists for the 48 contiguous states and DC (2,656 after
removing the 24 Kalshi stations). In each band, candidates in sha256 order of the station id; the first 30 with
both a daily high and a daily rain value on at least 90 % of days in 2024 and in 2025-01-01..2026-08-31 were taken.
The chosen list and its sha256 were written to `far.json` (2026-11-13T04:56:46Z) before any payout was computed.

| band | candidates | examined (one IEM pull each) | failed presence | chosen |
|---|---|---|---|---|
| 0-50 km | 174 | 56 | 26 | 30 |
| 50-150 km | 502 | 82 | 52 | 30 |
| 150-300 km | 869 | 101 | 71 | 30 |
| over 300 km | 1,111 | 93 | 63 | 30 |

No band had fewer than 30. Chosen list sha256: `3ed7c740a29700c253181ce5dd93dcdf4216c06b686a61f35c54a05e1d00722e`.
The 60 far points spread over 30 states; their nearest Kalshi station was most often OKC (9), MSP, SEA, DEN (6
each). 120 points fall in 112 distinct NASA cells.

## 4. Checks run before any result was read

- **Day alignment** (first 5 chosen points in sha256 order, NASA daily high against the station's daily high,
  2024): correlation highest at shift 0 for all 5. LBB −1: 0.864, **0: 0.987**, +1: 0.868; AKQ 0.897 / **0.982** /
  0.904; FYV 0.911 / **0.983** / 0.919; FIG 0.921 / **0.981** / 0.930; SMF 0.944 / **0.980** / 0.936. Pass.
- **Units**: 360 series (buyer, Kalshi station and NASA cell for each of 120 points); every 2024 mean daily high
  inside −20..120 F and every 2024 mean weekly rain inside 0..20 in. Pass.
- **Nothing from the test window enters a premium or a fitted size**: asserted in `train_mean` (reused from
  `eval03_vault_return.py`) and in `fit_size` (no overlap of masks; the last train unit ends before the first
  test day). Pass.
- **Chosen list before payouts**: written to `far.json` first; a re-run stops if the re-derived list's sha256
  differs from the one already written.
- The points stage (selection, pulls, checks, no payout) ran first and printed the checks; the full run re-ran
  them from the cache with the same results before computing any payout.

## 5. NOAA nClimGrid: not run

nClimGrid-Daily comes only as monthly CONUS grid files. eval-03 pulled 33 of them (data/cache/eval03/
pull_manifest.csv), 58.6 MB each on average. This test needs 2023-12..2026-08 (33 months), and only 2026-07 and
2026-08 are already on disk, so the pull would be about 31 × 58.6 MB ≈ 1,815 MB. That is over the 200 MB limit, so
the NOAA table is left out, as the addendum says. No HEAD requests were needed; the existing manifest gave the
sizes.

## Limits (from the addendum, repeated)

- The "loss" is a weather payout at the buyer's nearest gauge, not a business's dollars. An earlier test of real
  sales stand-ins (bikeshare in New York and Chicago, eval-06) found a learned hedge removed 0.07 and 0.05 of
  revenue swings against a 0.20 bar. Nothing here changes that.
- The buyers are airports too (ASOS stations), just not Kalshi's. A farm or a ski hill may sit farther from any
  gauge than these do.
- US only; one train year and 20 test months; 30 points a band.
- The Kalshi-style contract is the station's weather run through our payout rule at Kalshi's measured load, not
  Kalshi's own traded prices at those places (Kalshi has no market there; that is the point).

Added by the worker (not in the addendum; none changes a pass mark):

- NASA POWER values were pulled on 2026-11-13, so they are POWER's current version of each day, not what POWER had
  published by each settlement date. A live contract settles on an earlier version.
- `PRECTOTCORR` is MERRA-2 rain corrected with gauge data. If the buyer's own gauge feeds that correction, the
  grid's rain HE here is higher than a buyer with no gauge in the product would see. Not measured.
- The Kalshi station list is the one on 2026-09-29. Some of those markets (EWR, TTN since 2026-08) did not exist
  during the test window; the question is where Kalshi lists today, so the current list is used.
- Truth and the Kalshi-style leg both come from IEM's daily summary, not the NWS climate report Kalshi settles on.

## Build choices (none can move a verdict unless stated)

1. **Kalshi list**: 24 stations as in section 2. This is the one choice that could move numbers: the five-station
   subset in `markets.parquet` would put every point much farther from "Kalshi". The addendum asks for the nearest
   Kalshi daily-high market from Kalshi data in the repo, and the open-markets file is that list, so it was used.
2. The station id hashed is IEM's id string (for example `LBB`, no K prefix), UTF-8.
3. Presence rule: a day counts only when both the daily high and the daily rain are present (`None`/`M` = missing),
   ≥ 90 % in each window separately.
4. Candidate list: IEM `{ST}_ASOS` network GeoJSON for 48 states + DC, kept where the station's state is one of
   those and country is US, de-duplicated by id. Closed stations stay in; the presence rule removes them.
5. Bands: [0, 50), [50, 150), [150, 300], over 300 km. Distance is great-circle (haversine, R = 6,371.0088 km).
6. NASA POWER: the cell as `apps/venue/src/cells.js` (0.5° × 0.625°, nearest centre, half-up rounding), asked
   at the centre on the daily point endpoint with `community=RE`, `format=CSV`, local solar days, as
   `apps/venue/src/live/power.js`. Only `T2M_MAX` and `PRECTOTCORR` were asked for (the venue asks nine; these two
   are the same values). Rounded to 1 dp as the venue does, then C to F and mm to inches.
7. IEM daily route (`daily.py`), one station per request, 2023-12-25..2026-08-31, only `max_temp_f` and
   `precip_in`. The Kalshi stations came from the same route, as the brief says.
8. Heat: each series has its own trailing strike (addendum). Weekly rain: eval-03's `H_rain` (Mon-Sun weeks, all 7
   days needed, rounded to 0.01 in, cap 3.00 in); it reads no settlement station, so nothing had to change.
9. Test units are the days or weeks where E, X_B and X_C are all present, so B and C are compared on identical
   units.
10. Kalshi load 1.246 for both hazards, as the addendum writes it (addendum 2 used 0.181 for rain). The premium
    does not enter HE, so this cannot move a verdict; it moves the cost and bad-period columns of B.
11. Fitted size: the premium is the size times the unit premium (the vault markup formula gives the same markup at
    any size).
12. Rank correlation: Spearman (average ranks for ties) over the 120 points' point gains; interval from 2,000
    resamples of points with replacement, `numpy.random.default_rng(20260930)`.
13. Day-alignment points: the first 5 chosen points in sha256 order.
14. Network: generic client name `weather-research-script`, one request at a time, at least 1.5 s between IEM
    requests and 2 s between POWER requests, retries with backoff, every answer cached.

## Run record

- Total download: **14.8 MB** in 517 cached files (405 IEM: 49 network lists + 356 station pulls; 112 NASA
  POWER cells), plus three hand probes (about 0.09 MB, one IEM station, one IEM network list, one POWER cell)
  made before the script was written to confirm the request formats. Hosts used: mesonet.agron.iastate.edu and
  power.larc.nasa.gov only.
- `scripts/eval03_far.py --stage points` ran once (selection, pulls, checks; no payout computed).
- **The full script ran on real data once** (`python3 .planning/pricing/rsswatch.py 800 .venv/bin/python
  scripts/eval03_far.py`, peak memory 158 MB). It fetched nothing new. The tables above were printed from
  `far.json` by `scripts/eval03_far.py --report`.
