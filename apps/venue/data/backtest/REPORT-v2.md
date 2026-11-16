# Pricing fix H-2.0 beside H-1.0: walk-forward backtest, all 21 markets

**Everything here is SIMULATED.** No real trade, buyer, maker or money. Prices are the venue's own past-weather prices, forecast off, replayed over past weather, by two methods on the same contracts: H-1.0 / HH-1.0 (today's) and H-2.0 / HH-2.0 (the fix: 20-year weighted pool, warming shift for HEAT and COLD, envelope against selective buying). Loss ratio = paid out / collected, simulated; over 100% means the house lost. The interval is 95%, from resampling whole calendar years.

Rules: `tools/BACKTEST-RULES.md` with addendum 1, sha256 `374edfd2af937cd6f4f5bf98503c11167cca7e222ff10c036194bd8f9670dd99`, frozen 2026-11-11T20:45:06Z, before any H-2.0 price or outcome was computed. Run started 2026-11-11T20:47:19.072Z, finished 2026-11-11T22:04:58.214Z. The method, the backtest and the adoption rule were fixed before the run; nothing was tuned and no variant was tried. The first run (H-1.0 only) is kept in `REPORT.md` and `summary.json`.

## The answer (simulated)

**Adoption rule: PASSED. H-2.0 / HH-2.0 meets the rule.** Pooled over windows a and b, 21 markets x 2 sides.

- Part 1, against Everyone: H-2.0 cells that say "house lost": 0 (needs 0; H-1.0 has 1: COLD NO). Cells that say "house kept a margin": H-2.0 41, H-1.0 41 (needs at least as many). **Met.**
- Part 2, against Picker B: cells that say "house lost": H-2.0 0, H-1.0 1 (COLD NO) (needs strictly fewer). **Met.**

**Which markets hold** (pooled a+b; YES and NO against Everyone and against Picker B; a suggestion for the owner, no tier was changed):

- H-1.0: holds (19): RAIN, DRY, SNOW, WIND, CALM, MONSOON, DROUGHT, SWING, RAIN-1DMAX, SNOW-1DMAX, HEAT-JUMP, COLD-DROP, WIND-JUMP, RAIN-RUN, DRY-RUN, RAIN-1H, TEMP-3H, WIND-1H, PRESSURE-3H. Does not hold (2): HEAT (YES vs Picker B), COLD (NO vs Everyone; NO vs Picker B). Not judged, a cell had too few contracts (0): none.
- H-2.0: holds (20): HEAT, RAIN, DRY, SNOW, WIND, CALM, MONSOON, DROUGHT, SWING, RAIN-1DMAX, SNOW-1DMAX, HEAT-JUMP, COLD-DROP, WIND-JUMP, RAIN-RUN, DRY-RUN, RAIN-1H, TEMP-3H, WIND-1H, PRESSURE-3H. Does not hold (1): COLD (NO vs Everyone; NO vs Picker B). Not judged, a cell had too few contracts (0): none.

For comparison only, the same reading with Picker A in place of Picker B (Picker A is the first run's picker; under H-2.0 it is the house's own broad estimate, so it cannot beat the envelope by much):

- H-1.0: holds (2): RAIN-RUN, DRY-RUN. Does not hold (19): HEAT (YES vs Picker A), COLD (NO vs Everyone; NO vs Picker A), RAIN (YES vs Picker A), DRY (YES vs Picker A; NO vs Picker A), SNOW (NO vs Picker A), WIND (YES vs Picker A; NO vs Picker A), CALM (YES vs Picker A), MONSOON (YES vs Picker A), DROUGHT (NO vs Picker A), SWING (YES vs Picker A; NO vs Picker A), RAIN-1DMAX (YES vs Picker A), SNOW-1DMAX (NO vs Picker A), HEAT-JUMP (YES vs Picker A; NO vs Picker A), COLD-DROP (YES vs Picker A; NO vs Picker A), WIND-JUMP (YES vs Picker A; NO vs Picker A), RAIN-1H (YES vs Picker A; NO vs Picker A), TEMP-3H (YES vs Picker A; NO vs Picker A), WIND-1H (NO vs Picker A), PRESSURE-3H (NO vs Picker A). Not judged, a cell had too few contracts (0): none.
- H-2.0: holds (0): none. Does not hold (1): COLD (NO vs Everyone). Not judged, a cell had too few contracts (20): HEAT (thin: YES vs Picker A; NO vs Picker A), RAIN (thin: YES vs Picker A; NO vs Picker A), DRY (thin: YES vs Picker A; NO vs Picker A), SNOW (thin: YES vs Picker A; NO vs Picker A), WIND (thin: YES vs Picker A; NO vs Picker A), CALM (thin: YES vs Picker A; NO vs Picker A), MONSOON (thin: YES vs Picker A; NO vs Picker A), DROUGHT (thin: YES vs Picker A; NO vs Picker A), SWING (thin: YES vs Picker A; NO vs Picker A), RAIN-1DMAX (thin: YES vs Picker A; NO vs Picker A), SNOW-1DMAX (thin: YES vs Picker A; NO vs Picker A), HEAT-JUMP (thin: YES vs Picker A; NO vs Picker A), COLD-DROP (thin: YES vs Picker A; NO vs Picker A), WIND-JUMP (thin: YES vs Picker A; NO vs Picker A), RAIN-RUN (thin: YES vs Picker A; NO vs Picker A), DRY-RUN (thin: YES vs Picker A; NO vs Picker A), RAIN-1H (thin: YES vs Picker A; NO vs Picker A), TEMP-3H (thin: YES vs Picker A; NO vs Picker A), WIND-1H (thin: YES vs Picker A; NO vs Picker A), PRESSURE-3H (thin: YES vs Picker A; NO vs Picker A).

**Where the house lost (simulated, interval wholly above 100%), windows a and b pooled:**

- H-1.0: COLD NO vs Everyone: 102.2% (100.3% to 104.0%); COLD NO vs Picker A: 112.3% (109.4% to 114.9%); COLD NO vs Picker B: 103.0% (100.9% to 104.8%); WIND NO vs Picker A: 105.3% (103.5% to 107.4%); SWING YES vs Picker A: 108.1% (103.1% to 113.4%); RAIN-1DMAX YES vs Picker A: 110.3% (103.9% to 116.8%); HEAT-JUMP YES vs Picker A: 108.4% (105.9% to 111.1%); COLD-DROP NO vs Picker A: 104.7% (102.0% to 107.0%); WIND-JUMP YES vs Picker A: 108.4% (100.3% to 116.6%); WIND-JUMP NO vs Picker A: 103.9% (100.9% to 106.6%); WIND-1H NO vs Picker A: 108.2% (103.2% to 112.9%).
- H-2.0: no cell.

## Where H-2.0 is worse than H-1.0 (simulated, pooled a+b)

- Cells whose word got worse: HEAT NO vs Picker A (house kept a margin, 91.4% (87.7% to 95.8%) -> too few, -); COLD YES vs Picker A (house kept a margin, 61.0% (54.6% to 68.6%) -> too few, -); RAIN-RUN NO vs Picker A (house kept a margin, 88.8% (85.2% to 92.0%) -> too few, -); DRY-RUN YES vs Picker A (house kept a margin, 91.8% (88.2% to 95.6%) -> too few, -).
- Against Picker B, the house's loss ratio is higher under H-2.0 in 4 of 42 cells: RAIN-1H NO 94.3% -> 94.8%; TEMP-3H NO 94.2% -> 94.7%; WIND-1H YES 68.6% -> 68.8%; WIND-1H NO 92.8% -> 92.9%.
- Against Picker A, the house's loss ratio is higher under H-2.0 in 0 of 42 cells: none.
- Cost to an ordinary buyer: against Everyone a lower loss ratio means buyers got less back per dollar paid. H-2.0 pays Everyone back less than H-1.0 in 42 of 42 cells, and more in 0. Mean price per $1 of payout, all offered sides: YES H-1.0 0.267, H-2.0 0.290; NO H-1.0 0.843, H-2.0 0.855.
- Sides the house could not quote (price would cross its own fair at the 0.01 to 0.99 band): H-2.0 offers fewer sides than H-1.0 in 2 of 42 cells; in total H-1.0 offered 4,133,710 pooled sides and H-2.0 4,142,273.

## Buyers

- **Everyone** buys every contract the house offers on that side.
- **Picker A** buys only when its own chance beats the price plus the 1% fee. Its chance: every earlier year, the window slid 30 days either way. Under H-2.0 this is the house's own broad estimate, so it is inside the envelope and shown for comparison only.
- **Picker B** buys by the same rule. Its chance: the latest 5 earlier years, the window slid 15 days either way. It is not inside the house's envelope, so it is the fair test. Neither picker has a forecast.

## Windows a and b pooled, both methods side by side, one table per family (simulated)

### Heat

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 141,059 | 91.6% (85.4% to 98.3%) | house kept a margin | 141,059 | 84.8% (78.6% to 91.5%) | house kept a margin |
| HEAT | YES | Picker A | 23,783 | 102.2% (91.2% to 112.7%) | cannot tell | 0 | - | too few |
| HEAT | YES | Picker B | 34,942 | 101.8% (93.5% to 109.9%) | cannot tell | 27,851 | 95.0% (87.8% to 102.6%) | cannot tell |
| HEAT | NO | Everyone | 140,039 | 92.5% (90.4% to 94.6%) | house kept a margin | 140,363 | 89.8% (87.4% to 92.1%) | house kept a margin |
| HEAT | NO | Picker A | 34,429 | 91.4% (87.7% to 95.8%) | house kept a margin | 0 | - | too few |
| HEAT | NO | Picker B | 42,340 | 94.9% (93.0% to 96.8%) | house kept a margin | 38,927 | 93.9% (92.0% to 95.9%) | house kept a margin |
| SWING | YES | Everyone | 137,428 | 76.6% (72.4% to 80.3%) | house kept a margin | 137,428 | 73.2% (69.5% to 76.6%) | house kept a margin |
| SWING | YES | Picker A | 13,694 | 108.1% (103.1% to 113.4%) | house lost | 0 | - | too few |
| SWING | YES | Picker B | 21,271 | 76.9% (72.6% to 80.9%) | house kept a margin | 19,240 | 72.2% (67.6% to 76.9%) | house kept a margin |
| SWING | NO | Everyone | 136,133 | 91.8% (90.5% to 93.2%) | house kept a margin | 137,147 | 90.5% (89.3% to 91.7%) | house kept a margin |
| SWING | NO | Picker A | 10,198 | 101.5% (98.0% to 104.6%) | cannot tell | 0 | - | too few |
| SWING | NO | Picker B | 29,501 | 92.1% (90.7% to 93.4%) | house kept a margin | 28,887 | 90.8% (89.6% to 91.9%) | house kept a margin |
| HEAT-JUMP | YES | Everyone | 133,778 | 75.5% (72.6% to 77.9%) | house kept a margin | 133,778 | 72.0% (69.5% to 74.0%) | house kept a margin |
| HEAT-JUMP | YES | Picker A | 12,865 | 108.4% (105.9% to 111.1%) | house lost | 0 | - | too few |
| HEAT-JUMP | YES | Picker B | 18,579 | 75.9% (73.0% to 78.7%) | house kept a margin | 16,638 | 69.0% (65.5% to 72.2%) | house kept a margin |
| HEAT-JUMP | NO | Everyone | 132,427 | 92.2% (91.4% to 93.1%) | house kept a margin | 133,473 | 91.2% (90.4% to 92.0%) | house kept a margin |
| HEAT-JUMP | NO | Picker A | 8,088 | 101.7% (98.1% to 105.6%) | cannot tell | 0 | - | too few |
| HEAT-JUMP | NO | Picker B | 28,124 | 92.5% (91.5% to 93.3%) | house kept a margin | 27,588 | 91.3% (90.5% to 91.9%) | house kept a margin |
| TEMP-3H | YES | Everyone | 16,266 | 77.1% (70.1% to 84.6%) | house kept a margin | 16,266 | 72.3% (65.8% to 79.6%) | house kept a margin |
| TEMP-3H | YES | Picker A | 821 | 106.8% (91.0% to 120.8%) | cannot tell | 0 | - | too few |
| TEMP-3H | YES | Picker B | 1,109 | 87.6% (80.1% to 93.6%) | house kept a margin | 455 | 83.3% (67.5% to 90.0%) | house kept a margin |
| TEMP-3H | NO | Everyone | 16,252 | 92.0% (89.4% to 94.4%) | house kept a margin | 16,258 | 90.8% (88.1% to 93.2%) | house kept a margin |
| TEMP-3H | NO | Picker A | 356 | 102.0% (94.7% to 111.0%) | cannot tell | 0 | - | too few |
| TEMP-3H | NO | Picker B | 1,583 | 94.2% (92.1% to 96.3%) | house kept a margin | 1,191 | 94.7% (93.1% to 95.8%) | house kept a margin |
| **all heat markets** | YES | Everyone | 428,531 | 80.9% (78.5% to 83.7%) | house kept a margin | 428,531 | 76.4% (74.2% to 79.0%) | house kept a margin |
| **all heat markets** | YES | Picker A | 51,163 | 106.1% (101.9% to 110.0%) | house lost | 0 | - | too few |
| **all heat markets** | YES | Picker B | 75,901 | 87.8% (84.0% to 92.2%) | house kept a margin | 64,184 | 81.1% (77.2% to 85.3%) | house kept a margin |
| **all heat markets** | NO | Everyone | 424,851 | 92.2% (91.3% to 92.9%) | house kept a margin | 427,241 | 90.5% (89.6% to 91.2%) | house kept a margin |
| **all heat markets** | NO | Picker A | 53,071 | 95.0% (92.0% to 97.8%) | house kept a margin | 0 | - | too few |
| **all heat markets** | NO | Picker B | 101,548 | 93.4% (92.4% to 94.2%) | house kept a margin | 96,593 | 92.2% (91.3% to 93.1%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: HEAT does not hold; SWING holds; HEAT-JUMP holds; TEMP-3H holds. H-2.0: HEAT holds; SWING holds; HEAT-JUMP holds; TEMP-3H holds.

### Cold

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| COLD | YES | Everyone | 142,295 | 59.0% (52.8% to 65.9%) | house kept a margin | 142,295 | 45.3% (40.4% to 50.8%) | house kept a margin |
| COLD | YES | Picker A | 91,075 | 61.0% (54.6% to 68.6%) | house kept a margin | 0 | - | too few |
| COLD | YES | Picker B | 21,372 | 69.1% (62.3% to 75.9%) | house kept a margin | 13,712 | 61.6% (53.6% to 68.8%) | house kept a margin |
| COLD | NO | Everyone | 140,978 | 102.2% (100.3% to 104.0%) | house lost | 139,841 | 100.4% (98.5% to 102.2%) | cannot tell |
| COLD | NO | Picker A | 4,830 | 112.3% (109.4% to 114.9%) | house lost | 0 | - | too few |
| COLD | NO | Picker B | 59,396 | 103.0% (100.9% to 104.8%) | house lost | 49,386 | 100.4% (98.5% to 102.1%) | cannot tell |
| COLD-DROP | YES | Everyone | 126,561 | 73.0% (69.2% to 77.3%) | house kept a margin | 126,561 | 69.1% (65.4% to 73.1%) | house kept a margin |
| COLD-DROP | YES | Picker A | 13,527 | 102.9% (95.7% to 111.7%) | cannot tell | 0 | - | too few |
| COLD-DROP | YES | Picker B | 16,795 | 76.0% (72.2% to 79.8%) | house kept a margin | 15,213 | 70.0% (65.9% to 74.2%) | house kept a margin |
| COLD-DROP | NO | Everyone | 125,343 | 92.9% (91.5% to 94.2%) | house kept a margin | 126,146 | 92.1% (90.7% to 93.3%) | house kept a margin |
| COLD-DROP | NO | Picker A | 6,766 | 104.7% (102.0% to 107.0%) | house lost | 0 | - | too few |
| COLD-DROP | NO | Picker B | 25,637 | 93.4% (91.8% to 95.1%) | house kept a margin | 25,700 | 92.2% (90.5% to 93.8%) | house kept a margin |
| **all cold markets** | YES | Everyone | 268,856 | 66.1% (61.2% to 71.7%) | house kept a margin | 268,856 | 56.0% (51.7% to 60.8%) | house kept a margin |
| **all cold markets** | YES | Picker A | 104,602 | 67.5% (60.9% to 75.3%) | house kept a margin | 0 | - | too few |
| **all cold markets** | YES | Picker B | 38,167 | 72.4% (67.4% to 77.4%) | house kept a margin | 28,925 | 66.3% (61.3% to 71.5%) | house kept a margin |
| **all cold markets** | NO | Everyone | 266,321 | 97.8% (96.1% to 99.3%) | house kept a margin | 265,987 | 96.4% (94.9% to 97.9%) | house kept a margin |
| **all cold markets** | NO | Picker A | 11,596 | 107.8% (105.6% to 109.6%) | house lost | 0 | - | too few |
| **all cold markets** | NO | Picker B | 85,033 | 100.0% (98.1% to 101.7%) | cannot tell | 75,086 | 97.6% (95.8% to 99.1%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: COLD does not hold; COLD-DROP holds. H-2.0: COLD does not hold; COLD-DROP holds.

### Rain

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| RAIN | YES | Everyone | 153,499 | 85.4% (82.6% to 88.1%) | house kept a margin | 153,499 | 79.1% (76.6% to 81.7%) | house kept a margin |
| RAIN | YES | Picker A | 36,922 | 104.9% (99.7% to 111.9%) | cannot tell | 0 | - | too few |
| RAIN | YES | Picker B | 37,167 | 87.4% (82.3% to 93.5%) | house kept a margin | 32,118 | 82.1% (76.7% to 88.4%) | house kept a margin |
| RAIN | NO | Everyone | 152,780 | 94.3% (93.5% to 95.0%) | house kept a margin | 153,211 | 93.4% (92.6% to 94.2%) | house kept a margin |
| RAIN | NO | Picker A | 18,467 | 99.0% (95.3% to 102.2%) | cannot tell | 0 | - | too few |
| RAIN | NO | Picker B | 38,111 | 94.3% (93.1% to 95.5%) | house kept a margin | 37,842 | 92.8% (91.4% to 93.8%) | house kept a margin |
| MONSOON | YES | Everyone | 88,859 | 72.4% (69.0% to 76.1%) | house kept a margin | 88,859 | 68.8% (65.1% to 72.3%) | house kept a margin |
| MONSOON | YES | Picker A | 8,185 | 102.7% (92.5% to 114.5%) | cannot tell | 0 | - | too few |
| MONSOON | YES | Picker B | 12,052 | 83.5% (74.6% to 93.7%) | house kept a margin | 11,247 | 78.5% (68.6% to 91.0%) | house kept a margin |
| MONSOON | NO | Everyone | 87,983 | 92.4% (91.5% to 93.5%) | house kept a margin | 88,042 | 91.3% (90.2% to 92.3%) | house kept a margin |
| MONSOON | NO | Picker A | 5,853 | 93.1% (85.2% to 100.5%) | cannot tell | 0 | - | too few |
| MONSOON | NO | Picker B | 18,199 | 93.6% (92.3% to 95.0%) | house kept a margin | 17,388 | 92.2% (90.7% to 93.7%) | house kept a margin |
| RAIN-1DMAX | YES | Everyone | 151,890 | 78.6% (76.3% to 81.1%) | house kept a margin | 151,890 | 74.8% (72.5% to 77.0%) | house kept a margin |
| RAIN-1DMAX | YES | Picker A | 16,085 | 110.3% (103.9% to 116.8%) | house lost | 0 | - | too few |
| RAIN-1DMAX | YES | Picker B | 24,230 | 80.5% (75.7% to 86.8%) | house kept a margin | 22,298 | 75.6% (70.8% to 81.8%) | house kept a margin |
| RAIN-1DMAX | NO | Everyone | 150,314 | 90.9% (90.2% to 91.7%) | house kept a margin | 151,709 | 89.7% (88.9% to 90.4%) | house kept a margin |
| RAIN-1DMAX | NO | Picker A | 11,653 | 100.0% (97.3% to 102.6%) | cannot tell | 0 | - | too few |
| RAIN-1DMAX | NO | Picker B | 33,036 | 91.0% (89.8% to 92.1%) | house kept a margin | 32,656 | 89.7% (88.7% to 90.7%) | house kept a margin |
| RAIN-RUN | YES | Everyone | 134,172 | 76.3% (73.9% to 78.9%) | house kept a margin | 134,172 | 66.9% (64.8% to 69.0%) | house kept a margin |
| RAIN-RUN | YES | Picker A | 32,385 | 94.7% (89.1% to 100.9%) | cannot tell | 0 | - | too few |
| RAIN-RUN | YES | Picker B | 18,492 | 82.3% (79.5% to 85.4%) | house kept a margin | 13,500 | 75.8% (72.9% to 79.5%) | house kept a margin |
| RAIN-RUN | NO | Everyone | 132,796 | 91.8% (91.0% to 92.7%) | house kept a margin | 133,797 | 91.7% (90.8% to 92.6%) | house kept a margin |
| RAIN-RUN | NO | Picker A | 6,325 | 88.8% (85.2% to 92.0%) | house kept a margin | 0 | - | too few |
| RAIN-RUN | NO | Picker B | 26,490 | 92.7% (91.4% to 94.1%) | house kept a margin | 28,814 | 91.9% (90.4% to 93.4%) | house kept a margin |
| RAIN-1H | YES | Everyone | 17,090 | 73.7% (71.4% to 76.0%) | house kept a margin | 17,090 | 68.7% (66.6% to 70.9%) | house kept a margin |
| RAIN-1H | YES | Picker A | 944 | 100.2% (88.3% to 112.9%) | cannot tell | 0 | - | too few |
| RAIN-1H | YES | Picker B | 831 | 80.2% (73.9% to 87.2%) | house kept a margin | 286 | 77.4% (72.6% to 79.7%) | house kept a margin |
| RAIN-1H | NO | Everyone | 17,084 | 92.9% (92.0% to 93.7%) | house kept a margin | 17,090 | 91.7% (90.8% to 92.5%) | house kept a margin |
| RAIN-1H | NO | Picker A | 287 | 105.3% (98.3% to 112.1%) | cannot tell | 0 | - | too few |
| RAIN-1H | NO | Picker B | 1,793 | 94.3% (92.7% to 96.0%) | house kept a margin | 1,294 | 94.8% (93.7% to 96.0%) | house kept a margin |
| **all rain markets** | YES | Everyone | 545,510 | 78.7% (76.3% to 80.9%) | house kept a margin | 545,510 | 72.7% (70.6% to 74.6%) | house kept a margin |
| **all rain markets** | YES | Picker A | 94,521 | 101.7% (97.4% to 107.9%) | cannot tell | 0 | - | too few |
| **all rain markets** | YES | Picker B | 92,772 | 83.8% (79.2% to 89.3%) | house kept a margin | 79,449 | 78.4% (73.7% to 84.7%) | house kept a margin |
| **all rain markets** | NO | Everyone | 540,957 | 92.4% (91.7% to 93.1%) | house kept a margin | 543,849 | 91.5% (90.8% to 92.2%) | house kept a margin |
| **all rain markets** | NO | Picker A | 42,585 | 97.0% (93.7% to 99.9%) | house kept a margin | 0 | - | too few |
| **all rain markets** | NO | Picker B | 117,629 | 92.9% (91.9% to 93.8%) | house kept a margin | 117,994 | 91.6% (90.6% to 92.5%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: RAIN holds; MONSOON holds; RAIN-1DMAX holds; RAIN-RUN holds; RAIN-1H holds. H-2.0: RAIN holds; MONSOON holds; RAIN-1DMAX holds; RAIN-RUN holds; RAIN-1H holds.

### Snow

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| SNOW | YES | Everyone | 44,079 | 74.3% (67.9% to 80.7%) | house kept a margin | 44,079 | 68.4% (62.1% to 75.3%) | house kept a margin |
| SNOW | YES | Picker A | 10,661 | 91.7% (81.4% to 104.4%) | cannot tell | 0 | - | too few |
| SNOW | YES | Picker B | 10,239 | 82.0% (75.1% to 90.1%) | house kept a margin | 9,252 | 77.8% (70.8% to 86.1%) | house kept a margin |
| SNOW | NO | Everyone | 43,496 | 96.7% (95.2% to 98.2%) | house kept a margin | 43,903 | 95.7% (94.2% to 97.2%) | house kept a margin |
| SNOW | NO | Picker A | 5,079 | 101.8% (97.2% to 105.9%) | cannot tell | 0 | - | too few |
| SNOW | NO | Picker B | 12,971 | 97.4% (95.7% to 99.0%) | house kept a margin | 13,301 | 96.2% (94.7% to 97.7%) | house kept a margin |
| SNOW-1DMAX | YES | Everyone | 41,795 | 65.7% (60.2% to 71.6%) | house kept a margin | 41,795 | 62.0% (56.6% to 67.8%) | house kept a margin |
| SNOW-1DMAX | YES | Picker A | 4,518 | 93.6% (83.1% to 105.2%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | YES | Picker B | 6,008 | 71.2% (65.3% to 78.4%) | house kept a margin | 5,536 | 67.0% (61.0% to 74.3%) | house kept a margin |
| SNOW-1DMAX | NO | Everyone | 41,081 | 94.2% (92.7% to 95.7%) | house kept a margin | 41,633 | 93.1% (91.6% to 94.6%) | house kept a margin |
| SNOW-1DMAX | NO | Picker A | 2,853 | 101.6% (96.8% to 106.3%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | NO | Picker B | 10,650 | 94.3% (92.9% to 95.7%) | house kept a margin | 10,847 | 93.6% (92.0% to 95.1%) | house kept a margin |
| **all snow markets** | YES | Everyone | 85,874 | 69.8% (64.0% to 75.9%) | house kept a margin | 85,874 | 65.1% (59.5% to 70.9%) | house kept a margin |
| **all snow markets** | YES | Picker A | 15,179 | 92.3% (82.0% to 104.0%) | cannot tell | 0 | - | too few |
| **all snow markets** | YES | Picker B | 16,247 | 77.5% (71.5% to 84.4%) | house kept a margin | 14,788 | 73.2% (67.0% to 81.1%) | house kept a margin |
| **all snow markets** | NO | Everyone | 84,577 | 95.5% (94.0% to 97.0%) | house kept a margin | 85,536 | 94.4% (92.8% to 95.9%) | house kept a margin |
| **all snow markets** | NO | Picker A | 7,932 | 101.7% (97.6% to 105.9%) | cannot tell | 0 | - | too few |
| **all snow markets** | NO | Picker B | 23,621 | 96.0% (94.5% to 97.5%) | house kept a margin | 24,148 | 95.0% (93.4% to 96.4%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: SNOW holds; SNOW-1DMAX holds. H-2.0: SNOW holds; SNOW-1DMAX holds.

### Wind

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| WIND | YES | Everyone | 119,387 | 81.4% (76.8% to 86.1%) | house kept a margin | 119,387 | 76.2% (72.1% to 80.3%) | house kept a margin |
| WIND | YES | Picker A | 28,109 | 103.3% (96.6% to 109.5%) | cannot tell | 0 | - | too few |
| WIND | YES | Picker B | 30,533 | 80.9% (76.8% to 84.7%) | house kept a margin | 26,533 | 74.0% (70.5% to 77.3%) | house kept a margin |
| WIND | NO | Everyone | 118,224 | 95.8% (94.3% to 97.2%) | house kept a margin | 119,091 | 94.7% (93.3% to 96.1%) | house kept a margin |
| WIND | NO | Picker A | 16,824 | 105.3% (103.5% to 107.4%) | house lost | 0 | - | too few |
| WIND | NO | Picker B | 36,062 | 95.8% (93.9% to 97.8%) | house kept a margin | 35,570 | 94.0% (92.0% to 95.9%) | house kept a margin |
| CALM | YES | Everyone | 146,126 | 86.2% (81.7% to 91.0%) | house kept a margin | 146,126 | 82.7% (78.6% to 87.1%) | house kept a margin |
| CALM | YES | Picker A | 26,147 | 103.9% (96.4% to 111.6%) | cannot tell | 0 | - | too few |
| CALM | YES | Picker B | 33,136 | 88.2% (82.6% to 94.4%) | house kept a margin | 31,417 | 85.3% (80.1% to 90.7%) | house kept a margin |
| CALM | NO | Everyone | 145,455 | 94.3% (93.0% to 95.6%) | house kept a margin | 145,434 | 92.6% (91.2% to 93.8%) | house kept a margin |
| CALM | NO | Picker A | 24,215 | 98.8% (96.5% to 101.5%) | cannot tell | 0 | - | too few |
| CALM | NO | Picker B | 33,888 | 94.3% (92.6% to 95.9%) | house kept a margin | 30,837 | 92.8% (90.8% to 94.7%) | house kept a margin |
| WIND-JUMP | YES | Everyone | 115,631 | 73.9% (71.2% to 77.3%) | house kept a margin | 115,631 | 71.5% (68.8% to 74.5%) | house kept a margin |
| WIND-JUMP | YES | Picker A | 8,279 | 108.4% (100.3% to 116.6%) | house lost | 0 | - | too few |
| WIND-JUMP | YES | Picker B | 15,816 | 76.0% (72.1% to 79.6%) | house kept a margin | 14,637 | 71.1% (67.9% to 74.6%) | house kept a margin |
| WIND-JUMP | NO | Everyone | 114,618 | 92.8% (91.7% to 93.8%) | house kept a margin | 115,226 | 91.6% (90.5% to 92.6%) | house kept a margin |
| WIND-JUMP | NO | Picker A | 6,976 | 103.9% (100.9% to 106.6%) | house lost | 0 | - | too few |
| WIND-JUMP | NO | Picker B | 23,186 | 93.2% (92.1% to 94.3%) | house kept a margin | 22,612 | 92.2% (91.0% to 93.3%) | house kept a margin |
| WIND-1H | YES | Everyone | 17,214 | 74.1% (71.7% to 77.2%) | house kept a margin | 17,214 | 69.5% (67.0% to 72.9%) | house kept a margin |
| WIND-1H | YES | Picker A | 765 | 95.1% (85.6% to 104.6%) | cannot tell | 0 | - | too few |
| WIND-1H | YES | Picker B | 692 | 68.6% (58.7% to 78.9%) | house kept a margin | 238 | 68.8% (50.7% to 79.6%) | house kept a margin |
| WIND-1H | NO | Everyone | 17,207 | 92.9% (92.0% to 93.6%) | house kept a margin | 17,214 | 91.6% (90.7% to 92.3%) | house kept a margin |
| WIND-1H | NO | Picker A | 362 | 108.2% (103.2% to 112.9%) | house lost | 0 | - | too few |
| WIND-1H | NO | Picker B | 1,627 | 92.8% (90.6% to 95.1%) | house kept a margin | 1,153 | 92.9% (91.3% to 95.4%) | house kept a margin |
| **all wind markets** | YES | Everyone | 398,358 | 80.4% (78.7% to 82.3%) | house kept a margin | 398,358 | 76.7% (75.2% to 78.3%) | house kept a margin |
| **all wind markets** | YES | Picker A | 63,300 | 104.2% (100.1% to 108.3%) | house lost | 0 | - | too few |
| **all wind markets** | YES | Picker B | 80,177 | 82.6% (80.9% to 84.3%) | house kept a margin | 72,825 | 78.1% (76.6% to 79.8%) | house kept a margin |
| **all wind markets** | NO | Everyone | 395,504 | 94.2% (93.7% to 94.7%) | house kept a margin | 396,965 | 92.9% (92.4% to 93.4%) | house kept a margin |
| **all wind markets** | NO | Picker A | 48,377 | 101.9% (100.6% to 103.2%) | house lost | 0 | - | too few |
| **all wind markets** | NO | Picker B | 94,763 | 94.6% (93.5% to 95.5%) | house kept a margin | 90,172 | 93.1% (91.9% to 94.2%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: WIND holds; CALM holds; WIND-JUMP holds; WIND-1H holds. H-2.0: WIND holds; CALM holds; WIND-JUMP holds; WIND-1H holds.

### Dry weather

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| DRY | YES | Everyone | 115,911 | 85.9% (83.3% to 88.4%) | house kept a margin | 115,911 | 78.7% (76.4% to 80.9%) | house kept a margin |
| DRY | YES | Picker A | 32,464 | 100.2% (94.6% to 105.3%) | cannot tell | 0 | - | too few |
| DRY | YES | Picker B | 26,971 | 86.7% (83.8% to 90.0%) | house kept a margin | 22,817 | 80.5% (77.4% to 83.9%) | house kept a margin |
| DRY | NO | Everyone | 115,298 | 94.2% (93.4% to 95.1%) | house kept a margin | 115,493 | 93.3% (92.4% to 94.2%) | house kept a margin |
| DRY | NO | Picker A | 17,398 | 101.0% (99.0% to 103.4%) | cannot tell | 0 | - | too few |
| DRY | NO | Picker B | 30,800 | 94.9% (93.3% to 96.5%) | house kept a margin | 31,699 | 93.9% (92.2% to 95.6%) | house kept a margin |
| DROUGHT | YES | Everyone | 100,359 | 86.0% (83.6% to 88.4%) | house kept a margin | 100,359 | 78.6% (76.4% to 80.7%) | house kept a margin |
| DROUGHT | YES | Picker A | 28,932 | 99.5% (94.1% to 105.1%) | cannot tell | 0 | - | too few |
| DROUGHT | YES | Picker B | 23,504 | 87.8% (84.9% to 90.9%) | house kept a margin | 19,738 | 81.4% (78.4% to 84.8%) | house kept a margin |
| DROUGHT | NO | Everyone | 99,743 | 94.2% (93.3% to 95.0%) | house kept a margin | 99,980 | 93.3% (92.4% to 94.3%) | house kept a margin |
| DROUGHT | NO | Picker A | 14,832 | 101.1% (99.1% to 103.6%) | cannot tell | 0 | - | too few |
| DROUGHT | NO | Picker B | 27,777 | 95.0% (93.2% to 96.8%) | house kept a margin | 28,670 | 93.8% (91.8% to 95.7%) | house kept a margin |
| DRY-RUN | YES | Everyone | 116,518 | 76.9% (74.3% to 79.7%) | house kept a margin | 116,518 | 71.5% (69.2% to 73.8%) | house kept a margin |
| DRY-RUN | YES | Picker A | 16,992 | 91.8% (88.2% to 95.6%) | house kept a margin | 0 | - | too few |
| DRY-RUN | YES | Picker B | 15,115 | 77.0% (72.8% to 81.3%) | house kept a margin | 13,322 | 72.3% (67.5% to 77.1%) | house kept a margin |
| DRY-RUN | NO | Everyone | 115,535 | 91.5% (90.5% to 92.5%) | house kept a margin | 116,291 | 90.6% (89.7% to 91.5%) | house kept a margin |
| DRY-RUN | NO | Picker A | 7,862 | 99.9% (97.4% to 102.3%) | cannot tell | 0 | - | too few |
| DRY-RUN | NO | Picker B | 23,071 | 92.6% (91.6% to 93.8%) | house kept a margin | 23,742 | 92.0% (91.0% to 93.1%) | house kept a margin |
| **all dry weather markets** | YES | Everyone | 332,788 | 82.6% (80.1% to 84.9%) | house kept a margin | 332,788 | 76.0% (74.0% to 78.2%) | house kept a margin |
| **all dry weather markets** | YES | Picker A | 78,388 | 98.0% (93.0% to 102.9%) | cannot tell | 0 | - | too few |
| **all dry weather markets** | YES | Picker B | 65,590 | 84.7% (81.9% to 87.6%) | house kept a margin | 55,877 | 78.7% (75.7% to 82.0%) | house kept a margin |
| **all dry weather markets** | NO | Everyone | 330,576 | 93.2% (92.5% to 94.1%) | house kept a margin | 331,764 | 92.3% (91.5% to 93.1%) | house kept a margin |
| **all dry weather markets** | NO | Picker A | 40,092 | 100.8% (99.1% to 103.0%) | cannot tell | 0 | - | too few |
| **all dry weather markets** | NO | Picker B | 81,648 | 94.3% (93.1% to 95.6%) | house kept a margin | 84,111 | 93.3% (92.0% to 94.7%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: DRY holds; DROUGHT holds; DRY-RUN holds. H-2.0: DRY holds; DROUGHT holds; DRY-RUN holds.

### Pressure

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| PRESSURE-3H | YES | Everyone | 15,508 | 76.2% (73.8% to 78.4%) | house kept a margin | 15,508 | 70.8% (68.8% to 72.7%) | house kept a margin |
| PRESSURE-3H | YES | Picker A | 924 | 95.8% (84.6% to 103.3%) | cannot tell | 0 | - | too few |
| PRESSURE-3H | YES | Picker B | 996 | 75.8% (66.8% to 84.8%) | house kept a margin | 345 | 69.0% (57.5% to 81.0%) | house kept a margin |
| PRESSURE-3H | NO | Everyone | 15,499 | 92.3% (91.4% to 93.0%) | house kept a margin | 15,506 | 91.2% (90.5% to 92.0%) | house kept a margin |
| PRESSURE-3H | NO | Picker A | 276 | 103.9% (94.3% to 111.6%) | cannot tell | 0 | - | too few |
| PRESSURE-3H | NO | Picker B | 1,269 | 93.2% (91.4% to 95.2%) | house kept a margin | 989 | 92.9% (91.5% to 95.2%) | house kept a margin |
| **all pressure markets** | YES | Everyone | 15,508 | 76.2% (73.9% to 78.5%) | house kept a margin | 15,508 | 70.8% (68.7% to 72.9%) | house kept a margin |
| **all pressure markets** | YES | Picker A | 924 | 95.8% (85.2% to 103.5%) | cannot tell | 0 | - | too few |
| **all pressure markets** | YES | Picker B | 996 | 75.8% (66.7% to 84.4%) | house kept a margin | 345 | 69.0% (57.0% to 81.2%) | house kept a margin |
| **all pressure markets** | NO | Everyone | 15,499 | 92.3% (91.5% to 93.0%) | house kept a margin | 15,506 | 91.2% (90.5% to 92.0%) | house kept a margin |
| **all pressure markets** | NO | Picker A | 276 | 103.9% (94.2% to 111.6%) | cannot tell | 0 | - | too few |
| **all pressure markets** | NO | Picker B | 1,269 | 93.2% (91.4% to 95.2%) | house kept a margin | 989 | 92.9% (91.6% to 95.1%) | house kept a margin |

Tier reading (Everyone and Picker B): H-1.0: PRESSURE-3H holds. H-2.0: PRESSURE-3H holds.

## The same pooled cells without windows starting in 2026 (second read, not the verdict)

| market | side | buyer | H-1.0 loss ratio (95%) | H-1.0 word | H-2.0 loss ratio (95%) | H-2.0 word |
|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 89.7% (83.6% to 95.1%) | house kept a margin | 82.9% (77.0% to 88.3%) | house kept a margin |
| HEAT | YES | Picker A | 100.5% (89.6% to 110.5%) | cannot tell | - | too few |
| HEAT | YES | Picker B | 99.5% (92.2% to 107.0%) | cannot tell | 92.6% (85.8% to 99.4%) | house kept a margin |
| HEAT | NO | Everyone | 93.1% (91.5% to 95.0%) | house kept a margin | 90.5% (88.6% to 92.6%) | house kept a margin |
| HEAT | NO | Picker A | 92.5% (89.1% to 97.1%) | house kept a margin | - | too few |
| HEAT | NO | Picker B | 95.1% (93.2% to 97.2%) | house kept a margin | 94.2% (92.4% to 96.2%) | house kept a margin |
| COLD | YES | Everyone | 59.7% (53.4% to 66.6%) | house kept a margin | 46.1% (40.9% to 51.7%) | house kept a margin |
| COLD | YES | Picker A | 62.0% (55.4% to 69.5%) | house kept a margin | - | too few |
| COLD | YES | Picker B | 69.5% (62.4% to 76.6%) | house kept a margin | 61.9% (53.5% to 69.2%) | house kept a margin |
| COLD | NO | Everyone | 102.0% (100.1% to 103.8%) | house lost | 100.2% (98.1% to 102.1%) | cannot tell |
| COLD | NO | Picker A | 112.1% (109.0% to 114.7%) | house lost | - | too few |
| COLD | NO | Picker B | 102.8% (100.7% to 104.6%) | house lost | 100.2% (98.2% to 101.8%) | cannot tell |
| RAIN | YES | Everyone | 85.0% (82.4% to 87.8%) | house kept a margin | 78.8% (76.1% to 81.4%) | house kept a margin |
| RAIN | YES | Picker A | 105.2% (100.0% to 112.7%) | cannot tell | - | too few |
| RAIN | YES | Picker B | 85.5% (81.4% to 90.3%) | house kept a margin | 80.1% (75.5% to 84.6%) | house kept a margin |
| RAIN | NO | Everyone | 94.4% (93.6% to 95.2%) | house kept a margin | 93.5% (92.7% to 94.3%) | house kept a margin |
| RAIN | NO | Picker A | 100.3% (97.9% to 102.8%) | cannot tell | - | too few |
| RAIN | NO | Picker B | 94.2% (92.9% to 95.4%) | house kept a margin | 92.7% (91.3% to 93.8%) | house kept a margin |
| DRY | YES | Everyone | 85.7% (82.9% to 88.3%) | house kept a margin | 78.6% (76.2% to 81.0%) | house kept a margin |
| DRY | YES | Picker A | 100.6% (94.5% to 106.2%) | cannot tell | - | too few |
| DRY | YES | Picker B | 85.9% (83.3% to 88.9%) | house kept a margin | 79.8% (76.6% to 83.0%) | house kept a margin |
| DRY | NO | Everyone | 94.3% (93.4% to 95.2%) | house kept a margin | 93.4% (92.4% to 94.4%) | house kept a margin |
| DRY | NO | Picker A | 101.2% (99.1% to 103.6%) | cannot tell | - | too few |
| DRY | NO | Picker B | 94.8% (93.2% to 96.4%) | house kept a margin | 93.8% (92.0% to 95.5%) | house kept a margin |
| SNOW | YES | Everyone | 75.0% (68.6% to 81.7%) | house kept a margin | 69.1% (63.0% to 75.7%) | house kept a margin |
| SNOW | YES | Picker A | 93.4% (82.8% to 106.3%) | cannot tell | - | too few |
| SNOW | YES | Picker B | 82.2% (75.4% to 90.5%) | house kept a margin | 78.0% (71.0% to 86.5%) | house kept a margin |
| SNOW | NO | Everyone | 96.6% (95.0% to 98.1%) | house kept a margin | 95.6% (93.9% to 97.1%) | house kept a margin |
| SNOW | NO | Picker A | 101.6% (97.0% to 105.7%) | cannot tell | - | too few |
| SNOW | NO | Picker B | 97.3% (95.6% to 98.9%) | house kept a margin | 96.1% (94.5% to 97.5%) | house kept a margin |
| WIND | YES | Everyone | 82.1% (77.7% to 86.9%) | house kept a margin | 76.8% (72.6% to 81.2%) | house kept a margin |
| WIND | YES | Picker A | 104.1% (97.6% to 110.9%) | cannot tell | - | too few |
| WIND | YES | Picker B | 80.8% (76.4% to 84.8%) | house kept a margin | 73.8% (70.0% to 77.4%) | house kept a margin |
| WIND | NO | Everyone | 95.6% (94.1% to 97.0%) | house kept a margin | 94.5% (93.1% to 95.9%) | house kept a margin |
| WIND | NO | Picker A | 105.1% (103.2% to 107.3%) | house lost | - | too few |
| WIND | NO | Picker B | 95.6% (93.6% to 97.5%) | house kept a margin | 93.7% (91.8% to 95.6%) | house kept a margin |
| CALM | YES | Everyone | 85.8% (81.3% to 90.7%) | house kept a margin | 82.3% (78.2% to 86.7%) | house kept a margin |
| CALM | YES | Picker A | 104.2% (96.1% to 112.7%) | cannot tell | - | too few |
| CALM | YES | Picker B | 87.9% (81.6% to 94.6%) | house kept a margin | 84.9% (79.8% to 90.6%) | house kept a margin |
| CALM | NO | Everyone | 94.4% (92.9% to 95.7%) | house kept a margin | 92.7% (91.4% to 94.0%) | house kept a margin |
| CALM | NO | Picker A | 98.8% (96.4% to 101.4%) | cannot tell | - | too few |
| CALM | NO | Picker B | 94.5% (92.8% to 96.1%) | house kept a margin | 92.9% (90.9% to 94.7%) | house kept a margin |
| MONSOON | YES | Everyone | 71.9% (68.1% to 75.8%) | house kept a margin | 68.3% (64.7% to 71.7%) | house kept a margin |
| MONSOON | YES | Picker A | 104.2% (93.4% to 115.8%) | cannot tell | - | too few |
| MONSOON | YES | Picker B | 79.8% (72.7% to 87.7%) | house kept a margin | 73.9% (66.6% to 82.2%) | house kept a margin |
| MONSOON | NO | Everyone | 92.6% (91.5% to 93.6%) | house kept a margin | 91.4% (90.4% to 92.4%) | house kept a margin |
| MONSOON | NO | Picker A | 96.1% (90.8% to 101.8%) | cannot tell | - | too few |
| MONSOON | NO | Picker B | 93.4% (92.0% to 94.7%) | house kept a margin | 91.9% (90.5% to 93.4%) | house kept a margin |
| DROUGHT | YES | Everyone | 85.8% (83.3% to 88.2%) | house kept a margin | 78.5% (76.1% to 80.7%) | house kept a margin |
| DROUGHT | YES | Picker A | 99.8% (94.2% to 105.6%) | cannot tell | - | too few |
| DROUGHT | YES | Picker B | 87.0% (84.4% to 90.0%) | house kept a margin | 80.8% (77.8% to 84.1%) | house kept a margin |
| DROUGHT | NO | Everyone | 94.2% (93.3% to 95.1%) | house kept a margin | 93.3% (92.5% to 94.3%) | house kept a margin |
| DROUGHT | NO | Picker A | 101.1% (98.9% to 103.8%) | cannot tell | - | too few |
| DROUGHT | NO | Picker B | 94.8% (93.1% to 96.7%) | house kept a margin | 93.7% (91.6% to 95.7%) | house kept a margin |
| SWING | YES | Everyone | 76.1% (71.9% to 80.0%) | house kept a margin | 72.7% (69.0% to 76.2%) | house kept a margin |
| SWING | YES | Picker A | 108.2% (102.9% to 113.4%) | house lost | - | too few |
| SWING | YES | Picker B | 76.3% (71.8% to 80.4%) | house kept a margin | 71.4% (67.0% to 76.1%) | house kept a margin |
| SWING | NO | Everyone | 91.9% (90.6% to 93.3%) | house kept a margin | 90.6% (89.4% to 92.0%) | house kept a margin |
| SWING | NO | Picker A | 102.4% (99.5% to 105.0%) | cannot tell | - | too few |
| SWING | NO | Picker B | 92.2% (90.9% to 93.5%) | house kept a margin | 90.9% (89.6% to 92.1%) | house kept a margin |
| RAIN-1DMAX | YES | Everyone | 78.4% (76.0% to 80.9%) | house kept a margin | 74.6% (72.2% to 77.1%) | house kept a margin |
| RAIN-1DMAX | YES | Picker A | 110.3% (103.7% to 117.4%) | house lost | - | too few |
| RAIN-1DMAX | YES | Picker B | 78.5% (74.6% to 82.8%) | house kept a margin | 73.4% (69.8% to 77.2%) | house kept a margin |
| RAIN-1DMAX | NO | Everyone | 91.0% (90.2% to 91.8%) | house kept a margin | 89.8% (89.0% to 90.5%) | house kept a margin |
| RAIN-1DMAX | NO | Picker A | 100.7% (98.4% to 103.2%) | cannot tell | - | too few |
| RAIN-1DMAX | NO | Picker B | 90.7% (89.7% to 91.9%) | house kept a margin | 89.6% (88.5% to 90.6%) | house kept a margin |
| SNOW-1DMAX | YES | Everyone | 66.1% (60.4% to 72.1%) | house kept a margin | 62.4% (56.7% to 68.5%) | house kept a margin |
| SNOW-1DMAX | YES | Picker A | 93.9% (82.6% to 106.1%) | cannot tell | - | too few |
| SNOW-1DMAX | YES | Picker B | 71.1% (64.6% to 78.4%) | house kept a margin | 66.8% (60.6% to 74.4%) | house kept a margin |
| SNOW-1DMAX | NO | Everyone | 94.1% (92.5% to 95.6%) | house kept a margin | 93.0% (91.4% to 94.5%) | house kept a margin |
| SNOW-1DMAX | NO | Picker A | 102.1% (97.6% to 106.9%) | cannot tell | - | too few |
| SNOW-1DMAX | NO | Picker B | 94.2% (92.7% to 95.7%) | house kept a margin | 93.5% (91.9% to 95.1%) | house kept a margin |
| HEAT-JUMP | YES | Everyone | 75.2% (72.5% to 77.7%) | house kept a margin | 71.8% (69.3% to 74.1%) | house kept a margin |
| HEAT-JUMP | YES | Picker A | 108.5% (105.8% to 111.3%) | house lost | - | too few |
| HEAT-JUMP | YES | Picker B | 75.9% (72.8% to 79.0%) | house kept a margin | 68.8% (65.2% to 72.3%) | house kept a margin |
| HEAT-JUMP | NO | Everyone | 92.3% (91.5% to 93.3%) | house kept a margin | 91.2% (90.5% to 92.1%) | house kept a margin |
| HEAT-JUMP | NO | Picker A | 102.2% (98.5% to 105.9%) | cannot tell | - | too few |
| HEAT-JUMP | NO | Picker B | 92.6% (91.6% to 93.5%) | house kept a margin | 91.4% (90.6% to 92.0%) | house kept a margin |
| COLD-DROP | YES | Everyone | 73.1% (69.0% to 77.4%) | house kept a margin | 69.3% (65.4% to 73.4%) | house kept a margin |
| COLD-DROP | YES | Picker A | 103.4% (95.2% to 112.4%) | cannot tell | - | too few |
| COLD-DROP | YES | Picker B | 76.0% (72.0% to 79.8%) | house kept a margin | 69.9% (65.7% to 74.1%) | house kept a margin |
| COLD-DROP | NO | Everyone | 92.9% (91.4% to 94.3%) | house kept a margin | 92.0% (90.6% to 93.3%) | house kept a margin |
| COLD-DROP | NO | Picker A | 104.7% (101.9% to 107.2%) | house lost | - | too few |
| COLD-DROP | NO | Picker B | 93.4% (91.6% to 95.0%) | house kept a margin | 92.1% (90.3% to 93.7%) | house kept a margin |
| WIND-JUMP | YES | Everyone | 74.6% (71.8% to 77.9%) | house kept a margin | 72.1% (69.5% to 75.0%) | house kept a margin |
| WIND-JUMP | YES | Picker A | 109.7% (102.1% to 117.3%) | house lost | - | too few |
| WIND-JUMP | YES | Picker B | 76.6% (73.0% to 79.9%) | house kept a margin | 71.6% (68.5% to 75.1%) | house kept a margin |
| WIND-JUMP | NO | Everyone | 92.6% (91.5% to 93.5%) | house kept a margin | 91.4% (90.4% to 92.3%) | house kept a margin |
| WIND-JUMP | NO | Picker A | 103.6% (100.5% to 106.6%) | house lost | - | too few |
| WIND-JUMP | NO | Picker B | 93.1% (91.9% to 94.2%) | house kept a margin | 92.1% (90.8% to 93.2%) | house kept a margin |
| RAIN-RUN | YES | Everyone | 76.3% (73.7% to 79.0%) | house kept a margin | 66.8% (64.5% to 69.1%) | house kept a margin |
| RAIN-RUN | YES | Picker A | 94.4% (88.9% to 100.9%) | cannot tell | - | too few |
| RAIN-RUN | YES | Picker B | 81.3% (79.0% to 83.4%) | house kept a margin | 74.6% (72.4% to 77.0%) | house kept a margin |
| RAIN-RUN | NO | Everyone | 91.8% (91.0% to 92.7%) | house kept a margin | 91.7% (90.8% to 92.7%) | house kept a margin |
| RAIN-RUN | NO | Picker A | 89.6% (86.3% to 92.8%) | house kept a margin | - | too few |
| RAIN-RUN | NO | Picker B | 92.8% (91.4% to 94.2%) | house kept a margin | 92.0% (90.6% to 93.6%) | house kept a margin |
| DRY-RUN | YES | Everyone | 76.5% (74.0% to 79.3%) | house kept a margin | 71.3% (69.0% to 73.6%) | house kept a margin |
| DRY-RUN | YES | Picker A | 92.4% (88.6% to 96.1%) | house kept a margin | - | too few |
| DRY-RUN | YES | Picker B | 76.6% (72.1% to 80.9%) | house kept a margin | 71.8% (67.3% to 76.6%) | house kept a margin |
| DRY-RUN | NO | Everyone | 91.6% (90.6% to 92.6%) | house kept a margin | 90.7% (89.7% to 91.6%) | house kept a margin |
| DRY-RUN | NO | Picker A | 100.4% (97.7% to 102.9%) | cannot tell | - | too few |
| DRY-RUN | NO | Picker B | 92.5% (91.5% to 93.8%) | house kept a margin | 92.0% (90.9% to 93.2%) | house kept a margin |
| RAIN-1H | YES | Everyone | 74.1% (71.5% to 76.9%) | house kept a margin | 69.0% (66.6% to 71.3%) | house kept a margin |
| RAIN-1H | YES | Picker A | 96.4% (85.7% to 106.8%) | cannot tell | - | too few |
| RAIN-1H | YES | Picker B | 80.1% (71.2% to 87.7%) | house kept a margin | 78.2% (72.6% to 79.9%) | house kept a margin |
| RAIN-1H | NO | Everyone | 92.7% (91.8% to 93.6%) | house kept a margin | 91.5% (90.6% to 92.4%) | house kept a margin |
| RAIN-1H | NO | Picker A | 103.0% (97.0% to 109.4%) | cannot tell | - | too few |
| RAIN-1H | NO | Picker B | 94.1% (92.1% to 96.2%) | house kept a margin | 94.6% (93.3% to 95.9%) | house kept a margin |
| TEMP-3H | YES | Everyone | 76.0% (68.0% to 84.4%) | house kept a margin | 71.0% (63.6% to 78.8%) | house kept a margin |
| TEMP-3H | YES | Picker A | 107.9% (91.1% to 123.1%) | cannot tell | - | too few |
| TEMP-3H | YES | Picker B | 85.4% (77.7% to 92.5%) | house kept a margin | 79.5% (64.0% to 89.6%) | house kept a margin |
| TEMP-3H | NO | Everyone | 92.4% (89.4% to 94.9%) | house kept a margin | 91.1% (88.1% to 93.7%) | house kept a margin |
| TEMP-3H | NO | Picker A | 102.3% (94.1% to 112.4%) | cannot tell | - | too few |
| TEMP-3H | NO | Picker B | 93.8% (91.6% to 96.4%) | house kept a margin | 94.3% (92.6% to 95.7%) | house kept a margin |
| WIND-1H | YES | Everyone | 72.9% (71.2% to 74.8%) | house kept a margin | 68.3% (66.6% to 70.1%) | house kept a margin |
| WIND-1H | YES | Picker A | 93.7% (83.0% to 104.8%) | cannot tell | - | too few |
| WIND-1H | YES | Picker B | 64.8% (56.0% to 72.5%) | house kept a margin | 67.6% (44.9% to 80.6%) | house kept a margin |
| WIND-1H | NO | Everyone | 93.2% (92.8% to 93.7%) | house kept a margin | 91.9% (91.4% to 92.5%) | house kept a margin |
| WIND-1H | NO | Picker A | 106.8% (101.7% to 111.9%) | house lost | - | too few |
| WIND-1H | NO | Picker B | 93.3% (90.6% to 95.6%) | house kept a margin | 93.3% (91.3% to 95.9%) | house kept a margin |
| PRESSURE-3H | YES | Everyone | 76.9% (74.8% to 79.1%) | house kept a margin | 71.3% (69.3% to 73.3%) | house kept a margin |
| PRESSURE-3H | YES | Picker A | 94.3% (82.3% to 102.4%) | cannot tell | - | too few |
| PRESSURE-3H | YES | Picker B | 78.3% (68.6% to 86.6%) | house kept a margin | 75.3% (68.0% to 82.5%) | house kept a margin |
| PRESSURE-3H | NO | Everyone | 92.0% (91.3% to 92.6%) | house kept a margin | 91.0% (90.2% to 91.6%) | house kept a margin |
| PRESSURE-3H | NO | Picker A | 102.5% (91.8% to 111.9%) | cannot tell | - | too few |
| PRESSURE-3H | NO | Picker B | 93.2% (91.0% to 95.6%) | house kept a margin | 93.4% (91.6% to 96.0%) | house kept a margin |

Cells whose word differs between the two reads: HEAT YES vs Picker B H-2.0 (cannot tell -> house kept a margin).

## Window a: 7 days starting 21 days after the sale date (simulated)

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 73,721 | 93.0% (87.4% to 98.0%) | house kept a margin | 73,721 | 86.6% (81.2% to 91.8%) | house kept a margin |
| HEAT | YES | Picker A | 11,205 | 99.5% (89.2% to 109.8%) | cannot tell | 0 | - | too few |
| HEAT | YES | Picker B | 17,980 | 102.4% (95.1% to 110.6%) | cannot tell | 14,111 | 97.6% (90.7% to 105.0%) | cannot tell |
| HEAT | NO | Everyone | 73,508 | 93.2% (91.6% to 95.0%) | house kept a margin | 73,400 | 90.5% (88.6% to 92.3%) | house kept a margin |
| HEAT | NO | Picker A | 18,168 | 91.1% (87.9% to 95.0%) | house kept a margin | 0 | - | too few |
| HEAT | NO | Picker B | 20,145 | 95.4% (93.7% to 97.2%) | house kept a margin | 17,643 | 94.5% (92.8% to 96.4%) | house kept a margin |
| COLD | YES | Everyone | 73,297 | 61.7% (56.2% to 67.5%) | house kept a margin | 73,297 | 47.5% (42.5% to 52.4%) | house kept a margin |
| COLD | YES | Picker A | 47,733 | 62.9% (57.0% to 70.1%) | house kept a margin | 0 | - | too few |
| COLD | YES | Picker B | 10,380 | 73.2% (66.7% to 79.0%) | house kept a margin | 6,104 | 65.6% (57.5% to 72.3%) | house kept a margin |
| COLD | NO | Everyone | 73,019 | 102.2% (100.5% to 103.8%) | house lost | 72,683 | 100.4% (98.7% to 102.1%) | cannot tell |
| COLD | NO | Picker A | 1,952 | 110.6% (106.8% to 114.3%) | house lost | 0 | - | too few |
| COLD | NO | Picker B | 29,058 | 103.1% (101.2% to 104.8%) | house lost | 23,323 | 100.7% (99.1% to 102.2%) | cannot tell |
| RAIN | YES | Everyone | 76,257 | 85.5% (83.5% to 87.5%) | house kept a margin | 76,257 | 80.7% (78.7% to 82.7%) | house kept a margin |
| RAIN | YES | Picker A | 15,371 | 99.9% (96.1% to 105.2%) | cannot tell | 0 | - | too few |
| RAIN | YES | Picker B | 16,596 | 88.1% (83.5% to 94.0%) | house kept a margin | 14,408 | 84.0% (78.8% to 90.4%) | house kept a margin |
| RAIN | NO | Everyone | 76,244 | 95.3% (94.7% to 95.9%) | house kept a margin | 76,250 | 94.5% (93.8% to 95.0%) | house kept a margin |
| RAIN | NO | Picker A | 7,796 | 99.5% (95.7% to 102.5%) | cannot tell | 0 | - | too few |
| RAIN | NO | Picker B | 15,142 | 95.4% (94.1% to 96.6%) | house kept a margin | 14,313 | 93.9% (92.6% to 95.2%) | house kept a margin |
| DRY | YES | Everyone | 47,052 | 87.1% (85.3% to 88.9%) | house kept a margin | 47,052 | 81.8% (79.9% to 83.7%) | house kept a margin |
| DRY | YES | Picker A | 12,008 | 93.4% (88.9% to 97.9%) | house kept a margin | 0 | - | too few |
| DRY | YES | Picker B | 10,097 | 88.6% (84.5% to 93.0%) | house kept a margin | 8,833 | 85.1% (81.7% to 88.8%) | house kept a margin |
| DRY | NO | Everyone | 46,990 | 95.3% (94.6% to 96.0%) | house kept a margin | 46,838 | 94.1% (93.4% to 94.9%) | house kept a margin |
| DRY | NO | Picker A | 7,506 | 99.1% (97.1% to 101.1%) | cannot tell | 0 | - | too few |
| DRY | NO | Picker B | 11,139 | 96.3% (95.0% to 97.8%) | house kept a margin | 10,906 | 95.6% (93.8% to 97.1%) | house kept a margin |
| SNOW | YES | Everyone | 18,419 | 77.8% (71.8% to 84.3%) | house kept a margin | 18,419 | 73.4% (67.3% to 80.0%) | house kept a margin |
| SNOW | YES | Picker A | 3,435 | 88.0% (76.7% to 101.2%) | cannot tell | 0 | - | too few |
| SNOW | YES | Picker B | 3,752 | 88.3% (80.3% to 97.3%) | house kept a margin | 3,452 | 84.7% (77.7% to 92.4%) | house kept a margin |
| SNOW | NO | Everyone | 18,377 | 96.8% (95.4% to 98.1%) | house kept a margin | 18,382 | 95.8% (94.4% to 97.1%) | house kept a margin |
| SNOW | NO | Picker A | 1,846 | 97.9% (94.2% to 101.8%) | cannot tell | 0 | - | too few |
| SNOW | NO | Picker B | 4,274 | 97.5% (95.9% to 99.3%) | house kept a margin | 4,169 | 96.5% (94.9% to 98.1%) | house kept a margin |
| WIND | YES | Everyone | 63,945 | 82.5% (78.6% to 86.1%) | house kept a margin | 63,945 | 77.8% (74.5% to 81.2%) | house kept a margin |
| WIND | YES | Picker A | 13,750 | 98.0% (93.2% to 102.5%) | cannot tell | 0 | - | too few |
| WIND | YES | Picker B | 14,514 | 84.4% (81.0% to 87.8%) | house kept a margin | 12,208 | 78.8% (75.3% to 82.1%) | house kept a margin |
| WIND | NO | Everyone | 63,806 | 96.4% (95.3% to 97.5%) | house kept a margin | 63,774 | 95.7% (94.5% to 96.8%) | house kept a margin |
| WIND | NO | Picker A | 6,711 | 103.6% (101.4% to 105.7%) | house lost | 0 | - | too few |
| WIND | NO | Picker B | 16,356 | 96.5% (94.7% to 98.1%) | house kept a margin | 15,671 | 95.2% (93.5% to 97.0%) | house kept a margin |
| CALM | YES | Everyone | 77,155 | 87.1% (83.7% to 90.3%) | house kept a margin | 77,155 | 84.6% (81.5% to 87.8%) | house kept a margin |
| CALM | YES | Picker A | 10,972 | 101.3% (96.8% to 106.6%) | cannot tell | 0 | - | too few |
| CALM | YES | Picker B | 16,222 | 89.3% (84.7% to 94.0%) | house kept a margin | 15,374 | 87.3% (83.1% to 91.6%) | house kept a margin |
| CALM | NO | Everyone | 77,087 | 95.0% (94.0% to 95.9%) | house kept a margin | 76,958 | 93.5% (92.6% to 94.5%) | house kept a margin |
| CALM | NO | Picker A | 11,188 | 98.6% (96.8% to 100.9%) | cannot tell | 0 | - | too few |
| CALM | NO | Picker B | 14,117 | 94.6% (92.9% to 96.2%) | house kept a margin | 12,211 | 93.2% (91.3% to 95.0%) | house kept a margin |
| MONSOON | YES | Everyone | 27,681 | 66.4% (61.3% to 71.6%) | house kept a margin | 27,681 | 65.3% (60.5% to 70.7%) | house kept a margin |
| MONSOON | YES | Picker A | 508 | 80.4% (60.8% to 98.0%) | house kept a margin | 0 | - | too few |
| MONSOON | YES | Picker B | 2,081 | 95.3% (70.9% to 121.7%) | cannot tell | 2,034 | 96.3% (69.4% to 125.3%) | cannot tell |
| MONSOON | NO | Everyone | 27,548 | 94.0% (93.0% to 94.9%) | house kept a margin | 27,436 | 93.1% (92.0% to 94.0%) | house kept a margin |
| MONSOON | NO | Picker A | 1,059 | 84.5% (73.3% to 95.3%) | house kept a margin | 0 | - | too few |
| MONSOON | NO | Picker B | 3,528 | 95.9% (94.9% to 96.8%) | house kept a margin | 3,117 | 96.2% (95.2% to 97.1%) | house kept a margin |
| DROUGHT | YES | Everyone | 36,467 | 87.8% (86.2% to 89.4%) | house kept a margin | 36,467 | 82.8% (81.1% to 84.4%) | house kept a margin |
| DROUGHT | YES | Picker A | 9,129 | 92.7% (88.7% to 97.4%) | house kept a margin | 0 | - | too few |
| DROUGHT | YES | Picker B | 7,907 | 90.1% (86.8% to 93.7%) | house kept a margin | 6,995 | 86.8% (83.2% to 90.1%) | house kept a margin |
| DROUGHT | NO | Everyone | 36,403 | 95.2% (94.5% to 95.9%) | house kept a margin | 36,249 | 94.0% (93.3% to 94.7%) | house kept a margin |
| DROUGHT | NO | Picker A | 5,967 | 98.8% (97.0% to 100.8%) | cannot tell | 0 | - | too few |
| DROUGHT | NO | Picker B | 8,854 | 96.9% (95.5% to 98.4%) | house kept a margin | 8,606 | 95.9% (94.1% to 97.6%) | house kept a margin |
| SWING | YES | Everyone | 72,545 | 75.5% (72.3% to 78.4%) | house kept a margin | 72,545 | 73.0% (69.8% to 75.8%) | house kept a margin |
| SWING | YES | Picker A | 4,287 | 97.1% (92.3% to 101.6%) | cannot tell | 0 | - | too few |
| SWING | YES | Picker B | 7,804 | 77.5% (74.0% to 81.0%) | house kept a margin | 7,143 | 73.9% (70.4% to 77.2%) | house kept a margin |
| SWING | NO | Everyone | 72,426 | 92.9% (92.0% to 93.9%) | house kept a margin | 72,451 | 91.9% (91.0% to 92.8%) | house kept a margin |
| SWING | NO | Picker A | 3,508 | 100.1% (96.4% to 103.3%) | cannot tell | 0 | - | too few |
| SWING | NO | Picker B | 11,145 | 94.0% (92.7% to 95.1%) | house kept a margin | 10,331 | 93.2% (92.0% to 94.4%) | house kept a margin |
| RAIN-1DMAX | YES | Everyone | 75,449 | 76.2% (74.0% to 78.1%) | house kept a margin | 75,449 | 73.4% (71.4% to 75.3%) | house kept a margin |
| RAIN-1DMAX | YES | Picker A | 5,016 | 95.1% (89.2% to 101.1%) | cannot tell | 0 | - | too few |
| RAIN-1DMAX | YES | Picker B | 8,398 | 81.1% (76.0% to 88.0%) | house kept a margin | 7,765 | 77.9% (72.5% to 84.9%) | house kept a margin |
| RAIN-1DMAX | NO | Everyone | 75,417 | 92.6% (92.0% to 93.2%) | house kept a margin | 75,403 | 91.6% (91.0% to 92.2%) | house kept a margin |
| RAIN-1DMAX | NO | Picker A | 3,572 | 101.8% (98.5% to 105.0%) | cannot tell | 0 | - | too few |
| RAIN-1DMAX | NO | Picker B | 11,303 | 93.2% (92.3% to 94.1%) | house kept a margin | 10,379 | 92.0% (91.0% to 93.1%) | house kept a margin |
| SNOW-1DMAX | YES | Everyone | 17,697 | 66.4% (60.2% to 72.6%) | house kept a margin | 17,697 | 63.7% (57.4% to 69.9%) | house kept a margin |
| SNOW-1DMAX | YES | Picker A | 978 | 87.4% (70.5% to 104.7%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | YES | Picker B | 1,651 | 79.5% (68.7% to 91.1%) | house kept a margin | 1,579 | 75.9% (65.4% to 86.5%) | house kept a margin |
| SNOW-1DMAX | NO | Everyone | 17,648 | 94.7% (93.2% to 96.2%) | house kept a margin | 17,649 | 93.7% (92.3% to 95.2%) | house kept a margin |
| SNOW-1DMAX | NO | Picker A | 814 | 94.2% (88.4% to 100.0%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | NO | Picker B | 3,141 | 95.3% (93.4% to 97.1%) | house kept a margin | 3,014 | 94.1% (92.1% to 95.9%) | house kept a margin |
| HEAT-JUMP | YES | Everyone | 71,957 | 75.7% (72.9% to 78.4%) | house kept a margin | 71,957 | 73.2% (70.6% to 75.5%) | house kept a margin |
| HEAT-JUMP | YES | Picker A | 3,674 | 97.8% (91.8% to 104.0%) | cannot tell | 0 | - | too few |
| HEAT-JUMP | YES | Picker B | 6,576 | 78.0% (75.3% to 80.6%) | house kept a margin | 5,833 | 74.4% (71.9% to 76.5%) | house kept a margin |
| HEAT-JUMP | NO | Everyone | 71,842 | 93.0% (92.2% to 93.8%) | house kept a margin | 71,859 | 92.1% (91.4% to 93.0%) | house kept a margin |
| HEAT-JUMP | NO | Picker A | 2,443 | 99.1% (96.4% to 101.4%) | cannot tell | 0 | - | too few |
| HEAT-JUMP | NO | Picker B | 9,929 | 93.8% (93.0% to 94.5%) | house kept a margin | 9,168 | 92.9% (92.1% to 93.7%) | house kept a margin |
| COLD-DROP | YES | Everyone | 66,833 | 72.8% (69.7% to 75.9%) | house kept a margin | 66,833 | 69.8% (66.8% to 72.6%) | house kept a margin |
| COLD-DROP | YES | Picker A | 3,649 | 93.8% (87.5% to 101.1%) | cannot tell | 0 | - | too few |
| COLD-DROP | YES | Picker B | 5,348 | 78.3% (75.5% to 81.1%) | house kept a margin | 4,765 | 73.7% (70.2% to 77.5%) | house kept a margin |
| COLD-DROP | NO | Everyone | 66,748 | 93.8% (92.9% to 94.8%) | house kept a margin | 66,643 | 93.2% (92.3% to 94.1%) | house kept a margin |
| COLD-DROP | NO | Picker A | 1,326 | 98.7% (96.3% to 101.3%) | cannot tell | 0 | - | too few |
| COLD-DROP | NO | Picker B | 8,501 | 94.5% (93.2% to 95.7%) | house kept a margin | 8,170 | 94.4% (92.9% to 95.8%) | house kept a margin |
| WIND-JUMP | YES | Everyone | 63,149 | 74.4% (72.3% to 76.8%) | house kept a margin | 63,149 | 72.3% (70.3% to 74.5%) | house kept a margin |
| WIND-JUMP | YES | Picker A | 2,477 | 97.9% (89.5% to 105.8%) | cannot tell | 0 | - | too few |
| WIND-JUMP | YES | Picker B | 5,417 | 81.6% (77.6% to 85.0%) | house kept a margin | 4,919 | 79.5% (76.1% to 82.9%) | house kept a margin |
| WIND-JUMP | NO | Everyone | 63,062 | 93.5% (92.8% to 94.2%) | house kept a margin | 62,911 | 92.8% (92.0% to 93.4%) | house kept a margin |
| WIND-JUMP | NO | Picker A | 1,570 | 100.9% (96.8% to 104.8%) | cannot tell | 0 | - | too few |
| WIND-JUMP | NO | Picker B | 8,346 | 94.7% (93.7% to 95.5%) | house kept a margin | 7,893 | 94.2% (93.2% to 95.3%) | house kept a margin |
| RAIN-RUN | YES | Everyone | 65,882 | 76.8% (75.0% to 78.6%) | house kept a margin | 65,882 | 69.5% (67.9% to 70.9%) | house kept a margin |
| RAIN-RUN | YES | Picker A | 11,154 | 92.2% (87.6% to 98.2%) | house kept a margin | 0 | - | too few |
| RAIN-RUN | YES | Picker B | 5,977 | 87.1% (84.2% to 90.4%) | house kept a margin | 4,206 | 81.7% (78.6% to 84.6%) | house kept a margin |
| RAIN-RUN | NO | Everyone | 65,807 | 92.6% (92.0% to 93.2%) | house kept a margin | 65,857 | 92.5% (91.9% to 93.0%) | house kept a margin |
| RAIN-RUN | NO | Picker A | 2,015 | 88.0% (84.6% to 91.3%) | house kept a margin | 0 | - | too few |
| RAIN-RUN | NO | Picker B | 7,310 | 93.6% (92.6% to 94.7%) | house kept a margin | 7,806 | 92.1% (91.0% to 93.2%) | house kept a margin |
| DRY-RUN | YES | Everyone | 47,604 | 78.8% (76.5% to 80.9%) | house kept a margin | 47,604 | 74.3% (72.3% to 76.4%) | house kept a margin |
| DRY-RUN | YES | Picker A | 5,530 | 82.0% (78.5% to 85.5%) | house kept a margin | 0 | - | too few |
| DRY-RUN | YES | Picker B | 4,530 | 80.1% (77.3% to 83.8%) | house kept a margin | 3,923 | 78.9% (74.8% to 84.2%) | house kept a margin |
| DRY-RUN | NO | Everyone | 47,593 | 92.0% (91.1% to 92.9%) | house kept a margin | 47,603 | 91.1% (90.2% to 92.0%) | house kept a margin |
| DRY-RUN | NO | Picker A | 2,507 | 98.0% (94.6% to 101.5%) | cannot tell | 0 | - | too few |
| DRY-RUN | NO | Picker B | 5,085 | 93.9% (92.0% to 95.8%) | house kept a margin | 5,056 | 93.5% (91.6% to 95.2%) | house kept a margin |
| RAIN-1H | YES | Everyone | 17,090 | 73.7% (71.2% to 76.1%) | house kept a margin | 17,090 | 68.7% (66.4% to 70.9%) | house kept a margin |
| RAIN-1H | YES | Picker A | 944 | 100.2% (88.3% to 113.5%) | cannot tell | 0 | - | too few |
| RAIN-1H | YES | Picker B | 831 | 80.2% (73.6% to 87.6%) | house kept a margin | 286 | 77.4% (73.2% to 79.8%) | house kept a margin |
| RAIN-1H | NO | Everyone | 17,084 | 92.9% (92.0% to 93.7%) | house kept a margin | 17,090 | 91.7% (90.8% to 92.5%) | house kept a margin |
| RAIN-1H | NO | Picker A | 287 | 105.3% (98.3% to 112.2%) | cannot tell | 0 | - | too few |
| RAIN-1H | NO | Picker B | 1,793 | 94.3% (92.7% to 96.0%) | house kept a margin | 1,294 | 94.8% (93.7% to 95.9%) | house kept a margin |
| TEMP-3H | YES | Everyone | 16,266 | 77.1% (70.1% to 84.6%) | house kept a margin | 16,266 | 72.3% (65.6% to 79.5%) | house kept a margin |
| TEMP-3H | YES | Picker A | 821 | 106.8% (91.0% to 121.3%) | cannot tell | 0 | - | too few |
| TEMP-3H | YES | Picker B | 1,109 | 87.6% (79.6% to 93.6%) | house kept a margin | 455 | 83.3% (67.2% to 90.0%) | house kept a margin |
| TEMP-3H | NO | Everyone | 16,252 | 92.0% (89.3% to 94.4%) | house kept a margin | 16,258 | 90.8% (88.3% to 93.2%) | house kept a margin |
| TEMP-3H | NO | Picker A | 356 | 102.0% (95.0% to 110.6%) | cannot tell | 0 | - | too few |
| TEMP-3H | NO | Picker B | 1,583 | 94.2% (92.1% to 96.2%) | house kept a margin | 1,191 | 94.7% (93.2% to 95.8%) | house kept a margin |
| WIND-1H | YES | Everyone | 17,214 | 74.1% (71.7% to 77.5%) | house kept a margin | 17,214 | 69.5% (67.0% to 72.7%) | house kept a margin |
| WIND-1H | YES | Picker A | 765 | 95.1% (85.9% to 104.6%) | cannot tell | 0 | - | too few |
| WIND-1H | YES | Picker B | 692 | 68.6% (59.1% to 78.9%) | house kept a margin | 238 | 68.8% (50.1% to 79.6%) | house kept a margin |
| WIND-1H | NO | Everyone | 17,207 | 92.9% (92.0% to 93.6%) | house kept a margin | 17,214 | 91.6% (90.7% to 92.3%) | house kept a margin |
| WIND-1H | NO | Picker A | 362 | 108.2% (103.3% to 112.9%) | house lost | 0 | - | too few |
| WIND-1H | NO | Picker B | 1,627 | 92.8% (90.6% to 95.1%) | house kept a margin | 1,153 | 92.9% (91.3% to 95.1%) | house kept a margin |
| PRESSURE-3H | YES | Everyone | 15,508 | 76.2% (73.9% to 78.6%) | house kept a margin | 15,508 | 70.8% (68.7% to 72.7%) | house kept a margin |
| PRESSURE-3H | YES | Picker A | 924 | 95.8% (84.8% to 103.4%) | cannot tell | 0 | - | too few |
| PRESSURE-3H | YES | Picker B | 996 | 75.8% (66.9% to 84.4%) | house kept a margin | 345 | 69.0% (57.8% to 81.0%) | house kept a margin |
| PRESSURE-3H | NO | Everyone | 15,499 | 92.3% (91.4% to 93.1%) | house kept a margin | 15,506 | 91.2% (90.4% to 92.0%) | house kept a margin |
| PRESSURE-3H | NO | Picker A | 276 | 103.9% (94.2% to 111.7%) | cannot tell | 0 | - | too few |
| PRESSURE-3H | NO | Picker B | 1,269 | 93.2% (91.4% to 95.2%) | house kept a margin | 989 | 92.9% (91.5% to 95.0%) | house kept a margin |

House lost in window a: H-1.0: COLD NO vs Everyone: 102.2% (100.5% to 103.8%); COLD NO vs Picker A: 110.6% (106.8% to 114.3%); COLD NO vs Picker B: 103.1% (101.2% to 104.8%); WIND NO vs Picker A: 103.6% (101.4% to 105.7%); WIND-1H NO vs Picker A: 108.2% (103.3% to 112.9%). H-2.0: no cell.

## Window b: 30 days starting 30 days after the sale date (simulated)

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 67,338 | 90.2% (82.6% to 97.8%) | house kept a margin | 67,338 | 83.0% (75.4% to 90.8%) | house kept a margin |
| HEAT | YES | Picker A | 12,578 | 104.6% (92.8% to 116.8%) | cannot tell | 0 | - | too few |
| HEAT | YES | Picker B | 16,962 | 101.3% (91.6% to 111.2%) | cannot tell | 13,740 | 92.5% (84.5% to 100.5%) | cannot tell |
| HEAT | NO | Everyone | 66,531 | 91.8% (89.2% to 94.4%) | house kept a margin | 66,963 | 88.9% (86.0% to 91.5%) | house kept a margin |
| HEAT | NO | Picker A | 16,261 | 91.7% (87.2% to 96.7%) | house kept a margin | 0 | - | too few |
| HEAT | NO | Picker B | 22,195 | 94.4% (92.2% to 96.6%) | house kept a margin | 21,284 | 93.4% (91.1% to 95.7%) | house kept a margin |
| COLD | YES | Everyone | 68,998 | 56.4% (49.6% to 63.8%) | house kept a margin | 68,998 | 43.1% (37.7% to 49.4%) | house kept a margin |
| COLD | YES | Picker A | 43,342 | 58.9% (51.5% to 67.9%) | house kept a margin | 0 | - | too few |
| COLD | YES | Picker B | 10,992 | 65.5% (57.6% to 73.7%) | house kept a margin | 7,608 | 58.6% (50.1% to 66.7%) | house kept a margin |
| COLD | NO | Everyone | 67,959 | 102.3% (100.0% to 104.3%) | cannot tell | 67,158 | 100.4% (98.2% to 102.4%) | cannot tell |
| COLD | NO | Picker A | 2,878 | 113.3% (110.0% to 116.6%) | house lost | 0 | - | too few |
| COLD | NO | Picker B | 30,338 | 102.9% (100.7% to 104.8%) | house lost | 26,063 | 100.2% (98.0% to 102.0%) | cannot tell |
| RAIN | YES | Everyone | 77,242 | 85.3% (81.7% to 89.0%) | house kept a margin | 77,242 | 77.8% (74.3% to 81.0%) | house kept a margin |
| RAIN | YES | Picker A | 21,551 | 108.7% (102.0% to 117.6%) | house lost | 0 | - | too few |
| RAIN | YES | Picker B | 20,571 | 86.9% (81.0% to 94.2%) | house kept a margin | 17,710 | 80.6% (74.6% to 87.2%) | house kept a margin |
| RAIN | NO | Everyone | 76,536 | 93.2% (92.2% to 94.3%) | house kept a margin | 76,961 | 92.3% (91.3% to 93.4%) | house kept a margin |
| RAIN | NO | Picker A | 10,671 | 98.6% (94.8% to 102.3%) | cannot tell | 0 | - | too few |
| RAIN | NO | Picker B | 22,969 | 93.7% (92.3% to 95.1%) | house kept a margin | 23,529 | 92.1% (90.6% to 93.3%) | house kept a margin |
| DRY | YES | Everyone | 68,859 | 84.8% (81.5% to 88.1%) | house kept a margin | 68,859 | 76.3% (73.3% to 79.1%) | house kept a margin |
| DRY | YES | Picker A | 20,456 | 105.1% (98.0% to 111.4%) | cannot tell | 0 | - | too few |
| DRY | YES | Picker B | 16,874 | 85.5% (82.1% to 89.1%) | house kept a margin | 13,984 | 77.2% (73.2% to 81.0%) | house kept a margin |
| DRY | NO | Everyone | 68,308 | 93.5% (92.5% to 94.6%) | house kept a margin | 68,655 | 92.8% (91.7% to 93.9%) | house kept a margin |
| DRY | NO | Picker A | 9,892 | 102.3% (99.8% to 105.1%) | cannot tell | 0 | - | too few |
| DRY | NO | Picker B | 19,661 | 94.2% (92.2% to 96.0%) | house kept a margin | 20,793 | 93.1% (91.1% to 95.3%) | house kept a margin |
| SNOW | YES | Everyone | 25,660 | 72.1% (65.3% to 79.2%) | house kept a margin | 25,660 | 65.4% (59.1% to 72.0%) | house kept a margin |
| SNOW | YES | Picker A | 7,226 | 93.4% (82.6% to 106.2%) | cannot tell | 0 | - | too few |
| SNOW | YES | Picker B | 6,487 | 78.7% (72.0% to 86.0%) | house kept a margin | 5,800 | 74.1% (66.5% to 83.5%) | house kept a margin |
| SNOW | NO | Everyone | 25,119 | 96.7% (95.0% to 98.5%) | house kept a margin | 25,521 | 95.7% (93.8% to 97.4%) | house kept a margin |
| SNOW | NO | Picker A | 3,233 | 104.0% (99.1% to 108.8%) | cannot tell | 0 | - | too few |
| SNOW | NO | Picker B | 8,697 | 97.4% (95.6% to 99.1%) | house kept a margin | 9,132 | 96.1% (94.4% to 97.7%) | house kept a margin |
| WIND | YES | Everyone | 55,442 | 80.2% (74.3% to 86.1%) | house kept a margin | 55,442 | 74.5% (69.4% to 80.0%) | house kept a margin |
| WIND | YES | Picker A | 14,359 | 108.4% (99.6% to 117.7%) | cannot tell | 0 | - | too few |
| WIND | YES | Picker B | 16,019 | 77.9% (72.8% to 82.6%) | house kept a margin | 14,325 | 70.3% (65.7% to 74.2%) | house kept a margin |
| WIND | NO | Everyone | 54,418 | 95.1% (93.1% to 97.0%) | house kept a margin | 55,317 | 93.6% (91.8% to 95.5%) | house kept a margin |
| WIND | NO | Picker A | 10,113 | 106.4% (104.3% to 108.7%) | house lost | 0 | - | too few |
| WIND | NO | Picker B | 19,706 | 95.3% (93.1% to 97.4%) | house kept a margin | 19,899 | 93.1% (91.0% to 95.3%) | house kept a margin |
| CALM | YES | Everyone | 68,971 | 85.3% (79.6% to 91.5%) | house kept a margin | 68,971 | 80.8% (75.6% to 86.6%) | house kept a margin |
| CALM | YES | Picker A | 15,175 | 105.8% (95.5% to 115.7%) | cannot tell | 0 | - | too few |
| CALM | YES | Picker B | 16,914 | 87.3% (80.3% to 95.1%) | house kept a margin | 16,043 | 83.6% (77.4% to 90.2%) | house kept a margin |
| CALM | NO | Everyone | 68,368 | 93.5% (91.5% to 95.3%) | house kept a margin | 68,476 | 91.5% (89.6% to 93.3%) | house kept a margin |
| CALM | NO | Picker A | 13,027 | 98.9% (96.1% to 102.0%) | cannot tell | 0 | - | too few |
| CALM | NO | Picker B | 19,771 | 94.1% (92.1% to 95.9%) | house kept a margin | 18,626 | 92.5% (90.3% to 94.7%) | house kept a margin |
| MONSOON | YES | Everyone | 61,178 | 74.1% (70.0% to 77.8%) | house kept a margin | 61,178 | 69.7% (65.9% to 73.3%) | house kept a margin |
| MONSOON | YES | Picker A | 7,677 | 103.8% (92.8% to 116.0%) | cannot tell | 0 | - | too few |
| MONSOON | YES | Picker B | 9,971 | 81.6% (74.0% to 90.5%) | house kept a margin | 9,213 | 75.3% (67.3% to 84.9%) | house kept a margin |
| MONSOON | NO | Everyone | 60,435 | 91.6% (90.4% to 92.9%) | house kept a margin | 60,606 | 90.4% (89.1% to 91.7%) | house kept a margin |
| MONSOON | NO | Picker A | 4,794 | 95.0% (88.4% to 101.5%) | cannot tell | 0 | - | too few |
| MONSOON | NO | Picker B | 14,671 | 93.0% (91.5% to 94.5%) | house kept a margin | 14,271 | 91.3% (89.6% to 92.9%) | house kept a margin |
| DROUGHT | YES | Everyone | 63,892 | 84.7% (81.4% to 87.9%) | house kept a margin | 63,892 | 75.8% (73.0% to 78.5%) | house kept a margin |
| DROUGHT | YES | Picker A | 19,803 | 103.6% (97.0% to 110.1%) | cannot tell | 0 | - | too few |
| DROUGHT | YES | Picker B | 15,597 | 86.4% (82.8% to 90.7%) | house kept a margin | 12,743 | 78.0% (74.3% to 82.0%) | house kept a margin |
| DROUGHT | NO | Everyone | 63,340 | 93.6% (92.6% to 94.7%) | house kept a margin | 63,731 | 93.0% (91.9% to 94.1%) | house kept a margin |
| DROUGHT | NO | Picker A | 8,865 | 102.5% (99.8% to 105.8%) | cannot tell | 0 | - | too few |
| DROUGHT | NO | Picker B | 18,923 | 94.3% (92.2% to 96.4%) | house kept a margin | 20,064 | 93.0% (90.8% to 95.2%) | house kept a margin |
| SWING | YES | Everyone | 64,883 | 77.7% (72.6% to 82.4%) | house kept a margin | 64,883 | 73.4% (68.8% to 77.6%) | house kept a margin |
| SWING | YES | Picker A | 9,407 | 113.5% (107.6% to 119.9%) | house lost | 0 | - | too few |
| SWING | YES | Picker B | 13,467 | 76.5% (71.0% to 81.9%) | house kept a margin | 12,097 | 71.2% (65.5% to 77.5%) | house kept a margin |
| SWING | NO | Everyone | 63,707 | 90.4% (88.7% to 92.2%) | house kept a margin | 64,696 | 88.9% (87.4% to 90.6%) | house kept a margin |
| SWING | NO | Picker A | 6,690 | 102.2% (98.7% to 105.5%) | cannot tell | 0 | - | too few |
| SWING | NO | Picker B | 18,356 | 90.9% (89.3% to 92.5%) | house kept a margin | 18,556 | 89.4% (88.2% to 90.9%) | house kept a margin |
| RAIN-1DMAX | YES | Everyone | 76,441 | 80.8% (77.7% to 83.8%) | house kept a margin | 76,441 | 76.1% (73.4% to 78.8%) | house kept a margin |
| RAIN-1DMAX | YES | Picker A | 11,069 | 118.2% (110.4% to 126.2%) | house lost | 0 | - | too few |
| RAIN-1DMAX | YES | Picker B | 15,832 | 80.2% (74.9% to 87.0%) | house kept a margin | 14,533 | 74.3% (69.2% to 80.2%) | house kept a margin |
| RAIN-1DMAX | NO | Everyone | 74,897 | 89.3% (88.3% to 90.3%) | house kept a margin | 76,306 | 87.8% (86.8% to 88.8%) | house kept a margin |
| RAIN-1DMAX | NO | Picker A | 8,081 | 99.2% (96.3% to 102.3%) | cannot tell | 0 | - | too few |
| RAIN-1DMAX | NO | Picker B | 21,733 | 89.8% (88.4% to 91.2%) | house kept a margin | 22,277 | 88.7% (87.5% to 89.8%) | house kept a margin |
| SNOW-1DMAX | YES | Everyone | 24,098 | 65.3% (59.7% to 70.8%) | house kept a margin | 24,098 | 60.9% (55.7% to 66.8%) | house kept a margin |
| SNOW-1DMAX | YES | Picker A | 3,540 | 95.4% (85.0% to 108.0%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | YES | Picker B | 4,357 | 67.9% (62.0% to 74.6%) | house kept a margin | 3,957 | 63.4% (57.6% to 70.6%) | house kept a margin |
| SNOW-1DMAX | NO | Everyone | 23,433 | 93.8% (92.2% to 95.4%) | house kept a margin | 23,984 | 92.6% (90.9% to 94.2%) | house kept a margin |
| SNOW-1DMAX | NO | Picker A | 2,039 | 104.6% (99.3% to 109.9%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | NO | Picker B | 7,509 | 93.9% (92.5% to 95.4%) | house kept a margin | 7,833 | 93.3% (91.7% to 94.9%) | house kept a margin |
| HEAT-JUMP | YES | Everyone | 61,821 | 75.1% (72.4% to 77.7%) | house kept a margin | 61,821 | 70.7% (68.2% to 73.1%) | house kept a margin |
| HEAT-JUMP | YES | Picker A | 9,191 | 113.0% (108.9% to 117.3%) | house lost | 0 | - | too few |
| HEAT-JUMP | YES | Picker B | 12,003 | 74.8% (70.7% to 79.1%) | house kept a margin | 10,805 | 66.1% (61.6% to 71.0%) | house kept a margin |
| HEAT-JUMP | NO | Everyone | 60,585 | 91.3% (90.4% to 92.3%) | house kept a margin | 61,614 | 90.0% (89.2% to 90.9%) | house kept a margin |
| HEAT-JUMP | NO | Picker A | 5,645 | 102.8% (98.2% to 107.5%) | cannot tell | 0 | - | too few |
| HEAT-JUMP | NO | Picker B | 18,195 | 91.8% (90.5% to 92.9%) | house kept a margin | 18,420 | 90.5% (89.6% to 91.3%) | house kept a margin |
| COLD-DROP | YES | Everyone | 59,728 | 73.3% (68.5% to 78.9%) | house kept a margin | 59,728 | 68.4% (63.8% to 73.7%) | house kept a margin |
| COLD-DROP | YES | Picker A | 9,878 | 106.6% (97.3% to 116.9%) | cannot tell | 0 | - | too few |
| COLD-DROP | YES | Picker B | 11,447 | 75.0% (69.9% to 80.3%) | house kept a margin | 10,448 | 68.3% (63.4% to 73.2%) | house kept a margin |
| COLD-DROP | NO | Everyone | 58,595 | 91.9% (89.8% to 93.6%) | house kept a margin | 59,503 | 90.8% (88.9% to 92.4%) | house kept a margin |
| COLD-DROP | NO | Picker A | 5,440 | 106.1% (103.3% to 108.5%) | house lost | 0 | - | too few |
| COLD-DROP | NO | Picker B | 17,136 | 92.9% (90.8% to 94.9%) | house kept a margin | 17,530 | 91.2% (89.2% to 93.1%) | house kept a margin |
| WIND-JUMP | YES | Everyone | 52,482 | 73.4% (69.1% to 77.8%) | house kept a margin | 52,482 | 70.7% (66.7% to 75.0%) | house kept a margin |
| WIND-JUMP | YES | Picker A | 5,802 | 113.3% (104.8% to 121.8%) | house lost | 0 | - | too few |
| WIND-JUMP | YES | Picker B | 10,399 | 72.9% (68.2% to 77.6%) | house kept a margin | 9,718 | 66.7% (62.7% to 70.9%) | house kept a margin |
| WIND-JUMP | NO | Everyone | 51,556 | 91.9% (90.2% to 93.4%) | house kept a margin | 52,315 | 90.3% (88.7% to 91.7%) | house kept a margin |
| WIND-JUMP | NO | Picker A | 5,406 | 104.7% (101.5% to 107.9%) | house lost | 0 | - | too few |
| WIND-JUMP | NO | Picker B | 14,840 | 92.4% (91.0% to 93.8%) | house kept a margin | 14,719 | 91.1% (89.8% to 92.4%) | house kept a margin |
| RAIN-RUN | YES | Everyone | 68,290 | 75.8% (72.4% to 79.1%) | house kept a margin | 68,290 | 64.8% (61.9% to 67.6%) | house kept a margin |
| RAIN-RUN | YES | Picker A | 21,231 | 96.1% (89.5% to 102.6%) | cannot tell | 0 | - | too few |
| RAIN-RUN | YES | Picker B | 12,515 | 79.8% (75.8% to 83.8%) | house kept a margin | 9,294 | 73.0% (68.6% to 77.8%) | house kept a margin |
| RAIN-RUN | NO | Everyone | 66,989 | 91.0% (89.9% to 92.2%) | house kept a margin | 67,940 | 90.9% (89.6% to 92.2%) | house kept a margin |
| RAIN-RUN | NO | Picker A | 4,310 | 89.1% (85.4% to 93.2%) | house kept a margin | 0 | - | too few |
| RAIN-RUN | NO | Picker B | 19,180 | 92.4% (90.8% to 94.1%) | house kept a margin | 21,008 | 91.8% (90.1% to 93.5%) | house kept a margin |
| DRY-RUN | YES | Everyone | 68,914 | 75.5% (72.2% to 79.0%) | house kept a margin | 68,914 | 69.3% (66.5% to 72.2%) | house kept a margin |
| DRY-RUN | YES | Picker A | 11,462 | 97.0% (92.0% to 102.5%) | cannot tell | 0 | - | too few |
| DRY-RUN | YES | Picker B | 10,585 | 75.5% (69.7% to 81.1%) | house kept a margin | 9,399 | 69.1% (63.6% to 74.5%) | house kept a margin |
| DRY-RUN | NO | Everyone | 67,942 | 91.2% (90.0% to 92.3%) | house kept a margin | 68,688 | 90.3% (89.2% to 91.4%) | house kept a margin |
| DRY-RUN | NO | Picker A | 5,355 | 100.8% (97.9% to 103.7%) | cannot tell | 0 | - | too few |
| DRY-RUN | NO | Picker B | 17,986 | 92.3% (91.3% to 93.5%) | house kept a margin | 18,686 | 91.6% (90.6% to 92.8%) | house kept a margin |

House lost in window b: H-1.0: COLD NO vs Picker A: 113.3% (110.0% to 116.6%); COLD NO vs Picker B: 102.9% (100.7% to 104.8%); RAIN YES vs Picker A: 108.7% (102.0% to 117.6%); WIND NO vs Picker A: 106.4% (104.3% to 108.7%); SWING YES vs Picker A: 113.5% (107.6% to 119.9%); RAIN-1DMAX YES vs Picker A: 118.2% (110.4% to 126.2%); HEAT-JUMP YES vs Picker A: 113.0% (108.9% to 117.3%); COLD-DROP NO vs Picker A: 106.1% (103.3% to 108.5%); WIND-JUMP YES vs Picker A: 113.3% (104.8% to 121.8%); WIND-JUMP NO vs Picker A: 104.7% (101.5% to 107.9%). H-2.0: no cell.

## Window c: 7 days starting 3 days after the sale date (close-in) (simulated)

Kept to measure a past-weather price close in. No forecast buyer is in this test, so these numbers are the easy case.

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 73,753 | 85.2% (80.0% to 90.7%) | house kept a margin | 73,753 | 79.8% (74.4% to 85.0%) | house kept a margin |
| HEAT | YES | Picker A | 5,079 | 93.7% (79.8% to 105.8%) | cannot tell | 0 | - | too few |
| HEAT | YES | Picker B | 11,380 | 98.9% (91.9% to 106.3%) | cannot tell | 8,482 | 93.9% (86.3% to 101.6%) | cannot tell |
| HEAT | NO | Everyone | 73,543 | 90.8% (89.1% to 92.6%) | house kept a margin | 73,435 | 88.3% (86.4% to 90.3%) | house kept a margin |
| HEAT | NO | Picker A | 11,081 | 85.6% (81.4% to 90.5%) | house kept a margin | 0 | - | too few |
| HEAT | NO | Picker B | 14,263 | 93.7% (92.4% to 95.0%) | house kept a margin | 12,522 | 93.2% (91.7% to 94.8%) | house kept a margin |
| COLD | YES | Everyone | 73,272 | 55.8% (50.8% to 61.4%) | house kept a margin | 73,272 | 44.0% (39.4% to 49.1%) | house kept a margin |
| COLD | YES | Picker A | 36,540 | 55.9% (50.5% to 62.1%) | house kept a margin | 0 | - | too few |
| COLD | YES | Picker B | 5,788 | 69.9% (62.6% to 76.7%) | house kept a margin | 3,661 | 64.8% (55.5% to 73.2%) | house kept a margin |
| COLD | NO | Everyone | 72,990 | 99.9% (98.2% to 101.5%) | cannot tell | 72,650 | 98.3% (96.5% to 99.8%) | house kept a margin |
| COLD | NO | Picker A | 726 | 108.9% (102.2% to 115.2%) | house lost | 0 | - | too few |
| COLD | NO | Picker B | 21,152 | 100.8% (98.9% to 102.5%) | cannot tell | 16,707 | 99.0% (97.2% to 100.4%) | cannot tell |
| RAIN | YES | Everyone | 76,244 | 77.4% (75.3% to 79.5%) | house kept a margin | 76,244 | 73.5% (71.3% to 75.6%) | house kept a margin |
| RAIN | YES | Picker A | 7,414 | 94.1% (88.7% to 101.8%) | cannot tell | 0 | - | too few |
| RAIN | YES | Picker B | 8,658 | 83.5% (77.5% to 90.2%) | house kept a margin | 7,616 | 81.0% (74.8% to 88.6%) | house kept a margin |
| RAIN | NO | Everyone | 76,233 | 93.1% (92.5% to 93.8%) | house kept a margin | 76,238 | 92.4% (91.7% to 93.1%) | house kept a margin |
| RAIN | NO | Picker A | 3,294 | 95.7% (89.6% to 100.9%) | cannot tell | 0 | - | too few |
| RAIN | NO | Picker B | 9,444 | 92.8% (91.6% to 94.1%) | house kept a margin | 8,806 | 91.0% (89.4% to 92.5%) | house kept a margin |
| DRY | YES | Everyone | 47,026 | 81.0% (79.5% to 82.4%) | house kept a margin | 47,026 | 76.4% (75.0% to 77.8%) | house kept a margin |
| DRY | YES | Picker A | 7,159 | 86.8% (82.3% to 91.8%) | house kept a margin | 0 | - | too few |
| DRY | YES | Picker B | 5,793 | 85.2% (81.8% to 89.1%) | house kept a margin | 5,102 | 79.7% (76.4% to 82.8%) | house kept a margin |
| DRY | NO | Everyone | 46,967 | 92.5% (92.0% to 93.2%) | house kept a margin | 46,823 | 91.5% (91.0% to 92.2%) | house kept a margin |
| DRY | NO | Picker A | 3,944 | 97.5% (94.5% to 100.5%) | cannot tell | 0 | - | too few |
| DRY | NO | Picker B | 6,750 | 94.4% (92.9% to 96.0%) | house kept a margin | 6,693 | 93.7% (91.3% to 95.9%) | house kept a margin |
| SNOW | YES | Everyone | 18,565 | 68.5% (63.3% to 73.7%) | house kept a margin | 18,565 | 65.0% (59.9% to 70.2%) | house kept a margin |
| SNOW | YES | Picker A | 1,543 | 91.5% (79.9% to 105.9%) | cannot tell | 0 | - | too few |
| SNOW | YES | Picker B | 1,892 | 83.5% (73.9% to 93.2%) | house kept a margin | 1,806 | 83.1% (73.3% to 93.0%) | house kept a margin |
| SNOW | NO | Everyone | 18,523 | 95.0% (93.8% to 96.4%) | house kept a margin | 18,529 | 94.2% (93.0% to 95.4%) | house kept a margin |
| SNOW | NO | Picker A | 910 | 92.4% (86.6% to 98.3%) | house kept a margin | 0 | - | too few |
| SNOW | NO | Picker B | 3,093 | 97.0% (95.8% to 98.3%) | house kept a margin | 3,000 | 96.0% (94.4% to 97.6%) | house kept a margin |
| WIND | YES | Everyone | 63,985 | 75.3% (72.3% to 78.6%) | house kept a margin | 63,985 | 71.4% (68.4% to 74.5%) | house kept a margin |
| WIND | YES | Picker A | 6,854 | 94.5% (90.1% to 98.8%) | house kept a margin | 0 | - | too few |
| WIND | YES | Picker B | 7,895 | 79.8% (76.3% to 83.4%) | house kept a margin | 6,575 | 75.4% (72.5% to 78.8%) | house kept a margin |
| WIND | NO | Everyone | 63,835 | 94.1% (93.0% to 95.2%) | house kept a margin | 63,826 | 93.4% (92.4% to 94.4%) | house kept a margin |
| WIND | NO | Picker A | 2,529 | 104.1% (101.0% to 107.2%) | house lost | 0 | - | too few |
| WIND | NO | Picker B | 11,409 | 95.0% (93.4% to 96.7%) | house kept a margin | 11,023 | 93.7% (92.1% to 95.5%) | house kept a margin |
| CALM | YES | Everyone | 77,163 | 79.2% (76.6% to 82.0%) | house kept a margin | 77,163 | 77.2% (74.7% to 79.8%) | house kept a margin |
| CALM | YES | Picker A | 4,505 | 97.4% (92.0% to 102.2%) | cannot tell | 0 | - | too few |
| CALM | YES | Picker B | 8,230 | 86.0% (80.9% to 91.1%) | house kept a margin | 8,014 | 83.0% (78.1% to 88.6%) | house kept a margin |
| CALM | NO | Everyone | 77,075 | 92.7% (91.8% to 93.5%) | house kept a margin | 76,955 | 91.4% (90.6% to 92.3%) | house kept a margin |
| CALM | NO | Picker A | 5,479 | 96.2% (94.2% to 98.1%) | house kept a margin | 0 | - | too few |
| CALM | NO | Picker B | 8,133 | 92.7% (90.1% to 95.0%) | house kept a margin | 6,964 | 91.1% (89.0% to 93.0%) | house kept a margin |
| MONSOON | YES | Everyone | 27,696 | 67.4% (61.7% to 74.1%) | house kept a margin | 27,696 | 66.2% (60.9% to 72.4%) | house kept a margin |
| MONSOON | YES | Picker A | 651 | 90.6% (77.3% to 102.8%) | cannot tell | 0 | - | too few |
| MONSOON | YES | Picker B | 2,421 | 94.9% (71.0% to 121.7%) | cannot tell | 2,384 | 93.7% (68.4% to 121.5%) | cannot tell |
| MONSOON | NO | Everyone | 27,551 | 94.5% (93.4% to 95.6%) | house kept a margin | 27,445 | 93.5% (92.4% to 94.6%) | house kept a margin |
| MONSOON | NO | Picker A | 1,234 | 84.1% (70.9% to 95.4%) | house kept a margin | 0 | - | too few |
| MONSOON | NO | Picker B | 3,696 | 95.8% (94.7% to 97.1%) | house kept a margin | 3,261 | 95.6% (94.4% to 96.8%) | house kept a margin |
| DROUGHT | YES | Everyone | 36,446 | 81.1% (79.5% to 82.8%) | house kept a margin | 36,446 | 76.8% (75.2% to 78.5%) | house kept a margin |
| DROUGHT | YES | Picker A | 5,754 | 85.9% (81.8% to 90.5%) | house kept a margin | 0 | - | too few |
| DROUGHT | YES | Picker B | 4,531 | 86.9% (83.3% to 90.8%) | house kept a margin | 4,000 | 80.5% (76.6% to 84.1%) | house kept a margin |
| DROUGHT | NO | Everyone | 36,383 | 92.9% (92.1% to 93.6%) | house kept a margin | 36,236 | 91.8% (91.0% to 92.5%) | house kept a margin |
| DROUGHT | NO | Picker A | 3,068 | 98.1% (95.2% to 101.3%) | cannot tell | 0 | - | too few |
| DROUGHT | NO | Picker B | 5,612 | 95.0% (92.6% to 97.2%) | house kept a margin | 5,541 | 93.9% (91.3% to 96.4%) | house kept a margin |
| SWING | YES | Everyone | 72,543 | 77.3% (74.2% to 80.3%) | house kept a margin | 72,543 | 74.6% (71.4% to 77.5%) | house kept a margin |
| SWING | YES | Picker A | 5,266 | 96.7% (91.5% to 102.1%) | cannot tell | 0 | - | too few |
| SWING | YES | Picker B | 9,210 | 80.2% (76.1% to 84.1%) | house kept a margin | 8,315 | 76.3% (72.7% to 79.8%) | house kept a margin |
| SWING | NO | Everyone | 72,425 | 93.3% (92.3% to 94.3%) | house kept a margin | 72,452 | 92.2% (91.3% to 93.2%) | house kept a margin |
| SWING | NO | Picker A | 4,309 | 99.5% (96.5% to 102.4%) | cannot tell | 0 | - | too few |
| SWING | NO | Picker B | 12,021 | 94.2% (93.1% to 95.3%) | house kept a margin | 11,118 | 93.5% (92.5% to 94.7%) | house kept a margin |
| RAIN-1DMAX | YES | Everyone | 75,444 | 78.1% (75.8% to 80.0%) | house kept a margin | 75,444 | 75.2% (73.0% to 77.1%) | house kept a margin |
| RAIN-1DMAX | YES | Picker A | 5,993 | 95.5% (90.6% to 101.1%) | cannot tell | 0 | - | too few |
| RAIN-1DMAX | YES | Picker B | 9,679 | 83.1% (78.1% to 88.8%) | house kept a margin | 8,915 | 79.3% (74.2% to 85.5%) | house kept a margin |
| RAIN-1DMAX | NO | Everyone | 75,409 | 92.9% (92.3% to 93.5%) | house kept a margin | 75,394 | 91.9% (91.3% to 92.5%) | house kept a margin |
| RAIN-1DMAX | NO | Picker A | 4,350 | 101.8% (99.0% to 104.3%) | cannot tell | 0 | - | too few |
| RAIN-1DMAX | NO | Picker B | 12,174 | 93.4% (92.2% to 94.5%) | house kept a margin | 11,078 | 92.0% (90.9% to 92.9%) | house kept a margin |
| SNOW-1DMAX | YES | Everyone | 17,844 | 68.0% (62.3% to 74.0%) | house kept a margin | 17,844 | 65.2% (59.4% to 71.4%) | house kept a margin |
| SNOW-1DMAX | YES | Picker A | 1,206 | 89.9% (74.9% to 105.1%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | YES | Picker B | 1,931 | 83.4% (74.2% to 92.2%) | house kept a margin | 1,811 | 77.0% (68.3% to 85.5%) | house kept a margin |
| SNOW-1DMAX | NO | Everyone | 17,791 | 95.1% (93.7% to 96.5%) | house kept a margin | 17,802 | 94.1% (92.7% to 95.5%) | house kept a margin |
| SNOW-1DMAX | NO | Picker A | 969 | 96.1% (90.8% to 102.1%) | cannot tell | 0 | - | too few |
| SNOW-1DMAX | NO | Picker B | 3,347 | 96.1% (94.4% to 97.7%) | house kept a margin | 3,202 | 95.4% (93.8% to 96.9%) | house kept a margin |
| HEAT-JUMP | YES | Everyone | 71,955 | 77.4% (75.0% to 79.6%) | house kept a margin | 71,955 | 74.7% (72.5% to 76.9%) | house kept a margin |
| HEAT-JUMP | YES | Picker A | 4,581 | 98.9% (94.6% to 103.2%) | cannot tell | 0 | - | too few |
| HEAT-JUMP | YES | Picker B | 7,720 | 79.1% (76.2% to 82.1%) | house kept a margin | 6,877 | 76.0% (72.7% to 79.4%) | house kept a margin |
| HEAT-JUMP | NO | Everyone | 71,850 | 93.4% (92.7% to 94.1%) | house kept a margin | 71,854 | 92.5% (91.9% to 93.1%) | house kept a margin |
| HEAT-JUMP | NO | Picker A | 3,003 | 99.9% (97.8% to 102.0%) | cannot tell | 0 | - | too few |
| HEAT-JUMP | NO | Picker B | 10,692 | 94.2% (93.3% to 95.1%) | house kept a margin | 9,851 | 93.1% (92.3% to 93.9%) | house kept a margin |
| COLD-DROP | YES | Everyone | 66,821 | 74.6% (71.9% to 77.1%) | house kept a margin | 66,821 | 71.5% (69.0% to 74.0%) | house kept a margin |
| COLD-DROP | YES | Picker A | 4,549 | 92.0% (86.4% to 97.9%) | house kept a margin | 0 | - | too few |
| COLD-DROP | YES | Picker B | 6,366 | 81.2% (76.1% to 85.8%) | house kept a margin | 5,672 | 75.8% (71.7% to 79.7%) | house kept a margin |
| COLD-DROP | NO | Everyone | 66,750 | 94.1% (93.4% to 94.9%) | house kept a margin | 66,632 | 93.5% (92.8% to 94.3%) | house kept a margin |
| COLD-DROP | NO | Picker A | 1,753 | 99.3% (95.6% to 103.0%) | cannot tell | 0 | - | too few |
| COLD-DROP | NO | Picker B | 9,226 | 95.0% (94.1% to 96.0%) | house kept a margin | 8,871 | 94.1% (93.2% to 95.1%) | house kept a margin |
| WIND-JUMP | YES | Everyone | 63,167 | 76.5% (73.9% to 79.4%) | house kept a margin | 63,167 | 74.4% (72.0% to 77.1%) | house kept a margin |
| WIND-JUMP | YES | Picker A | 3,112 | 99.8% (93.3% to 105.9%) | cannot tell | 0 | - | too few |
| WIND-JUMP | YES | Picker B | 6,394 | 82.4% (79.0% to 85.1%) | house kept a margin | 5,752 | 77.6% (74.9% to 80.3%) | house kept a margin |
| WIND-JUMP | NO | Everyone | 63,080 | 93.7% (92.8% to 94.6%) | house kept a margin | 62,917 | 92.9% (92.1% to 93.7%) | house kept a margin |
| WIND-JUMP | NO | Picker A | 2,065 | 101.0% (97.3% to 104.7%) | cannot tell | 0 | - | too few |
| WIND-JUMP | NO | Picker B | 8,983 | 93.8% (92.7% to 95.1%) | house kept a margin | 8,486 | 92.9% (91.7% to 94.4%) | house kept a margin |
| RAIN-RUN | YES | Everyone | 65,858 | 77.5% (75.2% to 79.7%) | house kept a margin | 65,858 | 69.9% (67.9% to 71.9%) | house kept a margin |
| RAIN-RUN | YES | Picker A | 12,898 | 92.6% (87.6% to 98.5%) | house kept a margin | 0 | - | too few |
| RAIN-RUN | YES | Picker B | 6,949 | 85.9% (82.7% to 89.0%) | house kept a margin | 4,838 | 81.1% (77.5% to 84.6%) | house kept a margin |
| RAIN-RUN | NO | Everyone | 65,787 | 93.3% (92.6% to 94.0%) | house kept a margin | 65,840 | 93.2% (92.5% to 93.9%) | house kept a margin |
| RAIN-RUN | NO | Picker A | 2,308 | 90.2% (86.0% to 93.4%) | house kept a margin | 0 | - | too few |
| RAIN-RUN | NO | Picker B | 8,111 | 93.4% (91.9% to 94.8%) | house kept a margin | 8,656 | 92.5% (90.7% to 94.1%) | house kept a margin |
| DRY-RUN | YES | Everyone | 47,626 | 80.1% (78.1% to 82.0%) | house kept a margin | 47,626 | 75.5% (73.7% to 77.3%) | house kept a margin |
| DRY-RUN | YES | Picker A | 6,171 | 81.6% (77.8% to 85.4%) | house kept a margin | 0 | - | too few |
| DRY-RUN | YES | Picker B | 5,191 | 83.1% (79.7% to 87.1%) | house kept a margin | 4,514 | 81.5% (77.8% to 85.1%) | house kept a margin |
| DRY-RUN | NO | Everyone | 47,616 | 92.5% (91.8% to 93.3%) | house kept a margin | 47,625 | 91.6% (90.9% to 92.4%) | house kept a margin |
| DRY-RUN | NO | Picker A | 2,995 | 97.6% (95.3% to 99.5%) | house kept a margin | 0 | - | too few |
| DRY-RUN | NO | Picker B | 5,795 | 94.3% (92.9% to 95.7%) | house kept a margin | 5,786 | 94.4% (93.0% to 95.8%) | house kept a margin |

House lost in window c: H-1.0: COLD NO vs Picker A: 108.9% (102.2% to 115.2%); WIND NO vs Picker A: 104.1% (101.0% to 107.2%). H-2.0: no cell.

## Window d: 6 hours from 12:00 UTC two days after the sale date (simulated)

The 20 hourly places; sale dates from 2021 only. HH-1.0 beside HH-2.0. Does not enter the verdict.

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 17,591 | 76.0% (70.4% to 82.1%) | house kept a margin | 17,591 | 69.5% (64.2% to 75.6%) | house kept a margin |
| HEAT | YES | Picker A | 1,714 | 78.0% (65.0% to 96.8%) | house kept a margin | 0 | - | too few |
| HEAT | YES | Picker B | 528 | 80.0% (68.1% to 92.4%) | house kept a margin | 162 | 72.2% (59.0% to 79.5%) | house kept a margin |
| HEAT | NO | Everyone | 17,591 | 94.0% (92.1% to 95.6%) | house kept a margin | 17,589 | 93.3% (91.3% to 95.0%) | house kept a margin |
| HEAT | NO | Picker A | 169 | 84.0% (69.4% to 99.0%) | house kept a margin | 0 | - | too few |
| HEAT | NO | Picker B | 646 | 95.6% (84.5% to 102.3%) | cannot tell | 314 | 93.0% (76.5% to 101.9%) | cannot tell |
| COLD | YES | Everyone | 17,738 | 74.7% (68.7% to 82.5%) | house kept a margin | 17,738 | 67.5% (62.1% to 74.6%) | house kept a margin |
| COLD | YES | Picker A | 2,492 | 65.1% (54.6% to 78.8%) | house kept a margin | 0 | - | too few |
| COLD | YES | Picker B | 740 | 83.2% (66.5% to 101.4%) | cannot tell | 276 | 74.3% (51.1% to 91.3%) | house kept a margin |
| COLD | NO | Everyone | 17,738 | 94.3% (92.0% to 96.2%) | house kept a margin | 17,735 | 93.8% (91.4% to 95.7%) | house kept a margin |
| COLD | NO | Picker A | 150 | 91.1% (75.2% to 113.8%) | cannot tell | 0 | - | too few |
| COLD | NO | Picker B | 404 | 88.2% (80.3% to 93.5%) | house kept a margin | 162 | 85.4% (81.2% to 92.8%) | house kept a margin |
| RAIN | YES | Everyone | 7,048 | 50.6% (41.5% to 58.7%) | house kept a margin | 7,048 | 49.3% (40.7% to 57.4%) | house kept a margin |
| RAIN | YES | Picker A | 0 | - | too few | 0 | - | too few |
| RAIN | YES | Picker B | 0 | - | too few | 0 | - | too few |
| RAIN | NO | Everyone | 7,048 | 96.1% (95.1% to 97.2%) | house kept a margin | 7,047 | 95.8% (94.7% to 96.9%) | house kept a margin |
| RAIN | NO | Picker A | 0 | - | too few | 0 | - | too few |
| RAIN | NO | Picker B | 7 | 86.6% (80.8% to 101.0%) | too few | 7 | 86.6% (80.8% to 101.0%) | too few |
| WIND | YES | Everyone | 15,959 | 82.9% (76.6% to 88.5%) | house kept a margin | 15,959 | 79.9% (73.7% to 85.3%) | house kept a margin |
| WIND | YES | Picker A | 33 | 124.3% (83.0% to 150.2%) | too few | 0 | - | too few |
| WIND | YES | Picker B | 167 | 88.4% (61.9% to 115.8%) | cannot tell | 39 | 84.7% (65.5% to 246.9%) | too few |
| WIND | NO | Everyone | 15,959 | 91.7% (90.3% to 93.6%) | house kept a margin | 15,959 | 91.1% (89.7% to 92.8%) | house kept a margin |
| WIND | NO | Picker A | 23 | 89.1% (62.9% to 138.3%) | too few | 0 | - | too few |
| WIND | NO | Picker B | 28 | 85.0% (66.3% to 99.7%) | too few | 4 | 64.5% (0.0% to 141.6%) | too few |
| RAIN-1H | YES | Everyone | 7,851 | 52.7% (43.9% to 61.7%) | house kept a margin | 7,851 | 51.2% (42.4% to 60.5%) | house kept a margin |
| RAIN-1H | YES | Picker A | 0 | - | too few | 0 | - | too few |
| RAIN-1H | YES | Picker B | 3 | 0.0% (0.0% to 0.0%) | too few | 0 | - | too few |
| RAIN-1H | NO | Everyone | 7,851 | 96.0% (94.7% to 97.3%) | house kept a margin | 7,851 | 95.7% (94.5% to 96.9%) | house kept a margin |
| RAIN-1H | NO | Picker A | 0 | - | too few | 0 | - | too few |
| RAIN-1H | NO | Picker B | 8 | 80.3% (65.3% to 101.0%) | too few | 6 | 84.2% (80.8% to 101.0%) | too few |
| TEMP-3H | YES | Everyone | 16,777 | 82.9% (80.1% to 86.1%) | house kept a margin | 16,777 | 79.6% (76.8% to 82.6%) | house kept a margin |
| TEMP-3H | YES | Picker A | 213 | 75.0% (48.5% to 98.7%) | house kept a margin | 0 | - | too few |
| TEMP-3H | YES | Picker B | 235 | 99.0% (89.5% to 110.2%) | cannot tell | 66 | 92.5% (73.3% to 108.8%) | too few |
| TEMP-3H | NO | Everyone | 16,777 | 91.9% (90.9% to 92.9%) | house kept a margin | 16,776 | 91.2% (90.1% to 92.2%) | house kept a margin |
| TEMP-3H | NO | Picker A | 72 | 93.1% (73.2% to 117.7%) | too few | 0 | - | too few |
| TEMP-3H | NO | Picker B | 107 | 73.2% (45.5% to 96.1%) | house kept a margin | 28 | 64.9% (36.0% to 97.7%) | too few |
| WIND-1H | YES | Everyone | 17,437 | 75.4% (73.8% to 77.1%) | house kept a margin | 17,437 | 73.5% (71.9% to 75.1%) | house kept a margin |
| WIND-1H | YES | Picker A | 19 | 92.4% (37.5% to 128.9%) | too few | 0 | - | too few |
| WIND-1H | YES | Picker B | 17 | 127.8% (0.0% to 177.9%) | too few | 1 | 0.0% (0.0% to 0.0%) | too few |
| WIND-1H | NO | Everyone | 17,437 | 94.1% (93.6% to 94.7%) | house kept a margin | 17,437 | 93.5% (93.0% to 94.1%) | house kept a margin |
| WIND-1H | NO | Picker A | 2 | 79.7% (0.0% to 160.3%) | too few | 0 | - | too few |
| WIND-1H | NO | Picker B | 31 | 91.6% (73.0% to 114.7%) | too few | 9 | 108.3% (32.4% to 125.8%) | too few |
| PRESSURE-3H | YES | Everyone | 13,859 | 75.4% (68.1% to 80.7%) | house kept a margin | 13,859 | 73.3% (66.3% to 78.4%) | house kept a margin |
| PRESSURE-3H | YES | Picker A | 22 | 55.7% (12.7% to 130.9%) | too few | 0 | - | too few |
| PRESSURE-3H | YES | Picker B | 16 | 50.1% (0.0% to 122.4%) | too few | 1 | 0.0% (0.0% to 0.0%) | too few |
| PRESSURE-3H | NO | Everyone | 13,859 | 94.0% (92.6% to 96.2%) | house kept a margin | 13,858 | 93.4% (91.9% to 95.5%) | house kept a margin |
| PRESSURE-3H | NO | Picker A | 17 | 31.3% (8.5% to 55.9%) | too few | 0 | - | too few |
| PRESSURE-3H | NO | Picker B | 23 | 108.2% (92.4% to 138.5%) | too few | 5 | 98.6% (83.0% to 152.2%) | too few |

House lost in window d: H-1.0: no cell. H-2.0: no cell.

## Window e: 24 hours from 00:00 UTC two days after the sale date (simulated)

The 20 hourly places; sale dates from 2021 only. HH-1.0 beside HH-2.0. Does not enter the verdict.

| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |
|---|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 17,768 | 78.6% (73.8% to 84.1%) | house kept a margin | 17,768 | 72.0% (67.3% to 77.0%) | house kept a margin |
| HEAT | YES | Picker A | 1,763 | 82.7% (72.1% to 96.4%) | house kept a margin | 0 | - | too few |
| HEAT | YES | Picker B | 707 | 80.7% (67.2% to 94.8%) | house kept a margin | 214 | 82.8% (57.5% to 108.3%) | cannot tell |
| HEAT | NO | Everyone | 17,766 | 93.1% (91.4% to 94.6%) | house kept a margin | 17,764 | 92.5% (90.7% to 94.0%) | house kept a margin |
| HEAT | NO | Picker A | 171 | 87.6% (67.5% to 102.9%) | cannot tell | 0 | - | too few |
| HEAT | NO | Picker B | 654 | 92.0% (83.6% to 98.1%) | house kept a margin | 334 | 90.4% (79.0% to 97.7%) | house kept a margin |
| COLD | YES | Everyone | 17,734 | 74.1% (67.9% to 82.6%) | house kept a margin | 17,734 | 66.9% (61.2% to 74.5%) | house kept a margin |
| COLD | YES | Picker A | 2,454 | 61.6% (49.4% to 75.6%) | house kept a margin | 0 | - | too few |
| COLD | YES | Picker B | 784 | 83.3% (65.9% to 98.6%) | house kept a margin | 309 | 78.0% (52.0% to 98.3%) | house kept a margin |
| COLD | NO | Everyone | 17,731 | 94.5% (91.9% to 96.6%) | house kept a margin | 17,731 | 94.0% (91.5% to 96.1%) | house kept a margin |
| COLD | NO | Picker A | 140 | 86.5% (69.7% to 111.4%) | cannot tell | 0 | - | too few |
| COLD | NO | Picker B | 465 | 93.0% (85.6% to 98.2%) | house kept a margin | 185 | 87.4% (82.4% to 93.0%) | house kept a margin |
| RAIN | YES | Everyone | 13,017 | 65.0% (58.8% to 70.3%) | house kept a margin | 13,017 | 63.2% (57.2% to 68.2%) | house kept a margin |
| RAIN | YES | Picker A | 7 | 0.0% (0.0% to 0.0%) | too few | 0 | - | too few |
| RAIN | YES | Picker B | 1 | 221.7% (221.7% to 221.7%) | too few | 0 | - | too few |
| RAIN | NO | Everyone | 13,016 | 95.3% (94.3% to 96.7%) | house kept a margin | 13,017 | 94.7% (93.7% to 96.1%) | house kept a margin |
| RAIN | NO | Picker A | 4 | 104.8% (33.6% to 152.5%) | too few | 0 | - | too few |
| RAIN | NO | Picker B | 54 | 101.5% (95.0% to 112.0%) | too few | 17 | 109.7% (94.1% to 140.8%) | too few |
| WIND | YES | Everyone | 17,556 | 91.1% (85.0% to 96.9%) | house kept a margin | 17,556 | 87.4% (81.2% to 93.2%) | house kept a margin |
| WIND | YES | Picker A | 83 | 111.2% (67.1% to 137.8%) | too few | 0 | - | too few |
| WIND | YES | Picker B | 652 | 105.9% (99.0% to 118.5%) | cannot tell | 212 | 91.8% (79.9% to 108.3%) | cannot tell |
| WIND | NO | Everyone | 17,556 | 89.3% (87.5% to 91.0%) | house kept a margin | 17,556 | 88.7% (87.0% to 90.5%) | house kept a margin |
| WIND | NO | Picker A | 27 | 75.8% (54.2% to 101.8%) | too few | 0 | - | too few |
| WIND | NO | Picker B | 58 | 94.5% (68.9% to 115.9%) | too few | 14 | 72.6% (68.3% to 84.7%) | too few |
| RAIN-1H | YES | Everyone | 13,692 | 65.9% (60.2% to 70.8%) | house kept a margin | 13,692 | 64.0% (58.7% to 68.9%) | house kept a margin |
| RAIN-1H | YES | Picker A | 11 | 0.0% (0.0% to 0.0%) | too few | 0 | - | too few |
| RAIN-1H | YES | Picker B | 2 | 152.7% (0.0% to 220.3%) | too few | 0 | - | too few |
| RAIN-1H | NO | Everyone | 13,692 | 95.3% (94.2% to 96.6%) | house kept a margin | 13,692 | 94.7% (93.7% to 95.9%) | house kept a margin |
| RAIN-1H | NO | Picker A | 9 | 114.3% (73.2% to 151.3%) | too few | 0 | - | too few |
| RAIN-1H | NO | Picker B | 53 | 106.3% (98.1% to 117.0%) | too few | 19 | 102.6% (92.6% to 117.8%) | too few |
| TEMP-3H | YES | Everyone | 17,281 | 81.3% (78.1% to 84.6%) | house kept a margin | 17,281 | 78.4% (75.4% to 81.7%) | house kept a margin |
| TEMP-3H | YES | Picker A | 154 | 100.0% (76.5% to 114.6%) | cannot tell | 0 | - | too few |
| TEMP-3H | YES | Picker B | 245 | 91.0% (60.0% to 105.9%) | cannot tell | 70 | 87.9% (14.4% to 98.9%) | too few |
| TEMP-3H | NO | Everyone | 17,281 | 92.4% (91.3% to 93.5%) | house kept a margin | 17,281 | 91.8% (90.6% to 92.9%) | house kept a margin |
| TEMP-3H | NO | Picker A | 36 | 82.7% (57.8% to 125.0%) | too few | 0 | - | too few |
| TEMP-3H | NO | Picker B | 118 | 79.9% (57.8% to 91.2%) | house kept a margin | 32 | 81.9% (61.3% to 103.9%) | too few |
| WIND-1H | YES | Everyone | 17,669 | 76.9% (73.0% to 80.3%) | house kept a margin | 17,669 | 74.8% (71.0% to 78.2%) | house kept a margin |
| WIND-1H | YES | Picker A | 17 | 75.9% (9.8% to 163.6%) | too few | 0 | - | too few |
| WIND-1H | YES | Picker B | 21 | 72.5% (35.3% to 102.3%) | too few | 3 | 74.6% (74.6% to 74.6%) | too few |
| WIND-1H | NO | Everyone | 17,669 | 93.6% (92.4% to 94.7%) | house kept a margin | 17,669 | 93.0% (91.9% to 94.0%) | house kept a margin |
| WIND-1H | NO | Picker A | 7 | 86.9% (37.0% to 159.2%) | too few | 0 | - | too few |
| WIND-1H | NO | Picker B | 39 | 96.0% (74.6% to 103.7%) | too few | 5 | 95.9% (78.7% to 169.8%) | too few |
| PRESSURE-3H | YES | Everyone | 16,523 | 80.0% (74.2% to 85.5%) | house kept a margin | 16,523 | 77.5% (71.7% to 82.8%) | house kept a margin |
| PRESSURE-3H | YES | Picker A | 34 | 100.6% (68.8% to 134.2%) | too few | 0 | - | too few |
| PRESSURE-3H | YES | Picker B | 57 | 76.4% (36.1% to 116.7%) | too few | 1 | 0.0% (0.0% to 0.0%) | too few |
| PRESSURE-3H | NO | Everyone | 16,523 | 92.8% (91.1% to 94.7%) | house kept a margin | 16,523 | 92.2% (90.5% to 94.1%) | house kept a margin |
| PRESSURE-3H | NO | Picker A | 15 | 94.0% (68.9% to 119.0%) | too few | 0 | - | too few |
| PRESSURE-3H | NO | Picker B | 24 | 70.9% (39.5% to 88.3%) | too few | 5 | 86.8% (74.0% to 95.1%) | too few |

House lost in window e: H-1.0: no cell. H-2.0: no cell.

## Checks, all passed before any loss ratio was added up

- **(i) No look-ahead:** 200 random contracts; blanking every value on or after the sale date changed 0 of them (lines, both methods' chances, prices and offers, both pickers' chances); 0 differed from what the run stored.
- **(ii) The check can fail:** a leaky copy of the pricing (every sample cut after the window ends) was flagged on 200 of 200 (needed 100). The job's literal plant (the outcome copied into the days just before the sale date) changed 0.
- **(iii) Shuffled control**, each picker against each method, the 20 largest cells each (limit 1.00 points): Picker A vs H-1.0 largest 0.44; Picker B vs H-1.0 largest 0.26; Picker A vs H-2.0 took nothing, so there is no cell to test (addendum 1a); Picker B vs H-2.0 largest 0.15.
- **(iv) Money:** 19,152 cell-years recomputed from the row list; 0 differed.
- **(v) Parity with the venue:** 40 random contracts quoted by a real Venue through rfq (H-1.0 prices, the method the venue priced by during the run); 0 differed. The other method has no venue path in this run.
- **First run reproduced (reported, not a gate):** 512 H-1.0 cells of Everyone and Picker A compared with `summary.json` (offered, taken, collected, paid, loss ratio, interval, word); 0 differed.

## Counts (simulated)

- Windows priced: 1,304,056. Contracts (window x line): 3,296,333.
- **Trial count: 13,155,239 contract sides offered** (H-1.0 6,573,920, H-2.0 6,581,319). One full run.
- Taken: H-1.0: Picker A 795,156, Picker B 1,146,184; H-2.0: Picker A 0, Picker B 1,043,885.
- Void windows dropped: 988. Skipped: refused 0, closed 0, afterData 2,312, noLines 147,824, noChance 0.

## Limits

- Simulated. There is no real demand here: real buyers choose what to ask for, and nobody knows what they would choose.
- Neither picker has a forecast. The earlier study found a past-weather price loses to a forecast reader at every lead from 1 to 10 days. Windows c, d and e start 2 to 3 days after the sale date, so their numbers are the easy case.
- Picker B is one selective buyer, fixed before the run. A different buyer (another pool, a trend of its own, a forecast) may find what Picker B does not. Passing against Picker B is not passing against every buyer.
- Picker A against H-2.0 is not a test: its estimate is one end of the house's envelope.
- The daily tables are NASA POWER grid cells, not stations. The earlier study found POWER rain jumps from January 2026 and that October 2026 is off in every field; the second-read table leaves 2026 out.
- The hourly tables start in 2015, so HH-2.0 has no trend shift (fewer than 15 yearly means) and pools the same years as HH-1.0; it differs by the year weights and the envelope only. Hourly cells rest on 6 calendar years.
- The sample margin is fed the H-2.0 pool's year count (up to 20), though the year weights make it worth about 15 equal years (addendum 1, interpretation e).
- Windows from one sale date and the next overlap for window b, and places share weather. Resampling whole years covers the first; it does not cover everything places share within a year.
- One size ($100), a fresh vault, no inventory. Lines are the three H-1.0 suggested lines only.
- Many cells were read at once. A few "house lost" or "kept a margin" words can be chance; the pooled rows are the ones to lean on.
- The hourly station tables came through an archive whose terms are not cleared for commercial use (data/hourly/SOURCES.md). Prototype only.

