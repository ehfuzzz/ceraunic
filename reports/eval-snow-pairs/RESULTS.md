# Do a resort and a delivery company want the same snow contract?

All numbers below are measured, past weather, NASA POWER grid cells. Rules: `RULES.md` (sha256 in `RULES.sha256`, frozen before any snow value was read). Data and numbers: `results.json`; cells saved as CSV in `cache/csv/`.

## Answer first

Not in this sample, by the test we fixed in advance. Across the eight pairs the median hedge effectiveness (HE) is 0.40 when the resort buys a contract on the city's snow (measure C) and 0.29 when the delivery company buys a contract on the resort's snow, week by week (measure D). The bar was 0.5 for both, so "one contract can serve both sides" does not hold for this sample (measured, past weather, NASA POWER grid cells).

But it is not one story. It splits into two groups:
- Pairs close together and in the same weather: Park City / Salt Lake City, Niseko / Sapporo, Mammoth Lakes / Reno. Seasonal snow lines up (correlation 0.90 to 0.94) and the city contract hedges the resort well (HE 0.81 to 0.84). Whistler / Vancouver is in between.
- Pairs where the mountains and the city sit on different sides of a weather divide: Vail / Denver, Chamonix / Lyon, Stowe / New York. The snow barely lines up (seasonal correlation 0.14 to 0.20) and a contract on one place is no use for the other (HE below zero for the resort side; about zero or below for the city side).

Count of pairs with HE of at least 0.5: 3 of 8 in C (Park City, Niseko, Mammoth) and 4 of 8 in D (those three plus Whistler). Mammoth Lakes in D is borderline (0.504) and Whistler in D is close (0.52).

In the three close pairs where C is good, the weekly hedge (D) is weaker than the seasonal one (C) (0.66 vs 0.84, 0.60 vs 0.81, 0.50 vs 0.81). A plausible reason, not tested here: single heavy weeks line up less between two places than season totals do, so a delivery company's need is harder to match than a resort's.

## Table (measured, past weather, NASA POWER grid cells)

A = seasonal totals, all kept winters 1981/82 to 2024/25 (44 per pair). B = weekly totals inside winters, 724 weeks per pair. C and D = hedge effectiveness on test winters 2003/04 to 2024/25 (22 winters; D uses 362 weeks), with a bootstrap 90% interval (resample test winters, 2,000 draws, seed 20261113; b and thresholds stay at their train values). HE of 1 is a perfect hedge, 0 is no better than no hedge, below 0 is worse than none.

| Pair (resort / city) | A seasonal Pearson | A seasonal Spearman | B weekly Pearson | C HE: city contract for the resort (90% interval) | D HE: resort contract for the city, weekly (90% interval) |
|---|---|---|---|---|---|
| Vail / Denver | 0.20 | 0.08 | 0.37 | -0.17 (-0.51 to 0.08) | -0.12 (-0.25 to -0.02) |
| Park City / Salt Lake City | 0.90 | 0.91 | 0.88 | 0.84 (0.62 to 0.93) | 0.66 (0.56 to 0.75) |
| Killington / Boston | 0.64 | 0.66 | 0.67 | 0.42 (-0.00 to 0.74) | 0.09 (-0.15 to 0.28) |
| Whistler / Vancouver | 0.78 | 0.73 | 0.84 | 0.39 (-0.11 to 0.76) | 0.52 (0.33 to 0.65) |
| Chamonix / Lyon | 0.14 | 0.19 | 0.19 | -0.21 (-0.62 to 0.21) | 0.01 (-0.02 to 0.03) |
| Niseko / Sapporo | 0.94 | 0.94 | 0.91 | 0.81 (0.54 to 0.92) | 0.60 (0.44 to 0.69) |
| Mammoth Lakes / Reno | 0.91 | 0.88 | 0.82 | 0.81 (0.62 to 0.92) | 0.50 (0.37 to 0.58) |
| Stowe / New York | 0.16 | 0.17 | 0.12 | -0.17 (-0.50 to 0.13) | 0.01 (-0.04 to 0.05) |
| **Median of 8** | 0.71 | 0.70 | 0.75 | 0.40 | 0.29 |

Pooled (measured, past weather, NASA POWER grid cells): median A Pearson 0.71, A Spearman 0.70, B Pearson 0.75, HE (C) 0.40, HE (D) 0.29. Pairs with HE (C) at or above 0.5: 3 of 8. Pairs with HE (D) at or above 0.5: 4 of 8.

Upper bound with the same cell as its own contract: HE = 1.00 in every pair for both C and D. This is true by construction (the contract pays exactly the exposure), so it only confirms the code; it says nothing about the weather. The real ceiling is the cross-cell number above.

## How wide the doubt is

With 22 test winters, the seasonal HE numbers (C) are weak: the 90% intervals are wide (for example Killington / Boston 0.42 with an interval from 0.00 to 0.74; Whistler / Vancouver 0.39 from -0.11 to 0.76). The pairs far from 0.5 are clear (Vail, Chamonix and Stowe are well below it; Park City, Niseko and Mammoth Lakes are above it on the seasonal side). The pairs near the line (Killington, Whistler, and Mammoth and Whistler in D) could fall on either side with another 22 winters. The weekly (D) intervals are tighter because there are 362 weeks, but weeks from one winter are not independent, so the winter is the unit that was resampled. The "median of eight" verdict is also fragile: it sits on the 4th and 5th ranked pairs.

## Dropped winters and pairs

Winters dropped for more than 10% missing days: none (every cell had a full daily record for all 44 winters). Pairs dropped because POWER could not be reached: none. 16 cells fetched, 16 requests, 0 failures, 2 s gap, one at a time, power.larc.nasa.gov only (about 16 MB in total).

## Limits, in plain words

- A POWER cell is about 50 km wide and its snow is a model estimate in water-equivalent (1 mm of water counted as 1 cm, as the venue does). Mountain snow at a resort is blurred into the cell average, so the resort numbers are not what a lift sees. Vail's cell, for example, has an average winter of about 340 on this scale and Denver's cell about 110, and Chamonix's cell about 760 against Lyon's 36.
- Eight hand-picked pairs, picked before looking but not drawn at random. The median of eight says little about ski resorts in general.
- The cells are different distances apart (Whistler / Vancouver are neighbouring cells; Vail / Denver and Chamonix / Lyon are two to three longitude steps apart; Stowe / New York are eight latitude steps apart). Part of the pattern may be distance and part terrain, and this check does not separate them.
- This tests whether the weather lines up, not whether such companies would actually trade. It says nothing about their real exposure (visitor numbers, plowing costs), basis risk in the contract wording, price, or whether anyone would take the other side.
- A hedge effectiveness of 0.5 was chosen as the bar in advance; it is a judgment, not a law.

## Deviations from RULES.md

None. Two details were not spelled out in the rules and were settled in the script before running: when a bootstrap draw has zero variance in the exposure it is skipped (1 skipped draw for Park City C, 5 for Killington C, none elsewhere); and a failed fetch would have been retried once after 30 s (not needed).
