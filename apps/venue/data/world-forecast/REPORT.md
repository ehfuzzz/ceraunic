# Method G-1.0: world forecast from NASA GEOS FP, fit and scores

Written by `node tools/fit-world.mjs fit` on 2026-11-13. Rules: `tools/WORLD-FORECAST-RULES.md`, sha256 `c510886d9792b36f32d922048e1d7f194c648bb307f46b2554bb566b7526b776` (unchanged since registration). Prototype: fitted on weeks of forecasts, not years. Every score below is measured on 12 run days (2026-10-28 to 2026-11-08). **Thin: fewer than 30 run days; the models are marked "thin".**

## Sample

- Archive: the server listed 16 00Z runs on 2026-11-13T03:41Z, 20261028_00 to 20261112_00 (the oldest run of any hour listed was 12Z on the day before the first 00Z run). Runs pulled: 16.
- Outcomes: NASA POWER daily records of 79 of 79 cells, complete to 2026-11-09; a window counts once POWER has every day of it, so runs after about 2026-11-08 add no rows yet.
- Rows: 196884 (cell x run x reading x window x line), on 12 run days. 26 cells held out entirely. Walk-forward scored 7 run days (2026-11-02, 2026-11-03, 2026-11-04, 2026-11-05, 2026-11-06, 2026-11-07, 2026-11-08).
  - HEAT: 56157 rows, hit rate 0.2626
  - COLD: 55255 rows, hit rate 0.0742
  - RAIN: 46790 rows, hit rate 0.1946
  - WIND: 38682 rows, hit rate 0.0634

## Pass marks (leads 1 to 5 pooled; lower Brier is better)

| Reading | Set | Rows | Brier G-1.0 | Brier H-2.0 | Bad bins (200+ rows, off > 10 pts) | Pass |
|---|---|---|---|---|---|---|
| HEAT | hold-out cells | 14208 | 0.0621 | 0.1478 | 0 | yes |
| HEAT | walk-forward | 15503 | 0.0641 | 0.1679 | 0 | yes |
| COLD | hold-out cells | 13986 | 0.0298 | 0.0762 | 0 | yes |
| COLD | walk-forward | 15210 | 0.0409 | 0.0864 | 1 | no |
| RAIN | hold-out cells | 11631 | 0.1238 | 0.1637 | 4 | no |
| RAIN | walk-forward | 8838 | 0.0922 | 0.1262 | 1 | no |
| WIND | hold-out cells | 10248 | 0.0315 | 0.0674 | 0 | yes |
| WIND | walk-forward | 7583 | 0.0491 | 0.0804 | 0 | yes |

Leads 6 to 9 (pooled; served there only when G-1.0 also wins on both sets):

| Reading | Set | Rows | Brier G-1.0 | Brier H-2.0 |
|---|---|---|---|---|
| HEAT | hold-out cells | 4453 | 0.0891 | 0.1604 |
| HEAT | walk-forward | 928 | 0.0797 | 0.1636 |
| COLD | hold-out cells | 4386 | 0.0560 | 0.0851 |
| COLD | walk-forward | 906 | 0.0770 | 0.1018 |
| RAIN | hold-out cells | 3516 | 0.1223 | 0.1426 |
| RAIN | walk-forward | 164 | 0.1231 | 0.1068 |
| WIND | hold-out cells | 3244 | 0.0475 | 0.0657 |
| WIND | walk-forward | 155 | 0.0720 | 0.0755 |

## What G-1.0 serves

- HEAT: served, leads 1 to 9.
- COLD: NOT served: the house prices it as before (past weather, tier B).
- RAIN: NOT served: the house prices it as before (past weather, tier B).
- WIND: served, leads 1 to 5.

## Brier by lead (measured on 12 run days (2026-10-28 to 2026-11-08))

| Reading | Lead | Hold-out rows | G-1.0 | H-2.0 | Walk-forward rows | G-1.0 | H-2.0 |
|---|---|---|---|---|---|---|---|
| HEAT | 1 | 3611 | 0.0547 | 0.1431 | 5085 | 0.0548 | 0.1689 |
| HEAT | 2 | 3228 | 0.0572 | 0.1462 | 3933 | 0.0577 | 0.1695 |
| HEAT | 3 | 2842 | 0.0631 | 0.1491 | 3008 | 0.0707 | 0.1669 |
| HEAT | 4 | 2457 | 0.0690 | 0.1508 | 2085 | 0.0770 | 0.1655 |
| HEAT | 5 | 2070 | 0.0730 | 0.1533 | 1392 | 0.0828 | 0.1648 |
| HEAT | 6 | 1685 | 0.0777 | 0.1554 | 697 | 0.0765 | 0.1650 |
| HEAT | 7 | 1301 | 0.0844 | 0.1582 | 231 | 0.0895 | 0.1594 |
| HEAT | 8 | 994 | 0.0997 | 0.1603 | 0 | - | - |
| HEAT | 9 | 473 | 0.1202 | 0.1841 | 0 | - | - |
| COLD | 1 | 3555 | 0.0264 | 0.0756 | 5001 | 0.0321 | 0.0818 |
| COLD | 2 | 3175 | 0.0263 | 0.0755 | 3861 | 0.0361 | 0.0846 |
| COLD | 3 | 2796 | 0.0291 | 0.0756 | 2949 | 0.0406 | 0.0867 |
| COLD | 4 | 2419 | 0.0324 | 0.0768 | 2040 | 0.0525 | 0.0925 |
| COLD | 5 | 2041 | 0.0389 | 0.0787 | 1359 | 0.0696 | 0.0992 |
| COLD | 6 | 1661 | 0.0464 | 0.0815 | 679 | 0.0773 | 0.1021 |
| COLD | 7 | 1280 | 0.0559 | 0.0844 | 227 | 0.0761 | 0.1009 |
| COLD | 8 | 976 | 0.0648 | 0.0887 | 0 | - | - |
| COLD | 9 | 469 | 0.0719 | 0.0919 | 0 | - | - |
| RAIN | 1 | 2974 | 0.1239 | 0.1662 | 3189 | 0.0833 | 0.1248 |
| RAIN | 2 | 2649 | 0.1222 | 0.1646 | 2412 | 0.0892 | 0.1234 |
| RAIN | 3 | 2325 | 0.1233 | 0.1626 | 1639 | 0.0972 | 0.1270 |
| RAIN | 4 | 2003 | 0.1258 | 0.1632 | 1078 | 0.1061 | 0.1337 |
| RAIN | 5 | 1680 | 0.1247 | 0.1601 | 520 | 0.1154 | 0.1293 |
| RAIN | 6 | 1357 | 0.1241 | 0.1509 | 164 | 0.1231 | 0.1068 |
| RAIN | 7 | 1034 | 0.1206 | 0.1380 | 0 | - | - |
| RAIN | 8 | 783 | 0.1192 | 0.1350 | 0 | - | - |
| RAIN | 9 | 342 | 0.1268 | 0.1413 | 0 | - | - |
| WIND | 1 | 2598 | 0.0266 | 0.0665 | 2695 | 0.0385 | 0.0781 |
| WIND | 2 | 2326 | 0.0297 | 0.0671 | 2058 | 0.0462 | 0.0808 |
| WIND | 3 | 2051 | 0.0317 | 0.0679 | 1419 | 0.0535 | 0.0830 |
| WIND | 4 | 1775 | 0.0363 | 0.0683 | 943 | 0.0680 | 0.0838 |
| WIND | 5 | 1498 | 0.0370 | 0.0675 | 468 | 0.0711 | 0.0774 |
| WIND | 6 | 1220 | 0.0434 | 0.0669 | 155 | 0.0720 | 0.0755 |
| WIND | 7 | 942 | 0.0434 | 0.0658 | 0 | - | - |
| WIND | 8 | 721 | 0.0521 | 0.0649 | 0 | - | - |
| WIND | 9 | 361 | 0.0626 | 0.0631 | 0 | - | - |

## Reliability, leads 1 to 5 (measured on 12 run days (2026-10-28 to 2026-11-08))

HEAT, hold-out cells:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 8199 | 0.0214 | 0.0049 |
| 0.1-0.2 | 1032 | 0.1447 | 0.0872 |
| 0.2-0.3 | 674 | 0.2486 | 0.2211 |
| 0.3-0.4 | 574 | 0.3509 | 0.2962 |
| 0.4-0.5 | 528 | 0.4485 | 0.5170 |
| 0.5-0.6 | 464 | 0.5483 | 0.5754 |
| 0.6-0.7 | 494 | 0.6484 | 0.6113 |
| 0.7-0.8 | 461 | 0.7514 | 0.7918 |
| 0.8-0.9 | 636 | 0.8536 | 0.9057 |
| 0.9-1.0 | 1146 | 0.9581 | 0.9782 |

HEAT, walk-forward:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 9647 | 0.0167 | 0.0220 |
| 0.1-0.2 | 792 | 0.1422 | 0.2096 |
| 0.2-0.3 | 490 | 0.2488 | 0.2714 |
| 0.3-0.4 | 384 | 0.3464 | 0.3542 |
| 0.4-0.5 | 333 | 0.4500 | 0.4865 |
| 0.5-0.6 | 313 | 0.5503 | 0.5974 |
| 0.6-0.7 | 319 | 0.6517 | 0.6614 |
| 0.7-0.8 | 361 | 0.7474 | 0.6953 |
| 0.8-0.9 | 521 | 0.8556 | 0.8426 |
| 0.9-1.0 | 2343 | 0.9722 | 0.9556 |

COLD, hold-out cells:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 11268 | 0.0202 | 0.0038 |
| 0.1-0.2 | 972 | 0.1445 | 0.0895 |
| 0.2-0.3 | 532 | 0.2461 | 0.1692 |
| 0.3-0.4 | 315 | 0.3457 | 0.3016 |
| 0.4-0.5 | 199 | 0.4472 | 0.5226 |
| 0.5-0.6 | 152 | 0.5518 | 0.6447 |
| 0.6-0.7 | 104 | 0.6459 | 0.6538 |
| 0.7-0.8 | 107 | 0.7525 | 0.7664 |
| 0.8-0.9 | 96 | 0.8517 | 0.8438 |
| 0.9-1.0 | 241 | 0.9722 | 0.9917 |

COLD, walk-forward:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 13029 | 0.0160 | 0.0184 |
| 0.1-0.2 | 674 | 0.1434 | 0.2062 |
| 0.2-0.3 | 339 | 0.2438 | 0.3127 |
| 0.3-0.4 | 226 | 0.3493 | 0.4912 |
| 0.4-0.5 | 194 | 0.4476 | 0.6443 |
| 0.5-0.6 | 148 | 0.5488 | 0.7027 |
| 0.6-0.7 | 132 | 0.6523 | 0.7879 |
| 0.7-0.8 | 97 | 0.7483 | 0.8557 |
| 0.8-0.9 | 118 | 0.8521 | 0.8475 |
| 0.9-1.0 | 253 | 0.9671 | 0.9684 |

RAIN, hold-out cells:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 5649 | 0.0417 | 0.0653 |
| 0.1-0.2 | 2196 | 0.1459 | 0.1589 |
| 0.2-0.3 | 800 | 0.2495 | 0.4238 |
| 0.3-0.4 | 1314 | 0.3523 | 0.3059 |
| 0.4-0.5 | 637 | 0.4417 | 0.6405 |
| 0.5-0.6 | 363 | 0.5458 | 0.8292 |
| 0.6-0.7 | 224 | 0.6422 | 0.8125 |
| 0.7-0.8 | 153 | 0.7479 | 0.9673 |
| 0.8-0.9 | 113 | 0.8481 | 0.9912 |
| 0.9-1.0 | 182 | 0.9598 | 0.9505 |

RAIN, walk-forward:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 4850 | 0.0282 | 0.0398 |
| 0.1-0.2 | 1717 | 0.1463 | 0.1188 |
| 0.2-0.3 | 874 | 0.2415 | 0.2700 |
| 0.3-0.4 | 334 | 0.3396 | 0.5030 |
| 0.4-0.5 | 198 | 0.4467 | 0.6566 |
| 0.5-0.6 | 138 | 0.5476 | 0.7536 |
| 0.6-0.7 | 117 | 0.6494 | 0.7265 |
| 0.7-0.8 | 88 | 0.7469 | 0.7955 |
| 0.8-0.9 | 129 | 0.8550 | 0.7907 |
| 0.9-1.0 | 393 | 0.9723 | 0.8779 |

WIND, hold-out cells:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 8280 | 0.0237 | 0.0040 |
| 0.1-0.2 | 1022 | 0.1437 | 0.0978 |
| 0.2-0.3 | 438 | 0.2456 | 0.2260 |
| 0.3-0.4 | 257 | 0.3457 | 0.2918 |
| 0.4-0.5 | 129 | 0.4486 | 0.5736 |
| 0.5-0.6 | 57 | 0.5528 | 0.6316 |
| 0.6-0.7 | 43 | 0.6432 | 0.6047 |
| 0.7-0.8 | 17 | 0.7551 | 0.4706 |
| 0.8-0.9 | 5 | 0.8346 | 0.6000 |
| 0.9-1.0 | 0 | - | - |

WIND, walk-forward:

| G-1.0 chance | Rows | Mean chance | Hit rate |
|---|---|---|---|
| 0.0-0.1 | 6712 | 0.0147 | 0.0298 |
| 0.1-0.2 | 264 | 0.1399 | 0.2045 |
| 0.2-0.3 | 153 | 0.2464 | 0.3529 |
| 0.3-0.4 | 101 | 0.3493 | 0.4851 |
| 0.4-0.5 | 74 | 0.4496 | 0.6757 |
| 0.5-0.6 | 67 | 0.5504 | 0.6119 |
| 0.6-0.7 | 61 | 0.6488 | 0.7377 |
| 0.7-0.8 | 50 | 0.7511 | 0.6800 |
| 0.8-0.9 | 43 | 0.8523 | 0.6977 |
| 0.9-1.0 | 58 | 0.9545 | 0.8966 |

## Measurements behind the method

- POWER's day (2026-11-13, six cells, September 2026, hourly UTC answers against daily answers): the daily value of local day D is the 24 UTC hours from D 00:00 minus round(longitude / 15) hours, halves rounded toward zero. Mean absolute gap of the daily low with that rule: 0.000 C at all six cells; one hour off: 0.02 to 0.15 C. Rain sums matched to 0.01 mm, highest hourly wind exactly.
- Publication delay: the server's import stamps put recent runs on line 8.6 h (18Z), 9.3 h (06Z), 9.6 h (12Z), 11.1 h and 11.4 h (00Z) after run time. The house reads a run only from run time + 12 h. Older runs carry a re-import stamp of 2026-11-06 and say nothing about their first publication.
- Cost of a request: the server spends roughly 0.25 to 0.4 s per hour of one variable, whatever the area asked; 48 hours of one variable answer in 10 to 20 s, 240 hours time out at its 60 s gateway. A full run for one live cell (four variables) is 20 requests, about 5 to 7 minutes; one reading needs one variable (two for wind), 5 to 10 requests.

## Limits, in plain words

- 12 run days in one season (late October to early November): northern autumn, southern spring. Nothing here says how the models do in summer heat or monsoon rain. Refit as the archive grows: the server keeps about two weeks of runs, so a refit must pull before runs drop off (the tool keeps every run it pulled in data/world-forecast/runs/).
- Rows are not independent: windows of 1 to 7 days from one run overlap, the three lines of one window share an outcome, and cells 10 degrees apart share weather systems on the same dates. Row counts overstate the evidence.
- The walk-forward set is small: a model on date D may only use windows that ended four days before D, so the first scored dates train on a few days of short windows.
- Cells are model grid boxes (GEOS forecast, POWER outcome), not stations. Forecast wind is the speed of the hourly mean wind vector, a little lower than POWER's; the fitted intercept absorbs a steady bias, not a changing one.
- `disagree` (the Forecast doubt margin) is the gap between the G-1.0 chance and the past-weather chance: a stand-in until a second forecast product exists.
