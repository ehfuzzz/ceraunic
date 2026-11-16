# EVAL-03 addendum 2: no hedge vs a station contract vs a vault-priced grid contract

Rules frozen first in `ADDENDUM-VAULT-RETURN.md` (frozen 2026-11-13T04:16:38Z, sha256 `180018e9…1a047f3d`,
checked by the script before it ran). Code: `scripts/eval03_vault_return.py`. Numbers: `vault_return.json`.
Every number below is **measured, backtest**: past weather only, test window 2025-01-01..2026-08-31, premiums
from 2024 only, pairs within 50 km of five Kalshi cities. No real buyer, vault, fill or trade.

## Answer (measured, backtest; u = 0.50, main source PRISM, main Kalshi load)

| hazard | target T | H1 better than no hedge | H2 better than station contract | H3 vault earns T | works for both sides |
|---|---|---|---|---|---|
| heat (daily) | 10 % | pass | **fail** | **fail** | **no** |
| heat (daily) | 20 % | pass | **fail** | **fail** | **no** |
| heat (daily) | 30 % | pass | **fail** | **fail** | **no** |
| weekly rain | 10 % | pass | pass | pass | **yes** |
| weekly rain | 20 % | pass | pass | pass | **yes** |
| weekly rain | 30 % | pass | pass | pass | **yes** |

What drove each one (all measured, backtest):

- **H1 passes everywhere.** The grid contract cuts the buyer's worst-10 % loss a lot: heat from 6.00 to about
  3.48 per unit-day (A − C +2.52 [2.24, 2.70]), rain from 2.32 to about 1.37 in per unit-week (A − C +0.97
  [0.58, 1.20]), at T = 10 %.
- **H2 fails for heat on the size mark only.** The grid contract beats the station contract on hedge
  effectiveness by +0.088 [0.066, 0.120]. That is under the +0.10 mark, though above zero. It wins on bad-period
  loss by +1.08 [0.77, 1.27], helped by being cheaper than a Kalshi-loaded station contract. For rain both parts
  pass: +0.176 [0.041, 0.297] on HE and +0.39 [0.15, 0.61] on bad-period loss (T = 10 %).
- **H3 fails for heat and passes for rain, and in both cases the weather drove it, not the markup.** The markups
  the targets need are small (heat 0.9 % to 10.4 % at u = 0.50). In heat the grid cells paid out more in
  2025-26 than in 2024 (median 0.14 per unit-day more), so the vault, priced on 2024, lost money: realised
  −29.5 % [−100.8 %, +36.9 %] a year at T = 10 %, against 10 % priced for. In rain 2025-26 paid out less than 2024,
  so the vault earned far more than it priced for: +49.0 % [3.3 %, 93.7 %] at T = 10 %.
- **Works for both sides:** rain yes at all three targets, heat no at all three.

The verdict is the same at T = 10, 20 and 30 %. Changing T moves the price by a few percent, and that is too
small to change any pass or fail. With nClimGrid instead of PRISM (second source, does not change the verdict),
rain fails H2 (HE gain +0.044 [−0.041, 0.204]) and heat fails the same way as with PRISM.

## 1. Markup each target needs (measured, backtest; PRISM)

m = k (cap − a) / (a (1 + k)), k = T × L / (365 × u). a = the pair's 2024 average payout of the grid contract.
cap 6 per day (heat), 3.00 in per week (rain). L = 14 days (heat), 21 days (rain). Median, min and max over pairs.
No pair had a = 0, so every pair got a price (37 heat, 26 rain).

| hazard | T | u = 0.25 median [min, max] | **u = 0.50 median [min, max]** | u = 1.00 median [min, max] |
|---|---|---|---|---|
| heat | 10 % | 3.1 % [1.8, 7.0] | **1.6 % [0.9, 3.5]** | 0.8 % [0.4, 1.8] |
| heat | 20 % | 6.1 % [3.5, 13.8] | **3.1 % [1.8, 7.0]** | 1.6 % [0.9, 3.5] |
| heat | 30 % | 9.0 % [5.1, 20.4] | **4.6 % [2.6, 10.4]** | 2.3 % [1.3, 5.3] |
| weekly rain | 10 % | 5.3 % [3.7, 8.0] | **2.7 % [1.9, 4.1]** | 1.3 % [0.9, 2.0] |
| weekly rain | 20 % | 10.4 % [7.2, 15.7] | **5.3 % [3.7, 8.0]** | 2.7 % [1.9, 4.1] |
| weekly rain | 30 % | 15.2 % [10.6, 23.0] | **7.9 % [5.5, 11.9]** | 4.0 % [2.8, 6.1] |

Fixed-markup rows shown beside them (no pass mark): m = 0 %, 10 %, 25 %, 50 % for every pair. Median grid premium
per period: heat 1.967 / 2.164 / 2.459 / 2.951; rain 0.894 / 0.983 / 1.117 / 1.341. At the target markups the
median heat premium is 1.998 to 2.058 and the rain premium 0.918 to 0.964 (u = 0.50).

As expected before the run, the markups are small, because the collateral turns over about 26 times a year
(heat) or 17 times (rain).

## 2. Arms A, B, C side by side (measured, backtest; PRISM)

A = no hedge. B = station contract, premium = 2024 average payout × (1 + Kalshi load). C = grid contract on the
buyer's own PRISM cell. Intervals are eval-03's 95 % joint block bootstrap (14-day blocks heat, 2-week blocks
rain, 2,000 draws, seed 20260930, one resampled calendar for every pair). Pooled = median over pairs.
Cost = premium minus payout, per period (positive = the buyer pays more than it gets back). Bad-period loss =
mean of the buyer's worst 10 % of test periods of E − X + premium.

### Hedge effectiveness (no premium in it; the same at every T, u and markup)

| hazard | HE(B) station | HE(C) grid | HE(C) − HE(B) | pairs where C is better |
|---|---|---|---|---|
| heat | 0.807 [0.784, 0.844] | 0.901 [0.884, 0.924] | +0.088 [0.066, 0.120] | 36 of 37 (97 %) |
| weekly rain | 0.491 [0.380, 0.658] | 0.736 [0.594, 0.859] | +0.176 [0.041, 0.297] | 21 of 26 (81 %) |

### Heat (daily), 37 pairs

| arm | premium (median) | cost per day | cost / mean exposure | bad-period loss | A − arm | B − C | share of pairs C better than B |
|---|---|---|---|---|---|---|---|
| A no hedge | 0 | 0 | 0 | 6.000 [6.000, 6.000] | | | |
| B station, load 24.6 % | 2.860 | +0.526 [0.308, 0.776] | 24.9 % [12.9, 38.9] | 4.567 [4.280, 4.863] | +1.433 [1.130, 1.700] | | |
| B station, load 29.7 % (fees) | 2.977 | +0.639 [0.418, 0.892] | 29.7 % [17.5, 44.5] | 4.684 [4.391, 4.979] | +1.316 [1.016, 1.596] | | |
| C, T = 10 % | 1.998 | −0.117 [−0.350, 0.078] | −6.5 % [−14.5, 3.9] | 3.478 [3.272, 3.752] | +2.522 [2.242, 2.702] | +1.076 [0.770, 1.270] | 100 % |
| C, T = 20 % | 2.028 | −0.090 [−0.318, 0.111] | −3.7 % [−13.2, 5.8] | 3.504 [3.303, 3.782] | +2.496 [2.210, 2.672] | +1.043 [0.737, 1.242] | 100 % |
| C, T = 30 % | 2.058 | −0.063 [−0.287, 0.140] | −2.6 % [−12.0, 7.1] | 3.529 [3.335, 3.809] | +2.471 [2.178, 2.642] | +1.010 [0.708, 1.213] | 100 % |
| C, m = 0 % | 1.967 | −0.144 [−0.382, 0.045] | −8.2 % [−15.8, 2.5] | 3.452 [3.241, 3.720] | +2.548 [2.271, 2.735] | +1.109 [0.802, 1.301] | 100 % |
| C, m = 10 % | 2.164 | +0.006 [−0.189, 0.225] | +0.3 % [−7.9, 11.7] | 3.714 [3.445, 3.921] | +2.286 [2.069, 2.532] | +0.884 [0.592, 1.098] | 100 % |
| C, m = 25 % | 2.459 | +0.312 [0.092, 0.512] | +13.3 % [4.1, 26.3] | 4.029 [3.747, 4.233] | +1.971 [1.765, 2.241] | +0.505 [0.281, 0.765] | 81 % |
| C, m = 50 % | 2.951 | +0.771 [0.571, 0.996] | +33.3 % [24.1, 50.6] | 4.467 [4.233, 4.717] | +1.533 [1.277, 1.759] | +0.055 [−0.216, 0.243] | 51 % |

T rows are at u = 0.50. B − C uses the main load (24.6 %); with the 29.7 % load it is +1.156 [0.872, 1.381] at
T = 10 %. C is better than A at every pair in every T row. Heat A's bad-period loss is exactly 6.00 because on the
worst 10 % of days every pair's exposure sits at the cap.

### Weekly rain, 26 pairs

| arm | premium (median) | cost per week (in) | cost / mean exposure | bad-period loss | A − arm | B − C | share of pairs C better than B |
|---|---|---|---|---|---|---|---|
| A no hedge | 0 | 0 | 0 | 2.319 [1.952, 2.625] | | | |
| B station, load 18.1 % (main) | 0.970 | +0.185 [0.058, 0.323] | 27.3 % [7.6, 55.3] | 1.632 [1.483, 1.813] | +0.615 [0.282, 0.896] | | |
| B station, load 24.6 % | 1.024 | +0.236 [0.110, 0.379] | 34.6 % [14.4, 64.4] | 1.688 [1.535, 1.863] | +0.560 [0.229, 0.846] | | |
| B station, load 20.3 % (fees) | 0.988 | +0.202 [0.076, 0.341] | 29.8 % [10.0, 58.3] | 1.651 [1.502, 1.831] | +0.597 [0.264, 0.879] | | |
| C, T = 10 % | 0.918 | +0.129 [0.003, 0.244] | 18.3 % [0.3, 41.5] | 1.368 [1.175, 1.507] | +0.967 [0.575, 1.199] | +0.387 [0.146, 0.609] | 88 % |
| C, T = 20 % | 0.941 | +0.151 [0.026, 0.267] | 21.5 % [3.3, 45.4] | 1.391 [1.198, 1.530] | +0.944 [0.552, 1.176] | +0.364 [0.123, 0.586] | 85 % |
| C, T = 30 % | 0.964 | +0.173 [0.049, 0.290] | 24.6 % [6.4, 49.4] | 1.414 [1.220, 1.552] | +0.922 [0.529, 1.153] | +0.341 [0.099, 0.563] | 85 % |
| C, m = 0 % | 0.894 | +0.105 [−0.021, 0.220] | 14.9 % [−2.6, 37.5] | 1.343 [1.150, 1.483] | +0.991 [0.599, 1.222] | +0.411 [0.170, 0.634] | 88 % |
| C, m = 10 % | 0.983 | +0.197 [0.070, 0.311] | 27.7 % [8.7, 53.1] | 1.431 [1.242, 1.575] | +0.897 [0.509, 1.132] | +0.320 [0.078, 0.551] | 85 % |
| C, m = 25 % | 1.117 | +0.333 [0.204, 0.445] | 46.7 % [25.8, 76.4] | 1.562 [1.378, 1.713] | +0.756 [0.369, 0.995] | +0.184 [−0.052, 0.431] | 73 % |
| C, m = 50 % | 1.341 | +0.548 [0.427, 0.673] | 79.2 % [53.9, 115.0] | 1.781 [1.603, 1.943] | +0.522 [0.139, 0.762] | −0.042 [−0.278, 0.214] | 46 % |

T rows are at u = 0.50. B − C uses the main rain load (18.1 %). It stays positive with its lower bound above 0 at
every T under the 24.6 % and 20.3 % loads too (at T = 10 %: +0.436 [0.199, 0.659] and +0.403 [0.164, 0.627]), so
the choice of load does not move the rain verdict. C is better than A at every pair in every T row.

## 3. Vault book (measured, backtest; PRISM)

The vault writes one unit at every pair, every period. Priced-for = the return the 2024 average implies
(it equals T by construction for the T rows). Realised = u × mean per-period book profit × periods per year ÷
posted collateral. Worst quarter = the worst calendar quarter's book profit as a share of posted collateral
(not multiplied by u; point value, no interval). 2026Q3 is a part quarter (July-August).

| hazard | row | u | priced for | realised [95 % interval] | worst quarter |
|---|---|---|---|---|---|
| heat | T = 10 % | 0.25 / **0.50** / 1.00 | 10 % | −9.9 % [−45.8, 23.6] / **−29.5 % [−100.8, 36.9]** / −68.8 % [−210.8, 63.7] | 2026Q1: −78.6 / **−82.8** / −84.9 % |
| heat | T = 20 % | 0.25 / **0.50** / 1.00 | 20 % | −0.2 % [−36.7, 33.8] / **−19.8 % [−91.7, 47.1]** / −59.1 % [−201.7, 73.9] | 2026Q1: −70.2 / **−78.6** / −82.8 % |
| heat | T = 30 % | 0.25 / **0.50** / 1.00 | 30 % | +9.5 % [−27.5, 44.0] / **−10.1 % [−82.5, 57.3]** / −49.4 % [−192.5, 84.1] | 2026Q1: −61.8 / **−74.4** / −80.7 % |
| heat | m = 0 % | 0.50 | 0 % | −39.2 % [−110.0, 26.7] | 2026Q1: −87.0 % |
| heat | m = 10 % | 0.50 | 67.5 % | +26.3 % [−48.2, 95.6] | 2026Q1: −58.6 % |
| heat | m = 25 % | 0.50 | 183.1 % | +138.3 % [57.6, 213.5] | 2026Q1: −10.0 % |
| heat | m = 50 % | 0.50 | 425.9 % | +373.8 % [280.0, 461.4] | 2026Q1: +92.1 % |
| rain | T = 10 % | 0.25 / **0.50** / 1.00 | 10 % | +29.7 % [6.6, 52.3] / **+49.0 % [3.3, 93.7]** / +87.6 % [−3.2, 176.4] | 2026Q3: −64.0 / **−66.4** / −67.5 % |
| rain | T = 20 % | 0.25 / **0.50** / 1.00 | 20 % | +40.2 % [16.6, 63.3] / **+59.5 % [13.3, 104.6]** / +98.0 % [6.7, 187.3] | 2026Q3: −59.3 / **−64.0** / −66.4 % |
| rain | T = 30 % | 0.25 / **0.50** / 1.00 | 30 % | +50.6 % [26.5, 74.2] / **+69.9 % [23.2, 115.6]** / +108.5 % [16.6, 198.3] | 2026Q3: −54.6 / **−61.6** / −65.2 % |
| rain | m = 0 % | 0.50 | 0 % | +38.6 % [−6.6, 82.7] | 2026Q3: −68.7 % |
| rain | m = 10 % | 0.50 | 39.0 % | +79.3 % [32.1, 125.4] | 2026Q3: −59.6 % |
| rain | m = 25 % | 0.50 | 104.5 % | +147.7 % [97.2, 197.2] | 2026Q3: −44.3 % |
| rain | m = 50 % | 0.50 | 237.6 % | +286.7 % [229.3, 343.0] | 2026Q3: −13.3 % |

The worst quarter differs across the u columns only because the premium (and so the collateral) changes with
the markup. All u values for the fixed-markup rows are in `vault_return.json`.

Plain reading:
- The markup is not what decides the vault's return. At m = 0 % (no markup at all) the heat vault loses 39 % a
  year and the rain vault makes 39 %. That gap is how far 2025-26 sat from 2024, not pricing.
- The heat book's quarters at T = 10 %, u = 0.50 swing from −83 % (2026Q1) to +85 % (2025Q4) of posted
  collateral. With 20 months of data the yearly interval spans more than 100 points. This is what the addendum
  expected: the vault's real risk is its estimate of the average payout.
- At target markups a single bad quarter can cost the vault most of the collateral it posted for one lock period.

## 4. Second source: nClimGrid instead of PRISM (measured, backtest; does not change the verdict)

Same pairs (37 heat, 26 rain, all priced), same units rule, grid payout H(N[c(b)]).

| hazard | T (u = 0.50) | H1 | H2 | H3 | both sides |
|---|---|---|---|---|---|
| heat | 10 / 20 / 30 % | pass | fail | fail | no |
| weekly rain | 10 / 20 / 30 % | pass | **fail** | pass | no |

| hazard | HE(B) | HE(C) | HE(C) − HE(B) | pairs C better |
|---|---|---|---|---|
| heat | 0.807 [0.784, 0.844] | 0.857 [0.835, 0.880] | +0.038 [0.010, 0.064] | 68 % |
| weekly rain | 0.491 [0.380, 0.658] | 0.618 [0.380, 0.777] | +0.044 [−0.041, 0.204] | 62 % |

Markup needed at u = 0.50, median [min, max]: heat 1.4 % [0.8, 2.7] / 2.8 % [1.5, 5.3] / 4.2 % [2.2, 7.9];
rain 2.8 % [2.3, 3.9] / 5.6 % [4.5, 7.6] / 8.2 % [6.7, 11.3] for T = 10 / 20 / 30 %.

| hazard | arm (u = 0.50) | cost per period | cost / mean exposure | bad-period loss | A − C | B − C (main load) | C better than B |
|---|---|---|---|---|---|---|---|
| heat | A | 0 | 0 | 6.000 [6.000, 6.000] | | | |
| heat | B, load 24.6 % | +0.517 [0.306, 0.769] | 24.5 % [12.7, 38.4] | 4.584 [4.282, 4.864] | | | |
| heat | C, T = 10 % | −0.057 [−0.298, 0.166] | −2.0 % [−12.3, 8.1] | 3.974 [3.752, 4.147] | +2.026 [1.842, 2.243] | +0.645 [0.428, 0.880] | 89 % |
| heat | C, T = 20 % | −0.028 [−0.270, 0.196] | −1.1 % [−11.1, 9.7] | 4.005 [3.781, 4.175] | +1.995 [1.813, 2.215] | +0.614 [0.398, 0.851] | 89 % |
| heat | C, T = 30 % | +0.001 [−0.239, 0.225] | 0.0 % [−9.7, 11.1] | 4.036 [3.807, 4.203] | +1.964 [1.785, 2.187] | +0.584 [0.370, 0.822] | 86 % |
| rain | A | 0 | 0 | 2.319 [1.952, 2.625] | | | |
| rain | B, load 18.1 % | +0.185 [0.058, 0.323] | 27.3 % [7.6, 55.3] | 1.632 [1.483, 1.813] | | | |
| rain | C, T = 10 % | +0.112 [−0.020, 0.233] | 16.1 % [−2.4, 39.6] | 1.486 [1.356, 1.693] | +0.698 [0.404, 0.985] | +0.187 [0.043, 0.338] | 73 % |
| rain | C, T = 20 % | +0.136 [0.004, 0.256] | 19.3 % [0.5, 43.5] | 1.510 [1.381, 1.717] | +0.675 [0.381, 0.961] | +0.164 [0.019, 0.315] | 73 % |
| rain | C, T = 30 % | +0.159 [0.027, 0.280] | 22.4 % [3.5, 47.7] | 1.534 [1.404, 1.740] | +0.653 [0.358, 0.938] | +0.141 [−0.004, 0.291] | 73 % |

Vault book, nClimGrid, u = 0.50: heat realised −16.2 % [−98.9, 60.9] / −6.4 % [−89.7, 71.3] / +3.4 % [−80.5, 81.7]
against 10 / 20 / 30 % priced for (worst quarter 2026Q1, −103 % / −99 % / −95 %); rain +45.1 % [−1.8, 88.9] /
+55.5 % [8.0, 99.8] / +65.9 % [17.9, 110.7] (worst quarter 2026Q3, −70 % / −68 % / −65 %). The fixed-markup rows
for nClimGrid are in `vault_return.json`.

## 5. Distance from the station (descriptive, no pass mark)

Pooled median HE(C) − HE(B) for pairs nearer than and farther than the median distance (measured, backtest).
Distance = `dist_km` from `wi.eval03.run.run_variable` (settlement station to the buyer's point).

| hazard | source | median distance | nearer half: n, HE(C) − HE(B) | farther half: n, HE(C) − HE(B) |
|---|---|---|---|---|
| heat | PRISM | 33.9 km | 18, +0.107 [0.065, 0.137] | 19, +0.081 [0.061, 0.113] |
| heat | nClimGrid | 33.9 km | 18, +0.065 [0.026, 0.088] | 19, +0.001 [−0.015, 0.049] |
| weekly rain | PRISM | 25.7 km | 13, +0.086 [−0.060, 0.237] | 13, +0.195 [0.111, 0.418] |
| weekly rain | nClimGrid | 25.7 km | 13, −0.035 [−0.205, 0.110] | 13, +0.189 [0.082, 0.334] |

For rain the grid contract gains more on the farther half, as one would expect. For heat it does not.
Thirteen to nineteen pairs per half; read this as a pattern, not a result.

## 6. Kalshi load used

- Heat: 0.246 (main) and 0.297 (with fees), from the addendum (eval-01).
- Weekly rain: `reports/EVALUATION.md` holds a measured load for Kalshi rain contracts, so per the addendum that
  is the main row. It is on **line 511**:
  `| Daily rain binary, 24 h (per $1 payout) |  | 18.1 % |  |  | 20.3 % |` (source cited there:
  `reports/eval-01/results.json` `rain_daily.horizons.24.cost_per_dollar_payout_ex_fee` = 1.1815 and
  `cost_per_dollar_payout` = 1.2032). Main row 0.181, matching heat's main row, which is the load before fees.
  0.246 is the second row, as the addendum says. 0.203 (with fees) is shown as an extra row. The rain verdict is
  the same under all three.
- Caveat: that load was measured on Kalshi's **daily any-rain binary**. The B contract here pays weekly inches.
  No Kalshi weekly-inches contract exists to measure.

## 7. Checks run before any result was read

1. **Reproduce check (run first, printed):** π = 0, X = H_S + G1-P residual, through the same HE function every
   number above uses. Heat +0.061392 [0.044013, 0.074962], 37 pairs; rain +0.229001 [0.119184, 0.318440],
   26 pairs. Identical to `results.json` (+0.061 [0.044, 0.075], +0.229 [0.119, 0.318]). Passed.
2. **Train mask:** every premium comes from a function that asserts the train and test masks do not overlap and
   that the last train unit ends before the first test day. Train = 366 days / 52 weeks of 2024.
3. **Same money:** for every pair, period and C price row, the buyer's net gain from the contract plus the
   vault's profit on it is 0 (asserted, to 1e-9).
4. Extra: the script asserts the grid payout equals D0 + G1-P* wherever both exist.

## Limits (from the addendum, repeated)

- The "loss" E is a weather index at a nearby station, not a business's dollars.
- Pairs are within 50 km of five Kalshi cities in the US. This says nothing about places far from an airport,
  which is where a grid contract should matter most. It also says nothing outside the US, or about NASA's 50 km grid.
- The vault is paid by a buyer who takes every contract. A buyer who picks contracts with a forecast is not in
  this test. The pricing tests A14 and A15 (simulated) found such a buyer wins close to the date.
- One train year and 20 test months. u and L are assumptions. Kalshi's load is taken from eval-01, not
  re-measured.

## Build choices (none can move a verdict unless stated)

- Pairs: eval-03's G1-P pairs (the `available` rows of `run_variable`, 37 heat, 26 rain), as in the markup
  addendum. Per pair, test units = test window where E, H_S and the grid payout are all present. The nClimGrid
  table uses the same pairs with its own mask. No pair was dropped.
- Train means use the 2024 units where that leg's payout is present (as in `eval03_markup.py`).
- Bad-period loss = mean of the worst 10 % of test periods, with the boundary period counted fractionally
  (60.8 days for 608, 8.6 weeks for 86). Variant checked: the mean of the ceil(10 % × n) worst periods. It gives
  the same verdict in every cell (`H1_ceil_tail`, `H2_ceil_tail` in the JSON).
- Bootstrap weights reuse eval-03's `circular_block_counts` on the test units. Each pair's missing periods get
  weight 0 in every draw. Pooled interval = 2.5/97.5 percentiles of the per-draw median over pairs.
- Periods per year: 365 (heat), 365/7 (rain), so the realised return uses the same year as the pricing formula.
- Mean per-period book profit = the sum over pairs of each pair's own test-mean (π − X). That way a pair missing
  a period does not count as a zero-profit period.
- Calendar quarter of a rain week = the quarter of its Sunday (eval-03 labels weeks by Sunday).
- Worst quarter is a point value. The addendum's intervals are on pooled (median over pairs) numbers, and a
  calendar quarter cannot be resampled in a circular block bootstrap without breaking it.
- "Cost as a share of mean exposure" = per-pair ratio, then the median over pairs.
- HE(B) and HE(C) are each reported once, since a fixed premium cannot change them.
- Rain Kalshi main load 0.181, as printed in EVALUATION.md (not the unrounded 0.1815). See section 6.

## Run record

- Command: `python3 .planning/pricing/rsswatch.py 800 .venv/bin/python scripts/eval03_vault_return.py`, local
  caches only, no network. Peak memory 341 MB (limit 800). Started 2026-11-13T04:21:12Z, written 04:21:56Z.
- **The full script ran on real data once.** The tables above were printed from `vault_return.json` by
  `scripts/eval03_vault_return.py --tables`, which does not load data.
