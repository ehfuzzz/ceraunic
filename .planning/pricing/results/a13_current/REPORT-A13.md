# REPORT A13: can the demo's price survive a buyer who reads the public forecast? (draft, written by a13_table.py from the results files)

Simulation only. No real maker, buyer, fill or trade exists. Every number below is simulated on public weather data. Nothing here says a price works or that a maker would make money.

**This is A13 part 1 (A13b section 1): outcomes plus MEX guidance only. Pass marks P1 and P2 are read on buyer B1 alone. Block S (MAV) and the better-informed buyer B3 (National Blend) were not run. A pass here is weaker than A13 intended, because no better-informed buyer was tested.**

## The answer first

- P1, climate quote, block X: the smallest tested lead at which M0 does not fail for every hazard and window is **10 days**. Buyers counted: B1 (B3 was not built, so this mark is from B1 alone and is not the full A13 mark).
- P2, forecast-aware quote, block X: M2 PASSES at leads none, FAILS at leads none, and buyers barely fire (not a pass) at leads [1, 2, 3, 5, 7, 10, 14].
- P3, quote life, block X: longest staleness before the newer-run buyer's lower bound goes above 100%, by lead: lead 1: 0 h, lead 2: 0 h, lead 3: 0 h, lead 5: 0 h, lead 7: 0 h, lead 10: 48 h, lead 14: 48 h (every hazard and window must hold).

- Contracts whose ask sat at the 0.99 price cap are left out of P1, P2 and P3 (A13b section 4). They are counted in the tables as sensitivity columns.
- The verdict words come from resampling whole label years. With this few label years that interval is weak. A second interval (stations and years together) is shown beside it and changes no word.

- Not run in part 1: block S (MAV guidance). See A13b.md section 1 and the part 2 report.
- Not run: buyer B3 (NBE guidance not pulled). P1 and P2 above are from B1 alone, so they are not the full A13 marks. See A13b.md section 1.

## What was frozen

A13.md (hash in PREREG.sha256) fixed, before any result: 20 US stations; hazards heat, cold, rain; windows of 1, 3 and 7 days; sale leads 1, 2, 3, 5, 7, 10, 14 days at 18Z; lines by the betterLine rule (15% primary, 5% and 40% ladder); makers M0 (climate only) and M2 (forecast-aware); buyers B0 to B3; model F (one logistic rule, walk-forward); loss ratio with year-block intervals; pass marks P1, P2, P3; and the fail-closed checks. A13-NOTES.md fixed the open details before any fit. A13b.md (also hashed, frozen before any real result) narrowed this run to part 1, set the stale-quote reading, left capped quotes out of the pass marks and added the second interval.

## The data actually found

| station |  | CLI first day | CLI last day | CLI missing values | GHCN early history | MAV first run | MAV missing runs | MEX first run | MEX missing runs | NBE first run | NBE missing runs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| KATL |  | 2009-01-01 | 2026-11-10 | 15 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KAUS |  | 2009-01-01 | 2026-11-10 | 2 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KBOS |  | 2009-01-01 | 2026-11-10 | 12 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KDCA |  | 2009-01-01 | 2026-11-10 | 20 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KDEN |  | 2009-01-01 | 2026-11-10 | 6 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KDFW |  | 2009-01-01 | 2026-11-10 | 15 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KDTW | held-out | 2009-01-01 | 2026-11-10 | 16 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KIAH | held-out | 2014-12-01 | 2026-11-10 | 25 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KLAS |  | 2009-01-01 | 2026-11-09 | 7 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KLAX |  | 2009-01-01 | 2026-11-09 | 6 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KMDW |  | 2012-01-11 | 2026-11-09 | 22 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KMIA | held-out | 2009-01-01 | 2026-11-10 | 42 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KMSP |  | 2009-01-01 | 2026-11-10 | 8 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KMSY |  | 2022-10-01 | 2026-11-10 | 21 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KNYC | held-out | 2009-01-01 | 2026-11-10 | 14 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KPHL | held-out | 2009-01-01 | 2026-11-10 | 3 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KPHX |  | 2009-01-01 | 2026-11-09 | 25 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KSEA |  | 2009-01-01 | 2026-11-09 | 22 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KSFO |  | 2009-01-01 | 2026-11-09 | 46 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |
| KSLC |  | 2009-01-01 | 2026-11-09 | 12 | none | not pulled |  | 2020-07-11 | 7 | not pulled |  |

Earliest first run per product: MEX 2020-07-11 (latest station start 2020-07-11). Stations with tables: 20 of 20. Held-out stations are never used to fit model F.

## Pass marks, tables by lead, and skill (skill is kept apart from money)

## Block X (MEX guidance). Simulated.

Label years scored: 2023 to 2026 (4 years; 2026 is partial). Contract x lead rows, all targets: 2,543,282. Stations: 20. B3 (NBE) rows: none: NBE is not in this run.

### Pass marks (simulated)

P1, climate quote, block X: the smallest tested lead at which M0 does not fail for every hazard and window is **10 days**. Buyers counted: B1 (B3 was not built, so this mark is from B1 alone and is not the full A13 mark).

| lead (days) | P1: M0 (climate quote) | cells where M0 fails | P2: M2 (forecast quote) | cells where M2 fails | P3: longest quote life, every hazard and window | P3: same, hazards and windows pooled | P3 sensitivity (M2L): stale run pushed through model F with the sale lead |
|---|---|---|---|---|---|---|---|
| 1 | FAILS | heat 1d B1; heat 3d B1; heat 7d B1; cold 1d B1; cold 3d B1; cold 7d B1; rain 1d B1; rain 3d B1; rain 7d B1 | barely fires (not a pass) | - | 0 h | 0 h | 0 h |
| 2 | FAILS | heat 1d B1; heat 3d B1; heat 7d B1; cold 1d B1; cold 3d B1; cold 7d B1; rain 1d B1; rain 3d B1; rain 7d B1 | barely fires (not a pass) | - | 0 h | 0 h | 0 h |
| 3 | FAILS | heat 1d B1; heat 3d B1; heat 7d B1; cold 1d B1; cold 3d B1; cold 7d B1; rain 1d B1; rain 3d B1; rain 7d B1 | barely fires (not a pass) | - | 0 h | 0 h | 0 h |
| 5 | FAILS | heat 1d B1; heat 3d B1; heat 7d B1; cold 1d B1; cold 3d B1; cold 7d B1; rain 1d B1; rain 3d B1; rain 7d B1 | barely fires (not a pass) | - | 0 h | 0 h | 0 h |
| 7 | FAILS | heat 1d B1; heat 3d B1; heat 7d B1; cold 1d B1; cold 3d B1; cold 7d B1 | barely fires (not a pass) | - | 0 h | 0 h | 0 h |
| 10 | does not fail | - | barely fires (not a pass) | - | 48 h | 48 h | 48 h |
| 14 | does not fail | - | barely fires (not a pass) | - | 48 h | 48 h | 48 h |

P1 fails when a buyer fires on at least 100 contracts and its loss-ratio lower bound is above 100%. P2 'barely fires' means no buyer reached 100 contracts; that is not a pass. P3 is the longest staleness (0, 12, 24, 48 hours) before B2's lower bound goes above 100%; 0 h means even a 12-hour-old quote lost. Passing means 'can't tell or better' on this data. It is not proof of a margin.

### Money results by lead, block X, all stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B0 | 119,327 | 40,532 | 34% | 101% (97% to 105%) | can't tell | +3.2 | +3.2 | 0.174 | 85% | 94% to 110% | 0 | 0 |  |  |
| 1 | M0 | B1 | 119,327 | 29,852 | 25% | 268% (259% to 281%) | maker lost | +29.7 | +32.7 | 0.177 | 85% | 245% to 287% | 0 | 0 |  |  |
| 1 | M2@0h | B0 | 118,521 | 75,242 | 63% | 37% (36% to 38%) | maker made a margin | -0.0 | -2.3 | 0.088 | 80% | 31% to 42% | 806 | 0 |  |  |
| 1 | M2@0h | B1 | 118,521 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 806 | 13 | 0.990 | 101% (101% to 101%) |
| 1 | M2@12h | B2 | 118,570 | 13,836 | 12% | 127% (122% to 130%) | maker lost | +9.3 | +10.7 | 0.298 | 79% | 119% to 133% | 757 | 12 | 0.990 | 126% (122% to 129%) |
| 1 | M2@24h | B2 | 118,544 | 15,870 | 13% | 135% (131% to 139%) | maker lost | +11.7 | +12.9 | 0.286 | 79% | 126% to 143% | 783 | 10 | 0.990 | 135% (131% to 139%) |
| 1 | M2@48h | B2 | 118,565 | 18,334 | 15% | 149% (147% to 152%) | maker lost | +14.9 | +16.2 | 0.269 | 79% | 141% to 157% | 762 | 8 | 0.990 | 149% (147% to 152%) |
| 1 | M2L@12h | B2 | 118,583 | 14,293 | 12% | 127% (123% to 130%) | maker lost | +8.9 | +10.7 | 0.294 | 80% | 119% to 134% | 744 | 12 | 0.990 | 127% (123% to 130%) |
| 1 | M2L@24h | B2 | 118,574 | 16,765 | 14% | 136% (132% to 140%) | maker lost | +10.7 | +12.8 | 0.277 | 81% | 127% to 144% | 753 | 10 | 0.990 | 136% (132% to 140%) |
| 1 | M2L@48h | B2 | 118,612 | 20,791 | 18% | 150% (147% to 153%) | maker lost | +13.2 | +15.6 | 0.256 | 83% | 140% to 158% | 715 | 8 | 0.990 | 150% (147% to 153%) |
| 2 | M0 | B0 | 119,327 | 40,281 | 34% | 101% (97% to 105%) | can't tell | +3.2 | +3.2 | 0.175 | 85% | 94% to 110% | 0 | 0 |  |  |
| 2 | M0 | B1 | 119,327 | 30,541 | 26% | 254% (243% to 268%) | maker lost | +27.6 | +30.5 | 0.178 | 85% | 232% to 274% | 0 | 0 |  |  |
| 2 | M2@0h | B0 | 118,540 | 74,620 | 63% | 41% (41% to 42%) | maker made a margin | +0.0 | -1.9 | 0.088 | 79% | 35% to 47% | 787 | 0 |  |  |
| 2 | M2@0h | B1 | 118,540 | 0 | 0% | does not fire | does not fire |  |  |  | 79% |  | 787 | 14 | 0.990 | 94% (90% to 101%) |
| 2 | M2@12h | B2 | 118,552 | 15,343 | 13% | 123% (119% to 127%) | maker lost | +8.5 | +9.5 | 0.291 | 79% | 115% to 131% | 775 | 13 | 0.990 | 123% (119% to 127%) |
| 2 | M2@24h | B2 | 118,560 | 17,724 | 15% | 135% (130% to 140%) | maker lost | +11.8 | +12.4 | 0.276 | 79% | 125% to 143% | 767 | 10 | 0.990 | 135% (130% to 140%) |
| 2 | M2@48h | B2 | 118,625 | 20,882 | 18% | 148% (145% to 153%) | maker lost | +14.5 | +15.4 | 0.258 | 80% | 139% to 157% | 702 | 9 | 0.990 | 148% (145% to 153%) |
| 2 | M2L@12h | B2 | 118,569 | 15,875 | 13% | 124% (119% to 128%) | maker lost | +8.4 | +9.6 | 0.287 | 80% | 116% to 132% | 758 | 13 | 0.990 | 123% (119% to 128%) |
| 2 | M2L@24h | B2 | 118,590 | 18,604 | 16% | 136% (131% to 141%) | maker lost | +11.3 | +12.6 | 0.268 | 81% | 127% to 144% | 737 | 10 | 0.990 | 136% (131% to 141%) |
| 2 | M2L@48h | B2 | 118,679 | 23,315 | 20% | 149% (146% to 154%) | maker lost | +13.0 | +15.0 | 0.244 | 83% | 139% to 159% | 648 | 10 | 0.990 | 149% (146% to 154%) |
| 3 | M0 | B0 | 119,327 | 39,887 | 33% | 101% (97% to 105%) | can't tell | +3.2 | +3.3 | 0.175 | 84% | 93% to 110% | 0 | 0 |  |  |
| 3 | M0 | B1 | 119,327 | 30,488 | 26% | 244% (234% to 258%) | maker lost | +25.9 | +28.7 | 0.178 | 84% | 221% to 263% | 0 | 0 |  |  |
| 3 | M2@0h | B0 | 118,555 | 74,646 | 63% | 48% (46% to 49%) | maker made a margin | +0.1 | -1.3 | 0.089 | 79% | 42% to 54% | 772 | 0 |  |  |
| 3 | M2@0h | B1 | 118,555 | 0 | 0% | does not fire | does not fire |  |  |  | 79% |  | 772 | 20 | 0.990 | 96% (92% to 101%) |
| 3 | M2@12h | B2 | 118,580 | 16,853 | 14% | 124% (119% to 129%) | maker lost | +9.4 | +9.6 | 0.282 | 79% | 114% to 133% | 747 | 20 | 0.990 | 124% (119% to 129%) |
| 3 | M2@24h | B2 | 118,624 | 19,760 | 17% | 133% (129% to 139%) | maker lost | +11.4 | +11.7 | 0.266 | 80% | 123% to 143% | 703 | 15 | 0.990 | 133% (129% to 139%) |
| 3 | M2@48h | B2 | 118,743 | 23,132 | 19% | 154% (151% to 159%) | maker lost | +14.9 | +16.0 | 0.243 | 82% | 142% to 165% | 584 | 10 | 0.990 | 154% (151% to 159%) |
| 3 | M2L@12h | B2 | 118,592 | 17,386 | 15% | 124% (120% to 130%) | maker lost | +8.9 | +9.6 | 0.277 | 80% | 114% to 133% | 735 | 20 | 0.990 | 124% (120% to 130%) |
| 3 | M2L@24h | B2 | 118,654 | 20,678 | 17% | 135% (131% to 140%) | maker lost | +10.9 | +11.9 | 0.257 | 81% | 124% to 144% | 673 | 15 | 0.990 | 135% (131% to 140%) |
| 3 | M2L@48h | B2 | 118,773 | 25,442 | 21% | 156% (153% to 161%) | maker lost | +13.6 | +15.9 | 0.231 | 85% | 143% to 167% | 554 | 10 | 0.990 | 155% (152% to 161%) |
| 5 | M0 | B0 | 119,327 | 39,307 | 33% | 101% (96% to 105%) | can't tell | +3.2 | +3.3 | 0.176 | 84% | 93% to 110% | 0 | 0 |  |  |
| 5 | M0 | B1 | 119,327 | 30,761 | 26% | 214% (205% to 229%) | maker lost | +21.1 | +23.5 | 0.178 | 84% | 194% to 234% | 0 | 0 |  |  |
| 5 | M2@0h | B0 | 118,742 | 74,667 | 63% | 67% (65% to 69%) | maker made a margin | +0.2 | +0.4 | 0.090 | 81% | 59% to 74% | 585 | 0 |  |  |
| 5 | M2@0h | B1 | 118,742 | 0 | 0% | does not fire | does not fire |  |  |  | 81% |  | 585 | 16 | 0.990 | 76% (62% to 101%) |
| 5 | M2@12h | B2 | 118,778 | 19,789 | 17% | 131% (128% to 136%) | maker lost | +10.0 | +10.8 | 0.250 | 83% | 120% to 140% | 549 | 10 | 0.990 | 131% (128% to 136%) |
| 5 | M2@24h | B2 | 119,109 | 24,656 | 21% | 145% (142% to 149%) | maker lost | +12.4 | +13.1 | 0.223 | 81% | 133% to 157% | 218 | 1 | 0.990 | 145% (142% to 149%) |
| 5 | M2@48h | B2 | 119,221 | 26,830 | 23% | 162% (158% to 166%) | maker lost | +14.7 | +16.0 | 0.208 | 82% | 148% to 176% | 106 | 1 | 0.990 | 162% (158% to 166%) |
| 5 | M2L@12h | B2 | 118,780 | 20,285 | 17% | 132% (129% to 137%) | maker lost | +9.9 | +10.9 | 0.245 | 84% | 121% to 141% | 547 | 10 | 0.990 | 132% (129% to 137%) |
| 5 | M2L@24h | B2 | 119,123 | 25,568 | 21% | 147% (144% to 151%) | maker lost | +11.8 | +13.3 | 0.216 | 83% | 135% to 159% | 204 | 1 | 0.990 | 147% (144% to 151%) |
| 5 | M2L@48h | B2 | 119,225 | 28,681 | 24% | 165% (162% to 170%) | maker lost | +13.6 | +16.1 | 0.198 | 86% | 151% to 180% | 102 | 1 | 0.990 | 165% (162% to 170%) |
| 7 | M0 | B0 | 119,327 | 38,837 | 33% | 100% (96% to 104%) | can't tell | +3.3 | +3.3 | 0.176 | 84% | 93% to 110% | 0 | 0 |  |  |
| 7 | M0 | B1 | 119,327 | 24,442 | 20% | 187% (176% to 206%) | maker lost | +16.5 | +19.3 | 0.182 | 84% | 164% to 211% | 0 | 0 |  |  |
| 7 | M2@0h | B0 | 119,219 | 58,936 | 49% | 90% (85% to 96%) | maker made a margin | +0.8 | +2.7 | 0.093 | 82% | 80% to 101% | 108 | 0 |  |  |
| 7 | M2@0h | B1 | 119,219 | 0 | 0% | does not fire | does not fire |  |  |  | 82% |  | 108 | 0 |  |  |
| 7 | M2@12h | B2 | 119,232 | 18,407 | 15% | 126% (121% to 133%) | maker lost | +8.7 | +9.1 | 0.224 | 83% | 112% to 140% | 95 | 0 |  |  |
| 7 | M2@24h | B2 | 119,288 | 23,147 | 19% | 176% (165% to 190%) | maker lost | +14.0 | +17.4 | 0.184 | 88% | 154% to 197% | 39 | 0 |  |  |
| 7 | M2@48h | B2 | 119,327 | 24,442 | 20% | 187% (176% to 206%) | maker lost | +16.7 | +19.3 | 0.182 | 84% | 164% to 211% | 0 | 0 |  |  |
| 7 | M2L@12h | B2 | 119,234 | 18,832 | 16% | 128% (123% to 134%) | maker lost | +8.3 | +9.4 | 0.219 | 84% | 113% to 142% | 93 | 0 |  |  |
| 7 | M2L@24h | B2 | 119,292 | 23,427 | 20% | 177% (166% to 191%) | maker lost | +13.9 | +17.4 | 0.182 | 89% | 155% to 198% | 35 | 0 |  |  |
| 7 | M2L@48h | B2 | 119,327 | 24,442 | 20% | 187% (176% to 206%) | maker lost | +16.6 | +19.3 | 0.182 | 84% | 164% to 211% | 0 | 0 |  |  |
| 10 | M0 | B0 | 119,327 | 37,708 | 32% | 100% (95% to 104%) | can't tell | +3.3 | +3.3 | 0.177 | 83% | 92% to 110% | 0 | 0 |  |  |
| 10 | M0 | B1 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@0h | B0 | 119,327 | 37,708 | 32% | 100% (95% to 104%) | can't tell | +3.2 | +3.3 | 0.177 | 83% | 92% to 110% | 0 | 0 |  |  |
| 10 | M2@0h | B1 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@12h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@24h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@48h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2L@12h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2L@24h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2L@48h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M0 | B0 | 119,327 | 36,648 | 31% | 99% (95% to 104%) | can't tell | +3.3 | +3.4 | 0.178 | 83% | 92% to 109% | 0 | 0 |  |  |
| 14 | M0 | B1 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@0h | B0 | 119,327 | 36,648 | 31% | 99% (95% to 104%) | can't tell | +3.4 | +3.4 | 0.178 | 83% | 92% to 109% | 0 | 0 |  |  |
| 14 | M2@0h | B1 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@12h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@24h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@48h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@12h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@24h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@48h | B2 | 119,327 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |

### Money results by lead, block X, non-held-out stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B0 | 88,267 | 30,487 | 35% | 102% (98% to 106%) | can't tell | +3.3 | +3.4 | 0.174 | 85% | 93% to 111% | 0 | 0 |  |  |
| 1 | M0 | B1 | 88,267 | 22,107 | 25% | 270% (262% to 280%) | maker lost | +29.8 | +33.0 | 0.177 | 85% | 251% to 290% | 0 | 0 |  |  |
| 1 | M2@0h | B0 | 87,680 | 54,397 | 62% | 35% (34% to 36%) | maker made a margin | -0.0 | -2.4 | 0.088 | 79% | 29% to 41% | 587 | 0 |  |  |
| 1 | M2@0h | B1 | 87,680 | 0 | 0% | does not fire | does not fire |  |  |  | 79% |  | 587 | 10 | 0.990 | 101% (101% to 101%) |
| 1 | M2@12h | B2 | 87,709 | 9,888 | 11% | 125% (121% to 128%) | maker lost | +8.5 | +10.3 | 0.299 | 79% | 117% to 133% | 558 | 9 | 0.990 | 125% (121% to 128%) |
| 1 | M2@24h | B2 | 87,692 | 11,388 | 13% | 134% (130% to 138%) | maker lost | +10.9 | +12.7 | 0.287 | 78% | 125% to 143% | 575 | 8 | 0.990 | 134% (130% to 138%) |
| 1 | M2@48h | B2 | 87,711 | 13,118 | 15% | 150% (148% to 151%) | maker lost | +14.2 | +16.3 | 0.271 | 79% | 141% to 158% | 556 | 7 | 0.990 | 149% (148% to 151%) |
| 1 | M2L@12h | B2 | 87,719 | 10,228 | 12% | 125% (121% to 129%) | maker lost | +8.3 | +10.3 | 0.295 | 80% | 118% to 133% | 548 | 9 | 0.990 | 125% (121% to 129%) |
| 1 | M2L@24h | B2 | 87,713 | 12,047 | 14% | 135% (131% to 139%) | maker lost | +10.5 | +12.6 | 0.278 | 80% | 126% to 144% | 554 | 8 | 0.990 | 135% (131% to 138%) |
| 1 | M2L@48h | B2 | 87,750 | 14,928 | 17% | 150% (148% to 153%) | maker lost | +13.0 | +15.7 | 0.257 | 82% | 140% to 159% | 517 | 7 | 0.990 | 150% (147% to 153%) |
| 2 | M0 | B0 | 88,267 | 30,301 | 34% | 102% (97% to 106%) | can't tell | +3.2 | +3.4 | 0.175 | 85% | 93% to 111% | 0 | 0 |  |  |
| 2 | M0 | B1 | 88,267 | 22,718 | 26% | 255% (246% to 268%) | maker lost | +27.5 | +30.7 | 0.177 | 85% | 236% to 276% | 0 | 0 |  |  |
| 2 | M2@0h | B0 | 87,688 | 53,839 | 61% | 39% (39% to 39%) | maker made a margin | +0.0 | -2.0 | 0.088 | 78% | 32% to 46% | 579 | 0 |  |  |
| 2 | M2@0h | B1 | 87,688 | 0 | 0% | does not fire | does not fire |  |  |  | 78% |  | 579 | 9 | 0.990 | 101% (101% to 101%) |
| 2 | M2@12h | B2 | 87,713 | 11,052 | 13% | 123% (119% to 127%) | maker lost | +8.4 | +9.6 | 0.295 | 78% | 115% to 131% | 554 | 9 | 0.990 | 123% (119% to 127%) |
| 2 | M2@24h | B2 | 87,707 | 12,829 | 15% | 135% (130% to 140%) | maker lost | +11.4 | +12.6 | 0.279 | 78% | 126% to 144% | 560 | 8 | 0.990 | 135% (130% to 140%) |
| 2 | M2@48h | B2 | 87,763 | 15,205 | 17% | 148% (145% to 152%) | maker lost | +14.0 | +15.4 | 0.262 | 79% | 138% to 157% | 504 | 7 | 0.990 | 148% (145% to 152%) |
| 2 | M2L@12h | B2 | 87,726 | 11,454 | 13% | 123% (120% to 127%) | maker lost | +8.3 | +9.6 | 0.291 | 79% | 116% to 132% | 541 | 9 | 0.990 | 123% (120% to 127%) |
| 2 | M2L@24h | B2 | 87,731 | 13,482 | 15% | 136% (132% to 141%) | maker lost | +11.1 | +12.8 | 0.272 | 80% | 127% to 145% | 536 | 8 | 0.990 | 136% (132% to 141%) |
| 2 | M2L@48h | B2 | 87,808 | 17,029 | 19% | 149% (146% to 154%) | maker lost | +12.7 | +15.1 | 0.248 | 83% | 139% to 160% | 459 | 8 | 0.990 | 149% (146% to 154%) |
| 3 | M0 | B0 | 88,267 | 30,020 | 34% | 102% (97% to 106%) | can't tell | +3.2 | +3.4 | 0.175 | 85% | 93% to 111% | 0 | 0 |  |  |
| 3 | M0 | B1 | 88,267 | 22,684 | 26% | 245% (236% to 257%) | maker lost | +25.7 | +28.9 | 0.178 | 85% | 226% to 265% | 0 | 0 |  |  |
| 3 | M2@0h | B0 | 87,702 | 53,754 | 61% | 45% (44% to 47%) | maker made a margin | +0.1 | -1.5 | 0.089 | 78% | 38% to 52% | 565 | 0 |  |  |
| 3 | M2@0h | B1 | 87,702 | 0 | 0% | does not fire | does not fire |  |  |  | 78% |  | 565 | 16 | 0.990 | 101% (101% to 101%) |
| 3 | M2@12h | B2 | 87,712 | 12,325 | 14% | 123% (119% to 127%) | maker lost | +9.2 | +9.3 | 0.283 | 78% | 113% to 132% | 555 | 16 | 0.990 | 123% (118% to 127%) |
| 3 | M2@24h | B2 | 87,762 | 14,421 | 16% | 132% (128% to 136%) | maker lost | +10.8 | +11.6 | 0.268 | 79% | 124% to 141% | 505 | 13 | 0.990 | 132% (128% to 136%) |
| 3 | M2@48h | B2 | 87,836 | 16,890 | 19% | 153% (149% to 158%) | maker lost | +14.8 | +16.0 | 0.247 | 81% | 142% to 164% | 431 | 9 | 0.990 | 152% (148% to 158%) |
| 3 | M2L@12h | B2 | 87,719 | 12,729 | 15% | 123% (119% to 127%) | maker lost | +8.8 | +9.3 | 0.277 | 79% | 113% to 133% | 548 | 16 | 0.990 | 123% (119% to 127%) |
| 3 | M2L@24h | B2 | 87,787 | 15,153 | 17% | 134% (131% to 138%) | maker lost | +10.5 | +11.7 | 0.259 | 81% | 125% to 143% | 480 | 13 | 0.990 | 134% (130% to 138%) |
| 3 | M2L@48h | B2 | 87,860 | 18,610 | 21% | 155% (151% to 160%) | maker lost | +13.3 | +15.9 | 0.235 | 84% | 143% to 167% | 407 | 9 | 0.990 | 154% (151% to 160%) |
| 5 | M0 | B0 | 88,267 | 29,582 | 34% | 101% (97% to 106%) | can't tell | +3.2 | +3.4 | 0.175 | 84% | 92% to 111% | 0 | 0 |  |  |
| 5 | M0 | B1 | 88,267 | 23,277 | 26% | 214% (206% to 226%) | maker lost | +20.6 | +23.4 | 0.178 | 84% | 196% to 234% | 0 | 0 |  |  |
| 5 | M2@0h | B0 | 87,835 | 53,551 | 61% | 63% (62% to 65%) | maker made a margin | +0.2 | +0.1 | 0.091 | 80% | 54% to 71% | 432 | 0 |  |  |
| 5 | M2@0h | B1 | 87,835 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 432 | 11 | 0.990 | 83% (67% to 101%) |
| 5 | M2@12h | B2 | 87,873 | 14,529 | 17% | 130% (127% to 134%) | maker lost | +10.0 | +10.6 | 0.250 | 82% | 120% to 140% | 394 | 6 | 0.990 | 130% (127% to 134%) |
| 5 | M2@24h | B2 | 88,085 | 18,901 | 21% | 143% (139% to 147%) | maker lost | +11.6 | +12.7 | 0.223 | 81% | 131% to 156% | 182 | 1 | 0.990 | 143% (139% to 147%) |
| 5 | M2@48h | B2 | 88,180 | 20,551 | 23% | 160% (156% to 162%) | maker lost | +13.6 | +15.5 | 0.208 | 83% | 145% to 175% | 87 | 1 | 0.990 | 160% (156% to 162%) |
| 5 | M2L@12h | B2 | 87,875 | 14,935 | 17% | 131% (128% to 135%) | maker lost | +9.5 | +10.6 | 0.245 | 83% | 121% to 141% | 392 | 6 | 0.990 | 131% (128% to 135%) |
| 5 | M2L@24h | B2 | 88,096 | 19,587 | 22% | 145% (141% to 149%) | maker lost | +11.3 | +12.8 | 0.216 | 83% | 133% to 158% | 171 | 1 | 0.990 | 145% (141% to 149%) |
| 5 | M2L@48h | B2 | 88,184 | 21,921 | 25% | 163% (160% to 166%) | maker lost | +12.8 | +15.6 | 0.197 | 86% | 148% to 180% | 83 | 1 | 0.990 | 163% (160% to 166%) |
| 7 | M0 | B0 | 88,267 | 29,232 | 33% | 101% (97% to 106%) | can't tell | +3.3 | +3.5 | 0.176 | 84% | 92% to 111% | 0 | 0 |  |  |
| 7 | M0 | B1 | 88,267 | 18,079 | 20% | 190% (181% to 207%) | maker lost | +16.9 | +19.9 | 0.182 | 84% | 169% to 216% | 0 | 0 |  |  |
| 7 | M2@0h | B0 | 88,179 | 44,073 | 50% | 89% (84% to 95%) | maker made a margin | +0.8 | +2.6 | 0.093 | 82% | 77% to 101% | 88 | 0 |  |  |
| 7 | M2@0h | B1 | 88,179 | 0 | 0% | does not fire | does not fire |  |  |  | 82% |  | 88 | 0 |  |  |
| 7 | M2@12h | B2 | 88,184 | 13,840 | 16% | 126% (122% to 134%) | maker lost | +8.2 | +9.2 | 0.224 | 83% | 113% to 142% | 83 | 0 |  |  |
| 7 | M2@24h | B2 | 88,235 | 16,885 | 19% | 177% (168% to 188%) | maker lost | +14.4 | +17.8 | 0.186 | 88% | 158% to 199% | 32 | 0 |  |  |
| 7 | M2@48h | B2 | 88,267 | 18,079 | 20% | 190% (181% to 207%) | maker lost | +16.8 | +19.9 | 0.182 | 84% | 169% to 216% | 0 | 0 |  |  |
| 7 | M2L@12h | B2 | 88,184 | 14,178 | 16% | 128% (123% to 135%) | maker lost | +8.1 | +9.4 | 0.220 | 84% | 114% to 144% | 83 | 0 |  |  |
| 7 | M2L@24h | B2 | 88,238 | 17,114 | 19% | 178% (169% to 189%) | maker lost | +14.0 | +17.8 | 0.184 | 88% | 158% to 200% | 29 | 0 |  |  |
| 7 | M2L@48h | B2 | 88,267 | 18,079 | 20% | 190% (181% to 207%) | maker lost | +16.8 | +19.9 | 0.182 | 84% | 169% to 216% | 0 | 0 |  |  |
| 10 | M0 | B0 | 88,267 | 28,412 | 32% | 101% (96% to 106%) | can't tell | +3.3 | +3.5 | 0.177 | 84% | 91% to 111% | 0 | 0 |  |  |
| 10 | M0 | B1 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2@0h | B0 | 88,267 | 28,412 | 32% | 101% (96% to 106%) | can't tell | +3.4 | +3.5 | 0.177 | 84% | 91% to 111% | 0 | 0 |  |  |
| 10 | M2@0h | B1 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2@12h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2@24h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2@48h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2L@12h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2L@24h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 10 | M2L@48h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 0 | 0 |  |  |
| 14 | M0 | B0 | 88,267 | 27,619 | 31% | 100% (95% to 105%) | can't tell | +3.3 | +3.6 | 0.178 | 83% | 91% to 111% | 0 | 0 |  |  |
| 14 | M0 | B1 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@0h | B0 | 88,267 | 27,619 | 31% | 100% (95% to 105%) | can't tell | +3.4 | +3.6 | 0.178 | 83% | 91% to 111% | 0 | 0 |  |  |
| 14 | M2@0h | B1 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@12h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@24h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@48h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@12h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@24h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@48h | B2 | 88,267 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |

### Money results by lead, block X, held-out stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share taken | loss ratio (95% year-block interval) | word | picked-off points vs matched sample | hit minus chance priced, points | mean ask on taken | loss ratio if every contract were bought | second interval: stations and years together (not used for the word) | left out: offered at the 0.99 cap | left out: taken at the cap | mean ask on taken at the cap | sensitivity: loss ratio with capped contracts put back |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M0 | B0 | 31,060 | 10,045 | 32% | 99% (91% to 109%) | can't tell | +2.6 | +2.8 | 0.175 | 84% | 87% to 119% | 0 | 0 |  |  |
| 1 | M0 | B1 | 31,060 | 7,745 | 25% | 262% (250% to 281%) | maker lost | +27.4 | +31.7 | 0.178 | 84% | 210% to 306% | 0 | 0 |  |  |
| 1 | M2@0h | B0 | 30,841 | 20,845 | 68% | 42% (40% to 44%) | maker made a margin | -0.1 | -1.9 | 0.087 | 81% | 34% to 54% | 219 | 0 |  |  |
| 1 | M2@0h | B1 | 30,841 | 0 | 0% | does not fire | does not fire |  |  |  | 81% |  | 219 | 3 | 0.990 | 101% (101% to 101%) |
| 1 | M2@12h | B2 | 30,861 | 3,948 | 13% | 130% (127% to 134%) | maker lost | +8.0 | +11.6 | 0.295 | 81% | 113% to 147% | 199 | 3 | 0.990 | 130% (127% to 134%) |
| 1 | M2@24h | B2 | 30,852 | 4,482 | 15% | 138% (134% to 142%) | maker lost | +9.6 | +13.4 | 0.283 | 80% | 117% to 157% | 208 | 2 | 0.990 | 137% (134% to 142%) |
| 1 | M2@48h | B2 | 30,854 | 5,216 | 17% | 149% (144% to 154%) | maker lost | +11.8 | +15.9 | 0.266 | 81% | 129% to 169% | 206 | 1 | 0.990 | 149% (144% to 154%) |
| 1 | M2L@12h | B2 | 30,864 | 4,065 | 13% | 131% (128% to 135%) | maker lost | +7.9 | +11.8 | 0.291 | 82% | 113% to 148% | 196 | 3 | 0.990 | 131% (127% to 135%) |
| 1 | M2L@24h | B2 | 30,861 | 4,718 | 15% | 139% (134% to 145%) | maker lost | +9.1 | +13.5 | 0.275 | 82% | 117% to 158% | 199 | 2 | 0.990 | 139% (133% to 144%) |
| 1 | M2L@48h | B2 | 30,862 | 5,863 | 19% | 150% (144% to 155%) | maker lost | +10.3 | +15.3 | 0.251 | 85% | 128% to 170% | 198 | 1 | 0.990 | 149% (144% to 155%) |
| 2 | M0 | B0 | 31,060 | 9,980 | 32% | 99% (91% to 109%) | can't tell | +2.8 | +2.8 | 0.176 | 84% | 87% to 119% | 0 | 0 |  |  |
| 2 | M0 | B1 | 31,060 | 7,823 | 25% | 251% (237% to 270%) | maker lost | +25.7 | +29.9 | 0.178 | 84% | 200% to 295% | 0 | 0 |  |  |
| 2 | M2@0h | B0 | 30,852 | 20,781 | 67% | 47% (47% to 48%) | maker made a margin | -0.1 | -1.4 | 0.088 | 80% | 40% to 57% | 208 | 0 |  |  |
| 2 | M2@0h | B1 | 30,852 | 0 | 0% | does not fire | does not fire |  |  |  | 80% |  | 208 | 5 | 0.990 | 81% (76% to 101%) |
| 2 | M2@12h | B2 | 30,839 | 4,291 | 14% | 123% (118% to 129%) | maker lost | +6.8 | +9.3 | 0.282 | 80% | 108% to 142% | 221 | 4 | 0.990 | 123% (118% to 129%) |
| 2 | M2@24h | B2 | 30,853 | 4,895 | 16% | 135% (129% to 140%) | maker lost | +9.0 | +12.0 | 0.267 | 81% | 116% to 153% | 207 | 2 | 0.990 | 134% (129% to 140%) |
| 2 | M2@48h | B2 | 30,862 | 5,677 | 18% | 151% (146% to 156%) | maker lost | +11.7 | +15.4 | 0.248 | 82% | 127% to 173% | 198 | 2 | 0.990 | 151% (146% to 156%) |
| 2 | M2L@12h | B2 | 30,843 | 4,421 | 14% | 124% (118% to 130%) | maker lost | +6.8 | +9.5 | 0.277 | 81% | 109% to 143% | 217 | 4 | 0.990 | 124% (118% to 130%) |
| 2 | M2L@24h | B2 | 30,859 | 5,122 | 17% | 136% (130% to 142%) | maker lost | +8.4 | +12.2 | 0.259 | 83% | 117% to 155% | 201 | 2 | 0.990 | 136% (130% to 142%) |
| 2 | M2L@48h | B2 | 30,871 | 6,286 | 20% | 151% (146% to 157%) | maker lost | +10.5 | +14.9 | 0.235 | 85% | 125% to 175% | 189 | 2 | 0.990 | 151% (146% to 157%) |
| 3 | M0 | B0 | 31,060 | 9,867 | 32% | 98% (91% to 108%) | can't tell | +2.7 | +2.8 | 0.176 | 84% | 86% to 119% | 0 | 0 |  |  |
| 3 | M0 | B1 | 31,060 | 7,804 | 25% | 240% (228% to 259%) | maker lost | +23.7 | +28.0 | 0.178 | 84% | 190% to 285% | 0 | 0 |  |  |
| 3 | M2@0h | B0 | 30,853 | 20,892 | 68% | 54% (52% to 56%) | maker made a margin | -0.2 | -0.8 | 0.088 | 81% | 47% to 63% | 207 | 0 |  |  |
| 3 | M2@0h | B1 | 30,853 | 0 | 0% | does not fire | does not fire |  |  |  | 81% |  | 207 | 4 | 0.990 | 76% (76% to 76%) |
| 3 | M2@12h | B2 | 30,868 | 4,528 | 15% | 127% (121% to 135%) | maker lost | +7.4 | +10.3 | 0.279 | 81% | 103% to 150% | 192 | 4 | 0.990 | 127% (121% to 135%) |
| 3 | M2@24h | B2 | 30,862 | 5,339 | 17% | 136% (128% to 146%) | maker lost | +9.5 | +12.1 | 0.259 | 82% | 109% to 163% | 198 | 2 | 0.990 | 136% (128% to 146%) |
| 3 | M2@48h | B2 | 30,907 | 6,242 | 20% | 157% (153% to 161%) | maker lost | +12.6 | +16.2 | 0.233 | 84% | 128% to 186% | 153 | 1 | 0.990 | 157% (153% to 161%) |
| 3 | M2L@12h | B2 | 30,873 | 4,657 | 15% | 128% (122% to 135%) | maker lost | +7.3 | +10.5 | 0.274 | 82% | 104% to 151% | 187 | 4 | 0.990 | 128% (122% to 135%) |
| 3 | M2L@24h | B2 | 30,867 | 5,525 | 18% | 138% (130% to 148%) | maker lost | +8.5 | +12.3 | 0.251 | 83% | 111% to 165% | 193 | 2 | 0.990 | 138% (130% to 148%) |
| 3 | M2L@48h | B2 | 30,913 | 6,832 | 22% | 158% (155% to 161%) | maker lost | +11.5 | +15.9 | 0.221 | 88% | 128% to 189% | 147 | 1 | 0.990 | 158% (155% to 161%) |
| 5 | M0 | B0 | 31,060 | 9,725 | 31% | 98% (91% to 108%) | can't tell | +3.1 | +2.8 | 0.176 | 84% | 86% to 119% | 0 | 0 |  |  |
| 5 | M0 | B1 | 31,060 | 7,484 | 24% | 215% (203% to 237%) | maker lost | +19.6 | +23.7 | 0.179 | 84% | 169% to 256% | 0 | 0 |  |  |
| 5 | M2@0h | B0 | 30,907 | 21,116 | 68% | 75% (72% to 80%) | maker made a margin | -0.0 | +1.1 | 0.090 | 84% | 70% to 81% | 153 | 0 |  |  |
| 5 | M2@0h | B1 | 30,907 | 0 | 0% | does not fire | does not fire |  |  |  | 84% |  | 153 | 5 | 0.990 | 61% (51% to 101%) |
| 5 | M2@12h | B2 | 30,905 | 5,260 | 17% | 133% (126% to 142%) | maker lost | +8.4 | +11.3 | 0.251 | 85% | 109% to 152% | 155 | 4 | 0.990 | 133% (126% to 141%) |
| 5 | M2@24h | B2 | 31,024 | 5,755 | 19% | 152% (149% to 155%) | maker lost | +11.8 | +14.6 | 0.223 | 81% | 122% to 178% | 36 | 0 |  |  |
| 5 | M2@48h | B2 | 31,041 | 6,279 | 20% | 170% (165% to 176%) | maker lost | +14.3 | +17.6 | 0.209 | 82% | 136% to 200% | 19 | 0 |  |  |
| 5 | M2L@12h | B2 | 30,905 | 5,350 | 17% | 135% (128% to 143%) | maker lost | +8.2 | +11.5 | 0.246 | 86% | 111% to 155% | 155 | 4 | 0.990 | 135% (128% to 143%) |
| 5 | M2L@24h | B2 | 31,027 | 5,981 | 19% | 155% (151% to 158%) | maker lost | +11.8 | +14.9 | 0.215 | 83% | 125% to 181% | 33 | 0 |  |  |
| 5 | M2L@48h | B2 | 31,041 | 6,760 | 22% | 172% (168% to 180%) | maker lost | +13.3 | +17.5 | 0.198 | 86% | 138% to 206% | 19 | 0 |  |  |
| 7 | M0 | B0 | 31,060 | 9,605 | 31% | 98% (90% to 108%) | can't tell | +2.8 | +2.8 | 0.177 | 84% | 85% to 118% | 0 | 0 |  |  |
| 7 | M0 | B1 | 31,060 | 6,363 | 20% | 179% (164% to 203%) | maker lost | +13.5 | +17.5 | 0.181 | 84% | 137% to 224% | 0 | 0 |  |  |
| 7 | M2@0h | B0 | 31,040 | 14,863 | 48% | 92% (88% to 98%) | maker made a margin | +0.7 | +2.9 | 0.093 | 81% | 80% to 109% | 20 | 0 |  |  |
| 7 | M2@0h | B1 | 31,040 | 0 | 0% | does not fire | does not fire |  |  |  | 81% |  | 20 | 0 |  |  |
| 7 | M2@12h | B2 | 31,048 | 4,567 | 15% | 126% (119% to 134%) | maker lost | +6.8 | +9.0 | 0.222 | 83% | 93% to 160% | 12 | 0 |  |  |
| 7 | M2@24h | B2 | 31,053 | 6,262 | 20% | 172% (157% to 196%) | maker lost | +10.9 | +16.2 | 0.180 | 89% | 131% to 209% | 7 | 0 |  |  |
| 7 | M2@48h | B2 | 31,060 | 6,363 | 20% | 179% (164% to 203%) | maker lost | +13.7 | +17.5 | 0.181 | 84% | 137% to 224% | 0 | 0 |  |  |
| 7 | M2L@12h | B2 | 31,050 | 4,654 | 15% | 128% (121% to 135%) | maker lost | +6.7 | +9.3 | 0.217 | 84% | 94% to 162% | 10 | 0 |  |  |
| 7 | M2L@24h | B2 | 31,054 | 6,313 | 20% | 173% (158% to 197%) | maker lost | +10.8 | +16.3 | 0.178 | 89% | 132% to 210% | 6 | 0 |  |  |
| 7 | M2L@48h | B2 | 31,060 | 6,363 | 20% | 179% (164% to 203%) | maker lost | +13.7 | +17.5 | 0.181 | 84% | 137% to 224% | 0 | 0 |  |  |
| 10 | M0 | B0 | 31,060 | 9,296 | 30% | 97% (90% to 108%) | can't tell | +2.6 | +2.7 | 0.178 | 83% | 84% to 118% | 0 | 0 |  |  |
| 10 | M0 | B1 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@0h | B0 | 31,060 | 9,296 | 30% | 97% (90% to 108%) | can't tell | +2.6 | +2.7 | 0.178 | 83% | 84% to 118% | 0 | 0 |  |  |
| 10 | M2@0h | B1 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@12h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@24h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2@48h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2L@12h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2L@24h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 10 | M2L@48h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M0 | B0 | 31,060 | 9,029 | 29% | 96% (88% to 108%) | can't tell | +3.0 | +2.7 | 0.179 | 83% | 84% to 118% | 0 | 0 |  |  |
| 14 | M0 | B1 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@0h | B0 | 31,060 | 9,029 | 29% | 96% (88% to 108%) | can't tell | +2.8 | +2.7 | 0.179 | 83% | 84% to 118% | 0 | 0 |  |  |
| 14 | M2@0h | B1 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@12h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@24h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2@48h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@12h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@24h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |
| 14 | M2L@48h | B2 | 31,060 | 0 | 0% | does not fire | does not fire |  |  |  | 83% |  | 0 | 0 |  |  |

### Block X: climate quote against the same-guidance buyer (M0 x B1), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 | lead 5 | lead 7 | lead 10 | lead 14 |
|---|---|---|---|---|---|---|---|---|
| heat | 1d | 270% [253%], n=9778 | 258% [239%], n=10030 | 250% [230%], n=10116 | 234% [209%], n=9899 | 211% [188%], n=9227 | - | - |
| heat | 3d | 241% [221%], n=3615 | 234% [214%], n=3671 | 231% [208%], n=3602 | 216% [194%], n=3389 | 182% [160%], n=3464 | - | - |
| heat | 7d | 214% [195%], n=1704 | 198% [179%], n=1809 | 185% [169%], n=1815 | 167% [150%], n=1800 | 152% [133%], n=1669 | - | - |
| cold | 1d | 268% [259%], n=6323 | 256% [250%], n=6523 | 247% [241%], n=6618 | 223% [215%], n=6841 | 192% [182%], n=6537 | - | - |
| cold | 3d | 251% [237%], n=2131 | 243% [229%], n=2168 | 237% [221%], n=2187 | 213% [198%], n=2167 | 156% [142%], n=2400 | - | - |
| cold | 7d | 210% [193%], n=970 | 203% [196%], n=964 | 181% [165%], n=1051 | 147% [138%], n=1151 | 115% [103%], n=1145 | - | - |
| rain | 1d | 387% [375%], n=2570 | 363% [347%], n=2641 | 333% [319%], n=2532 | 282% [270%], n=2457 | - | - | - |
| rain | 3d | 288% [272%], n=1689 | 271% [254%], n=1616 | 267% [244%], n=1460 | 134% [125%], n=2015 | - | - | - |
| rain | 7d | 199% [175%], n=1072 | 173% [158%], n=1119 | 152% [139%], n=1107 | 109% [103%], n=1042 | - | - | - |

### Block X: 24-hour-old forecast quote against the newest run (M2@24h x B2), all stations, loss ratio [lower bound], contracts taken (simulated)

| hazard | window | lead 1 | lead 2 | lead 3 | lead 5 | lead 7 | lead 10 | lead 14 |
|---|---|---|---|---|---|---|---|---|
| heat | 1d | 114% [106%], n=4943 | 116% [111%], n=5647 | 116% [109%], n=6328 | 135% [128%], n=7632 | 211% [188%], n=9227 | - | - |
| heat | 3d | 115% [109%], n=1911 | 122% [112%], n=2227 | 121% [114%], n=2447 | 138% [126%], n=2209 | 182% [160%], n=3464 | - | - |
| heat | 7d | 145% [140%], n=650 | 142% [125%], n=811 | 120% [109%], n=867 | 120% [105%], n=1188 | 152% [133%], n=1669 | - | - |
| cold | 1d | 125% [122%], n=3360 | 120% [115%], n=3610 | 121% [117%], n=4233 | 136% [129%], n=5474 | 146% [140%], n=6082 | - | - |
| cold | 3d | 127% [120%], n=1212 | 119% [117%], n=1359 | 132% [122%], n=1576 | 146% [135%], n=1916 | 142% [128%], n=1856 | - | - |
| cold | 7d | 131% [117%], n=592 | 134% [129%], n=529 | 126% [105%], n=588 | 121% [92%], n=723 | 119% [105%], n=849 | - | - |
| rain | 1d | 226% [216%], n=1627 | 234% [222%], n=1910 | 217% [203%], n=2036 | 282% [270%], n=2457 | - | - | - |
| rain | 3d | 209% [198%], n=1044 | 199% [188%], n=1133 | 214% [201%], n=1257 | 134% [125%], n=2015 | - | - | - |
| rain | 7d | 208% [179%], n=531 | 214% [189%], n=498 | 226% [188%], n=428 | 109% [103%], n=1042 | - | - | - |

### Block X: secondary rows, M0 x B1, cells with 100+ taken (simulated)

| line | side | cells | cells where maker lost | cells where maker made a margin |
|---|---|---|---|---|
| 15% line | no | 42 | 40 | 0 |
| 15% line | yes | 42 | 42 | 0 |
| 5% ladder | no | 42 | 35 | 0 |
| 5% ladder | yes | 42 | 41 | 0 |
| 40% ladder | no | 42 | 42 | 0 |
| 40% ladder | yes | 42 | 42 | 0 |

### Skill of each chance by itself, block X, all stations, 15% line (simulated; not a money result)

Lower is better. The gap is against E0 on the same contracts. Forecast skill is not trading skill.

| lead | chance | contracts | Brier | Brier minus E0 (95%) | log loss | log loss minus E0 (95%) |
|---|---|---|---|---|---|---|
| 1 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 1 | F MEX | 119,333 | 0.0756 | -0.0505 (-0.0530 to -0.0483) | 0.2561 | -0.1628 (-0.1689 to -0.1574) |
| 2 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 2 | F MEX | 119,333 | 0.0792 | -0.0469 (-0.0499 to -0.0442) | 0.2676 | -0.1513 (-0.1592 to -0.1442) |
| 3 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 3 | F MEX | 119,333 | 0.0837 | -0.0425 (-0.0450 to -0.0401) | 0.2819 | -0.1371 (-0.1457 to -0.1310) |
| 5 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 5 | F MEX | 119,333 | 0.0953 | -0.0308 (-0.0335 to -0.0285) | 0.3213 | -0.0977 (-0.1083 to -0.0892) |
| 7 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 7 | F MEX | 119,333 | 0.1102 | -0.0159 (-0.0198 to -0.0133) | 0.3745 | -0.0445 (-0.0578 to -0.0304) |
| 10 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 10 | F MEX | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 14 | E0 | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |
| 14 | F MEX | 119,333 | 0.1261 | +0.0000 (+0.0000 to +0.0000) | 0.4190 | +0.0000 (+0.0000 to +0.0000) |

## Check results

All fail-closed checks passed before any scored number was read. Lines from the driver log:

    ACCOUNTING-OK on 3 stations
    CLOCK-OK forecast rows checked 5495193
    CHECK-FAIL delete-the-future: feature sets differ KSFO 9356
    2026-11-11T00:56:55Z A13-STOPPED part 1: a check failed before the fit (see the CHECK-FAIL line above). Nothing fitted, nothing scored, nothing read.
    ACCOUNTING-OK on 3 stations
    CLOCK-OK forecast rows checked 5495193
    DELETE-THE-FUTURE-OK rows compared 2099 cases 18
    UNITS-OK station-days 30
    KEYS-OK stations 20
    PARITY-OK rows 2160
    A13-CHECK-PRE-OK
    FIT-AUDIT-OK MEX heat 7 [2023, 2024]
    DELETE-THE-FUTURE-CHANCE-OK chances compared 4028
    CONTROL-OK cells with 2,000+ fires: 70 of 70 largest absolute mean, points: 0.24
    A13-CHECK-POST-OK

Shuffled control: 70 cells fired on 2,000 or more contracts in every shuffle (of 70 cells tried). Largest absolute mean picked-off points with the buyer's signal shuffled: 0.24 (limit 1.00).

Scored row groups and skill rows counted as trials: 14532.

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

## Seat's review (2026-11-11 about 01:10Z, coordinating seat; added by hand after the draft above)

- **The first run stopped and why.** The log lines above show one `CHECK-FAIL` at 00:56:55Z. That was a fault in the look-ahead check (it rebuilt forecast rows for dry-season rain contracts that are never offered), not a leak. Nothing had been fitted or scored. The fix, and proof that the fixed check still catches a planted forecast leak and a planted history leak, are in A13e.md (hashed before the re-run). The second run passed every check before any score was read.
- **Independent recompute.** Without the scorer, from the stored book and fitted chances: M0 x B1 at lead 1 = 267.5% on 29,852 taken of 119,327 offered; at lead 5 = 214.0% on 30,761. Both match the tables.
- **Held-out stations agree.** M0 x B1 at lead 1: 270% on the fitted stations, 262% on the 5 held-out stations. M2@12h x B2 at lead 1: 125% and 130%.
- **"10 days" is where this forecast product ends, not a safe distance.** At leads 10 and 14 the forecast buyer took 0 contracts and model F's skill equals the climate rule's exactly, because the extended guidance stops at about 8 days. Rain amounts stop sooner, which is the only reason rain does not fail at lead 7. A buyer reading a longer-range public forecast (the 16-day ensemble, for one) was not tested.
- **P2 says nothing in part 1.** The same-guidance buyer B1 runs the same model on the same run as the forecast-aware maker, so it can never take a contract at a price above its own chance. "Barely fires" is true by construction. The real test of the forecast-aware quote is buyer B3 in part 2.
- **P3 is the new finding of part 1.** A forecast-priced quote left open 12 hours lost to a buyer on the next run at every lead from 1 to 7 days (123% to 131% pooled; every hazard and window fails). At 24 hours, 133% to 176%.
- **Forecast-aware quote against a history-only buyer (M2@0h x B0).** The maker kept a large margin close in: 37% paid back at lead 1, 48% at lead 3, 67% at lead 5, 90% at lead 7. B0 is a selective buyer model that buys what looks cheap against history; it is not a measure of what a real business would buy.
- **Four label years (2023-2026).** The year-block intervals are weak, as the draft says. The size of the M0 x B1 loss (lower bounds 176% to 259% pooled) does not hang on the interval; the 12-hour quote-life result (lower bounds 119% to 128%) hangs on it more. Part 2 (short-range guidance back to about 2004) is the check with more years.
