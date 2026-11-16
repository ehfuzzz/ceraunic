# Did the house's own prices hold up? Walk-forward backtest, all 21 markets

**Everything here is SIMULATED.** No real trade, buyer, maker or money. Prices are the venue's own past-weather prices (methods H and HH, forecast off), replayed over past weather. Loss ratio = paid out / collected, simulated; over 100% means the house lost. The interval is 95%, from resampling whole calendar years.

Rules: `tools/BACKTEST-RULES.md`, sha256 `4b7cc33805b1b9fd5bf31867eedaf97c03efbc86d809e2f96cc922b22e2dd983`, frozen 2026-11-11T12:29:29Z, before any outcome was read. Run finished 2026-11-11T12:48:47.563Z. Nothing was tuned.

## The answer (simulated)

Windows a and b pooled (7 days sold 21 days ahead, 30 days sold 30 days ahead), both sides, both buyers. Hourly velocity markets have window a only.

- **Holds (2):** RAIN-RUN, DRY-RUN.
- **Does not hold (19):** HEAT (YES vs picker), COLD (NO vs everyone; NO vs picker), RAIN (YES vs picker), DRY (YES vs picker; NO vs picker), SNOW (NO vs picker), WIND (YES vs picker; NO vs picker), CALM (YES vs picker), MONSOON (YES vs picker), DROUGHT (NO vs picker), SWING (YES vs picker; NO vs picker), RAIN-1DMAX (YES vs picker), SNOW-1DMAX (NO vs picker), HEAT-JUMP (YES vs picker; NO vs picker), COLD-DROP (YES vs picker; NO vs picker), WIND-JUMP (YES vs picker; NO vs picker), RAIN-1H (YES vs picker; NO vs picker), TEMP-3H (YES vs picker; NO vs picker), WIND-1H (NO vs picker), PRESSURE-3H (NO vs picker).
- **Not judged, a cell had too few contracts (0):** none.

**Where the house lost (simulated, interval wholly above 100%):**

- Windows a and b pooled: COLD NO vs Everyone: 102.2% (100.3% to 104.0%); COLD NO vs Picker: 112.3% (109.4% to 114.9%); WIND NO vs Picker: 105.3% (103.5% to 107.4%); SWING YES vs Picker: 108.1% (103.1% to 113.4%); RAIN-1DMAX YES vs Picker: 110.3% (103.9% to 116.8%); HEAT-JUMP YES vs Picker: 108.4% (105.9% to 111.1%); COLD-DROP NO vs Picker: 104.7% (102.0% to 107.0%); WIND-JUMP YES vs Picker: 108.4% (100.3% to 116.6%); WIND-JUMP NO vs Picker: 103.9% (100.9% to 106.6%); WIND-1H NO vs Picker: 108.2% (103.2% to 112.9%).
- Window c (7 days starting 3 days after the sale date (close-in)): COLD NO vs Picker: 108.9% (102.2% to 115.2%); WIND NO vs Picker: 104.1% (101.0% to 107.2%).
- Window d (6 hours from 12:00 UTC two days after the sale date): no cell.
- Window e (24 hours from 00:00 UTC two days after the sale date): no cell.

"Holds" and "does not hold" say what these numbers would imply for a market's tier. They are a suggestion for the owner. No tier, margin or limit was changed.

## Buyers

- **Everyone** buys every contract the house offers on that side.
- **Picker** buys only when its own chance beats the price plus the 1% fee. Its chance is a second past-weather estimate: every earlier year (not the latest 10), the window slid 30 days either way. It has no forecast.

## Windows a and b pooled, one table per family (simulated)

### Heat

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 141,059 | 141,059 | 91.6% (85.4% to 98.3%) | house kept a margin | 89.7% (83.6% to 95.1%) |
| HEAT | YES | Picker | 141,059 | 23,783 | 102.2% (91.2% to 112.7%) | cannot tell | 100.5% (89.6% to 110.5%) |
| HEAT | NO | Everyone | 140,039 | 140,039 | 92.5% (90.4% to 94.6%) | house kept a margin | 93.1% (91.5% to 95.0%) |
| HEAT | NO | Picker | 140,039 | 34,429 | 91.4% (87.7% to 95.8%) | house kept a margin | 92.5% (89.1% to 97.1%) |
| SWING | YES | Everyone | 137,428 | 137,428 | 76.6% (72.4% to 80.3%) | house kept a margin | 76.1% (71.9% to 80.0%) |
| SWING | YES | Picker | 137,428 | 13,694 | 108.1% (103.1% to 113.4%) | house lost | 108.2% (102.9% to 113.4%) |
| SWING | NO | Everyone | 136,133 | 136,133 | 91.8% (90.5% to 93.2%) | house kept a margin | 91.9% (90.6% to 93.3%) |
| SWING | NO | Picker | 136,133 | 10,198 | 101.5% (98.0% to 104.6%) | cannot tell | 102.4% (99.5% to 105.0%) |
| HEAT-JUMP | YES | Everyone | 133,778 | 133,778 | 75.5% (72.6% to 77.9%) | house kept a margin | 75.2% (72.5% to 77.7%) |
| HEAT-JUMP | YES | Picker | 133,778 | 12,865 | 108.4% (105.9% to 111.1%) | house lost | 108.5% (105.8% to 111.3%) |
| HEAT-JUMP | NO | Everyone | 132,427 | 132,427 | 92.2% (91.4% to 93.1%) | house kept a margin | 92.3% (91.5% to 93.3%) |
| HEAT-JUMP | NO | Picker | 132,427 | 8,088 | 101.7% (98.1% to 105.6%) | cannot tell | 102.2% (98.5% to 105.9%) |
| TEMP-3H | YES | Everyone | 16,266 | 16,266 | 77.1% (70.1% to 84.6%) | house kept a margin | 76.0% (68.0% to 84.4%) |
| TEMP-3H | YES | Picker | 16,266 | 821 | 106.8% (91.0% to 120.8%) | cannot tell | 107.9% (91.1% to 123.1%) |
| TEMP-3H | NO | Everyone | 16,252 | 16,252 | 92.0% (89.4% to 94.4%) | house kept a margin | 92.4% (89.4% to 94.9%) |
| TEMP-3H | NO | Picker | 16,252 | 356 | 102.0% (94.7% to 111.0%) | cannot tell | 102.3% (94.1% to 112.4%) |
| **all heat markets** | YES | Everyone | 428,531 | 428,531 | 80.9% (78.5% to 83.7%) | house kept a margin | 80.0% (78.0% to 82.3%) |
| **all heat markets** | YES | Picker | 428,531 | 51,163 | 106.1% (101.9% to 110.0%) | house lost | 105.5% (101.5% to 108.9%) |
| **all heat markets** | NO | Everyone | 424,851 | 424,851 | 92.2% (91.3% to 92.9%) | house kept a margin | 92.4% (91.7% to 93.1%) |
| **all heat markets** | NO | Picker | 424,851 | 53,071 | 95.0% (92.0% to 97.8%) | house kept a margin | 96.0% (94.1% to 98.4%) |

Tier reading: HEAT does not hold; SWING does not hold; HEAT-JUMP does not hold; TEMP-3H does not hold.

### Cold

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| COLD | YES | Everyone | 142,295 | 142,295 | 59.0% (52.8% to 65.9%) | house kept a margin | 59.7% (53.4% to 66.6%) |
| COLD | YES | Picker | 142,295 | 91,075 | 61.0% (54.6% to 68.6%) | house kept a margin | 62.0% (55.4% to 69.5%) |
| COLD | NO | Everyone | 140,978 | 140,978 | 102.2% (100.3% to 104.0%) | house lost | 102.0% (100.1% to 103.8%) |
| COLD | NO | Picker | 140,978 | 4,830 | 112.3% (109.4% to 114.9%) | house lost | 112.1% (109.0% to 114.7%) |
| COLD-DROP | YES | Everyone | 126,561 | 126,561 | 73.0% (69.2% to 77.3%) | house kept a margin | 73.1% (69.0% to 77.4%) |
| COLD-DROP | YES | Picker | 126,561 | 13,527 | 102.9% (95.7% to 111.7%) | cannot tell | 103.4% (95.2% to 112.4%) |
| COLD-DROP | NO | Everyone | 125,343 | 125,343 | 92.9% (91.5% to 94.2%) | house kept a margin | 92.9% (91.4% to 94.3%) |
| COLD-DROP | NO | Picker | 125,343 | 6,766 | 104.7% (102.0% to 107.0%) | house lost | 104.7% (101.9% to 107.2%) |
| **all cold markets** | YES | Everyone | 268,856 | 268,856 | 66.1% (61.2% to 71.7%) | house kept a margin | 66.4% (61.3% to 72.2%) |
| **all cold markets** | YES | Picker | 268,856 | 104,602 | 67.5% (60.9% to 75.3%) | house kept a margin | 68.4% (62.0% to 76.1%) |
| **all cold markets** | NO | Everyone | 266,321 | 266,321 | 97.8% (96.1% to 99.3%) | house kept a margin | 97.7% (96.0% to 99.2%) |
| **all cold markets** | NO | Picker | 266,321 | 11,596 | 107.8% (105.6% to 109.6%) | house lost | 107.8% (105.4% to 109.7%) |

Tier reading: COLD does not hold; COLD-DROP does not hold.

### Rain

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| RAIN | YES | Everyone | 153,499 | 153,499 | 85.4% (82.6% to 88.1%) | house kept a margin | 85.0% (82.4% to 87.8%) |
| RAIN | YES | Picker | 153,499 | 36,922 | 104.9% (99.7% to 111.9%) | cannot tell | 105.2% (100.0% to 112.7%) |
| RAIN | NO | Everyone | 152,780 | 152,780 | 94.3% (93.5% to 95.0%) | house kept a margin | 94.4% (93.6% to 95.2%) |
| RAIN | NO | Picker | 152,780 | 18,467 | 99.0% (95.3% to 102.2%) | cannot tell | 100.3% (97.9% to 102.8%) |
| MONSOON | YES | Everyone | 88,859 | 88,859 | 72.4% (69.0% to 76.1%) | house kept a margin | 71.9% (68.1% to 75.8%) |
| MONSOON | YES | Picker | 88,859 | 8,185 | 102.7% (92.5% to 114.5%) | cannot tell | 104.2% (93.4% to 115.8%) |
| MONSOON | NO | Everyone | 87,983 | 87,983 | 92.4% (91.5% to 93.5%) | house kept a margin | 92.6% (91.5% to 93.6%) |
| MONSOON | NO | Picker | 87,983 | 5,853 | 93.1% (85.2% to 100.5%) | cannot tell | 96.1% (90.8% to 101.8%) |
| RAIN-1DMAX | YES | Everyone | 151,890 | 151,890 | 78.6% (76.3% to 81.1%) | house kept a margin | 78.4% (76.0% to 80.9%) |
| RAIN-1DMAX | YES | Picker | 151,890 | 16,085 | 110.3% (103.9% to 116.8%) | house lost | 110.3% (103.7% to 117.4%) |
| RAIN-1DMAX | NO | Everyone | 150,314 | 150,314 | 90.9% (90.2% to 91.7%) | house kept a margin | 91.0% (90.2% to 91.8%) |
| RAIN-1DMAX | NO | Picker | 150,314 | 11,653 | 100.0% (97.3% to 102.6%) | cannot tell | 100.7% (98.4% to 103.2%) |
| RAIN-RUN | YES | Everyone | 134,172 | 134,172 | 76.3% (73.9% to 78.9%) | house kept a margin | 76.3% (73.7% to 79.0%) |
| RAIN-RUN | YES | Picker | 134,172 | 32,385 | 94.7% (89.1% to 100.9%) | cannot tell | 94.4% (88.9% to 100.9%) |
| RAIN-RUN | NO | Everyone | 132,796 | 132,796 | 91.8% (91.0% to 92.7%) | house kept a margin | 91.8% (91.0% to 92.7%) |
| RAIN-RUN | NO | Picker | 132,796 | 6,325 | 88.8% (85.2% to 92.0%) | house kept a margin | 89.6% (86.3% to 92.8%) |
| RAIN-1H | YES | Everyone | 17,090 | 17,090 | 73.7% (71.4% to 76.0%) | house kept a margin | 74.1% (71.5% to 76.9%) |
| RAIN-1H | YES | Picker | 17,090 | 944 | 100.2% (88.3% to 112.9%) | cannot tell | 96.4% (85.7% to 106.8%) |
| RAIN-1H | NO | Everyone | 17,084 | 17,084 | 92.9% (92.0% to 93.7%) | house kept a margin | 92.7% (91.8% to 93.6%) |
| RAIN-1H | NO | Picker | 17,084 | 287 | 105.3% (98.3% to 112.1%) | cannot tell | 103.0% (97.0% to 109.4%) |
| **all rain markets** | YES | Everyone | 545,510 | 545,510 | 78.7% (76.3% to 80.9%) | house kept a margin | 78.5% (75.9% to 80.8%) |
| **all rain markets** | YES | Picker | 545,510 | 94,521 | 101.7% (97.4% to 107.9%) | cannot tell | 101.8% (97.1% to 108.0%) |
| **all rain markets** | NO | Everyone | 540,957 | 540,957 | 92.4% (91.7% to 93.1%) | house kept a margin | 92.5% (91.7% to 93.2%) |
| **all rain markets** | NO | Picker | 540,957 | 42,585 | 97.0% (93.7% to 99.9%) | house kept a margin | 98.3% (96.3% to 100.3%) |

Tier reading: RAIN does not hold; MONSOON does not hold; RAIN-1DMAX does not hold; RAIN-RUN holds; RAIN-1H does not hold.

### Snow

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| SNOW | YES | Everyone | 44,079 | 44,079 | 74.3% (67.9% to 80.7%) | house kept a margin | 75.0% (68.6% to 81.7%) |
| SNOW | YES | Picker | 44,079 | 10,661 | 91.7% (81.4% to 104.4%) | cannot tell | 93.4% (82.8% to 106.3%) |
| SNOW | NO | Everyone | 43,496 | 43,496 | 96.7% (95.2% to 98.2%) | house kept a margin | 96.6% (95.0% to 98.1%) |
| SNOW | NO | Picker | 43,496 | 5,079 | 101.8% (97.2% to 105.9%) | cannot tell | 101.6% (97.0% to 105.7%) |
| SNOW-1DMAX | YES | Everyone | 41,795 | 41,795 | 65.7% (60.2% to 71.6%) | house kept a margin | 66.1% (60.4% to 72.1%) |
| SNOW-1DMAX | YES | Picker | 41,795 | 4,518 | 93.6% (83.1% to 105.2%) | cannot tell | 93.9% (82.6% to 106.1%) |
| SNOW-1DMAX | NO | Everyone | 41,081 | 41,081 | 94.2% (92.7% to 95.7%) | house kept a margin | 94.1% (92.5% to 95.6%) |
| SNOW-1DMAX | NO | Picker | 41,081 | 2,853 | 101.6% (96.8% to 106.3%) | cannot tell | 102.1% (97.6% to 106.9%) |
| **all snow markets** | YES | Everyone | 85,874 | 85,874 | 69.8% (64.0% to 75.9%) | house kept a margin | 70.3% (64.2% to 76.9%) |
| **all snow markets** | YES | Picker | 85,874 | 15,179 | 92.3% (82.0% to 104.0%) | cannot tell | 93.5% (83.1% to 105.8%) |
| **all snow markets** | NO | Everyone | 84,577 | 84,577 | 95.5% (94.0% to 97.0%) | house kept a margin | 95.4% (93.7% to 96.9%) |
| **all snow markets** | NO | Picker | 84,577 | 7,932 | 101.7% (97.6% to 105.9%) | cannot tell | 101.8% (97.1% to 106.1%) |

Tier reading: SNOW does not hold; SNOW-1DMAX does not hold.

### Wind

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| WIND | YES | Everyone | 119,387 | 119,387 | 81.4% (76.8% to 86.1%) | house kept a margin | 82.1% (77.7% to 86.9%) |
| WIND | YES | Picker | 119,387 | 28,109 | 103.3% (96.6% to 109.5%) | cannot tell | 104.1% (97.6% to 110.9%) |
| WIND | NO | Everyone | 118,224 | 118,224 | 95.8% (94.3% to 97.2%) | house kept a margin | 95.6% (94.1% to 97.0%) |
| WIND | NO | Picker | 118,224 | 16,824 | 105.3% (103.5% to 107.4%) | house lost | 105.1% (103.2% to 107.3%) |
| CALM | YES | Everyone | 146,126 | 146,126 | 86.2% (81.7% to 91.0%) | house kept a margin | 85.8% (81.3% to 90.7%) |
| CALM | YES | Picker | 146,126 | 26,147 | 103.9% (96.4% to 111.6%) | cannot tell | 104.2% (96.1% to 112.7%) |
| CALM | NO | Everyone | 145,455 | 145,455 | 94.3% (93.0% to 95.6%) | house kept a margin | 94.4% (92.9% to 95.7%) |
| CALM | NO | Picker | 145,455 | 24,215 | 98.8% (96.5% to 101.5%) | cannot tell | 98.8% (96.4% to 101.4%) |
| WIND-JUMP | YES | Everyone | 115,631 | 115,631 | 73.9% (71.2% to 77.3%) | house kept a margin | 74.6% (71.8% to 77.9%) |
| WIND-JUMP | YES | Picker | 115,631 | 8,279 | 108.4% (100.3% to 116.6%) | house lost | 109.7% (102.1% to 117.3%) |
| WIND-JUMP | NO | Everyone | 114,618 | 114,618 | 92.8% (91.7% to 93.8%) | house kept a margin | 92.6% (91.5% to 93.5%) |
| WIND-JUMP | NO | Picker | 114,618 | 6,976 | 103.9% (100.9% to 106.6%) | house lost | 103.6% (100.5% to 106.6%) |
| WIND-1H | YES | Everyone | 17,214 | 17,214 | 74.1% (71.7% to 77.2%) | house kept a margin | 72.9% (71.2% to 74.8%) |
| WIND-1H | YES | Picker | 17,214 | 765 | 95.1% (85.6% to 104.6%) | cannot tell | 93.7% (83.0% to 104.8%) |
| WIND-1H | NO | Everyone | 17,207 | 17,207 | 92.9% (92.0% to 93.6%) | house kept a margin | 93.2% (92.8% to 93.7%) |
| WIND-1H | NO | Picker | 17,207 | 362 | 108.2% (103.2% to 112.9%) | house lost | 106.8% (101.7% to 111.9%) |
| **all wind markets** | YES | Everyone | 398,358 | 398,358 | 80.4% (78.7% to 82.3%) | house kept a margin | 80.7% (78.9% to 82.5%) |
| **all wind markets** | YES | Picker | 398,358 | 63,300 | 104.2% (100.1% to 108.3%) | house lost | 104.8% (100.7% to 108.9%) |
| **all wind markets** | NO | Everyone | 395,504 | 395,504 | 94.2% (93.7% to 94.7%) | house kept a margin | 94.2% (93.6% to 94.7%) |
| **all wind markets** | NO | Picker | 395,504 | 48,377 | 101.9% (100.6% to 103.2%) | house lost | 101.8% (100.4% to 103.2%) |

Tier reading: WIND does not hold; CALM does not hold; WIND-JUMP does not hold; WIND-1H does not hold.

### Dry weather

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| DRY | YES | Everyone | 115,911 | 115,911 | 85.9% (83.3% to 88.4%) | house kept a margin | 85.7% (82.9% to 88.3%) |
| DRY | YES | Picker | 115,911 | 32,464 | 100.2% (94.6% to 105.3%) | cannot tell | 100.6% (94.5% to 106.2%) |
| DRY | NO | Everyone | 115,298 | 115,298 | 94.2% (93.4% to 95.1%) | house kept a margin | 94.3% (93.4% to 95.2%) |
| DRY | NO | Picker | 115,298 | 17,398 | 101.0% (99.0% to 103.4%) | cannot tell | 101.2% (99.1% to 103.6%) |
| DROUGHT | YES | Everyone | 100,359 | 100,359 | 86.0% (83.6% to 88.4%) | house kept a margin | 85.8% (83.3% to 88.2%) |
| DROUGHT | YES | Picker | 100,359 | 28,932 | 99.5% (94.1% to 105.1%) | cannot tell | 99.8% (94.2% to 105.6%) |
| DROUGHT | NO | Everyone | 99,743 | 99,743 | 94.2% (93.3% to 95.0%) | house kept a margin | 94.2% (93.3% to 95.1%) |
| DROUGHT | NO | Picker | 99,743 | 14,832 | 101.1% (99.1% to 103.6%) | cannot tell | 101.1% (98.9% to 103.8%) |
| DRY-RUN | YES | Everyone | 116,518 | 116,518 | 76.9% (74.3% to 79.7%) | house kept a margin | 76.5% (74.0% to 79.3%) |
| DRY-RUN | YES | Picker | 116,518 | 16,992 | 91.8% (88.2% to 95.6%) | house kept a margin | 92.4% (88.6% to 96.1%) |
| DRY-RUN | NO | Everyone | 115,535 | 115,535 | 91.5% (90.5% to 92.5%) | house kept a margin | 91.6% (90.6% to 92.6%) |
| DRY-RUN | NO | Picker | 115,535 | 7,862 | 99.9% (97.4% to 102.3%) | cannot tell | 100.4% (97.7% to 102.9%) |
| **all dry weather markets** | YES | Everyone | 332,788 | 332,788 | 82.6% (80.1% to 84.9%) | house kept a margin | 82.4% (79.8% to 84.8%) |
| **all dry weather markets** | YES | Picker | 332,788 | 78,388 | 98.0% (93.0% to 102.9%) | cannot tell | 98.4% (93.6% to 103.3%) |
| **all dry weather markets** | NO | Everyone | 330,576 | 330,576 | 93.2% (92.5% to 94.1%) | house kept a margin | 93.3% (92.4% to 94.2%) |
| **all dry weather markets** | NO | Picker | 330,576 | 40,092 | 100.8% (99.1% to 103.0%) | cannot tell | 101.0% (99.0% to 103.1%) |

Tier reading: DRY does not hold; DROUGHT does not hold; DRY-RUN holds.

### Pressure

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word | same, without windows starting in 2026 |
|---|---|---|---|---|---|---|---|
| PRESSURE-3H | YES | Everyone | 15,508 | 15,508 | 76.2% (73.8% to 78.4%) | house kept a margin | 76.9% (74.8% to 79.1%) |
| PRESSURE-3H | YES | Picker | 15,508 | 924 | 95.8% (84.6% to 103.3%) | cannot tell | 94.3% (82.3% to 102.4%) |
| PRESSURE-3H | NO | Everyone | 15,499 | 15,499 | 92.3% (91.4% to 93.0%) | house kept a margin | 92.0% (91.3% to 92.6%) |
| PRESSURE-3H | NO | Picker | 15,499 | 276 | 103.9% (94.3% to 111.6%) | cannot tell | 102.5% (91.8% to 111.9%) |
| **all pressure markets** | YES | Everyone | 15,508 | 15,508 | 76.2% (73.9% to 78.5%) | house kept a margin | 76.9% (74.8% to 79.0%) |
| **all pressure markets** | YES | Picker | 15,508 | 924 | 95.8% (85.2% to 103.5%) | cannot tell | 94.3% (82.3% to 102.5%) |
| **all pressure markets** | NO | Everyone | 15,499 | 15,499 | 92.3% (91.5% to 93.0%) | house kept a margin | 92.0% (91.3% to 92.6%) |
| **all pressure markets** | NO | Picker | 15,499 | 276 | 103.9% (94.2% to 111.6%) | cannot tell | 102.5% (91.8% to 111.9%) |

Tier reading: PRESSURE-3H does not hold.

## Window c, the close-in window (7 days sold 3 days ahead; simulated)

Kept to measure a past-weather price close in. No forecast buyer is in this test, so these numbers are the easy case; the earlier forecast pick-off study is the hard one.

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word |
|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 73,753 | 73,753 | 85.2% (80.0% to 90.7%) | house kept a margin |
| HEAT | YES | Picker | 73,753 | 5,079 | 93.7% (79.8% to 105.8%) | cannot tell |
| HEAT | NO | Everyone | 73,543 | 73,543 | 90.8% (89.1% to 92.6%) | house kept a margin |
| HEAT | NO | Picker | 73,543 | 11,081 | 85.6% (81.4% to 90.5%) | house kept a margin |
| COLD | YES | Everyone | 73,272 | 73,272 | 55.8% (50.8% to 61.4%) | house kept a margin |
| COLD | YES | Picker | 73,272 | 36,540 | 55.9% (50.5% to 62.1%) | house kept a margin |
| COLD | NO | Everyone | 72,990 | 72,990 | 99.9% (98.2% to 101.5%) | cannot tell |
| COLD | NO | Picker | 72,990 | 726 | 108.9% (102.2% to 115.2%) | house lost |
| RAIN | YES | Everyone | 76,244 | 76,244 | 77.4% (75.3% to 79.5%) | house kept a margin |
| RAIN | YES | Picker | 76,244 | 7,414 | 94.1% (88.7% to 101.8%) | cannot tell |
| RAIN | NO | Everyone | 76,233 | 76,233 | 93.1% (92.5% to 93.8%) | house kept a margin |
| RAIN | NO | Picker | 76,233 | 3,294 | 95.7% (89.6% to 100.9%) | cannot tell |
| DRY | YES | Everyone | 47,026 | 47,026 | 81.0% (79.5% to 82.4%) | house kept a margin |
| DRY | YES | Picker | 47,026 | 7,159 | 86.8% (82.3% to 91.8%) | house kept a margin |
| DRY | NO | Everyone | 46,967 | 46,967 | 92.5% (92.0% to 93.2%) | house kept a margin |
| DRY | NO | Picker | 46,967 | 3,944 | 97.5% (94.5% to 100.5%) | cannot tell |
| SNOW | YES | Everyone | 18,565 | 18,565 | 68.5% (63.3% to 73.7%) | house kept a margin |
| SNOW | YES | Picker | 18,565 | 1,543 | 91.5% (79.9% to 105.9%) | cannot tell |
| SNOW | NO | Everyone | 18,523 | 18,523 | 95.0% (93.8% to 96.4%) | house kept a margin |
| SNOW | NO | Picker | 18,523 | 910 | 92.4% (86.6% to 98.3%) | house kept a margin |
| WIND | YES | Everyone | 63,985 | 63,985 | 75.3% (72.3% to 78.6%) | house kept a margin |
| WIND | YES | Picker | 63,985 | 6,854 | 94.5% (90.1% to 98.8%) | house kept a margin |
| WIND | NO | Everyone | 63,835 | 63,835 | 94.1% (93.0% to 95.2%) | house kept a margin |
| WIND | NO | Picker | 63,835 | 2,529 | 104.1% (101.0% to 107.2%) | house lost |
| CALM | YES | Everyone | 77,163 | 77,163 | 79.2% (76.6% to 82.0%) | house kept a margin |
| CALM | YES | Picker | 77,163 | 4,505 | 97.4% (92.0% to 102.2%) | cannot tell |
| CALM | NO | Everyone | 77,075 | 77,075 | 92.7% (91.8% to 93.5%) | house kept a margin |
| CALM | NO | Picker | 77,075 | 5,479 | 96.2% (94.2% to 98.1%) | house kept a margin |
| MONSOON | YES | Everyone | 27,696 | 27,696 | 67.4% (61.7% to 74.1%) | house kept a margin |
| MONSOON | YES | Picker | 27,696 | 651 | 90.6% (77.3% to 102.8%) | cannot tell |
| MONSOON | NO | Everyone | 27,551 | 27,551 | 94.5% (93.4% to 95.6%) | house kept a margin |
| MONSOON | NO | Picker | 27,551 | 1,234 | 84.1% (70.9% to 95.4%) | house kept a margin |
| DROUGHT | YES | Everyone | 36,446 | 36,446 | 81.1% (79.5% to 82.8%) | house kept a margin |
| DROUGHT | YES | Picker | 36,446 | 5,754 | 85.9% (81.8% to 90.5%) | house kept a margin |
| DROUGHT | NO | Everyone | 36,383 | 36,383 | 92.9% (92.1% to 93.6%) | house kept a margin |
| DROUGHT | NO | Picker | 36,383 | 3,068 | 98.1% (95.2% to 101.3%) | cannot tell |
| SWING | YES | Everyone | 72,543 | 72,543 | 77.3% (74.2% to 80.3%) | house kept a margin |
| SWING | YES | Picker | 72,543 | 5,266 | 96.7% (91.5% to 102.1%) | cannot tell |
| SWING | NO | Everyone | 72,425 | 72,425 | 93.3% (92.3% to 94.3%) | house kept a margin |
| SWING | NO | Picker | 72,425 | 4,309 | 99.5% (96.5% to 102.4%) | cannot tell |
| RAIN-1DMAX | YES | Everyone | 75,444 | 75,444 | 78.1% (75.8% to 80.0%) | house kept a margin |
| RAIN-1DMAX | YES | Picker | 75,444 | 5,993 | 95.5% (90.6% to 101.1%) | cannot tell |
| RAIN-1DMAX | NO | Everyone | 75,409 | 75,409 | 92.9% (92.3% to 93.5%) | house kept a margin |
| RAIN-1DMAX | NO | Picker | 75,409 | 4,350 | 101.8% (99.0% to 104.3%) | cannot tell |
| SNOW-1DMAX | YES | Everyone | 17,844 | 17,844 | 68.0% (62.3% to 74.0%) | house kept a margin |
| SNOW-1DMAX | YES | Picker | 17,844 | 1,206 | 89.9% (74.9% to 105.1%) | cannot tell |
| SNOW-1DMAX | NO | Everyone | 17,791 | 17,791 | 95.1% (93.7% to 96.5%) | house kept a margin |
| SNOW-1DMAX | NO | Picker | 17,791 | 969 | 96.1% (90.8% to 102.1%) | cannot tell |
| HEAT-JUMP | YES | Everyone | 71,955 | 71,955 | 77.4% (75.0% to 79.6%) | house kept a margin |
| HEAT-JUMP | YES | Picker | 71,955 | 4,581 | 98.9% (94.6% to 103.2%) | cannot tell |
| HEAT-JUMP | NO | Everyone | 71,850 | 71,850 | 93.4% (92.7% to 94.1%) | house kept a margin |
| HEAT-JUMP | NO | Picker | 71,850 | 3,003 | 99.9% (97.8% to 102.0%) | cannot tell |
| COLD-DROP | YES | Everyone | 66,821 | 66,821 | 74.6% (71.9% to 77.1%) | house kept a margin |
| COLD-DROP | YES | Picker | 66,821 | 4,549 | 92.0% (86.4% to 97.9%) | house kept a margin |
| COLD-DROP | NO | Everyone | 66,750 | 66,750 | 94.1% (93.4% to 94.9%) | house kept a margin |
| COLD-DROP | NO | Picker | 66,750 | 1,753 | 99.3% (95.6% to 103.0%) | cannot tell |
| WIND-JUMP | YES | Everyone | 63,167 | 63,167 | 76.5% (73.9% to 79.4%) | house kept a margin |
| WIND-JUMP | YES | Picker | 63,167 | 3,112 | 99.8% (93.3% to 105.9%) | cannot tell |
| WIND-JUMP | NO | Everyone | 63,080 | 63,080 | 93.7% (92.8% to 94.6%) | house kept a margin |
| WIND-JUMP | NO | Picker | 63,080 | 2,065 | 101.0% (97.3% to 104.7%) | cannot tell |
| RAIN-RUN | YES | Everyone | 65,858 | 65,858 | 77.5% (75.2% to 79.7%) | house kept a margin |
| RAIN-RUN | YES | Picker | 65,858 | 12,898 | 92.6% (87.6% to 98.5%) | house kept a margin |
| RAIN-RUN | NO | Everyone | 65,787 | 65,787 | 93.3% (92.6% to 94.0%) | house kept a margin |
| RAIN-RUN | NO | Picker | 65,787 | 2,308 | 90.2% (86.0% to 93.4%) | house kept a margin |
| DRY-RUN | YES | Everyone | 47,626 | 47,626 | 80.1% (78.1% to 82.0%) | house kept a margin |
| DRY-RUN | YES | Picker | 47,626 | 6,171 | 81.6% (77.8% to 85.4%) | house kept a margin |
| DRY-RUN | NO | Everyone | 47,616 | 47,616 | 92.5% (91.8% to 93.3%) | house kept a margin |
| DRY-RUN | NO | Picker | 47,616 | 2,995 | 97.6% (95.3% to 99.5%) | house kept a margin |

## Hour windows d and e at the 20 hourly places (simulated; sale dates from 2021 only)

### Window d: 6 hours from 12:00 UTC two days after the sale date

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word |
|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 17,591 | 17,591 | 76.0% (70.4% to 82.1%) | house kept a margin |
| HEAT | YES | Picker | 17,591 | 1,714 | 78.0% (65.0% to 96.8%) | house kept a margin |
| HEAT | NO | Everyone | 17,591 | 17,591 | 94.0% (92.1% to 95.6%) | house kept a margin |
| HEAT | NO | Picker | 17,591 | 169 | 84.0% (69.4% to 99.0%) | house kept a margin |
| COLD | YES | Everyone | 17,738 | 17,738 | 74.7% (68.7% to 82.5%) | house kept a margin |
| COLD | YES | Picker | 17,738 | 2,492 | 65.1% (54.6% to 78.8%) | house kept a margin |
| COLD | NO | Everyone | 17,738 | 17,738 | 94.3% (92.0% to 96.2%) | house kept a margin |
| COLD | NO | Picker | 17,738 | 150 | 91.1% (75.2% to 113.8%) | cannot tell |
| RAIN | YES | Everyone | 7,048 | 7,048 | 50.6% (41.5% to 58.7%) | house kept a margin |
| RAIN | YES | Picker | 7,048 | 0 | - | too few |
| RAIN | NO | Everyone | 7,048 | 7,048 | 96.1% (95.1% to 97.2%) | house kept a margin |
| RAIN | NO | Picker | 7,048 | 0 | - | too few |
| WIND | YES | Everyone | 15,959 | 15,959 | 82.9% (76.6% to 88.5%) | house kept a margin |
| WIND | YES | Picker | 15,959 | 33 | 124.3% (83.0% to 150.2%) | too few |
| WIND | NO | Everyone | 15,959 | 15,959 | 91.7% (90.3% to 93.6%) | house kept a margin |
| WIND | NO | Picker | 15,959 | 23 | 89.1% (62.9% to 138.3%) | too few |
| RAIN-1H | YES | Everyone | 7,851 | 7,851 | 52.7% (43.9% to 61.7%) | house kept a margin |
| RAIN-1H | YES | Picker | 7,851 | 0 | - | too few |
| RAIN-1H | NO | Everyone | 7,851 | 7,851 | 96.0% (94.7% to 97.3%) | house kept a margin |
| RAIN-1H | NO | Picker | 7,851 | 0 | - | too few |
| TEMP-3H | YES | Everyone | 16,777 | 16,777 | 82.9% (80.1% to 86.1%) | house kept a margin |
| TEMP-3H | YES | Picker | 16,777 | 213 | 75.0% (48.5% to 98.7%) | house kept a margin |
| TEMP-3H | NO | Everyone | 16,777 | 16,777 | 91.9% (90.9% to 92.9%) | house kept a margin |
| TEMP-3H | NO | Picker | 16,777 | 72 | 93.1% (73.2% to 117.7%) | too few |
| WIND-1H | YES | Everyone | 17,437 | 17,437 | 75.4% (73.8% to 77.1%) | house kept a margin |
| WIND-1H | YES | Picker | 17,437 | 19 | 92.4% (37.5% to 128.9%) | too few |
| WIND-1H | NO | Everyone | 17,437 | 17,437 | 94.1% (93.6% to 94.7%) | house kept a margin |
| WIND-1H | NO | Picker | 17,437 | 2 | 79.7% (0.0% to 160.3%) | too few |
| PRESSURE-3H | YES | Everyone | 13,859 | 13,859 | 75.4% (68.1% to 80.7%) | house kept a margin |
| PRESSURE-3H | YES | Picker | 13,859 | 22 | 55.7% (12.7% to 130.9%) | too few |
| PRESSURE-3H | NO | Everyone | 13,859 | 13,859 | 94.0% (92.6% to 96.2%) | house kept a margin |
| PRESSURE-3H | NO | Picker | 13,859 | 17 | 31.3% (8.5% to 55.9%) | too few |

### Window e: 24 hours from 00:00 UTC two days after the sale date

| market | side | buyer | offered | taken | loss ratio, simulated (95%) | word |
|---|---|---|---|---|---|---|
| HEAT | YES | Everyone | 17,768 | 17,768 | 78.6% (73.8% to 84.1%) | house kept a margin |
| HEAT | YES | Picker | 17,768 | 1,763 | 82.7% (72.1% to 96.4%) | house kept a margin |
| HEAT | NO | Everyone | 17,766 | 17,766 | 93.1% (91.4% to 94.6%) | house kept a margin |
| HEAT | NO | Picker | 17,766 | 171 | 87.6% (67.5% to 102.9%) | cannot tell |
| COLD | YES | Everyone | 17,734 | 17,734 | 74.1% (67.9% to 82.6%) | house kept a margin |
| COLD | YES | Picker | 17,734 | 2,454 | 61.6% (49.4% to 75.6%) | house kept a margin |
| COLD | NO | Everyone | 17,731 | 17,731 | 94.5% (91.9% to 96.6%) | house kept a margin |
| COLD | NO | Picker | 17,731 | 140 | 86.5% (69.7% to 111.4%) | cannot tell |
| RAIN | YES | Everyone | 13,017 | 13,017 | 65.0% (58.8% to 70.3%) | house kept a margin |
| RAIN | YES | Picker | 13,017 | 7 | 0.0% (0.0% to 0.0%) | too few |
| RAIN | NO | Everyone | 13,016 | 13,016 | 95.3% (94.3% to 96.7%) | house kept a margin |
| RAIN | NO | Picker | 13,016 | 4 | 104.8% (33.6% to 152.5%) | too few |
| WIND | YES | Everyone | 17,556 | 17,556 | 91.1% (85.0% to 96.9%) | house kept a margin |
| WIND | YES | Picker | 17,556 | 83 | 111.2% (67.1% to 137.8%) | too few |
| WIND | NO | Everyone | 17,556 | 17,556 | 89.3% (87.5% to 91.0%) | house kept a margin |
| WIND | NO | Picker | 17,556 | 27 | 75.8% (54.2% to 101.8%) | too few |
| RAIN-1H | YES | Everyone | 13,692 | 13,692 | 65.9% (60.2% to 70.8%) | house kept a margin |
| RAIN-1H | YES | Picker | 13,692 | 11 | 0.0% (0.0% to 0.0%) | too few |
| RAIN-1H | NO | Everyone | 13,692 | 13,692 | 95.3% (94.2% to 96.6%) | house kept a margin |
| RAIN-1H | NO | Picker | 13,692 | 9 | 114.3% (73.2% to 151.3%) | too few |
| TEMP-3H | YES | Everyone | 17,281 | 17,281 | 81.3% (78.1% to 84.6%) | house kept a margin |
| TEMP-3H | YES | Picker | 17,281 | 154 | 100.0% (76.5% to 114.6%) | cannot tell |
| TEMP-3H | NO | Everyone | 17,281 | 17,281 | 92.4% (91.3% to 93.5%) | house kept a margin |
| TEMP-3H | NO | Picker | 17,281 | 36 | 82.7% (57.8% to 125.0%) | too few |
| WIND-1H | YES | Everyone | 17,669 | 17,669 | 76.9% (73.0% to 80.3%) | house kept a margin |
| WIND-1H | YES | Picker | 17,669 | 17 | 75.9% (9.8% to 163.6%) | too few |
| WIND-1H | NO | Everyone | 17,669 | 17,669 | 93.6% (92.4% to 94.7%) | house kept a margin |
| WIND-1H | NO | Picker | 17,669 | 7 | 86.9% (37.0% to 159.2%) | too few |
| PRESSURE-3H | YES | Everyone | 16,523 | 16,523 | 80.0% (74.2% to 85.5%) | house kept a margin |
| PRESSURE-3H | YES | Picker | 16,523 | 34 | 100.6% (68.8% to 134.2%) | too few |
| PRESSURE-3H | NO | Everyone | 16,523 | 16,523 | 92.8% (91.1% to 94.7%) | house kept a margin |
| PRESSURE-3H | NO | Picker | 16,523 | 15 | 94.0% (68.9% to 119.0%) | too few |

## Windows a and b one by one (simulated)

| market | window | side | buyer | offered | taken | loss ratio, simulated (95%) | word |
|---|---|---|---|---|---|---|---|
| HEAT | a | YES | Everyone | 73,721 | 73,721 | 93.0% (87.4% to 98.0%) | house kept a margin |
| HEAT | a | YES | Picker | 73,721 | 11,205 | 99.5% (89.2% to 109.8%) | cannot tell |
| HEAT | a | NO | Everyone | 73,508 | 73,508 | 93.2% (91.6% to 95.0%) | house kept a margin |
| HEAT | a | NO | Picker | 73,508 | 18,168 | 91.1% (87.9% to 95.0%) | house kept a margin |
| HEAT | b | YES | Everyone | 67,338 | 67,338 | 90.2% (82.6% to 97.8%) | house kept a margin |
| HEAT | b | YES | Picker | 67,338 | 12,578 | 104.6% (92.8% to 116.8%) | cannot tell |
| HEAT | b | NO | Everyone | 66,531 | 66,531 | 91.8% (89.2% to 94.4%) | house kept a margin |
| HEAT | b | NO | Picker | 66,531 | 16,261 | 91.7% (87.2% to 96.7%) | house kept a margin |
| COLD | a | YES | Everyone | 73,297 | 73,297 | 61.7% (56.2% to 67.5%) | house kept a margin |
| COLD | a | YES | Picker | 73,297 | 47,733 | 62.9% (57.0% to 70.1%) | house kept a margin |
| COLD | a | NO | Everyone | 73,019 | 73,019 | 102.2% (100.5% to 103.8%) | house lost |
| COLD | a | NO | Picker | 73,019 | 1,952 | 110.6% (106.8% to 114.3%) | house lost |
| COLD | b | YES | Everyone | 68,998 | 68,998 | 56.4% (49.6% to 63.8%) | house kept a margin |
| COLD | b | YES | Picker | 68,998 | 43,342 | 58.9% (51.5% to 67.9%) | house kept a margin |
| COLD | b | NO | Everyone | 67,959 | 67,959 | 102.3% (100.0% to 104.3%) | cannot tell |
| COLD | b | NO | Picker | 67,959 | 2,878 | 113.3% (110.0% to 116.6%) | house lost |
| RAIN | a | YES | Everyone | 76,257 | 76,257 | 85.5% (83.5% to 87.5%) | house kept a margin |
| RAIN | a | YES | Picker | 76,257 | 15,371 | 99.9% (96.1% to 105.2%) | cannot tell |
| RAIN | a | NO | Everyone | 76,244 | 76,244 | 95.3% (94.7% to 95.9%) | house kept a margin |
| RAIN | a | NO | Picker | 76,244 | 7,796 | 99.5% (95.7% to 102.5%) | cannot tell |
| RAIN | b | YES | Everyone | 77,242 | 77,242 | 85.3% (81.7% to 89.0%) | house kept a margin |
| RAIN | b | YES | Picker | 77,242 | 21,551 | 108.7% (102.0% to 117.6%) | house lost |
| RAIN | b | NO | Everyone | 76,536 | 76,536 | 93.2% (92.2% to 94.3%) | house kept a margin |
| RAIN | b | NO | Picker | 76,536 | 10,671 | 98.6% (94.8% to 102.3%) | cannot tell |
| DRY | a | YES | Everyone | 47,052 | 47,052 | 87.1% (85.3% to 88.9%) | house kept a margin |
| DRY | a | YES | Picker | 47,052 | 12,008 | 93.4% (88.9% to 97.9%) | house kept a margin |
| DRY | a | NO | Everyone | 46,990 | 46,990 | 95.3% (94.6% to 96.0%) | house kept a margin |
| DRY | a | NO | Picker | 46,990 | 7,506 | 99.1% (97.1% to 101.1%) | cannot tell |
| DRY | b | YES | Everyone | 68,859 | 68,859 | 84.8% (81.5% to 88.1%) | house kept a margin |
| DRY | b | YES | Picker | 68,859 | 20,456 | 105.1% (98.0% to 111.4%) | cannot tell |
| DRY | b | NO | Everyone | 68,308 | 68,308 | 93.5% (92.5% to 94.6%) | house kept a margin |
| DRY | b | NO | Picker | 68,308 | 9,892 | 102.3% (99.8% to 105.1%) | cannot tell |
| SNOW | a | YES | Everyone | 18,419 | 18,419 | 77.8% (71.8% to 84.3%) | house kept a margin |
| SNOW | a | YES | Picker | 18,419 | 3,435 | 88.0% (76.7% to 101.2%) | cannot tell |
| SNOW | a | NO | Everyone | 18,377 | 18,377 | 96.8% (95.4% to 98.1%) | house kept a margin |
| SNOW | a | NO | Picker | 18,377 | 1,846 | 97.9% (94.2% to 101.8%) | cannot tell |
| SNOW | b | YES | Everyone | 25,660 | 25,660 | 72.1% (65.3% to 79.2%) | house kept a margin |
| SNOW | b | YES | Picker | 25,660 | 7,226 | 93.4% (82.6% to 106.2%) | cannot tell |
| SNOW | b | NO | Everyone | 25,119 | 25,119 | 96.7% (95.0% to 98.5%) | house kept a margin |
| SNOW | b | NO | Picker | 25,119 | 3,233 | 104.0% (99.1% to 108.8%) | cannot tell |
| WIND | a | YES | Everyone | 63,945 | 63,945 | 82.5% (78.6% to 86.1%) | house kept a margin |
| WIND | a | YES | Picker | 63,945 | 13,750 | 98.0% (93.2% to 102.5%) | cannot tell |
| WIND | a | NO | Everyone | 63,806 | 63,806 | 96.4% (95.3% to 97.5%) | house kept a margin |
| WIND | a | NO | Picker | 63,806 | 6,711 | 103.6% (101.4% to 105.7%) | house lost |
| WIND | b | YES | Everyone | 55,442 | 55,442 | 80.2% (74.3% to 86.1%) | house kept a margin |
| WIND | b | YES | Picker | 55,442 | 14,359 | 108.4% (99.6% to 117.7%) | cannot tell |
| WIND | b | NO | Everyone | 54,418 | 54,418 | 95.1% (93.1% to 97.0%) | house kept a margin |
| WIND | b | NO | Picker | 54,418 | 10,113 | 106.4% (104.3% to 108.7%) | house lost |
| CALM | a | YES | Everyone | 77,155 | 77,155 | 87.1% (83.7% to 90.3%) | house kept a margin |
| CALM | a | YES | Picker | 77,155 | 10,972 | 101.3% (96.8% to 106.6%) | cannot tell |
| CALM | a | NO | Everyone | 77,087 | 77,087 | 95.0% (94.0% to 95.9%) | house kept a margin |
| CALM | a | NO | Picker | 77,087 | 11,188 | 98.6% (96.8% to 100.9%) | cannot tell |
| CALM | b | YES | Everyone | 68,971 | 68,971 | 85.3% (79.6% to 91.5%) | house kept a margin |
| CALM | b | YES | Picker | 68,971 | 15,175 | 105.8% (95.5% to 115.7%) | cannot tell |
| CALM | b | NO | Everyone | 68,368 | 68,368 | 93.5% (91.5% to 95.3%) | house kept a margin |
| CALM | b | NO | Picker | 68,368 | 13,027 | 98.9% (96.1% to 102.0%) | cannot tell |
| MONSOON | a | YES | Everyone | 27,681 | 27,681 | 66.4% (61.3% to 71.6%) | house kept a margin |
| MONSOON | a | YES | Picker | 27,681 | 508 | 80.4% (60.8% to 98.0%) | house kept a margin |
| MONSOON | a | NO | Everyone | 27,548 | 27,548 | 94.0% (93.0% to 94.9%) | house kept a margin |
| MONSOON | a | NO | Picker | 27,548 | 1,059 | 84.5% (73.3% to 95.3%) | house kept a margin |
| MONSOON | b | YES | Everyone | 61,178 | 61,178 | 74.1% (70.0% to 77.8%) | house kept a margin |
| MONSOON | b | YES | Picker | 61,178 | 7,677 | 103.8% (92.8% to 116.0%) | cannot tell |
| MONSOON | b | NO | Everyone | 60,435 | 60,435 | 91.6% (90.4% to 92.9%) | house kept a margin |
| MONSOON | b | NO | Picker | 60,435 | 4,794 | 95.0% (88.4% to 101.5%) | cannot tell |
| DROUGHT | a | YES | Everyone | 36,467 | 36,467 | 87.8% (86.2% to 89.4%) | house kept a margin |
| DROUGHT | a | YES | Picker | 36,467 | 9,129 | 92.7% (88.7% to 97.4%) | house kept a margin |
| DROUGHT | a | NO | Everyone | 36,403 | 36,403 | 95.2% (94.5% to 95.9%) | house kept a margin |
| DROUGHT | a | NO | Picker | 36,403 | 5,967 | 98.8% (97.0% to 100.8%) | cannot tell |
| DROUGHT | b | YES | Everyone | 63,892 | 63,892 | 84.7% (81.4% to 87.9%) | house kept a margin |
| DROUGHT | b | YES | Picker | 63,892 | 19,803 | 103.6% (97.0% to 110.1%) | cannot tell |
| DROUGHT | b | NO | Everyone | 63,340 | 63,340 | 93.6% (92.6% to 94.7%) | house kept a margin |
| DROUGHT | b | NO | Picker | 63,340 | 8,865 | 102.5% (99.8% to 105.8%) | cannot tell |
| SWING | a | YES | Everyone | 72,545 | 72,545 | 75.5% (72.3% to 78.4%) | house kept a margin |
| SWING | a | YES | Picker | 72,545 | 4,287 | 97.1% (92.3% to 101.6%) | cannot tell |
| SWING | a | NO | Everyone | 72,426 | 72,426 | 92.9% (92.0% to 93.9%) | house kept a margin |
| SWING | a | NO | Picker | 72,426 | 3,508 | 100.1% (96.4% to 103.3%) | cannot tell |
| SWING | b | YES | Everyone | 64,883 | 64,883 | 77.7% (72.6% to 82.4%) | house kept a margin |
| SWING | b | YES | Picker | 64,883 | 9,407 | 113.5% (107.6% to 119.9%) | house lost |
| SWING | b | NO | Everyone | 63,707 | 63,707 | 90.4% (88.7% to 92.2%) | house kept a margin |
| SWING | b | NO | Picker | 63,707 | 6,690 | 102.2% (98.7% to 105.5%) | cannot tell |
| RAIN-1DMAX | a | YES | Everyone | 75,449 | 75,449 | 76.2% (74.0% to 78.1%) | house kept a margin |
| RAIN-1DMAX | a | YES | Picker | 75,449 | 5,016 | 95.1% (89.2% to 101.1%) | cannot tell |
| RAIN-1DMAX | a | NO | Everyone | 75,417 | 75,417 | 92.6% (92.0% to 93.2%) | house kept a margin |
| RAIN-1DMAX | a | NO | Picker | 75,417 | 3,572 | 101.8% (98.5% to 105.0%) | cannot tell |
| RAIN-1DMAX | b | YES | Everyone | 76,441 | 76,441 | 80.8% (77.7% to 83.8%) | house kept a margin |
| RAIN-1DMAX | b | YES | Picker | 76,441 | 11,069 | 118.2% (110.4% to 126.2%) | house lost |
| RAIN-1DMAX | b | NO | Everyone | 74,897 | 74,897 | 89.3% (88.3% to 90.3%) | house kept a margin |
| RAIN-1DMAX | b | NO | Picker | 74,897 | 8,081 | 99.2% (96.3% to 102.3%) | cannot tell |
| SNOW-1DMAX | a | YES | Everyone | 17,697 | 17,697 | 66.4% (60.2% to 72.6%) | house kept a margin |
| SNOW-1DMAX | a | YES | Picker | 17,697 | 978 | 87.4% (70.5% to 104.7%) | cannot tell |
| SNOW-1DMAX | a | NO | Everyone | 17,648 | 17,648 | 94.7% (93.2% to 96.2%) | house kept a margin |
| SNOW-1DMAX | a | NO | Picker | 17,648 | 814 | 94.2% (88.4% to 100.0%) | cannot tell |
| SNOW-1DMAX | b | YES | Everyone | 24,098 | 24,098 | 65.3% (59.7% to 70.8%) | house kept a margin |
| SNOW-1DMAX | b | YES | Picker | 24,098 | 3,540 | 95.4% (85.0% to 108.0%) | cannot tell |
| SNOW-1DMAX | b | NO | Everyone | 23,433 | 23,433 | 93.8% (92.2% to 95.4%) | house kept a margin |
| SNOW-1DMAX | b | NO | Picker | 23,433 | 2,039 | 104.6% (99.3% to 109.9%) | cannot tell |
| HEAT-JUMP | a | YES | Everyone | 71,957 | 71,957 | 75.7% (72.9% to 78.4%) | house kept a margin |
| HEAT-JUMP | a | YES | Picker | 71,957 | 3,674 | 97.8% (91.8% to 104.0%) | cannot tell |
| HEAT-JUMP | a | NO | Everyone | 71,842 | 71,842 | 93.0% (92.2% to 93.8%) | house kept a margin |
| HEAT-JUMP | a | NO | Picker | 71,842 | 2,443 | 99.1% (96.4% to 101.4%) | cannot tell |
| HEAT-JUMP | b | YES | Everyone | 61,821 | 61,821 | 75.1% (72.4% to 77.7%) | house kept a margin |
| HEAT-JUMP | b | YES | Picker | 61,821 | 9,191 | 113.0% (108.9% to 117.3%) | house lost |
| HEAT-JUMP | b | NO | Everyone | 60,585 | 60,585 | 91.3% (90.4% to 92.3%) | house kept a margin |
| HEAT-JUMP | b | NO | Picker | 60,585 | 5,645 | 102.8% (98.2% to 107.5%) | cannot tell |
| COLD-DROP | a | YES | Everyone | 66,833 | 66,833 | 72.8% (69.7% to 75.9%) | house kept a margin |
| COLD-DROP | a | YES | Picker | 66,833 | 3,649 | 93.8% (87.5% to 101.1%) | cannot tell |
| COLD-DROP | a | NO | Everyone | 66,748 | 66,748 | 93.8% (92.9% to 94.8%) | house kept a margin |
| COLD-DROP | a | NO | Picker | 66,748 | 1,326 | 98.7% (96.3% to 101.3%) | cannot tell |
| COLD-DROP | b | YES | Everyone | 59,728 | 59,728 | 73.3% (68.5% to 78.9%) | house kept a margin |
| COLD-DROP | b | YES | Picker | 59,728 | 9,878 | 106.6% (97.3% to 116.9%) | cannot tell |
| COLD-DROP | b | NO | Everyone | 58,595 | 58,595 | 91.9% (89.8% to 93.6%) | house kept a margin |
| COLD-DROP | b | NO | Picker | 58,595 | 5,440 | 106.1% (103.3% to 108.5%) | house lost |
| WIND-JUMP | a | YES | Everyone | 63,149 | 63,149 | 74.4% (72.3% to 76.8%) | house kept a margin |
| WIND-JUMP | a | YES | Picker | 63,149 | 2,477 | 97.9% (89.5% to 105.8%) | cannot tell |
| WIND-JUMP | a | NO | Everyone | 63,062 | 63,062 | 93.5% (92.8% to 94.2%) | house kept a margin |
| WIND-JUMP | a | NO | Picker | 63,062 | 1,570 | 100.9% (96.8% to 104.8%) | cannot tell |
| WIND-JUMP | b | YES | Everyone | 52,482 | 52,482 | 73.4% (69.1% to 77.8%) | house kept a margin |
| WIND-JUMP | b | YES | Picker | 52,482 | 5,802 | 113.3% (104.8% to 121.8%) | house lost |
| WIND-JUMP | b | NO | Everyone | 51,556 | 51,556 | 91.9% (90.2% to 93.4%) | house kept a margin |
| WIND-JUMP | b | NO | Picker | 51,556 | 5,406 | 104.7% (101.5% to 107.9%) | house lost |
| RAIN-RUN | a | YES | Everyone | 65,882 | 65,882 | 76.8% (75.0% to 78.6%) | house kept a margin |
| RAIN-RUN | a | YES | Picker | 65,882 | 11,154 | 92.2% (87.6% to 98.2%) | house kept a margin |
| RAIN-RUN | a | NO | Everyone | 65,807 | 65,807 | 92.6% (92.0% to 93.2%) | house kept a margin |
| RAIN-RUN | a | NO | Picker | 65,807 | 2,015 | 88.0% (84.6% to 91.3%) | house kept a margin |
| RAIN-RUN | b | YES | Everyone | 68,290 | 68,290 | 75.8% (72.4% to 79.1%) | house kept a margin |
| RAIN-RUN | b | YES | Picker | 68,290 | 21,231 | 96.1% (89.5% to 102.6%) | cannot tell |
| RAIN-RUN | b | NO | Everyone | 66,989 | 66,989 | 91.0% (89.9% to 92.2%) | house kept a margin |
| RAIN-RUN | b | NO | Picker | 66,989 | 4,310 | 89.1% (85.4% to 93.2%) | house kept a margin |
| DRY-RUN | a | YES | Everyone | 47,604 | 47,604 | 78.8% (76.5% to 80.9%) | house kept a margin |
| DRY-RUN | a | YES | Picker | 47,604 | 5,530 | 82.0% (78.5% to 85.5%) | house kept a margin |
| DRY-RUN | a | NO | Everyone | 47,593 | 47,593 | 92.0% (91.1% to 92.9%) | house kept a margin |
| DRY-RUN | a | NO | Picker | 47,593 | 2,507 | 98.0% (94.6% to 101.5%) | cannot tell |
| DRY-RUN | b | YES | Everyone | 68,914 | 68,914 | 75.5% (72.2% to 79.0%) | house kept a margin |
| DRY-RUN | b | YES | Picker | 68,914 | 11,462 | 97.0% (92.0% to 102.5%) | cannot tell |
| DRY-RUN | b | NO | Everyone | 67,942 | 67,942 | 91.2% (90.0% to 92.3%) | house kept a margin |
| DRY-RUN | b | NO | Picker | 67,942 | 5,355 | 100.8% (97.9% to 103.7%) | cannot tell |
| RAIN-1H | a | YES | Everyone | 17,090 | 17,090 | 73.7% (71.2% to 76.1%) | house kept a margin |
| RAIN-1H | a | YES | Picker | 17,090 | 944 | 100.2% (88.3% to 113.5%) | cannot tell |
| RAIN-1H | a | NO | Everyone | 17,084 | 17,084 | 92.9% (92.0% to 93.7%) | house kept a margin |
| RAIN-1H | a | NO | Picker | 17,084 | 287 | 105.3% (98.3% to 112.2%) | cannot tell |
| TEMP-3H | a | YES | Everyone | 16,266 | 16,266 | 77.1% (70.1% to 84.6%) | house kept a margin |
| TEMP-3H | a | YES | Picker | 16,266 | 821 | 106.8% (91.0% to 121.3%) | cannot tell |
| TEMP-3H | a | NO | Everyone | 16,252 | 16,252 | 92.0% (89.3% to 94.4%) | house kept a margin |
| TEMP-3H | a | NO | Picker | 16,252 | 356 | 102.0% (95.0% to 110.6%) | cannot tell |
| WIND-1H | a | YES | Everyone | 17,214 | 17,214 | 74.1% (71.7% to 77.5%) | house kept a margin |
| WIND-1H | a | YES | Picker | 17,214 | 765 | 95.1% (85.9% to 104.6%) | cannot tell |
| WIND-1H | a | NO | Everyone | 17,207 | 17,207 | 92.9% (92.0% to 93.6%) | house kept a margin |
| WIND-1H | a | NO | Picker | 17,207 | 362 | 108.2% (103.3% to 112.9%) | house lost |
| PRESSURE-3H | a | YES | Everyone | 15,508 | 15,508 | 76.2% (73.9% to 78.6%) | house kept a margin |
| PRESSURE-3H | a | YES | Picker | 15,508 | 924 | 95.8% (84.8% to 103.4%) | cannot tell |
| PRESSURE-3H | a | NO | Everyone | 15,499 | 15,499 | 92.3% (91.4% to 93.1%) | house kept a margin |
| PRESSURE-3H | a | NO | Picker | 15,499 | 276 | 103.9% (94.2% to 111.7%) | cannot tell |

## Checks, all passed before any loss ratio was added up

- **(i) No look-ahead:** 200 random contracts; blanking every value on or after the sale date changed 0 of them; 0 differed from what the run stored.
- **(ii) The check can fail:** a leaky copy of the pricing (table cut after the window ends) was flagged on 200 of 200 (needed 100). The job's literal plant (the outcome copied into the days just before the sale date) changed 0: the venue never reads the months just before the sale date, so that plant cannot move a price. See rule 9 (ii) in the rules file.
- **(iii) Shuffled control:** largest difference 0.44 points in the 20 largest Picker cells (limit 1.00).
- **(iv) Money:** 6,384 cell-years recomputed from the row list; 0 differed.
- **(v) Parity with the venue:** 40 random contracts quoted by a real Venue through rfq; 0 differed.

## Counts (simulated)

- Windows priced: 1,304,056. Contracts (window x line): 3,296,333.
- **Trial count: 6,573,920 contract sides offered.** The Picker took 795,156 of them.
- Void windows dropped: 988. Skipped: refused 0, closed 0, afterData 2,312, noLines 147,824, noChance 0.

## Limits

- Simulated. There is no real demand here: real buyers choose what to ask for, and nobody knows what they would choose.
- The Picker has no forecast. The earlier study found a past-weather price loses to a forecast reader at every lead from 1 to 10 days. Windows c, d and e start 2 to 3 days after the sale date, so their numbers here are the easy case and say nothing about a forecast reader.
- The daily tables are NASA POWER grid cells, not stations. The earlier study found POWER rain jumps from January 2026 and that October 2026 is off in every field. The last column of the pooled tables leaves 2026 out for that reason.
- The hourly tables start in 2015 and hourly sale dates start in 2021, so hourly cells rest on 6 calendar years. Resampling 6 years gives a rough interval. On hourly data the Picker pools almost the same years as the house, only a wider slide.
- Windows from one sale date and the next overlap for window b, and places share weather. Resampling whole years covers the first; it does not cover everything places share within a year.
- One size ($100), a fresh vault, no inventory. Bigger sizes and a leaning vault pay more margin and were not tested.
- Lines are the venue's three suggested lines only. Lines far from those were not tested.
- Many cells were read at once. A few "house lost" or "kept a margin" words can be chance; the pooled rows are the ones to lean on.
- The hourly station tables came through an archive whose terms are not cleared for commercial use (data/hourly/SOURCES.md). Prototype only.

