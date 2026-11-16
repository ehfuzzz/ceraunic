# EVAL-03 addendum 3: away from Kalshi's airports, is a grid contract a better hedge than the nearest Kalshi-style contract?

**Frozen at: 2026-11-13T04:19:42Z** (UTC, from `date -u`). Frozen before any station outside eval-03's cache was pulled and
before any number of this test was computed or read. Measured on past weather (backtest). No real buyer, vault,
fill or trade. Research use.

Owner, 2026-11-12 (typed): "we use nasa and noaa grids to have better location granularity than kalshi whihc is
only major cities at airports." Addendum 2 tests places within 50 km of five Kalshi cities with PRISM and NOAA
grids. That leaves out the owner's point: places far from any Kalshi airport, and NASA's grid. This addendum
tests exactly that. Addendum 2 is unchanged and still runs.

New code: `scripts/eval03_far.py`. Output: `FAR.md`, `far.json` in this folder; pulled data under
`data/cache/eval03_far/` with a manifest. No existing file, rule or number is changed.

## What the seat already knew

Everything listed in addendum 2, and eval-03's outer ring: a station contract's hedge effectiveness for a point
50 to 110 km away had a median of 0.71 for heat, and rain fell off fast and unevenly inside 50 km. For heat inside 50 km the station contract's effectiveness was mostly 0.70 to 0.93 and fell only
weakly with distance. The seat has
seen no number for any point farther than 110 km, no number for NASA POWER against a station, and no result of
addendum 2.

## Sources (free; pulled with a generic client name and no personal details)

- **Buyer's own weather (truth):** Iowa Environmental Mesonet daily summaries of ASOS stations (the route eval-03
  already uses, `wi.eval03.sources.IEM_DAILY`): daily high (F) and daily rain (in).
- **Kalshi-style contract:** the settlement station of the nearest Kalshi daily-high market. The list of Kalshi
  settlement stations must come from Kalshi data or documents already in this repo, and the file is cited. If the
  repo holds no such list, stop and report.
- **NASA grid (main):** NASA POWER daily, the cell that holds the buyer's station (`T2M_MAX` to F,
  `PRECTOTCORR` to inches). This is the grid the testnet venue prices and settles on.
- **NOAA grid (second):** nClimGrid-Daily at the buyer's cell, through eval-03's existing puller, only if the
  whole pull stays under 200 MB of download. If it does not, the NOAA table is left out and the report says so.

## Points (fixed rule, applied before any payout is computed)

- Candidates: every ASOS station in the contiguous US in IEM's station lists that is not itself a Kalshi
  settlement station.
- Distance d = great-circle km to the nearest Kalshi settlement station. Bands: 0 to 50, 50 to 150, 150 to 300,
  over 300 km.
- In each band, order candidates by the sha256 of the station id and take the first 30 that have a daily high and
  a daily rain value on at least 90 % of days in both the train window (2024) and the test window
  (2025-01-01..2026-08-31). Presence only is looked at; no value is compared with anything at this step. The
  chosen list is written to `far.json` before any payout is computed. A band with fewer than 30 keeps what it has.

## Payouts and arms (per point; units, caps and windows as addendum 2)

- Heat, daily: H(T; K) = min(max(round(T) - K, 0), 6), K_t = floor(mean of the same series over t-7..t-1). **Every
  series uses its own trailing strike** (the buyer's station, the Kalshi station, the grid cell). This differs from
  eval-03, where one strike from the settlement station served every series; far from the station that strike
  would not describe the buyer's own weather. Stated as a difference, and the 0 to 50 km band is therefore not a
  re-run of eval-03.
- Weekly rain: eval-03's weekly rain payout function, applied to each series unchanged (cap 3.00 in); if any part
  of it reads the settlement station, each series uses its own values there too, and the report says what was done.
- **A, no hedge:** the buyer bears E = payout on its own station's weather.
- **B, nearest Kalshi-style contract:** X = payout on the nearest Kalshi settlement station. Premium =
  mean_train(X) x 1.246.
- **C, grid contract on the buyer's own cell:** X = payout on the NASA POWER cell. Premium from addendum 2's
  vault formula at T = 0.20, u = 0.50 (one price; addendum 2 covers the other targets). The NOAA cell the same way.
- One unit of each contract (no fitted hedge size). Second, descriptive row: each contract sized by the ratio
  cov(E, X) / var(X) fitted on 2024 only.

## Measures, per point then per band (median over points; intervals as addendum 2)

Hedge effectiveness of B and C; the gain HE(C) - HE(B); average cost; bad-period loss (worst 10 % of periods) for
A, B, C and the paired differences; share of points where C beats B. Across all points: the rank correlation
between distance and the gain, with a 95 % interval from resampling points (2,000 draws, seed 20260930).

## Pass marks (fixed now), per hazard

- **F1, the grid contract helps where Kalshi is far:** in the over-300 km band **and** the 150-to-300 km band, the
  median gain HE(C) - HE(B) is at least +0.10 with the interval's lower bound above 0, NASA grid, unit size.
- **F2, it is a usable hedge there at all:** in those two bands the median HE(C) is at least 0.50.
- **F3, the gain grows with distance:** the rank correlation between distance and gain is above 0 with its lower
  bound above 0.
- The 0-to-50 and 50-to-150 bands are reported with the same marks and do not enter the verdict. Reported
  whatever it shows, for heat and for weekly rain separately. Decided on unrounded values.

## Checks before any result is read

- Day alignment: for 5 points, the correlation of the grid's daily high with the station's daily high on the
  train window is highest at a shift of 0 days (not -1 or +1). If not, stop and report.
- Units: each series' train-window mean daily high lies between -20 F and 120 F and weekly rain between 0 and 20
  in. Nothing from the test window enters a premium or a fitted size (asserted).
- The chosen point list and its sha256 are written before payouts are computed.

## Expectations written before running (reasoning, not numbers)

- Heat: a Kalshi station hundreds of km away should track local heat poorly, and a 50 km grid cell should track it
  well, so F1 to F3 should hold for heat.
- Rain: NASA's grid rain is a model and satellite blend averaged over about 50 km, and rain is local. HE(C) for
  rain may be low everywhere, so F2 may fail for rain even if F1 holds.

## Limits stated in advance

- The "loss" is a weather payout at the buyer's nearest gauge, not a business's dollars. An earlier test of real
  sales stand-ins (bikeshare in New York and Chicago, eval-06) found a learned hedge removed 0.07 and 0.05 of revenue swings
  against a 0.20 bar. Nothing here changes that.
- The buyers are airports too (ASOS stations), just not Kalshi's. A farm or a ski hill may sit farther from any
  gauge than these do.
- US only; one train year and 20 test months; 30 points a band.
- The Kalshi-style contract is the station's weather run through our payout rule at Kalshi's measured load, not
  Kalshi's own traded prices at those places (Kalshi has no market there; that is the point).
