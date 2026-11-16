# Snow-pair hedge check: rules (pre-registered)

Written at: 2026-11-13T03:47:22Z

Frozen before any snow value was read.

Question: if a ski resort (gains from snow) and a delivery company (loses from snow) wanted weather cover, would they want the same contract? Test on past weather how well a snow contract on one place hedges the snow of the other.

## Pairs (resort point / city point), all eight used, no others
1. Vail 39.64,-106.37 / Denver 39.74,-104.99
2. Park City 40.65,-111.50 / Salt Lake City 40.76,-111.89
3. Killington 43.63,-72.80 / Boston 42.36,-71.06
4. Whistler 50.12,-122.95 / Vancouver 49.28,-123.12
5. Chamonix 45.92,6.87 / Lyon 45.76,4.84
6. Niseko 42.80,140.69 / Sapporo 43.06,141.35
7. Mammoth Lakes 37.65,-118.97 / Reno 39.53,-119.81
8. Stowe 44.47,-72.69 / New York 40.71,-74.01

Each point is mapped to its grid cell with `cellOf` in `apps/venue/src/cells.js` (0.5 deg lat x 0.625 deg lon; the cell centre is what is requested). The 16 cells (resort / city), fixed before any value was read:
1. c:39.5,-106.25 / c:39.5,-105
2. c:40.5,-111.25 / c:41,-111.875
3. c:43.5,-72.5 / c:42.5,-71.25
4. c:50,-123.125 / c:49.5,-123.125
5. c:46,6.875 / c:46,5
6. c:43,140.625 / c:43,141.25
7. c:37.5,-118.75 / c:39.5,-120
8. c:44.5,-72.5 / c:40.5,-73.75

## Data
NASA POWER daily record per cell, the `snow` column exactly as the venue reads it (`dailyTableFromCsv` in `apps/venue/src/live/power.js`: PRECSNO, 1 mm of water counted as 1 cm, one decimal). Fetched with the venue's `PowerSource` class, own cache folder `reports/eval-snow-pairs/cache/`, default 2000 ms gap, one request at a time, only power.larc.nasa.gov, client name as the file sets it. 16 cells at most. No other host, no other download. If a cell cannot be had, its pair is dropped, counted and said so.

## Winters
Winter Y/Y+1 = 1 December Y to 31 March Y+1 (inclusive). Winters 1981/82 to 2024/25 (44). A winter with more than 10% of its days missing (NaN) at either cell of a pair is dropped for that pair and counted. In a kept winter the seasonal total is the sum of the non-missing days (no scaling).
Train winters: 1981/82 to 2002/03. Test winters: 2003/04 to 2024/25. A dropped winter leaves its set.

## Weeks
Monday to Sunday weeks lying fully inside 1 Dec to 31 Mar of a kept winter. A week with any missing day at either cell is dropped for that pair. Weekly total = sum of the 7 days.

## Measures (per pair)
- A. Pearson and Spearman (average ranks for ties) correlation of resort-cell vs city-cell seasonal totals, all kept winters.
- B. Pearson correlation of resort-cell vs city-cell weekly totals, all kept weeks.
- C. Resort hedged with a city contract. E = max(m_R - R_w, 0), X = max(m_C - C_w, 0), where R_w, C_w are the winter totals and m_R, m_C the medians of the TRAIN winter totals. b = sum(E*X)/sum(X*X) over train winters (no intercept; b = 0 if sum X*X = 0). HE = 1 - Var(E - bX)/Var(E) on test winters, Var = population variance (divide by n). Upper bound: same with X taken from the resort's own cell (X = max(m_R - R_w, 0), own median, own b).
- D. City hedged with a resort contract, weekly. E = max(C_week - q_C, 0), X = max(R_week - q_R, 0), where q is the 80th percentile (linear interpolation, type 7) of train-winter weekly totals at that cell. b = sum(E*X)/sum(X*X) over train weeks. HE as in C over test-winter weeks. Upper bound: X from the city's own cell (X = E, so HE is 1 by construction unless Var(E) = 0; reported as a check only).
- If Var(E) on the test set is 0, HE is undefined (null): it is not counted as >= 0.5 and is left out of medians.
- Bootstrap 90% interval for each HE: resample test winters with replacement (for D, a winter brings all its test weeks), 2,000 draws, PRNG mulberry32 seeded 20261113, b and medians/percentiles stay the train values (not refit). Draws where Var(E) = 0 are skipped and counted. Interval = 5th and 95th percentile of the draws (type 7). With about 22 test winters these intervals are wide and the seasonal numbers are weak; the report says so.

## Pooled
Median over the pairs (that have the number) of each number; count of pairs with HE(C) >= 0.5 and with HE(D) >= 0.5.

## Mark (fixed now)
"One contract can serve both sides" holds for this sample if the median HE in C and the median HE in D are both >= 0.5. Whatever comes out is reported.

## Not changed after seeing numbers
Any deviation will be listed in RESULTS.md under "Deviations", with the reason.
