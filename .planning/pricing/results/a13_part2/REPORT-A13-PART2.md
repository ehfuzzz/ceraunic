# REPORT A13 PART 2: block S (short-range MAV guidance) and buyer B3 (National Blend guidance). A second section beside part 1, not a rewrite of it. (draft, written by a13_table.py from the results files)

Part 2 runs under A13, A13b and A13c unchanged: same model, same features, same pass marks, same checks, on its own book (it adds outcome years before 2009 and, where the match rule holds, GHCN-Daily early history). Block X's B0, B1 and B2 rows are part 1's and are not scored again here.

Simulation only. No real maker, buyer, fill or trade exists. Every number below is simulated on public weather data. Nothing here says a price works or that a maker would make money.


## The answer first

- P1, climate quote, block S: **M0 fails at every tested lead.** Buyers counted: B1 or B3.
- P2, forecast-aware quote, block S: M2 PASSES at leads none, FAILS at leads [1, 2, 3], and buyers barely fire (not a pass) at leads none.
- P3, quote life, block S: longest staleness before the newer-run buyer's lower bound goes above 100%, by lead: lead 1: 0 h, lead 2: 0 h, lead 3: 0 h (every hazard and window must hold).
- P1, climate quote, block X: the smallest tested lead at which M0 does not fail for every hazard and window is **14 days**. Buyers counted: B3 alone (part 2 adds this buyer to block X; B1 is in the part 1 report, and the full A13 mark needs both to hold).
- P2, forecast-aware quote, block X: M2 PASSES at leads none, FAILS at leads [1, 2, 3, 5, 7, 10], and buyers barely fire (not a pass) at leads [14].

- Contracts whose ask sat at the 0.99 price cap are left out of P1, P2 and P3 (A13b section 4). They are counted in the tables as sensitivity columns.
- The verdict words come from resampling whole label years. With this few label years that interval is weak. A second interval (stations and years together) is shown beside it and changes no word.


## What was frozen

A13.md (hash in PREREG.sha256) fixed, before any result: 20 US stations; hazards heat, cold, rain; windows of 1, 3 and 7 days; sale leads 1, 2, 3, 5, 7, 10, 14 days at 18Z; lines by the betterLine rule (15% primary, 5% and 40% ladder); makers M0 (climate only) and M2 (forecast-aware); buyers B0 to B3; model F (one logistic rule, walk-forward); loss ratio with year-block intervals; pass marks P1, P2, P3; and the fail-closed checks. A13-NOTES.md fixed the open details before any fit. A13b.md (also hashed, frozen before any real result) narrowed this run to part 1, set the stale-quote reading, left capped quotes out of the pass marks and added the second interval.

## The data actually found

| station |  | CLI first day | CLI last day | CLI missing values | GHCN early history | MAV first run | MAV missing runs | MEX first run | MEX missing runs | NBE first run | NBE missing runs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| KATL |  | 2002-04-04 | 2026-11-10 | 20 | used | 2000-05-30 | 75 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KAUS |  | 2002-07-19 | 2026-11-10 | 1419 | used | 2000-05-30 | 77 | 2020-07-11 | 7 | 2020-08-28 | 3 |
| KBOS |  | 2001-10-23 | 2026-11-10 | 16 | used | 2000-05-30 | 74 | 2020-07-11 | 7 | 2020-08-28 | 2 |
| KDCA |  | 2002-02-20 | 2026-11-10 | 24 | used | 2000-05-30 | 76 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KDEN |  | 2002-04-08 | 2026-11-10 | 996 | used | 2000-05-30 | 76 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KDFW |  | 2002-02-11 | 2026-11-10 | 15 | used | 2000-05-30 | 78 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KDTW | held-out | 2002-02-28 | 2026-11-10 | 19 | used | 2000-05-30 | 76 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KIAH | held-out | 2014-12-01 | 2026-11-10 | 25 | used | 2000-05-30 | 77 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KLAS |  | 2002-02-27 | 2026-11-09 | 136 | used | 2000-05-30 | 78 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KLAX |  | 2002-02-05 | 2026-11-09 | 18 | no clean match | 2000-05-30 | 78 | 2020-07-11 | 7 | 2020-08-28 | 2 |
| KMDW |  | 2012-01-11 | 2026-11-09 | 22 | used | 2000-05-30 | 76 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KMIA | held-out | 2002-01-22 | 2026-11-10 | 43 | used | 2000-05-30 | 75 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KMSP |  | 2002-01-23 | 2026-11-10 | 237 | used | 2000-05-30 | 75 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KMSY |  | 2022-10-01 | 2026-11-10 | 21 | used | 2000-05-30 | 76 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KNYC | held-out | 2002-01-28 | 2026-11-10 | 15 | used | 2003-12-16 | 22 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KPHL | held-out | 2002-01-30 | 2026-11-10 | 4 | used | 2000-05-30 | 74 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KPHX |  | 2002-02-26 | 2026-11-09 | 26 | used | 2000-05-30 | 77 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KSEA |  | 2005-08-30 | 2026-11-09 | 22 | used | 2000-05-30 | 77 | 2020-07-11 | 7 | 2020-08-28 | 1 |
| KSFO |  | 2002-02-28 | 2026-11-09 | 81 | used | 2000-05-30 | 77 | 2020-07-11 | 7 | 2020-08-28 | 0 |
| KSLC |  | 2002-01-09 | 2026-11-09 | 13 | used | 2000-05-30 | 77 | 2020-07-11 | 7 | 2020-08-28 | 0 |

Earliest first run per product: MAV 2000-05-30 (latest station start 2003-12-16), MEX 2020-07-11 (latest station start 2020-07-11), NBE 2020-08-28 (latest station start 2020-08-28). Stations with tables: 20 of 20. Held-out stations are never used to fit model F.

## Pass marks, tables by lead, and skill (skill is kept apart from money)

## Block S (MAV guidance). Simulated.

Label years scored: 2003 to 2026 (24 years; 2026 is partial). Contract x lead rows, all targets: 6,063,825. Stations: 20. B3 (NBE) rows: yes.

### Pass marks (simulated)

P1, climate quote, block S: **M0 fails at every tested lead.** Buyers counted: B1 or B3.

| lead (days) | P1: M0 (climate quote) | cells where M0 fails | P2: M2 (forecast quote) | cells where M2 fails | P3: longest quote life, every hazard and window | P3: same, hazards and windows pooled | P3 sensitivity (M2L): stale run pushed through model F with the sale lead |
|---|---|---|---|---|---|---|---|
| 1 | FAILS | heat 1d B1; heat 1d B3; heat 3d B1; heat 3d B3; cold 1d B1; cold 1d B3; cold 3d B1; cold 3d B3; rain 1d B1; rain 1d B3; rain 3d B1; rain 3d B3 | FAILS | heat 3d B3; rain 1d B3; rain 3d B3 | 0 h | 0 h | 0 h |
| 2 | FAILS | heat 1d B1; heat 1d B3; heat 3d B1; heat 3d B3; cold 1d B1; cold 1d B3; cold 3d B1; cold 3d B3; rain 1d B1; rain 1d B3; rain 3d B1; rain 3d B3 | FAILS | heat 3d B3; cold 3d B3; rain 1d B3; rain 3d B3 | 0 h | 0 h | 0 h |
| 3 | FAILS | heat 1d B3; heat 3d B3; cold 1d B1; cold 1d B3; cold 3d B1; cold 3d B3; rain 1d B3; rain 3d B3 | FAILS | heat 1d B3; heat 3d B3; cold 3d B3; rain 1d B3; rain 3d B3 | 0 h | 0 h | 0 h |

P1 fails when a buyer fires on at least 100 contracts and its loss-ratio lower bound is above 100%. P2 'barely fires' means no buyer reached 100 contracts; that is not a pass. P3 is the longest staleness (0, 12, 24, 48 hours) before B2's lower bound goes above 100%; 0 h means even a 12-hour-old quote lost. Passing means 'can't tell or better' on this data. It is not proof of a margin.

### Money results by lead, block S, all stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B0 | 664,782 | 215,515 | 32% | 101% (98% to 104%) | can't tell | +3.0 | +3.2 | 0.174 | 85% | 96% to 105% | 0 | 0 |  |  |
| 1 | M0 | B1 | 664,782 | 159,179 | 24% | 271% (266% to 275%) | maker lost | +30.6 | +33.0 | 0.175 | 85% | 251% to 289% | 0 | 0 |  |  |
| 1 | M0 | B3 | 108,753 | 22,405 | 21% | 304% (289% to 326%) | maker lost | +35.4 | +38.6 | 0.174 | 84% | 281% to 333% | 0 | 0 |  |  |
| 1 | M2@0h | B0 | 658,109 | 430,006 | 65% | 44% (42% to 45%) | maker made a margin | +0.0 | -1.4 | 0.083 | 80% | 40% to 48% | 6673 | 0 |  |  |
| 1 | M2@0h | B1 | 658,109 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 6673 | 188 | 0.990 | 97% (94% to 100%) |
| 1 | M2@0h | B3 | 107,450 | 20,834 | 19% | 135% (99% to 158%) | can't tell | +8.7 | +9.6 | 0.186 | 76% | 99% to 161% | 1303 | 12 | 0.990 | 135% (99% to 157%) |
| 1 | M2@12h | B2 | 658,643 | 86,201 | 13% | 135% (132% to 138%) | maker lost | +10.2 | +12.2 | 0.270 | 82% | 128% to 142% | 6139 | 170 | 0.990 | 135% (132% to 138%) |
| 1 | M2@24h | B2 | 658,514 | 90,086 | 14% | 148% (145% to 151%) | maker lost | +14.2 | +15.6 | 0.265 | 80% | 140% to 155% | 6268 | 162 | 0.990 | 148% (145% to 151%) |
| 1 | M2@48h | B2 | 663,000 | 145,835 | 22% | 230% (225% to 235%) | maker lost | +25.2 | +28.0 | 0.192 | 87% | 215% to 244% | 1782 | 40 | 0.990 | 230% (225% to 235%) |
| 1 | M2L@12h | B2 | 658,735 | 95,854 | 15% | 136% (133% to 139%) | maker lost | +9.7 | +11.7 | 0.250 | 83% | 129% to 142% | 6047 | 169 | 0.990 | 135% (133% to 138%) |
| 1 | M2L@24h | B2 | 658,677 | 107,421 | 16% | 148% (145% to 151%) | maker lost | +12.2 | +14.2 | 0.237 | 82% | 140% to 155% | 6105 | 162 | 0.990 | 147% (145% to 151%) |
| 1 | M2L@48h | B2 | 663,141 | 151,677 | 23% | 230% (225% to 235%) | maker lost | +24.2 | +27.4 | 0.188 | 89% | 215% to 244% | 1641 | 40 | 0.990 | 230% (224% to 235%) |
| 2 | M0 | B0 | 664,778 | 214,265 | 32% | 101% (98% to 104%) | can't tell | +3.1 | +3.2 | 0.175 | 85% | 96% to 105% | 0 | 0 |  |  |
| 2 | M0 | B1 | 664,778 | 162,251 | 24% | 251% (246% to 256%) | maker lost | +27.4 | +29.6 | 0.176 | 85% | 232% to 269% | 0 | 0 |  |  |
| 2 | M0 | B3 | 108,753 | 22,750 | 21% | 294% (278% to 316%) | maker lost | +33.9 | +36.9 | 0.175 | 84% | 270% to 323% | 0 | 0 |  |  |
| 2 | M2@0h | B0 | 658,489 | 426,274 | 65% | 54% (52% to 56%) | maker made a margin | +0.1 | -0.5 | 0.083 | 80% | 50% to 58% | 6289 | 0 |  |  |
| 2 | M2@0h | B1 | 658,489 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 6289 | 199 | 0.990 | 90% (87% to 93%) |
| 2 | M2@0h | B3 | 107,490 | 21,512 | 20% | 143% (108% to 165%) | maker lost | +10.1 | +10.8 | 0.180 | 76% | 107% to 170% | 1263 | 8 | 0.990 | 143% (108% to 165%) |
| 2 | M2@12h | B2 | 660,248 | 100,424 | 15% | 149% (145% to 152%) | maker lost | +14.7 | +14.9 | 0.247 | 81% | 139% to 158% | 4530 | 52 | 0.990 | 149% (145% to 152%) |
| 2 | M2@24h | B2 | 662,982 | 142,794 | 22% | 214% (208% to 219%) | maker lost | +22.5 | +25.1 | 0.194 | 87% | 200% to 227% | 1796 | 34 | 0.990 | 213% (208% to 219%) |
| 2 | M2@48h | B2 | 664,778 | 162,251 | 24% | 251% (246% to 256%) | maker lost | +27.4 | +29.6 | 0.176 | 85% | 232% to 269% | 0 | 0 |  |  |
| 2 | M2L@12h | B2 | 660,300 | 102,540 | 16% | 149% (145% to 152%) | maker lost | +14.5 | +14.7 | 0.245 | 81% | 139% to 158% | 4478 | 52 | 0.990 | 148% (145% to 152%) |
| 2 | M2L@24h | B2 | 663,059 | 145,906 | 22% | 213% (207% to 218%) | maker lost | +22.0 | +24.8 | 0.193 | 88% | 199% to 226% | 1719 | 34 | 0.990 | 213% (207% to 218%) |
| 2 | M2L@48h | B2 | 664,778 | 162,251 | 24% | 251% (246% to 256%) | maker lost | +27.5 | +29.6 | 0.176 | 85% | 232% to 269% | 0 | 0 |  |  |
| 3 | M0 | B0 | 664,776 | 212,071 | 32% | 101% (98% to 104%) | can't tell | +3.0 | +3.2 | 0.175 | 85% | 96% to 105% | 0 | 0 |  |  |
| 3 | M0 | B1 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.4 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |
| 3 | M0 | B3 | 108,753 | 23,042 | 21% | 283% (268% to 303%) | maker lost | +32.0 | +35.0 | 0.175 | 84% | 260% to 310% | 0 | 0 |  |  |
| 3 | M2@0h | B0 | 662,976 | 279,652 | 42% | 90% (88% to 93%) | maker made a margin | +1.6 | +2.3 | 0.115 | 86% | 86% to 95% | 1800 | 0 |  |  |
| 3 | M2@0h | B1 | 662,976 | 0 | 0% | does not fire | does not fire |  |  |  | 86% |  | 1800 | 38 | 0.990 | 101% (101% to 101%) |
| 3 | M2@0h | B3 | 108,473 | 23,959 | 22% | 233% (210% to 251%) | maker lost | +23.4 | +26.5 | 0.176 | 86% | 205% to 259% | 280 | 12 | 0.990 | 232% (209% to 251%) |
| 3 | M2@12h | B2 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.4 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |
| 3 | M2@24h | B2 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.4 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |
| 3 | M2@48h | B2 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.4 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |
| 3 | M2L@12h | B2 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.3 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |
| 3 | M2L@24h | B2 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.4 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |
| 3 | M2L@48h | B2 | 664,776 | 54,330 | 8% | 236% (227% to 244%) | maker lost | +27.4 | +27.5 | 0.179 | 85% | 208% to 264% | 0 | 0 |  |  |

### Money results by lead, block S, non-held-out stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B0 | 494,047 | 162,860 | 33% | 100% (98% to 103%) | can't tell | +3.0 | +3.1 | 0.174 | 85% | 96% to 105% | 0 | 0 |  |  |
| 1 | M0 | B1 | 494,047 | 118,371 | 24% | 273% (268% to 277%) | maker lost | +30.6 | +33.2 | 0.175 | 85% | 256% to 290% | 0 | 0 |  |  |
| 1 | M0 | B3 | 80,674 | 16,785 | 21% | 303% (288% to 325%) | maker lost | +34.9 | +38.4 | 0.174 | 84% | 281% to 331% | 0 | 0 |  |  |
| 1 | M2@0h | B0 | 489,134 | 313,072 | 64% | 41% (40% to 43%) | maker made a margin | +0.0 | -1.5 | 0.083 | 80% | 37% to 46% | 4913 | 0 |  |  |
| 1 | M2@0h | B1 | 489,134 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 4913 | 128 | 0.990 | 96% (92% to 100%) |
| 1 | M2@0h | B3 | 79,713 | 15,386 | 19% | 133% (96% to 156%) | can't tell | +8.2 | +9.3 | 0.189 | 76% | 96% to 161% | 961 | 11 | 0.990 | 133% (96% to 156%) |
| 1 | M2@12h | B2 | 489,510 | 64,342 | 13% | 135% (131% to 139%) | maker lost | +9.7 | +12.2 | 0.269 | 81% | 128% to 142% | 4537 | 116 | 0.990 | 135% (131% to 139%) |
| 1 | M2@24h | B2 | 489,395 | 66,074 | 14% | 148% (145% to 152%) | maker lost | +13.7 | +15.7 | 0.266 | 80% | 141% to 155% | 4652 | 112 | 0.990 | 148% (145% to 151%) |
| 1 | M2@48h | B2 | 492,736 | 107,577 | 22% | 232% (227% to 238%) | maker lost | +25.6 | +28.4 | 0.192 | 86% | 220% to 245% | 1311 | 33 | 0.990 | 232% (227% to 237%) |
| 1 | M2L@12h | B2 | 489,577 | 71,302 | 15% | 136% (133% to 140%) | maker lost | +9.3 | +11.8 | 0.249 | 82% | 130% to 142% | 4470 | 116 | 0.990 | 136% (133% to 139%) |
| 1 | M2L@24h | B2 | 489,518 | 79,791 | 16% | 147% (144% to 151%) | maker lost | +11.7 | +14.0 | 0.237 | 82% | 140% to 154% | 4529 | 112 | 0.990 | 147% (144% to 150%) |
| 1 | M2L@48h | B2 | 492,836 | 111,980 | 23% | 232% (227% to 237%) | maker lost | +24.5 | +27.8 | 0.188 | 88% | 220% to 245% | 1211 | 33 | 0.990 | 232% (227% to 237%) |
| 2 | M0 | B0 | 494,047 | 161,878 | 33% | 100% (98% to 103%) | can't tell | +3.0 | +3.1 | 0.174 | 85% | 96% to 105% | 0 | 0 |  |  |
| 2 | M0 | B1 | 494,047 | 121,638 | 25% | 252% (247% to 256%) | maker lost | +27.3 | +29.6 | 0.175 | 85% | 234% to 269% | 0 | 0 |  |  |
| 2 | M0 | B3 | 80,674 | 17,163 | 21% | 293% (277% to 315%) | maker lost | +33.1 | +36.5 | 0.174 | 84% | 269% to 321% | 0 | 0 |  |  |
| 2 | M2@0h | B0 | 489,383 | 309,480 | 63% | 52% (50% to 54%) | maker made a margin | +0.1 | -0.6 | 0.083 | 80% | 47% to 56% | 4664 | 0 |  |  |
| 2 | M2@0h | B1 | 489,383 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 4664 | 141 | 0.990 | 90% (84% to 95%) |
| 2 | M2@0h | B3 | 79,712 | 15,848 | 20% | 141% (105% to 164%) | maker lost | +9.8 | +10.6 | 0.183 | 75% | 105% to 170% | 962 | 8 | 0.990 | 141% (105% to 164%) |
| 2 | M2@12h | B2 | 490,577 | 76,846 | 16% | 148% (145% to 152%) | maker lost | +14.0 | +14.6 | 0.244 | 81% | 138% to 158% | 3470 | 46 | 0.990 | 148% (145% to 152%) |
| 2 | M2@24h | B2 | 492,726 | 106,089 | 22% | 215% (210% to 220%) | maker lost | +22.6 | +25.3 | 0.194 | 86% | 203% to 227% | 1321 | 30 | 0.990 | 215% (210% to 220%) |
| 2 | M2@48h | B2 | 494,047 | 121,638 | 25% | 252% (247% to 256%) | maker lost | +27.3 | +29.6 | 0.175 | 85% | 234% to 269% | 0 | 0 |  |  |
| 2 | M2L@12h | B2 | 490,619 | 78,440 | 16% | 148% (144% to 151%) | maker lost | +13.6 | +14.4 | 0.243 | 81% | 138% to 158% | 3428 | 46 | 0.990 | 148% (144% to 151%) |
| 2 | M2L@24h | B2 | 492,779 | 108,451 | 22% | 214% (209% to 219%) | maker lost | +22.2 | +25.0 | 0.193 | 87% | 202% to 226% | 1268 | 30 | 0.990 | 214% (209% to 219%) |
| 2 | M2L@48h | B2 | 494,047 | 121,638 | 25% | 252% (247% to 256%) | maker lost | +27.3 | +29.6 | 0.175 | 85% | 234% to 269% | 0 | 0 |  |  |
| 3 | M0 | B0 | 494,047 | 160,310 | 32% | 100% (98% to 103%) | can't tell | +3.1 | +3.2 | 0.175 | 85% | 96% to 105% | 0 | 0 |  |  |
| 3 | M0 | B1 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.4 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |
| 3 | M0 | B3 | 80,674 | 17,394 | 22% | 282% (267% to 302%) | maker lost | +31.4 | +34.7 | 0.174 | 84% | 260% to 309% | 0 | 0 |  |  |
| 3 | M2@0h | B0 | 492,724 | 209,217 | 42% | 90% (88% to 93%) | maker made a margin | +1.6 | +2.3 | 0.115 | 86% | 86% to 95% | 1323 | 0 |  |  |
| 3 | M2@0h | B1 | 492,724 | 0 | 0% | does not fire | does not fire |  |  |  | 86% |  | 1323 | 32 | 0.990 | 101% (101% to 101%) |
| 3 | M2@0h | B3 | 80,472 | 17,996 | 22% | 233% (216% to 247%) | maker lost | +23.4 | +26.5 | 0.176 | 85% | 212% to 259% | 202 | 11 | 0.990 | 233% (215% to 247%) |
| 3 | M2@12h | B2 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.2 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |
| 3 | M2@24h | B2 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.3 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |
| 3 | M2@48h | B2 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.4 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |
| 3 | M2L@12h | B2 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.3 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |
| 3 | M2L@24h | B2 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.2 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |
| 3 | M2L@48h | B2 | 494,047 | 41,673 | 8% | 231% (222% to 239%) | maker lost | +26.3 | +26.7 | 0.179 | 85% | 200% to 266% | 0 | 0 |  |  |

### Money results by lead, block S, held-out stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B0 | 170,735 | 52,655 | 31% | 102% (97% to 107%) | can't tell | +2.8 | +3.3 | 0.175 | 85% | 93% to 111% | 0 | 0 |  |  |
| 1 | M0 | B1 | 170,735 | 40,808 | 24% | 266% (258% to 273%) | maker lost | +27.9 | +32.3 | 0.177 | 85% | 217% to 316% | 0 | 0 |  |  |
| 1 | M0 | B3 | 28,079 | 5,620 | 20% | 307% (291% to 330%) | maker lost | +34.4 | +39.5 | 0.176 | 84% | 259% to 347% | 0 | 0 |  |  |
| 1 | M2@0h | B0 | 168,975 | 116,934 | 69% | 49% (47% to 51%) | maker made a margin | -0.1 | -1.0 | 0.084 | 81% | 43% to 58% | 1760 | 0 |  |  |
| 1 | M2@0h | B1 | 168,975 | 0 | 0% | does not fire | does not fire |  |  |  | 81% |  | 1760 | 60 | 0.990 | 99% (95% to 101%) |
| 1 | M2@0h | B3 | 27,737 | 5,448 | 20% | 142% (108% to 165%) | maker lost | +7.0 | +10.5 | 0.179 | 78% | 108% to 170% | 342 | 1 | 0.990 | 142% (108% to 165%) |
| 1 | M2@12h | B2 | 169,133 | 21,859 | 13% | 134% (130% to 137%) | maker lost | +8.7 | +12.1 | 0.274 | 83% | 116% to 152% | 1602 | 54 | 0.990 | 134% (130% to 137%) |
| 1 | M2@24h | B2 | 169,119 | 24,012 | 14% | 147% (144% to 151%) | maker lost | +11.3 | +15.3 | 0.263 | 82% | 128% to 165% | 1616 | 50 | 0.990 | 147% (144% to 150%) |
| 1 | M2@48h | B2 | 170,264 | 38,258 | 22% | 223% (215% to 231%) | maker lost | +21.7 | +26.8 | 0.192 | 88% | 187% to 259% | 471 | 7 | 0.990 | 223% (215% to 231%) |
| 1 | M2L@12h | B2 | 169,158 | 24,552 | 15% | 134% (131% to 138%) | maker lost | +7.7 | +11.4 | 0.252 | 84% | 117% to 151% | 1577 | 53 | 0.990 | 134% (131% to 137%) |
| 1 | M2L@24h | B2 | 169,159 | 27,630 | 16% | 150% (146% to 153%) | maker lost | +10.2 | +14.7 | 0.238 | 84% | 132% to 167% | 1576 | 50 | 0.990 | 149% (146% to 152%) |
| 1 | M2L@48h | B2 | 170,305 | 39,697 | 23% | 223% (215% to 231%) | maker lost | +21.0 | +26.3 | 0.188 | 90% | 187% to 259% | 430 | 7 | 0.990 | 223% (215% to 231%) |
| 2 | M0 | B0 | 170,731 | 52,387 | 31% | 102% (97% to 107%) | can't tell | +2.7 | +3.3 | 0.176 | 85% | 93% to 111% | 0 | 0 |  |  |
| 2 | M0 | B1 | 170,731 | 40,613 | 24% | 250% (241% to 258%) | maker lost | +25.4 | +29.6 | 0.177 | 85% | 203% to 301% | 0 | 0 |  |  |
| 2 | M0 | B3 | 28,079 | 5,587 | 20% | 298% (282% to 321%) | maker lost | +33.0 | +38.1 | 0.176 | 84% | 251% to 332% | 0 | 0 |  |  |
| 2 | M2@0h | B0 | 169,106 | 116,794 | 69% | 60% (58% to 62%) | maker made a margin | -0.1 | -0.1 | 0.085 | 82% | 54% to 68% | 1625 | 0 |  |  |
| 2 | M2@0h | B1 | 169,106 | 0 | 0% | does not fire | does not fire |  |  |  | 82% |  | 1625 | 58 | 0.990 | 89% (80% to 96%) |
| 2 | M2@0h | B3 | 27,778 | 5,664 | 20% | 149% (116% to 174%) | maker lost | +8.2 | +11.4 | 0.172 | 78% | 116% to 180% | 301 | 0 |  |  |
| 2 | M2@12h | B2 | 169,671 | 23,578 | 14% | 151% (146% to 156%) | maker lost | +15.0 | +15.8 | 0.256 | 80% | 129% to 173% | 1060 | 6 | 0.990 | 151% (146% to 156%) |
| 2 | M2@24h | B2 | 170,256 | 36,705 | 22% | 210% (201% to 218%) | maker lost | +19.9 | +24.4 | 0.195 | 88% | 174% to 248% | 475 | 4 | 0.990 | 209% (201% to 218%) |
| 2 | M2@48h | B2 | 170,731 | 40,613 | 24% | 250% (241% to 258%) | maker lost | +25.5 | +29.6 | 0.177 | 85% | 203% to 301% | 0 | 0 |  |  |
| 2 | M2L@12h | B2 | 169,681 | 24,100 | 14% | 151% (146% to 156%) | maker lost | +14.8 | +15.7 | 0.254 | 81% | 130% to 172% | 1050 | 6 | 0.990 | 151% (146% to 156%) |
| 2 | M2L@24h | B2 | 170,280 | 37,455 | 22% | 209% (201% to 217%) | maker lost | +19.5 | +24.1 | 0.193 | 89% | 174% to 247% | 451 | 4 | 0.990 | 209% (201% to 217%) |
| 2 | M2L@48h | B2 | 170,731 | 40,613 | 24% | 250% (241% to 258%) | maker lost | +25.5 | +29.6 | 0.177 | 85% | 203% to 301% | 0 | 0 |  |  |
| 3 | M0 | B0 | 170,729 | 51,761 | 30% | 101% (97% to 106%) | can't tell | +2.8 | +3.3 | 0.176 | 85% | 93% to 111% | 0 | 0 |  |  |
| 3 | M0 | B1 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +27.8 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |
| 3 | M0 | B3 | 28,079 | 5,648 | 20% | 286% (270% to 308%) | maker lost | +30.6 | +36.0 | 0.177 | 84% | 240% to 322% | 0 | 0 |  |  |
| 3 | M2@0h | B0 | 170,252 | 70,435 | 41% | 90% (86% to 94%) | maker made a margin | +1.4 | +2.3 | 0.114 | 88% | 83% to 97% | 477 | 0 |  |  |
| 3 | M2@0h | B1 | 170,252 | 0 | 0% | does not fire | does not fire |  |  |  | 88% |  | 477 | 6 | 0.990 | 101% (101% to 101%) |
| 3 | M2@0h | B3 | 28,001 | 5,963 | 21% | 231% (190% to 265%) | maker lost | +21.1 | +26.4 | 0.177 | 86% | 177% to 278% | 78 | 1 | 0.990 | 231% (189% to 265%) |
| 3 | M2@12h | B2 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +27.9 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |
| 3 | M2@24h | B2 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +27.9 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |
| 3 | M2@48h | B2 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +27.8 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |
| 3 | M2L@12h | B2 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +28.0 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |
| 3 | M2L@24h | B2 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +27.9 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |
| 3 | M2L@48h | B2 | 170,729 | 12,657 | 7% | 251% (236% to 265%) | maker lost | +28.0 | +30.2 | 0.179 | 85% | 213% to 295% | 0 | 0 |  |  |

### Block S: climate quote against the same-guidance buyer (M0 x B1), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 |
|---|---|---|---|---|
| heat | 1d | 279% [270%], n=52537 | 268% [258%], n=53348 | - |
| heat | 3d | 226% [217%], n=21081 | 203% [194%], n=21094 | - |
| cold | 1d | 268% [260%], n=40295 | 263% [254%], n=39931 | 259% [250%], n=38972 |
| cold | 3d | 254% [244%], n=14072 | 210% [200%], n=15542 | 177% [168%], n=15358 |
| rain | 1d | 378% [371%], n=16849 | 356% [350%], n=17019 | - |
| rain | 3d | 206% [200%], n=14345 | 155% [149%], n=15317 | - |

### Block S: climate quote against the NBE buyer (M0 x B3), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 |
|---|---|---|---|---|
| heat | 1d | 313% [289%], n=7781 | 304% [281%], n=7863 | 294% [269%], n=7977 |
| heat | 3d | 293% [268%], n=2735 | 283% [256%], n=2781 | 274% [247%], n=2818 |
| cold | 1d | 284% [271%], n=5481 | 276% [263%], n=5557 | 268% [259%], n=5662 |
| cold | 3d | 280% [262%], n=1766 | 270% [253%], n=1794 | 265% [250%], n=1769 |
| rain | 1d | 375% [361%], n=2846 | 359% [343%], n=2906 | 336% [327%], n=2964 |
| rain | 3d | 260% [236%], n=1796 | 245% [225%], n=1849 | 225% [203%], n=1852 |

### Block S: forecast quote against the NBE buyer (M2@0h x B3), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 |
|---|---|---|---|---|
| heat | 1d | 110% [75%], n=5155 | 116% [84%], n=5582 | 294% [269%], n=7977 |
| heat | 3d | 142% [118%], n=1735 | 163% [142%], n=1987 | 274% [247%], n=2818 |
| cold | 1d | 113% [83%], n=6309 | 115% [84%], n=6157 | 116% [87%], n=6308 |
| cold | 3d | 128% [98%], n=1979 | 139% [107%], n=1923 | 173% [139%], n=2040 |
| rain | 1d | 189% [124%], n=3938 | 184% [124%], n=3914 | 336% [327%], n=2964 |
| rain | 3d | 202% [152%], n=1718 | 242% [189%], n=1949 | 225% [203%], n=1852 |

### Block S: 24-hour-old forecast quote against the newest run (M2@24h x B2), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 |
|---|---|---|---|---|
| heat | 1d | 122% [117%], n=29395 | 268% [258%], n=53348 | - |
| heat | 3d | 168% [161%], n=10452 | 203% [194%], n=21094 | - |
| cold | 1d | 122% [118%], n=25306 | 123% [119%], n=26270 | 259% [250%], n=38972 |
| cold | 3d | 170% [163%], n=8071 | 173% [166%], n=9746 | 177% [168%], n=15358 |
| rain | 1d | 224% [218%], n=10623 | 356% [350%], n=17019 | - |
| rain | 3d | 278% [269%], n=6239 | 155% [149%], n=15317 | - |

### Block S: secondary rows, M0 x B1, cells with 100+ taken (simulated)

| line | side | cells | cells where maker lost | cells where maker made a margin |
|---|---|---|---|---|
| 15% line | no | 14 | 14 | 0 |
| 15% line | yes | 14 | 14 | 0 |
| 5% ladder | no | 14 | 13 | 1 |
| 5% ladder | yes | 14 | 14 | 0 |
| 40% ladder | no | 14 | 14 | 0 |
| 40% ladder | yes | 14 | 14 | 0 |

### Skill of each chance by itself, block S, all stations, 15% line (simulated; not a money result)

Lower is better. The gap is against E0 on the same contracts. Forecast skill is not trading skill.

| lead | chance | contracts | Brier | Brier minus E0 (95%) | log loss | log loss minus E0 (95%) |
|---|---|---|---|---|---|---|
| 1 | E0 | 664,790 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4186 | +0.0000 (+0.0000 to +0.0000) |
| 1 | F MAV | 664,790 | 0.0766 | -0.0495 (-0.0511 to -0.0478) | 0.2606 | -0.1580 (-0.1627 to -0.1532) |
| 1 | F NBE | 108,753 | 0.0719 | -0.0528 (-0.0612 to -0.0404) | 0.2458 | -0.1696 (-0.1972 to -0.1259) |
| 2 | E0 | 664,786 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4186 | +0.0000 (+0.0000 to +0.0000) |
| 2 | F MAV | 664,786 | 0.0830 | -0.0431 (-0.0447 to -0.0414) | 0.2830 | -0.1356 (-0.1406 to -0.1306) |
| 2 | F NBE | 108,753 | 0.0746 | -0.0502 (-0.0584 to -0.0387) | 0.2541 | -0.1614 (-0.1885 to -0.1209) |
| 3 | E0 | 664,784 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4186 | +0.0000 (+0.0000 to +0.0000) |
| 3 | F MAV | 664,784 | 0.1113 | -0.0148 (-0.0158 to -0.0137) | 0.3716 | -0.0470 (-0.0492 to -0.0445) |
| 3 | F NBE | 108,753 | 0.0776 | -0.0472 (-0.0554 to -0.0362) | 0.2627 | -0.1528 (-0.1794 to -0.1137) |

## Block X (MEX guidance). Simulated.

Label years scored: 2023 to 2026 (4 years; 2026 is partial). Contract x lead rows, all targets: 2,569,189. Stations: 20. B3 (NBE) rows: yes.

### Pass marks (simulated)

P1, climate quote, block X: the smallest tested lead at which M0 does not fail for every hazard and window is **14 days**. Buyers counted: B3 alone (part 2 adds this buyer to block X; B1 is in the part 1 report, and the full A13 mark needs both to hold).

| lead (days) | P1: M0 (climate quote) | cells where M0 fails | P2: M2 (forecast quote) | cells where M2 fails | P3: longest quote life, every hazard and window | P3: same, hazards and windows pooled | P3 sensitivity (M2L): stale run pushed through model F with the sale lead |
|---|---|---|---|---|---|---|---|
| 1 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | FAILS | heat 3d B3; heat 7d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | see part 1 h | see part 1 h | see part 1 h |
| 2 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | FAILS | heat 7d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | see part 1 h | see part 1 h | see part 1 h |
| 3 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | see part 1 h | see part 1 h | see part 1 h |
| 5 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | see part 1 h | see part 1 h | see part 1 h |
| 7 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3; rain 3d B3; rain 7d B3 | see part 1 h | see part 1 h | see part 1 h |
| 10 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3 | FAILS | heat 1d B3; heat 3d B3; heat 7d B3; cold 1d B3; cold 3d B3; cold 7d B3; rain 1d B3 | see part 1 h | see part 1 h | see part 1 h |
| 14 | does not fail | - | barely fires (not a pass) | - | see part 1 h | see part 1 h | see part 1 h |

P1 fails when a buyer fires on at least 100 contracts and its loss-ratio lower bound is above 100%. P2 'barely fires' means no buyer reached 100 contracts; that is not a pass. P3 is the longest staleness (0, 12, 24, 48 hours) before B2's lower bound goes above 100%; 0 h means even a 12-hour-old quote lost. Passing means 'can't tell or better' on this data. It is not proof of a margin.

### Money results by lead, block X, all stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B3 | 120,588 | 25,525 | 21% | 296% (281% to 317%) | maker lost | +34.1 | +37.2 | 0.175 | 84% | 273% to 323% | 0 | 0 |  |  |
| 1 | M2@0h | B3 | 119,872 | 24,133 | 20% | 139% (103% to 162%) | maker lost | +8.9 | +11.4 | 0.216 | 80% | 103% to 163% | 716 | 12 | 0.990 | 139% (103% to 162%) |
| 2 | M0 | B3 | 120,588 | 25,987 | 22% | 285% (269% to 307%) | maker lost | +32.3 | +35.3 | 0.175 | 84% | 261% to 313% | 0 | 0 |  |  |
| 2 | M2@0h | B3 | 119,890 | 24,516 | 20% | 137% (104% to 158%) | maker lost | +8.9 | +11.0 | 0.215 | 79% | 104% to 160% | 698 | 9 | 0.990 | 137% (104% to 158%) |
| 3 | M0 | B3 | 120,588 | 26,405 | 22% | 273% (258% to 293%) | maker lost | +30.2 | +33.3 | 0.175 | 84% | 250% to 299% | 0 | 0 |  |  |
| 3 | M2@0h | B3 | 119,903 | 26,113 | 22% | 138% (109% to 155%) | maker lost | +9.0 | +11.0 | 0.214 | 79% | 109% to 157% | 685 | 17 | 0.990 | 137% (109% to 155%) |
| 5 | M0 | B3 | 120,588 | 26,475 | 22% | 248% (233% to 271%) | maker lost | +26.2 | +29.2 | 0.176 | 84% | 226% to 276% | 0 | 0 |  |  |
| 5 | M2@0h | B3 | 120,074 | 27,797 | 23% | 144% (119% to 160%) | maker lost | +10.1 | +12.0 | 0.201 | 82% | 121% to 162% | 514 | 3 | 0.990 | 144% (119% to 160%) |
| 7 | M0 | B3 | 120,588 | 26,313 | 22% | 219% (206% to 238%) | maker lost | +21.2 | +24.1 | 0.175 | 83% | 199% to 244% | 0 | 0 |  |  |
| 7 | M2@0h | B3 | 120,485 | 28,370 | 24% | 154% (143% to 160%) | maker lost | +11.2 | +13.4 | 0.188 | 83% | 140% to 167% | 103 | 0 |  |  |
| 10 | M0 | B3 | 120,588 | 24,280 | 20% | 175% (159% to 196%) | maker lost | +13.4 | +16.3 | 0.174 | 83% | 154% to 200% | 0 | 0 |  |  |
| 10 | M2@0h | B3 | 120,588 | 24,280 | 20% | 175% (159% to 196%) | maker lost | +13.6 | +16.3 | 0.174 | 83% | 154% to 200% | 0 | 0 |  |  |
| 14 | M0 | B3 | 120,588 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@0h | B3 | 120,588 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |

### Money results by lead, block X, non-held-out stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B3 | 89,528 | 19,212 | 21% | 295% (280% to 315%) | maker lost | +33.4 | +36.8 | 0.174 | 84% | 272% to 322% | 0 | 0 |  |  |
| 1 | M2@0h | B3 | 88,998 | 17,882 | 20% | 138% (101% to 161%) | maker lost | +8.4 | +11.2 | 0.218 | 80% | 101% to 164% | 530 | 11 | 0.990 | 138% (101% to 161%) |
| 2 | M0 | B3 | 89,528 | 19,708 | 22% | 283% (268% to 304%) | maker lost | +31.6 | +34.9 | 0.174 | 84% | 260% to 311% | 0 | 0 |  |  |
| 2 | M2@0h | B3 | 89,003 | 18,186 | 20% | 136% (102% to 157%) | maker lost | +8.6 | +10.8 | 0.216 | 78% | 102% to 160% | 525 | 8 | 0.990 | 136% (102% to 157%) |
| 3 | M0 | B3 | 89,528 | 20,033 | 22% | 271% (257% to 291%) | maker lost | +29.6 | +32.9 | 0.174 | 84% | 250% to 298% | 0 | 0 |  |  |
| 3 | M2@0h | B3 | 89,013 | 19,381 | 22% | 137% (107% to 154%) | maker lost | +8.6 | +10.9 | 0.216 | 79% | 108% to 158% | 515 | 15 | 0.990 | 136% (107% to 154%) |
| 5 | M0 | B3 | 89,528 | 20,100 | 22% | 248% (233% to 269%) | maker lost | +25.7 | +28.9 | 0.175 | 84% | 227% to 274% | 0 | 0 |  |  |
| 5 | M2@0h | B3 | 89,141 | 20,409 | 23% | 143% (117% to 159%) | maker lost | +9.8 | +11.9 | 0.204 | 81% | 118% to 162% | 387 | 3 | 0.990 | 143% (117% to 159%) |
| 7 | M0 | B3 | 89,528 | 20,094 | 22% | 218% (206% to 236%) | maker lost | +20.7 | +23.8 | 0.174 | 83% | 200% to 241% | 0 | 0 |  |  |
| 7 | M2@0h | B3 | 89,443 | 21,865 | 24% | 152% (139% to 157%) | maker lost | +10.5 | +12.9 | 0.187 | 83% | 136% to 166% | 85 | 0 |  |  |
| 10 | M0 | B3 | 89,528 | 18,963 | 21% | 173% (157% to 193%) | maker lost | +12.9 | +15.9 | 0.172 | 83% | 154% to 198% | 0 | 0 |  |  |
| 10 | M2@0h | B3 | 89,528 | 18,963 | 21% | 173% (157% to 193%) | maker lost | +12.7 | +15.9 | 0.172 | 83% | 154% to 198% | 0 | 0 |  |  |
| 14 | M0 | B3 | 89,528 | 0 | 0% | does not fire | does not fire |  |  |  | 82% |  | 0 | 0 |  |  |
| 14 | M2@0h | B3 | 89,528 | 0 | 0% | does not fire | does not fire |  |  |  | 82% |  | 0 | 0 |  |  |

### Money results by lead, block X, held-out stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B3 | 31,060 | 6,313 | 20% | 299% (281% to 323%) | maker lost | +32.8 | +38.3 | 0.177 | 84% | 251% to 338% | 0 | 0 |  |  |
| 1 | M2@0h | B3 | 30,874 | 6,251 | 20% | 144% (109% to 166%) | maker lost | +7.2 | +12.0 | 0.209 | 81% | 109% to 168% | 186 | 1 | 0.990 | 144% (109% to 166%) |
| 2 | M0 | B3 | 31,060 | 6,279 | 20% | 290% (270% to 314%) | maker lost | +31.7 | +36.8 | 0.177 | 84% | 244% to 324% | 0 | 0 |  |  |
| 2 | M2@0h | B3 | 30,887 | 6,330 | 20% | 139% (108% to 162%) | maker lost | +7.3 | +11.3 | 0.213 | 81% | 109% to 164% | 173 | 1 | 0.990 | 139% (108% to 162%) |
| 3 | M0 | B3 | 31,060 | 6,372 | 21% | 278% (259% to 299%) | maker lost | +29.4 | +34.7 | 0.178 | 84% | 233% to 311% | 0 | 0 |  |  |
| 3 | M2@0h | B3 | 30,890 | 6,732 | 22% | 141% (115% to 160%) | maker lost | +7.3 | +11.4 | 0.209 | 81% | 114% to 164% | 170 | 2 | 0.990 | 141% (115% to 160%) |
| 5 | M0 | B3 | 31,060 | 6,375 | 21% | 251% (232% to 276%) | maker lost | +25.0 | +30.1 | 0.179 | 84% | 207% to 283% | 0 | 0 |  |  |
| 5 | M2@0h | B3 | 30,933 | 7,388 | 24% | 148% (125% to 164%) | maker lost | +8.1 | +12.4 | 0.194 | 84% | 125% to 174% | 127 | 0 |  |  |
| 7 | M0 | B3 | 31,060 | 6,219 | 20% | 222% (204% to 245%) | maker lost | +20.1 | +25.1 | 0.179 | 84% | 178% to 257% | 0 | 0 |  |  |
| 7 | M2@0h | B3 | 31,042 | 6,505 | 21% | 163% (150% to 173%) | maker lost | +10.9 | +15.3 | 0.192 | 82% | 141% to 186% | 18 | 0 |  |  |
| 10 | M0 | B3 | 31,060 | 5,317 | 17% | 180% (163% to 205%) | maker lost | +12.5 | +17.8 | 0.180 | 83% | 141% to 216% | 0 | 0 |  |  |
| 10 | M2@0h | B3 | 31,060 | 5,317 | 17% | 180% (163% to 205%) | maker lost | +12.8 | +17.8 | 0.180 | 83% | 141% to 216% | 0 | 0 |  |  |
| 14 | M0 | B3 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@0h | B3 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |

### Block X: climate quote against the NBE buyer (M0 x B3), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 | lead 5 | lead 7 | lead 10 | lead 14 |
|---|---|---|---|---|---|---|---|---|
| heat | 1d | 313% [289%], n=7781 | 304% [281%], n=7863 | 294% [269%], n=7977 | 272% [245%], n=8095 | 241% [217%], n=8118 | 194% [170%], n=7514 | - |
| heat | 3d | 293% [268%], n=2735 | 283% [256%], n=2781 | 274% [247%], n=2818 | 247% [217%], n=2891 | 224% [199%], n=2829 | 181% [149%], n=2810 | - |
| heat | 7d | 245% [221%], n=1364 | 237% [209%], n=1392 | 227% [199%], n=1401 | 210% [187%], n=1395 | 188% [163%], n=1428 | 163% [135%], n=1365 | - |
| cold | 1d | 284% [271%], n=5481 | 276% [263%], n=5557 | 268% [259%], n=5662 | 253% [242%], n=5578 | 231% [221%], n=5438 | 191% [184%], n=4710 | - |
| cold | 3d | 280% [262%], n=1766 | 270% [253%], n=1794 | 265% [250%], n=1769 | 243% [229%], n=1789 | 222% [213%], n=1716 | 173% [167%], n=1652 | - |
| cold | 7d | 258% [236%], n=758 | 243% [227%], n=792 | 229% [208%], n=825 | 215% [186%], n=747 | 177% [163%], n=787 | 146% [131%], n=755 | - |
| rain | 1d | 375% [361%], n=2846 | 359% [343%], n=2906 | 336% [327%], n=2964 | 289% [271%], n=2929 | 231% [201%], n=2959 | 170% [146%], n=2783 | - |
| rain | 3d | 260% [236%], n=1796 | 245% [225%], n=1849 | 225% [203%], n=1852 | 181% [164%], n=1951 | 156% [139%], n=2017 | 99% [90%], n=1810 | - |
| rain | 7d | 202% [173%], n=998 | 180% [155%], n=1053 | 158% [129%], n=1137 | 136% [118%], n=1100 | 124% [117%], n=1021 | 101% [87%], n=881 | - |

### Block X: forecast quote against the NBE buyer (M2@0h x B3), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 | lead 5 | lead 7 | lead 10 | lead 14 |
|---|---|---|---|---|---|---|---|---|
| heat | 1d | 125% [96%], n=5390 | 124% [97%], n=5518 | 125% [102%], n=6013 | 132% [117%], n=7113 | 148% [143%], n=8241 | 194% [170%], n=7514 | - |
| heat | 3d | 132% [104%], n=1781 | 130% [100%], n=1878 | 130% [104%], n=2153 | 142% [130%], n=2649 | 154% [148%], n=2704 | 181% [149%], n=2810 | - |
| heat | 7d | 155% [132%], n=921 | 144% [126%], n=897 | 149% [140%], n=959 | 144% [134%], n=964 | 148% [142%], n=1202 | 163% [135%], n=1365 | - |
| cold | 1d | 120% [90%], n=6472 | 118% [88%], n=6401 | 119% [91%], n=6555 | 123% [97%], n=6548 | 140% [120%], n=7123 | 191% [184%], n=4710 | - |
| cold | 3d | 122% [93%], n=2098 | 119% [92%], n=2144 | 122% [98%], n=2160 | 134% [108%], n=2255 | 151% [129%], n=2150 | 173% [167%], n=1652 | - |
| cold | 7d | 140% [109%], n=902 | 139% [109%], n=929 | 137% [106%], n=947 | 151% [102%], n=775 | 163% [145%], n=953 | 146% [131%], n=755 | - |
| rain | 1d | 195% [126%], n=4120 | 190% [126%], n=4148 | 189% [131%], n=4437 | 185% [132%], n=4680 | 231% [201%], n=2959 | 170% [146%], n=2783 | - |
| rain | 3d | 178% [121%], n=1655 | 177% [128%], n=1749 | 176% [137%], n=1954 | 218% [173%], n=1933 | 156% [139%], n=2017 | 99% [90%], n=1810 | - |
| rain | 7d | 174% [117%], n=794 | 171% [118%], n=852 | 169% [129%], n=935 | 204% [157%], n=880 | 124% [117%], n=1021 | 101% [87%], n=881 | - |

### Block X: secondary rows, M0 x B1, cells with 100+ taken (simulated)

| line | side | cells | cells where maker lost | cells where maker made a margin |
|---|---|---|---|---|

### Skill of each chance by itself, block X, all stations, 15% line (simulated; not a money result)

Lower is better. The gap is against E0 on the same contracts. Forecast skill is not trading skill.

| lead | chance | contracts | Brier | Brier minus E0 (95%) | log loss | log loss minus E0 (95%) |
|---|---|---|---|---|---|---|
| 1 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 1 | F MEX | 120,588 | 0.0755 | -0.0496 (-0.0522 to -0.0472) | 0.2555 | -0.1609 (-0.1673 to -0.1550) |
| 1 | F NBE | 120,588 | 0.0737 | -0.0514 (-0.0593 to -0.0394) | 0.2509 | -0.1654 (-0.1918 to -0.1231) |
| 2 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 2 | F MEX | 120,588 | 0.0790 | -0.0461 (-0.0492 to -0.0432) | 0.2664 | -0.1500 (-0.1582 to -0.1424) |
| 2 | F NBE | 120,588 | 0.0763 | -0.0488 (-0.0566 to -0.0377) | 0.2593 | -0.1571 (-0.1831 to -0.1179) |
| 3 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 3 | F MEX | 120,588 | 0.0832 | -0.0419 (-0.0447 to -0.0392) | 0.2799 | -0.1365 (-0.1455 to -0.1297) |
| 3 | F NBE | 120,588 | 0.0793 | -0.0457 (-0.0535 to -0.0352) | 0.2682 | -0.1482 (-0.1735 to -0.1104) |
| 5 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 5 | F MEX | 120,588 | 0.0945 | -0.0306 (-0.0335 to -0.0280) | 0.3182 | -0.0982 (-0.1099 to -0.0883) |
| 5 | F NBE | 120,588 | 0.0885 | -0.0366 (-0.0435 to -0.0280) | 0.2974 | -0.1190 (-0.1425 to -0.0870) |
| 7 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 7 | F MEX | 120,588 | 0.1095 | -0.0156 (-0.0198 to -0.0129) | 0.3731 | -0.0433 (-0.0572 to -0.0282) |
| 7 | F NBE | 120,588 | 0.0998 | -0.0253 (-0.0307 to -0.0192) | 0.3371 | -0.0793 (-0.0991 to -0.0546) |
| 10 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 10 | F MEX | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 10 | F NBE | 120,588 | 0.1157 | -0.0094 (-0.0129 to -0.0063) | 0.3985 | -0.0178 (-0.0348 to +0.0006) |
| 14 | E0 | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 14 | F MEX | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |
| 14 | F NBE | 120,588 | 0.1251 | +0.0000 (+0.0000 to +0.0000) | 0.4164 | +0.0000 (+0.0000 to +0.0000) |

## Check results

All fail-closed checks passed before any scored number was read. Lines from the driver log:

    ACCOUNTING-OK on 3 stations
    CLOCK-OK forecast rows checked 16064061
    DELETE-THE-FUTURE-OK rows compared 2190 cases 18
    UNITS-OK station-days 30
    KEYS-OK stations 20
    PARITY-OK rows 2160
    A13-CHECK-PRE-OK
    FIT-AUDIT-OK MAV heat 3 [2003, 2004]
    DELETE-THE-FUTURE-CHANCE-OK chances compared 5216
    CONTROL-OK cells with 2,000+ fires: 50 of 50 largest absolute mean, points: 0.34
    A13-CHECK-POST-OK

Shuffled control: 50 cells fired on 2,000 or more contracts in every shuffle (of 50 cells tried). Largest absolute mean picked-off points with the buyer's signal shuffled: 0.34 (limit 1.00).

Scored row groups and skill rows counted as trials: 7275.

## Limits

- Stale quotes: in the M2@12h, 24h, 48h rows the maker's chance is the one it had when that run was fresh (model F with lead + staleness in days). The M2L@ rows are the literal reading (old run, sale lead). On fake data with no forecast information the literal reading made stale quotes look beaten, because the share of days covered is an exact straight line in lead on fresh runs and a stale row sits off that line. So M2L is shown only as a sensitivity. A13b section 3.
- Quotes at the 0.99 cap: a buyer whose chance is above 0.9999 pays 0.99 for a near-certain $1. Those contracts are left out of the pass marks and shown in the last columns of the money tables.
- The live page's real rule (raw ensemble member counts inside 7 days, a blend to day 15) is not tested. Member-level history is not in this data.
- Buyers here read only free public station guidance. A buyer with better forecasts is not tested.
- Few label years. Year-block intervals from a handful of years are wide and can also be too narrow; a one-year cell has no real interval.
- The forecast rain day runs 12Z to 12Z; the outcome day is local midnight to midnight.
- The top rain category (2.00 inches or more) has no midpoint; 2.50 inches was used.
- Model F's fit skips outcomes not yet known at the first sale of each label year (stricter than A13's words).
- No capital limit, no demand estimate, no fills. Every taken contract is assumed filled in full.
- 20 US stations, three hazards. Nothing is said outside this grid.

## What can and can't be said

- Can be said: on this simulated grid, at which leads a climate-only quote lost to a buyer reading the named public guidance, whether the forecast-aware quote lost to the same buyers, and after how many hours a newer run beat it. Each with its interval and its count.
- Can't be said: that any price works; that a maker would make money; that a maker or buyer exists or agreed to anything; that passing a mark proves a margin; anything about leads past 14 days, other hazards, other places, or buyers with private forecasts.


## Seat's review (2026-11-11, after the run; everything above is the automatic draft)

All numbers simulated. No real maker, buyer or trade.

**How the run went.**
- It stopped three times before any score existed, each written up and time-stamped before the next start: two file-reading faults and one cut-off download (A13f.md), then the laptop memory guard in the scorer (A13g.md). No rule of the test changed. The scorer's memory change was proved byte-identical on part 1's inputs.
- Final run: parser, book and both check stages at 05:32Z to 05:37Z; scorer resumed 05:51Z on the checked files; done 06:03:40Z. Peak memory 1,149 MB under the 1,400 MB guard.
- Checks: `A13-CHECK-PRE-OK`, `A13-CHECK-POST-OK`. Shuffled control: 50 of 50 cells fired; largest 0.34 points against a 1.00 limit.
- One row recomputed by hand from the chance files: block X, lead 1, forecast maker against the Blend buyer: 119,872 offered, 24,133 taken, 139.3%. The table says 139%.
- 7,275 trials added to `results/TRIALS.tsv` (total 38,835).

**What it shows** (all stations, hazards and windows pooled, 15% line, YES side).

| Lead (days) | History-only price, buyer on short-range guidance, 2003-2026 | History-only price, Blend buyer, 2023-2026 | Station-forecast price, Blend buyer (block X), 2023-2026 | Short-range forecast price left 12 h, 2003-2026 | Forecast price, buyer with no forecast, 2003-2026 |
|---|---|---|---|---|---|
| 1 | 271% (266 to 275) | 296% (281 to 317) | 139% (103 to 162) | 135% (132 to 138) | 44% (42 to 45) |
| 2 | 251% (246 to 256) | 285% (269 to 307) | 137% (104 to 158) | 149% (145 to 152) | 54% (52 to 56) |
| 3 | 236% (227 to 244) | 273% (258 to 293) | 138% (109 to 155) | see note | 90% (88 to 93) |
| 5 | not in this block | 248% (233 to 271) | 144% (119 to 160) | | |
| 7 | not in this block | 219% (206 to 238) | 154% (143 to 160) | | |
| 10 | not in this block | 175% (159 to 196) | 175% (159 to 196) | | |
| 14 | not in this block | buyer took none | buyer took none | | |

- Part 1's main result holds over 24 years: a history-only quote loses heavily to a forecast reader 1 to 3 days ahead.
- New: a maker pricing from the station forecast also loses to a buyer reading the National Blend, at every lead from 1 to 10 days. The two differ little in skill (Brier 0.0755 against 0.0737 at lead 1; 0.1095 against 0.0998 at lead 7), but the buyer takes only the contracts where they disagree.
- New: lead 10 is inside forecast range. The Blend reaches it and a history-only quote paid 175% there.
- Held-out stations agree (for example block X lead 1, forecast maker against Blend buyer: 139% all, 144% held-out).

**Limits.**
- Blend buyer rows rest on four label years (2023 to 2026, the last partial). Their intervals are wide. In block S at lead 1 the forecast maker against the Blend buyer is "can't tell" (135%, 99 to 158).
- Block S lead 3: the short-range guidance covers about 72 hours, so a stale run no longer covers the window and the maker falls back to the history price. The 12-, 24- and 48-hour rows at lead 3 therefore equal the history-only row (236%). They say nothing about quote life.
- `summary.json` shows "48" for block X quote life. Part 2 scores no newer-run buyer in block X, so that field is empty of meaning here. Part 1's quote-life result stands.
- Lead 14: no guidance in the test reaches it. Not a pass.
- Not tested: a maker pricing from the Blend against a buyer with a better (paid) forecast; any forecast beyond 10 days; any hazard other than heat, cold and rain; any window under one day.
