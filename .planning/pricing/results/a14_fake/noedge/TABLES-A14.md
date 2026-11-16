# A14 tables (all numbers simulated)

Rows: part 2's NBE chance rows, labels [2015, 2016, 2017, 2018, 2019, 2020, 2021]. A14b rows only (sold before the NBE archive ends): False. Pooled rows (15% line): 633,864; left out as sold after the NBE archive end: 0.

## Pass marks, M3@0h (simulated)

| lead | K1 | K1 cells failed (100+ taken, lower bound > 100%) | barely fires (1-99 taken) | K1 pooled reading: buyers failing | K2 (BE loss ratio >= 85%) | K3 (BE upper < 100%) | works for all three | K4 quote life, every cell | K4 pooled |
|---|---|---|---|---|---|---|---|---|---|
| 1 | holds | - | heat 1d B4; heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4 | none | FAILS (80%) | holds (upper 82%) | no: K2 | 48 h | 48 h |
| 2 | holds | - | heat 1d B4; heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4 | none | FAILS (80%) | holds (upper 82%) | no: K2 | 48 h | 48 h |
| 3 | holds | - | heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4 | none | FAILS (80%) | holds (upper 82%) | no: K2 | 48 h | 48 h |
| 5 | holds | - | heat 1d B4; cold 1d B4; cold 3d B4 | none | FAILS (80%) | holds (upper 81%) | no: K2 | 0 h | 48 h |
| 7 | FAILS | rain 7d B4 | heat 1d B4; heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4; rain 3d B4 | none | FAILS (79%) | holds (upper 81%) | no: K1, K2 | 48 h | 48 h |
| 10 | holds | - | rain 3d B4 | none | FAILS (79%) | holds (upper 81%) | no: K2 | 0 h | 48 h |
| 14 | holds | - | - | none | holds (85%) | holds (upper 87%) | yes | 48 h | 48 h |


## Pass marks, M3e@0h (simulated)

| lead | K1 | K1 cells failed (100+ taken, lower bound > 100%) | barely fires (1-99 taken) | K1 pooled reading: buyers failing | K2 (BE loss ratio >= 85%) | K3 (BE upper < 100%) | works for all three | K4 quote life, every cell | K4 pooled |
|---|---|---|---|---|---|---|---|---|---|
| 1 | holds | - | heat 3d B4; heat 7d B4 | none | FAILS (74%) | holds (upper 76%) | no: K2 | 48 h | 48 h |
| 2 | holds | - | heat 3d B4; heat 7d B4 | none | FAILS (74%) | holds (upper 76%) | no: K2 | 48 h | 48 h |
| 3 | holds | - | heat 1d B4 | none | FAILS (74%) | holds (upper 76%) | no: K2 | 48 h | 48 h |
| 5 | holds | - | rain 3d B4; rain 7d B4 | none | FAILS (74%) | holds (upper 75%) | no: K2 | 48 h | 48 h |
| 7 | FAILS | rain 7d B4 | heat 7d B4; rain 3d B4 | B4 | FAILS (74%) | holds (upper 75%) | no: K1, K2 | 48 h | 48 h |
| 10 | holds | - | heat 1d B4; heat 7d B4; cold 7d B4; rain 3d B4 | none | FAILS (75%) | holds (upper 76%) | no: K2 | 0 h | 48 h |
| 14 | holds | - | - | none | holds (85%) | holds (upper 87%) | yes | 48 h | 48 h |


## Pass marks, M3s6 (sensitivity: A13 6-hour rule, never a verdict) (simulated)

| lead | K1 | K1 cells failed (100+ taken, lower bound > 100%) | barely fires (1-99 taken) | K1 pooled reading: buyers failing | K2 (BE loss ratio >= 85%) | K3 (BE upper < 100%) | works for all three |
|---|---|---|---|---|---|---|---|
| 1 | FAILS | cold 3d B4 | - | none | FAILS (80%) | holds (upper 82%) | no: K1, K2 |
| 2 | holds | - | - | none | FAILS (80%) | holds (upper 82%) | no: K2 |
| 3 | holds | - | - | none | FAILS (80%) | holds (upper 81%) | no: K2 |
| 5 | holds | - | - | none | FAILS (79%) | holds (upper 81%) | no: K2 |
| 7 | holds | - | - | none | FAILS (79%) | holds (upper 81%) | no: K2 |
| 10 | FAILS | cold 7d B4; rain 3d B3; rain 3d B4; rain 7d B4 | - | none | FAILS (81%) | holds (upper 83%) | no: K1, K2 |
| 14 | holds | - | - | none | holds (85%) | holds (upper 87%) | yes |


## Money results, all stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share | loss ratio (95% year-block interval) | word | picked-off points | second interval (stations and years) | offered at the 0.99 cap (left out) | taken at the cap (left out) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M3@0h | B0 | 90,552 | 17,273 | 19% | 112% (104% to 117%) | maker lost | +5.5 | 101% to 121% | 0 | 0 |
| 1 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 1 | M3@0h | B4 | 90,552 | 3,674 | 4% | 92% (81% to 104%) | can't tell | +2.2 | 77% to 108% | 0 | 0 |
| 1 | M3@0h | BE | 90,552 | 90,552 | 100% | 80% (78% to 82%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 1 | M3@12h | B2 | 90,552 | 6,552 | 7% | 91% (86% to 95%) | maker made a margin | +1.8 | 81% to 99% | 0 | 0 |
| 1 | M3@24h | B2 | 90,552 | 6,749 | 7% | 87% (82% to 92%) | maker made a margin | +1.3 | 79% to 95% | 0 | 0 |
| 1 | M3@48h | B2 | 90,552 | 6,879 | 8% | 87% (83% to 91%) | maker made a margin | +1.2 | 79% to 96% | 0 | 0 |
| 1 | M3e@0h | B0 | 90,552 | 11,265 | 12% | 110% (102% to 116%) | maker lost | +7.0 | 99% to 122% | 0 | 0 |
| 1 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 1 | M3e@0h | B4 | 90,552 | 520 | 1% | 66% (55% to 82%) | maker made a margin | -0.0 | 46% to 90% | 0 | 0 |
| 1 | M3e@0h | BE | 90,552 | 90,552 | 100% | 74% (72% to 76%) | maker made a margin |  | 71% to 77% | 0 | 0 |
| 1 | M3e@12h | B2 | 88,916 | 2,670 | 3% | 80% (70% to 92%) | maker made a margin | +1.1 | 68% to 97% | 1636 | 0 |
| 1 | M3e@24h | B2 | 90,552 | 2,797 | 3% | 74% (67% to 83%) | maker made a margin | -0.2 | 63% to 85% | 0 | 0 |
| 1 | M3e@48h | B2 | 90,552 | 2,785 | 3% | 76% (70% to 83%) | maker made a margin | +0.4 | 66% to 88% | 0 | 0 |
| 1 | M3s6 | B3 | 90,552 | 6,540 | 7% | 90% (86% to 95%) | maker made a margin | +1.8 | 80% to 99% | 0 | 0 |
| 1 | M3s6 | B4 | 90,552 | 8,865 | 10% | 93% (86% to 101%) | can't tell | +2.2 | 83% to 103% | 0 | 0 |
| 1 | M3s6 | BE | 90,552 | 90,552 | 100% | 80% (78% to 82%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 2 | M3@0h | B0 | 90,552 | 17,223 | 19% | 111% (105% to 116%) | maker lost | +5.5 | 101% to 121% | 0 | 0 |
| 2 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 2 | M3@0h | B4 | 90,552 | 3,482 | 4% | 94% (82% to 107%) | can't tell | +2.7 | 78% to 111% | 0 | 0 |
| 2 | M3@0h | BE | 90,552 | 90,552 | 100% | 80% (78% to 82%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 2 | M3@12h | B2 | 90,552 | 6,438 | 7% | 86% (81% to 91%) | maker made a margin | +1.1 | 77% to 96% | 0 | 0 |
| 2 | M3@24h | B2 | 90,552 | 6,697 | 7% | 88% (83% to 93%) | maker made a margin | +1.1 | 80% to 96% | 0 | 0 |
| 2 | M3@48h | B2 | 90,552 | 6,696 | 7% | 89% (80% to 97%) | maker made a margin | +1.3 | 78% to 101% | 0 | 0 |
| 2 | M3e@0h | B0 | 90,552 | 11,086 | 12% | 111% (102% to 118%) | maker lost | +7.1 | 98% to 123% | 0 | 0 |
| 2 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 2 | M3e@0h | B4 | 90,552 | 488 | 1% | 83% (66% to 99%) | maker made a margin | +3.6 | 58% to 109% | 0 | 0 |
| 2 | M3e@0h | BE | 90,552 | 90,552 | 100% | 74% (72% to 76%) | maker made a margin |  | 71% to 77% | 0 | 0 |
| 2 | M3e@12h | B2 | 88,915 | 2,607 | 3% | 84% (76% to 93%) | maker made a margin | +1.5 | 72% to 99% | 1637 | 0 |
| 2 | M3e@24h | B2 | 90,552 | 2,694 | 3% | 79% (72% to 87%) | maker made a margin | +0.6 | 67% to 92% | 0 | 0 |
| 2 | M3e@48h | B2 | 90,552 | 2,657 | 3% | 81% (71% to 90%) | maker made a margin | +0.8 | 68% to 94% | 0 | 0 |
| 2 | M3s6 | B3 | 90,552 | 6,429 | 7% | 86% (80% to 90%) | maker made a margin | +0.7 | 76% to 94% | 0 | 0 |
| 2 | M3s6 | B4 | 90,552 | 8,835 | 10% | 94% (87% to 102%) | can't tell | +2.5 | 84% to 105% | 0 | 0 |
| 2 | M3s6 | BE | 90,552 | 90,552 | 100% | 80% (78% to 82%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 3 | M3@0h | B0 | 90,552 | 17,214 | 19% | 111% (103% to 116%) | maker lost | +5.7 | 100% to 121% | 0 | 0 |
| 3 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 3 | M3@0h | B4 | 90,552 | 3,494 | 4% | 94% (89% to 100%) | can't tell | +2.3 | 83% to 106% | 0 | 0 |
| 3 | M3@0h | BE | 90,552 | 90,552 | 100% | 80% (78% to 82%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 3 | M3@12h | B2 | 90,552 | 6,109 | 7% | 86% (82% to 92%) | maker made a margin | +1.1 | 78% to 94% | 0 | 0 |
| 3 | M3@24h | B2 | 90,552 | 6,294 | 7% | 91% (85% to 98%) | maker made a margin | +1.5 | 82% to 101% | 0 | 0 |
| 3 | M3@48h | B2 | 90,552 | 6,327 | 7% | 89% (83% to 96%) | maker made a margin | +1.3 | 81% to 98% | 0 | 0 |
| 3 | M3e@0h | B0 | 90,552 | 10,878 | 12% | 110% (101% to 116%) | maker lost | +7.0 | 98% to 122% | 0 | 0 |
| 3 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 3 | M3e@0h | B4 | 90,552 | 459 | 1% | 64% (53% to 76%) | maker made a margin | -2.0 | 41% to 86% | 0 | 0 |
| 3 | M3e@0h | BE | 90,552 | 90,552 | 100% | 74% (72% to 76%) | maker made a margin |  | 71% to 77% | 0 | 0 |
| 3 | M3e@12h | B2 | 88,907 | 2,475 | 3% | 85% (76% to 95%) | maker made a margin | +1.5 | 74% to 98% | 1645 | 0 |
| 3 | M3e@24h | B2 | 90,552 | 2,561 | 3% | 81% (71% to 93%) | maker made a margin | +0.8 | 69% to 95% | 0 | 0 |
| 3 | M3e@48h | B2 | 90,552 | 2,569 | 3% | 83% (75% to 91%) | maker made a margin | +1.3 | 71% to 97% | 0 | 0 |
| 3 | M3s6 | B3 | 90,552 | 6,109 | 7% | 85% (81% to 91%) | maker made a margin | +0.8 | 77% to 94% | 0 | 0 |
| 3 | M3s6 | B4 | 90,552 | 8,629 | 10% | 92% (89% to 96%) | maker made a margin | +1.8 | 85% to 99% | 0 | 0 |
| 3 | M3s6 | BE | 90,552 | 90,552 | 100% | 80% (78% to 81%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 5 | M3@0h | B0 | 90,552 | 16,926 | 19% | 111% (104% to 116%) | maker lost | +5.6 | 100% to 121% | 0 | 0 |
| 5 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 5 | M3@0h | B4 | 90,552 | 2,581 | 3% | 97% (86% to 110%) | can't tell | +2.9 | 81% to 114% | 0 | 0 |
| 5 | M3@0h | BE | 90,552 | 90,552 | 100% | 80% (78% to 81%) | maker made a margin |  | 77% to 83% | 0 | 0 |
| 5 | M3@12h | B2 | 90,552 | 5,970 | 7% | 88% (80% to 95%) | maker made a margin | +1.3 | 79% to 98% | 0 | 0 |
| 5 | M3@24h | B2 | 90,552 | 6,009 | 7% | 85% (78% to 92%) | maker made a margin | +0.8 | 76% to 95% | 0 | 0 |
| 5 | M3@48h | B2 | 90,552 | 5,937 | 7% | 83% (77% to 90%) | maker made a margin | +0.1 | 74% to 93% | 0 | 0 |
| 5 | M3e@0h | B0 | 90,552 | 10,457 | 12% | 108% (99% to 115%) | can't tell | +6.8 | 95% to 121% | 0 | 0 |
| 5 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 5 | M3e@0h | B4 | 90,552 | 252 | 0% | 87% (71% to 100%) | can't tell | +3.2 | 55% to 115% | 0 | 0 |
| 5 | M3e@0h | BE | 90,552 | 90,552 | 100% | 74% (72% to 75%) | maker made a margin |  | 71% to 76% | 0 | 0 |
| 5 | M3e@12h | B2 | 88,907 | 2,320 | 3% | 79% (69% to 89%) | maker made a margin | +0.1 | 65% to 93% | 1645 | 0 |
| 5 | M3e@24h | B2 | 90,552 | 2,848 | 3% | 80% (70% to 89%) | maker made a margin | +0.4 | 67% to 92% | 0 | 0 |
| 5 | M3e@48h | B2 | 90,552 | 2,815 | 3% | 79% (69% to 88%) | maker made a margin | +0.0 | 67% to 91% | 0 | 0 |
| 5 | M3s6 | B3 | 90,552 | 5,959 | 7% | 87% (79% to 94%) | maker made a margin | +1.3 | 78% to 96% | 0 | 0 |
| 5 | M3s6 | B4 | 90,552 | 7,802 | 9% | 93% (84% to 102%) | can't tell | +2.3 | 83% to 105% | 0 | 0 |
| 5 | M3s6 | BE | 90,552 | 90,552 | 100% | 79% (77% to 81%) | maker made a margin |  | 77% to 82% | 0 | 0 |
| 7 | M3@0h | B0 | 90,552 | 16,441 | 18% | 110% (103% to 115%) | maker lost | +5.2 | 99% to 120% | 0 | 0 |
| 7 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 7 | M3@0h | B4 | 90,552 | 1,033 | 1% | 105% (98% to 115%) | can't tell | +6.2 | 89% to 122% | 0 | 0 |
| 7 | M3@0h | BE | 90,552 | 90,552 | 100% | 79% (77% to 81%) | maker made a margin |  | 76% to 82% | 0 | 0 |
| 7 | M3@12h | B2 | 90,552 | 5,734 | 6% | 90% (83% to 98%) | maker made a margin | +1.7 | 80% to 102% | 0 | 0 |
| 7 | M3@24h | B2 | 90,552 | 5,942 | 7% | 91% (83% to 99%) | maker made a margin | +1.8 | 80% to 103% | 0 | 0 |
| 7 | M3@48h | B2 | 90,552 | 5,884 | 6% | 91% (85% to 96%) | maker made a margin | +1.7 | 81% to 100% | 0 | 0 |
| 7 | M3e@0h | B0 | 90,552 | 10,345 | 11% | 110% (101% to 117%) | maker lost | +6.8 | 97% to 122% | 0 | 0 |
| 7 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 7 | M3e@0h | B4 | 90,552 | 293 | 0% | 129% (116% to 148%) | maker lost | +11.0 | 96% to 166% | 0 | 0 |
| 7 | M3e@0h | BE | 90,552 | 90,552 | 100% | 74% (72% to 75%) | maker made a margin |  | 71% to 77% | 0 | 0 |
| 7 | M3e@12h | B2 | 88,920 | 2,613 | 3% | 90% (75% to 102%) | can't tell | +2.3 | 74% to 108% | 1632 | 0 |
| 7 | M3e@24h | B2 | 90,552 | 2,801 | 3% | 84% (72% to 96%) | maker made a margin | +1.0 | 69% to 99% | 0 | 0 |
| 7 | M3e@48h | B2 | 90,552 | 2,768 | 3% | 85% (77% to 93%) | maker made a margin | +1.4 | 71% to 102% | 0 | 0 |
| 7 | M3s6 | B3 | 90,552 | 5,749 | 6% | 89% (83% to 96%) | maker made a margin | +1.5 | 80% to 100% | 0 | 0 |
| 7 | M3s6 | B4 | 90,552 | 6,819 | 8% | 97% (91% to 102%) | can't tell | +3.1 | 87% to 106% | 0 | 0 |
| 7 | M3s6 | BE | 90,552 | 90,552 | 100% | 79% (77% to 81%) | maker made a margin |  | 76% to 82% | 0 | 0 |
| 10 | M3@0h | B0 | 90,552 | 16,298 | 18% | 110% (104% to 115%) | maker lost | +5.7 | 100% to 121% | 0 | 0 |
| 10 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 10 | M3@0h | B4 | 90,552 | 3,299 | 4% | 83% (75% to 94%) | maker made a margin | +2.2 | 69% to 99% | 0 | 0 |
| 10 | M3@0h | BE | 90,552 | 90,552 | 100% | 79% (77% to 81%) | maker made a margin |  | 76% to 82% | 0 | 0 |
| 10 | M3@12h | B2 | 90,552 | 9,821 | 11% | 101% (95% to 108%) | can't tell | +2.3 | 93% to 111% | 0 | 0 |
| 10 | M3@24h | B2 | 90,552 | 12,772 | 14% | 101% (95% to 108%) | can't tell | +2.0 | 92% to 111% | 0 | 0 |
| 10 | M3@48h | B2 | 90,552 | 12,869 | 14% | 99% (92% to 106%) | can't tell | +2.1 | 90% to 110% | 0 | 0 |
| 10 | M3e@0h | B0 | 90,552 | 11,246 | 12% | 109% (101% to 116%) | maker lost | +6.6 | 97% to 122% | 0 | 0 |
| 10 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 10 | M3e@0h | B4 | 90,552 | 635 | 1% | 84% (75% to 100%) | can't tell | +2.8 | 63% to 117% | 0 | 0 |
| 10 | M3e@0h | BE | 90,552 | 90,552 | 100% | 75% (73% to 76%) | maker made a margin |  | 72% to 78% | 0 | 0 |
| 10 | M3e@12h | B2 | 90,552 | 6,866 | 8% | 105% (97% to 114%) | can't tell | +3.4 | 94% to 118% | 0 | 0 |
| 10 | M3e@24h | B2 | 90,552 | 11,358 | 13% | 100% (93% to 108%) | can't tell | +2.3 | 90% to 112% | 0 | 0 |
| 10 | M3e@48h | B2 | 90,552 | 12,869 | 14% | 99% (92% to 106%) | can't tell | +2.2 | 90% to 110% | 0 | 0 |
| 10 | M3s6 | B3 | 90,552 | 9,816 | 11% | 102% (96% to 109%) | can't tell | +2.6 | 94% to 112% | 0 | 0 |
| 10 | M3s6 | B4 | 90,552 | 13,325 | 15% | 102% (94% to 111%) | can't tell | +3.0 | 91% to 114% | 0 | 0 |
| 10 | M3s6 | BE | 90,552 | 90,552 | 100% | 81% (80% to 83%) | maker made a margin |  | 79% to 84% | 0 | 0 |
| 14 | M3@0h | B0 | 90,552 | 24,669 | 27% | 115% (109% to 121%) | maker lost | +5.1 | 105% to 125% | 0 | 0 |
| 14 | M3@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@0h | B4 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@0h | BE | 90,552 | 90,552 | 100% | 85% (84% to 87%) | maker made a margin |  | 82% to 89% | 0 | 0 |
| 14 | M3@12h | B2 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@24h | B2 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@48h | B2 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@0h | B0 | 90,552 | 24,669 | 27% | 115% (109% to 121%) | maker lost | +5.2 | 105% to 125% | 0 | 0 |
| 14 | M3e@0h | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@0h | B4 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@0h | BE | 90,552 | 90,552 | 100% | 85% (84% to 87%) | maker made a margin |  | 82% to 89% | 0 | 0 |
| 14 | M3e@12h | B2 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@24h | B2 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@48h | B2 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3s6 | B3 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3s6 | B4 | 90,552 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3s6 | BE | 90,552 | 90,552 | 100% | 85% (84% to 87%) | maker made a margin |  | 82% to 89% | 0 | 0 |


## Cells by hazard and window, makers M3@0h and M3e@0h, buyers B3, B4, BE; and B2 against stale makers (15% line, YES, all stations, simulated)

| lead | maker | buyer | hazard | window | taken | loss ratio (interval) | word |
|---|---|---|---|---|---|---|---|
| 1 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 1 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 1 | M3@0h | B4 | cold | 1 | 7 | 0% (0% to 0%) | maker made a margin |
| 1 | M3@0h | B4 | cold | 3 | 57 | 127% (92% to 171%) | can't tell |
| 1 | M3@0h | B4 | cold | 7 | 51 | 95% (62% to 150%) | can't tell |
| 1 | M3@0h | B4 | heat | 1 | 98 | 100% (63% to 180%) | can't tell |
| 1 | M3@0h | B4 | heat | 3 | 146 | 86% (66% to 106%) | can't tell |
| 1 | M3@0h | B4 | heat | 7 | 60 | 55% (13% to 118%) | can't tell |
| 1 | M3@0h | B4 | rain | 1 | 1,447 | 92% (76% to 109%) | can't tell |
| 1 | M3@0h | B4 | rain | 3 | 1,124 | 98% (85% to 111%) | can't tell |
| 1 | M3@0h | B4 | rain | 7 | 684 | 86% (76% to 97%) | maker made a margin |
| 1 | M3@0h | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 1 | M3@0h | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 1 | M3@0h | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 1 | M3@0h | BE | heat | 1 | 20,456 | 79% (74% to 83%) | maker made a margin |
| 1 | M3@0h | BE | heat | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 1 | M3@0h | BE | heat | 7 | 2,920 | 77% (70% to 83%) | maker made a margin |
| 1 | M3@0h | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 1 | M3@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 1 | M3@0h | BE | rain | 7 | 2,920 | 75% (67% to 82%) | maker made a margin |
| 1 | M3@12h | B2 | cold | 1 | 512 | 79% (69% to 88%) | maker made a margin |
| 1 | M3@12h | B2 | cold | 3 | 728 | 107% (92% to 120%) | can't tell |
| 1 | M3@12h | B2 | cold | 7 | 534 | 106% (96% to 120%) | can't tell |
| 1 | M3@12h | B2 | heat | 1 | 389 | 100% (78% to 124%) | can't tell |
| 1 | M3@12h | B2 | heat | 3 | 584 | 90% (82% to 99%) | maker made a margin |
| 1 | M3@12h | B2 | heat | 7 | 494 | 86% (76% to 98%) | maker made a margin |
| 1 | M3@12h | B2 | rain | 1 | 1,380 | 84% (80% to 87%) | maker made a margin |
| 1 | M3@12h | B2 | rain | 3 | 1,067 | 86% (77% to 97%) | maker made a margin |
| 1 | M3@12h | B2 | rain | 7 | 864 | 90% (78% to 104%) | can't tell |
| 1 | M3@24h | B2 | cold | 1 | 619 | 91% (78% to 103%) | can't tell |
| 1 | M3@24h | B2 | cold | 3 | 674 | 100% (78% to 117%) | can't tell |
| 1 | M3@24h | B2 | cold | 7 | 432 | 90% (71% to 111%) | can't tell |
| 1 | M3@24h | B2 | heat | 1 | 446 | 91% (77% to 108%) | can't tell |
| 1 | M3@24h | B2 | heat | 3 | 637 | 82% (69% to 94%) | maker made a margin |
| 1 | M3@24h | B2 | heat | 7 | 594 | 79% (65% to 95%) | maker made a margin |
| 1 | M3@24h | B2 | rain | 1 | 1,397 | 86% (78% to 94%) | maker made a margin |
| 1 | M3@24h | B2 | rain | 3 | 1,111 | 84% (75% to 94%) | maker made a margin |
| 1 | M3@24h | B2 | rain | 7 | 839 | 85% (74% to 96%) | maker made a margin |
| 1 | M3@48h | B2 | cold | 1 | 591 | 85% (74% to 95%) | maker made a margin |
| 1 | M3@48h | B2 | cold | 3 | 724 | 86% (74% to 97%) | maker made a margin |
| 1 | M3@48h | B2 | cold | 7 | 463 | 108% (90% to 129%) | can't tell |
| 1 | M3@48h | B2 | heat | 1 | 476 | 91% (72% to 112%) | can't tell |
| 1 | M3@48h | B2 | heat | 3 | 588 | 80% (67% to 97%) | maker made a margin |
| 1 | M3@48h | B2 | heat | 7 | 636 | 84% (74% to 95%) | maker made a margin |
| 1 | M3@48h | B2 | rain | 1 | 1,395 | 86% (81% to 92%) | maker made a margin |
| 1 | M3@48h | B2 | rain | 3 | 1,087 | 81% (72% to 91%) | maker made a margin |
| 1 | M3@48h | B2 | rain | 7 | 919 | 89% (78% to 98%) | maker made a margin |
| 1 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B4 | heat | 3 | 2 | 0% (0% to 0%) | maker made a margin |
| 1 | M3e@0h | B4 | heat | 7 | 1 | 0% (0% to 0%) | maker made a margin |
| 1 | M3e@0h | B4 | rain | 1 | 167 | 60% (41% to 83%) | maker made a margin |
| 1 | M3e@0h | B4 | rain | 3 | 221 | 75% (57% to 95%) | maker made a margin |
| 1 | M3e@0h | B4 | rain | 7 | 129 | 62% (50% to 76%) | maker made a margin |
| 1 | M3e@0h | BE | cold | 1 | 20,456 | 75% (72% to 78%) | maker made a margin |
| 1 | M3e@0h | BE | cold | 3 | 6,808 | 75% (72% to 80%) | maker made a margin |
| 1 | M3e@0h | BE | cold | 7 | 2,920 | 73% (69% to 77%) | maker made a margin |
| 1 | M3e@0h | BE | heat | 1 | 20,456 | 74% (69% to 78%) | maker made a margin |
| 1 | M3e@0h | BE | heat | 3 | 6,808 | 69% (66% to 72%) | maker made a margin |
| 1 | M3e@0h | BE | heat | 7 | 2,920 | 68% (62% to 74%) | maker made a margin |
| 1 | M3e@0h | BE | rain | 1 | 20,456 | 79% (75% to 83%) | maker made a margin |
| 1 | M3e@0h | BE | rain | 3 | 6,808 | 73% (68% to 77%) | maker made a margin |
| 1 | M3e@0h | BE | rain | 7 | 2,920 | 63% (56% to 69%) | maker made a margin |
| 1 | M3e@12h | B2 | cold | 1 | 63 | 64% (22% to 90%) | maker made a margin |
| 1 | M3e@12h | B2 | cold | 3 | 163 | 98% (70% to 129%) | can't tell |
| 1 | M3e@12h | B2 | cold | 7 | 110 | 73% (47% to 104%) | can't tell |
| 1 | M3e@12h | B2 | heat | 1 | 39 | 112% (44% to 172%) | can't tell |
| 1 | M3e@12h | B2 | heat | 3 | 125 | 97% (59% to 136%) | can't tell |
| 1 | M3e@12h | B2 | heat | 7 | 62 | 72% (45% to 108%) | can't tell |
| 1 | M3e@12h | B2 | rain | 1 | 1,055 | 84% (76% to 93%) | maker made a margin |
| 1 | M3e@12h | B2 | rain | 3 | 629 | 77% (68% to 87%) | maker made a margin |
| 1 | M3e@12h | B2 | rain | 7 | 424 | 69% (50% to 88%) | maker made a margin |
| 1 | M3e@24h | B2 | cold | 1 | 68 | 89% (50% to 128%) | can't tell |
| 1 | M3e@24h | B2 | cold | 3 | 146 | 91% (65% to 123%) | can't tell |
| 1 | M3e@24h | B2 | cold | 7 | 114 | 75% (50% to 102%) | can't tell |
| 1 | M3e@24h | B2 | heat | 1 | 42 | 116% (55% to 192%) | can't tell |
| 1 | M3e@24h | B2 | heat | 3 | 124 | 60% (27% to 86%) | maker made a margin |
| 1 | M3e@24h | B2 | heat | 7 | 142 | 63% (41% to 90%) | maker made a margin |
| 1 | M3e@24h | B2 | rain | 1 | 1,084 | 81% (72% to 92%) | maker made a margin |
| 1 | M3e@24h | B2 | rain | 3 | 656 | 65% (58% to 71%) | maker made a margin |
| 1 | M3e@24h | B2 | rain | 7 | 421 | 66% (56% to 77%) | maker made a margin |
| 1 | M3e@48h | B2 | cold | 1 | 52 | 87% (55% to 114%) | can't tell |
| 1 | M3e@48h | B2 | cold | 3 | 140 | 95% (73% to 117%) | can't tell |
| 1 | M3e@48h | B2 | cold | 7 | 105 | 96% (62% to 139%) | can't tell |
| 1 | M3e@48h | B2 | heat | 1 | 47 | 104% (60% to 143%) | can't tell |
| 1 | M3e@48h | B2 | heat | 3 | 112 | 67% (36% to 98%) | maker made a margin |
| 1 | M3e@48h | B2 | heat | 7 | 146 | 53% (37% to 62%) | maker made a margin |
| 1 | M3e@48h | B2 | rain | 1 | 1,076 | 83% (72% to 94%) | maker made a margin |
| 1 | M3e@48h | B2 | rain | 3 | 650 | 70% (63% to 79%) | maker made a margin |
| 1 | M3e@48h | B2 | rain | 7 | 457 | 68% (56% to 80%) | maker made a margin |
| 1 | M3s6 | B3 | cold | 1 | 566 | 79% (68% to 89%) | maker made a margin |
| 1 | M3s6 | B3 | cold | 3 | 663 | 110% (95% to 124%) | can't tell |
| 1 | M3s6 | B3 | cold | 7 | 430 | 103% (94% to 116%) | can't tell |
| 1 | M3s6 | B3 | heat | 1 | 442 | 94% (74% to 118%) | can't tell |
| 1 | M3s6 | B3 | heat | 3 | 622 | 94% (85% to 102%) | can't tell |
| 1 | M3s6 | B3 | heat | 7 | 525 | 83% (73% to 95%) | maker made a margin |
| 1 | M3s6 | B3 | rain | 1 | 1,379 | 84% (80% to 86%) | maker made a margin |
| 1 | M3s6 | B3 | rain | 3 | 1,063 | 86% (77% to 98%) | maker made a margin |
| 1 | M3s6 | B3 | rain | 7 | 850 | 90% (78% to 103%) | can't tell |
| 1 | M3s6 | B4 | cold | 1 | 791 | 86% (72% to 101%) | can't tell |
| 1 | M3s6 | B4 | cold | 3 | 728 | 119% (105% to 132%) | maker lost |
| 1 | M3s6 | B4 | cold | 7 | 433 | 103% (82% to 124%) | can't tell |
| 1 | M3s6 | B4 | heat | 1 | 909 | 90% (69% to 113%) | can't tell |
| 1 | M3s6 | B4 | heat | 3 | 730 | 92% (82% to 103%) | can't tell |
| 1 | M3s6 | B4 | heat | 7 | 487 | 79% (66% to 91%) | maker made a margin |
| 1 | M3s6 | B4 | rain | 1 | 2,346 | 94% (83% to 104%) | can't tell |
| 1 | M3s6 | B4 | rain | 3 | 1,565 | 96% (85% to 109%) | can't tell |
| 1 | M3s6 | B4 | rain | 7 | 876 | 83% (70% to 95%) | maker made a margin |
| 1 | M3s6 | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 1 | M3s6 | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 1 | M3s6 | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 1 | M3s6 | BE | heat | 1 | 20,456 | 79% (74% to 83%) | maker made a margin |
| 1 | M3s6 | BE | heat | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 1 | M3s6 | BE | heat | 7 | 2,920 | 76% (70% to 83%) | maker made a margin |
| 1 | M3s6 | BE | rain | 1 | 20,456 | 84% (80% to 87%) | maker made a margin |
| 1 | M3s6 | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 1 | M3s6 | BE | rain | 7 | 2,920 | 75% (67% to 83%) | maker made a margin |
| 2 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 2 | M3@0h | B4 | cold | 1 | 5 | 91% (0% to 347%) | can't tell |
| 2 | M3@0h | B4 | cold | 3 | 55 | 79% (47% to 130%) | can't tell |
| 2 | M3@0h | B4 | cold | 7 | 47 | 113% (43% to 169%) | can't tell |
| 2 | M3@0h | B4 | heat | 1 | 85 | 77% (36% to 134%) | can't tell |
| 2 | M3@0h | B4 | heat | 3 | 122 | 77% (47% to 107%) | can't tell |
| 2 | M3@0h | B4 | heat | 7 | 62 | 95% (59% to 129%) | can't tell |
| 2 | M3@0h | B4 | rain | 1 | 1,466 | 91% (78% to 105%) | can't tell |
| 2 | M3@0h | B4 | rain | 3 | 988 | 104% (87% to 124%) | can't tell |
| 2 | M3@0h | B4 | rain | 7 | 652 | 92% (77% to 104%) | can't tell |
| 2 | M3@0h | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 2 | M3@0h | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 2 | M3@0h | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 2 | M3@0h | BE | heat | 1 | 20,456 | 79% (74% to 83%) | maker made a margin |
| 2 | M3@0h | BE | heat | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 2 | M3@0h | BE | heat | 7 | 2,920 | 77% (71% to 84%) | maker made a margin |
| 2 | M3@0h | BE | rain | 1 | 20,456 | 84% (79% to 87%) | maker made a margin |
| 2 | M3@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 2 | M3@0h | BE | rain | 7 | 2,920 | 75% (68% to 83%) | maker made a margin |
| 2 | M3@12h | B2 | cold | 1 | 549 | 72% (58% to 85%) | maker made a margin |
| 2 | M3@12h | B2 | cold | 3 | 763 | 82% (61% to 99%) | maker made a margin |
| 2 | M3@12h | B2 | cold | 7 | 471 | 72% (60% to 86%) | maker made a margin |
| 2 | M3@12h | B2 | heat | 1 | 398 | 98% (82% to 116%) | can't tell |
| 2 | M3@12h | B2 | heat | 3 | 563 | 80% (70% to 93%) | maker made a margin |
| 2 | M3@12h | B2 | heat | 7 | 472 | 81% (67% to 96%) | maker made a margin |
| 2 | M3@12h | B2 | rain | 1 | 1,284 | 97% (86% to 112%) | can't tell |
| 2 | M3@12h | B2 | rain | 3 | 1,098 | 87% (74% to 98%) | maker made a margin |
| 2 | M3@12h | B2 | rain | 7 | 840 | 92% (82% to 106%) | can't tell |
| 2 | M3@24h | B2 | cold | 1 | 616 | 88% (74% to 103%) | can't tell |
| 2 | M3@24h | B2 | cold | 3 | 766 | 76% (58% to 96%) | maker made a margin |
| 2 | M3@24h | B2 | cold | 7 | 435 | 87% (78% to 98%) | maker made a margin |
| 2 | M3@24h | B2 | heat | 1 | 425 | 84% (69% to 104%) | can't tell |
| 2 | M3@24h | B2 | heat | 3 | 577 | 76% (59% to 96%) | maker made a margin |
| 2 | M3@24h | B2 | heat | 7 | 560 | 87% (79% to 96%) | maker made a margin |
| 2 | M3@24h | B2 | rain | 1 | 1,343 | 95% (82% to 111%) | can't tell |
| 2 | M3@24h | B2 | rain | 3 | 1,083 | 88% (76% to 100%) | can't tell |
| 2 | M3@24h | B2 | rain | 7 | 892 | 96% (86% to 109%) | can't tell |
| 2 | M3@48h | B2 | cold | 1 | 593 | 96% (81% to 111%) | can't tell |
| 2 | M3@48h | B2 | cold | 3 | 704 | 85% (73% to 95%) | maker made a margin |
| 2 | M3@48h | B2 | cold | 7 | 444 | 98% (75% to 118%) | can't tell |
| 2 | M3@48h | B2 | heat | 1 | 456 | 78% (51% to 111%) | can't tell |
| 2 | M3@48h | B2 | heat | 3 | 577 | 79% (69% to 89%) | maker made a margin |
| 2 | M3@48h | B2 | heat | 7 | 601 | 87% (74% to 101%) | can't tell |
| 2 | M3@48h | B2 | rain | 1 | 1,283 | 94% (78% to 114%) | can't tell |
| 2 | M3@48h | B2 | rain | 3 | 1,114 | 88% (74% to 100%) | can't tell |
| 2 | M3@48h | B2 | rain | 7 | 924 | 95% (85% to 109%) | can't tell |
| 2 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | heat | 3 | 1 | 0% (0% to 0%) | maker made a margin |
| 2 | M3e@0h | B4 | heat | 7 | 1 | 0% (0% to 0%) | maker made a margin |
| 2 | M3e@0h | B4 | rain | 1 | 179 | 80% (65% to 98%) | maker made a margin |
| 2 | M3e@0h | B4 | rain | 3 | 195 | 89% (65% to 111%) | can't tell |
| 2 | M3e@0h | B4 | rain | 7 | 112 | 80% (55% to 108%) | can't tell |
| 2 | M3e@0h | BE | cold | 1 | 20,456 | 74% (72% to 77%) | maker made a margin |
| 2 | M3e@0h | BE | cold | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 2 | M3e@0h | BE | cold | 7 | 2,920 | 73% (69% to 77%) | maker made a margin |
| 2 | M3e@0h | BE | heat | 1 | 20,456 | 74% (69% to 78%) | maker made a margin |
| 2 | M3e@0h | BE | heat | 3 | 6,808 | 69% (65% to 72%) | maker made a margin |
| 2 | M3e@0h | BE | heat | 7 | 2,920 | 68% (62% to 73%) | maker made a margin |
| 2 | M3e@0h | BE | rain | 1 | 20,456 | 79% (75% to 83%) | maker made a margin |
| 2 | M3e@0h | BE | rain | 3 | 6,808 | 73% (68% to 77%) | maker made a margin |
| 2 | M3e@0h | BE | rain | 7 | 2,920 | 63% (57% to 70%) | maker made a margin |
| 2 | M3e@12h | B2 | cold | 1 | 54 | 48% (18% to 71%) | maker made a margin |
| 2 | M3e@12h | B2 | cold | 3 | 156 | 64% (27% to 106%) | can't tell |
| 2 | M3e@12h | B2 | cold | 7 | 116 | 52% (32% to 74%) | maker made a margin |
| 2 | M3e@12h | B2 | heat | 1 | 39 | 139% (71% to 213%) | can't tell |
| 2 | M3e@12h | B2 | heat | 3 | 107 | 83% (60% to 117%) | can't tell |
| 2 | M3e@12h | B2 | heat | 7 | 55 | 65% (38% to 102%) | can't tell |
| 2 | M3e@12h | B2 | rain | 1 | 1,016 | 95% (84% to 109%) | can't tell |
| 2 | M3e@12h | B2 | rain | 3 | 636 | 81% (67% to 98%) | maker made a margin |
| 2 | M3e@12h | B2 | rain | 7 | 428 | 81% (68% to 97%) | maker made a margin |
| 2 | M3e@24h | B2 | cold | 1 | 44 | 79% (35% to 121%) | can't tell |
| 2 | M3e@24h | B2 | cold | 3 | 145 | 61% (30% to 100%) | can't tell |
| 2 | M3e@24h | B2 | cold | 7 | 103 | 58% (25% to 91%) | maker made a margin |
| 2 | M3e@24h | B2 | heat | 1 | 39 | 87% (43% to 159%) | can't tell |
| 2 | M3e@24h | B2 | heat | 3 | 99 | 72% (59% to 82%) | maker made a margin |
| 2 | M3e@24h | B2 | heat | 7 | 118 | 61% (29% to 97%) | maker made a margin |
| 2 | M3e@24h | B2 | rain | 1 | 1,063 | 91% (78% to 106%) | can't tell |
| 2 | M3e@24h | B2 | rain | 3 | 623 | 75% (65% to 87%) | maker made a margin |
| 2 | M3e@24h | B2 | rain | 7 | 460 | 74% (62% to 88%) | maker made a margin |
| 2 | M3e@48h | B2 | cold | 1 | 47 | 65% (30% to 104%) | can't tell |
| 2 | M3e@48h | B2 | cold | 3 | 139 | 51% (22% to 82%) | maker made a margin |
| 2 | M3e@48h | B2 | cold | 7 | 103 | 53% (26% to 84%) | maker made a margin |
| 2 | M3e@48h | B2 | heat | 1 | 38 | 115% (43% to 238%) | can't tell |
| 2 | M3e@48h | B2 | heat | 3 | 94 | 64% (38% to 89%) | maker made a margin |
| 2 | M3e@48h | B2 | heat | 7 | 125 | 60% (40% to 90%) | maker made a margin |
| 2 | M3e@48h | B2 | rain | 1 | 992 | 93% (76% to 113%) | can't tell |
| 2 | M3e@48h | B2 | rain | 3 | 644 | 79% (67% to 87%) | maker made a margin |
| 2 | M3e@48h | B2 | rain | 7 | 475 | 82% (76% to 90%) | maker made a margin |
| 2 | M3s6 | B3 | cold | 1 | 605 | 68% (55% to 81%) | maker made a margin |
| 2 | M3s6 | B3 | cold | 3 | 692 | 81% (61% to 97%) | maker made a margin |
| 2 | M3s6 | B3 | cold | 7 | 391 | 73% (57% to 94%) | maker made a margin |
| 2 | M3s6 | B3 | heat | 1 | 454 | 92% (79% to 105%) | can't tell |
| 2 | M3s6 | B3 | heat | 3 | 589 | 78% (66% to 92%) | maker made a margin |
| 2 | M3s6 | B3 | heat | 7 | 498 | 83% (71% to 98%) | maker made a margin |
| 2 | M3s6 | B3 | rain | 1 | 1,283 | 97% (86% to 112%) | can't tell |
| 2 | M3s6 | B3 | rain | 3 | 1,091 | 86% (73% to 98%) | maker made a margin |
| 2 | M3s6 | B3 | rain | 7 | 826 | 92% (82% to 105%) | can't tell |
| 2 | M3s6 | B4 | cold | 1 | 859 | 89% (74% to 104%) | can't tell |
| 2 | M3s6 | B4 | cold | 3 | 759 | 82% (69% to 94%) | maker made a margin |
| 2 | M3s6 | B4 | cold | 7 | 431 | 88% (74% to 104%) | can't tell |
| 2 | M3s6 | B4 | heat | 1 | 930 | 89% (75% to 104%) | can't tell |
| 2 | M3s6 | B4 | heat | 3 | 718 | 92% (82% to 105%) | can't tell |
| 2 | M3s6 | B4 | heat | 7 | 517 | 103% (89% to 116%) | can't tell |
| 2 | M3s6 | B4 | rain | 1 | 2,273 | 96% (85% to 109%) | can't tell |
| 2 | M3s6 | B4 | rain | 3 | 1,473 | 100% (82% to 121%) | can't tell |
| 2 | M3s6 | B4 | rain | 7 | 875 | 101% (86% to 116%) | can't tell |
| 2 | M3s6 | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 2 | M3s6 | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 2 | M3s6 | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 2 | M3s6 | BE | heat | 1 | 20,456 | 79% (74% to 83%) | maker made a margin |
| 2 | M3s6 | BE | heat | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 2 | M3s6 | BE | heat | 7 | 2,920 | 77% (71% to 84%) | maker made a margin |
| 2 | M3s6 | BE | rain | 1 | 20,456 | 84% (80% to 87%) | maker made a margin |
| 2 | M3s6 | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 2 | M3s6 | BE | rain | 7 | 2,920 | 74% (67% to 83%) | maker made a margin |
| 3 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 3 | M3@0h | B4 | cold | 1 | 3 | 150% (0% to 224%) | can't tell |
| 3 | M3@0h | B4 | cold | 3 | 56 | 134% (95% to 180%) | can't tell |
| 3 | M3@0h | B4 | cold | 7 | 73 | 136% (90% to 186%) | can't tell |
| 3 | M3@0h | B4 | heat | 1 | 104 | 67% (43% to 87%) | maker made a margin |
| 3 | M3@0h | B4 | heat | 3 | 122 | 94% (75% to 148%) | can't tell |
| 3 | M3@0h | B4 | heat | 7 | 94 | 63% (46% to 81%) | maker made a margin |
| 3 | M3@0h | B4 | rain | 1 | 1,454 | 93% (88% to 98%) | maker made a margin |
| 3 | M3@0h | B4 | rain | 3 | 978 | 92% (83% to 101%) | can't tell |
| 3 | M3@0h | B4 | rain | 7 | 610 | 102% (88% to 116%) | can't tell |
| 3 | M3@0h | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 3 | M3@0h | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 3 | M3@0h | BE | cold | 7 | 2,920 | 84% (79% to 88%) | maker made a margin |
| 3 | M3@0h | BE | heat | 1 | 20,456 | 78% (74% to 83%) | maker made a margin |
| 3 | M3@0h | BE | heat | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 3 | M3@0h | BE | heat | 7 | 2,920 | 78% (72% to 84%) | maker made a margin |
| 3 | M3@0h | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 3 | M3@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 3 | M3@0h | BE | rain | 7 | 2,920 | 76% (68% to 84%) | maker made a margin |
| 3 | M3@12h | B2 | cold | 1 | 489 | 84% (68% to 96%) | maker made a margin |
| 3 | M3@12h | B2 | cold | 3 | 716 | 89% (79% to 101%) | can't tell |
| 3 | M3@12h | B2 | cold | 7 | 446 | 88% (83% to 94%) | maker made a margin |
| 3 | M3@12h | B2 | heat | 1 | 343 | 66% (50% to 85%) | maker made a margin |
| 3 | M3@12h | B2 | heat | 3 | 507 | 80% (74% to 86%) | maker made a margin |
| 3 | M3@12h | B2 | heat | 7 | 477 | 88% (73% to 104%) | can't tell |
| 3 | M3@12h | B2 | rain | 1 | 1,261 | 90% (80% to 99%) | maker made a margin |
| 3 | M3@12h | B2 | rain | 3 | 1,042 | 88% (79% to 95%) | maker made a margin |
| 3 | M3@12h | B2 | rain | 7 | 828 | 87% (68% to 111%) | can't tell |
| 3 | M3@24h | B2 | cold | 1 | 511 | 92% (78% to 112%) | can't tell |
| 3 | M3@24h | B2 | cold | 3 | 702 | 95% (79% to 114%) | can't tell |
| 3 | M3@24h | B2 | cold | 7 | 394 | 96% (75% to 121%) | can't tell |
| 3 | M3@24h | B2 | heat | 1 | 436 | 86% (66% to 101%) | can't tell |
| 3 | M3@24h | B2 | heat | 3 | 559 | 94% (83% to 106%) | can't tell |
| 3 | M3@24h | B2 | heat | 7 | 530 | 89% (80% to 99%) | maker made a margin |
| 3 | M3@24h | B2 | rain | 1 | 1,262 | 86% (74% to 98%) | maker made a margin |
| 3 | M3@24h | B2 | rain | 3 | 1,058 | 92% (85% to 99%) | maker made a margin |
| 3 | M3@24h | B2 | rain | 7 | 842 | 91% (72% to 116%) | can't tell |
| 3 | M3@48h | B2 | cold | 1 | 580 | 92% (66% to 118%) | can't tell |
| 3 | M3@48h | B2 | cold | 3 | 674 | 88% (73% to 103%) | can't tell |
| 3 | M3@48h | B2 | cold | 7 | 453 | 82% (68% to 97%) | maker made a margin |
| 3 | M3@48h | B2 | heat | 1 | 437 | 84% (61% to 109%) | can't tell |
| 3 | M3@48h | B2 | heat | 3 | 573 | 91% (74% to 104%) | can't tell |
| 3 | M3@48h | B2 | heat | 7 | 452 | 95% (84% to 107%) | can't tell |
| 3 | M3@48h | B2 | rain | 1 | 1,300 | 89% (80% to 97%) | maker made a margin |
| 3 | M3@48h | B2 | rain | 3 | 1,064 | 89% (81% to 97%) | maker made a margin |
| 3 | M3@48h | B2 | rain | 7 | 794 | 90% (76% to 107%) | can't tell |
| 3 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | heat | 1 | 1 | 0% (0% to 0%) | maker made a margin |
| 3 | M3e@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | rain | 1 | 181 | 62% (39% to 87%) | maker made a margin |
| 3 | M3e@0h | B4 | rain | 3 | 160 | 65% (48% to 88%) | maker made a margin |
| 3 | M3e@0h | B4 | rain | 7 | 117 | 68% (49% to 86%) | maker made a margin |
| 3 | M3e@0h | BE | cold | 1 | 20,456 | 74% (72% to 77%) | maker made a margin |
| 3 | M3e@0h | BE | cold | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 3 | M3e@0h | BE | cold | 7 | 2,920 | 72% (68% to 76%) | maker made a margin |
| 3 | M3e@0h | BE | heat | 1 | 20,456 | 74% (69% to 78%) | maker made a margin |
| 3 | M3e@0h | BE | heat | 3 | 6,808 | 68% (65% to 72%) | maker made a margin |
| 3 | M3e@0h | BE | heat | 7 | 2,920 | 68% (62% to 73%) | maker made a margin |
| 3 | M3e@0h | BE | rain | 1 | 20,456 | 79% (75% to 83%) | maker made a margin |
| 3 | M3e@0h | BE | rain | 3 | 6,808 | 72% (68% to 77%) | maker made a margin |
| 3 | M3e@0h | BE | rain | 7 | 2,920 | 64% (58% to 71%) | maker made a margin |
| 3 | M3e@12h | B2 | cold | 1 | 35 | 114% (53% to 164%) | can't tell |
| 3 | M3e@12h | B2 | cold | 3 | 143 | 63% (42% to 85%) | maker made a margin |
| 3 | M3e@12h | B2 | cold | 7 | 86 | 86% (64% to 103%) | can't tell |
| 3 | M3e@12h | B2 | heat | 1 | 37 | 54% (13% to 110%) | can't tell |
| 3 | M3e@12h | B2 | heat | 3 | 88 | 63% (48% to 83%) | maker made a margin |
| 3 | M3e@12h | B2 | heat | 7 | 49 | 88% (32% to 140%) | can't tell |
| 3 | M3e@12h | B2 | rain | 1 | 978 | 93% (80% to 105%) | can't tell |
| 3 | M3e@12h | B2 | rain | 3 | 637 | 86% (80% to 93%) | maker made a margin |
| 3 | M3e@12h | B2 | rain | 7 | 422 | 78% (48% to 117%) | can't tell |
| 3 | M3e@24h | B2 | cold | 1 | 41 | 122% (52% to 173%) | can't tell |
| 3 | M3e@24h | B2 | cold | 3 | 142 | 60% (29% to 94%) | maker made a margin |
| 3 | M3e@24h | B2 | cold | 7 | 87 | 94% (64% to 117%) | can't tell |
| 3 | M3e@24h | B2 | heat | 1 | 35 | 70% (24% to 117%) | can't tell |
| 3 | M3e@24h | B2 | heat | 3 | 86 | 69% (54% to 86%) | maker made a margin |
| 3 | M3e@24h | B2 | heat | 7 | 108 | 81% (50% to 117%) | can't tell |
| 3 | M3e@24h | B2 | rain | 1 | 988 | 82% (71% to 94%) | maker made a margin |
| 3 | M3e@24h | B2 | rain | 3 | 651 | 88% (76% to 101%) | can't tell |
| 3 | M3e@24h | B2 | rain | 7 | 423 | 72% (53% to 95%) | maker made a margin |
| 3 | M3e@48h | B2 | cold | 1 | 61 | 107% (53% to 164%) | can't tell |
| 3 | M3e@48h | B2 | cold | 3 | 140 | 49% (20% to 79%) | maker made a margin |
| 3 | M3e@48h | B2 | cold | 7 | 77 | 57% (37% to 73%) | maker made a margin |
| 3 | M3e@48h | B2 | heat | 1 | 29 | 118% (53% to 247%) | can't tell |
| 3 | M3e@48h | B2 | heat | 3 | 99 | 75% (47% to 100%) | maker made a margin |
| 3 | M3e@48h | B2 | heat | 7 | 77 | 113% (51% to 185%) | can't tell |
| 3 | M3e@48h | B2 | rain | 1 | 1,016 | 88% (77% to 95%) | maker made a margin |
| 3 | M3e@48h | B2 | rain | 3 | 647 | 86% (78% to 94%) | maker made a margin |
| 3 | M3e@48h | B2 | rain | 7 | 423 | 72% (55% to 97%) | maker made a margin |
| 3 | M3s6 | B3 | cold | 1 | 539 | 82% (66% to 95%) | maker made a margin |
| 3 | M3s6 | B3 | cold | 3 | 648 | 86% (72% to 100%) | can't tell |
| 3 | M3s6 | B3 | cold | 7 | 379 | 87% (81% to 93%) | maker made a margin |
| 3 | M3s6 | B3 | heat | 1 | 404 | 65% (50% to 78%) | maker made a margin |
| 3 | M3s6 | B3 | heat | 3 | 527 | 81% (74% to 90%) | maker made a margin |
| 3 | M3s6 | B3 | heat | 7 | 499 | 90% (73% to 107%) | can't tell |
| 3 | M3s6 | B3 | rain | 1 | 1,261 | 90% (80% to 99%) | maker made a margin |
| 3 | M3s6 | B3 | rain | 3 | 1,041 | 87% (79% to 95%) | maker made a margin |
| 3 | M3s6 | B3 | rain | 7 | 811 | 88% (68% to 113%) | can't tell |
| 3 | M3s6 | B4 | cold | 1 | 753 | 95% (83% to 105%) | can't tell |
| 3 | M3s6 | B4 | cold | 3 | 745 | 97% (81% to 113%) | can't tell |
| 3 | M3s6 | B4 | cold | 7 | 410 | 90% (72% to 107%) | can't tell |
| 3 | M3s6 | B4 | heat | 1 | 887 | 78% (65% to 93%) | maker made a margin |
| 3 | M3s6 | B4 | heat | 3 | 704 | 88% (82% to 95%) | maker made a margin |
| 3 | M3s6 | B4 | heat | 7 | 572 | 86% (74% to 97%) | maker made a margin |
| 3 | M3s6 | B4 | rain | 1 | 2,279 | 96% (90% to 103%) | can't tell |
| 3 | M3s6 | B4 | rain | 3 | 1,391 | 95% (87% to 103%) | can't tell |
| 3 | M3s6 | B4 | rain | 7 | 888 | 96% (82% to 112%) | can't tell |
| 3 | M3s6 | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 3 | M3s6 | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 3 | M3s6 | BE | cold | 7 | 2,920 | 83% (78% to 88%) | maker made a margin |
| 3 | M3s6 | BE | heat | 1 | 20,456 | 78% (74% to 83%) | maker made a margin |
| 3 | M3s6 | BE | heat | 3 | 6,808 | 75% (71% to 79%) | maker made a margin |
| 3 | M3s6 | BE | heat | 7 | 2,920 | 78% (72% to 85%) | maker made a margin |
| 3 | M3s6 | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 3 | M3s6 | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 3 | M3s6 | BE | rain | 7 | 2,920 | 76% (68% to 83%) | maker made a margin |
| 5 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 5 | M3@0h | B4 | cold | 1 | 6 | 309% (65% to 484%) | can't tell |
| 5 | M3@0h | B4 | cold | 3 | 54 | 129% (93% to 166%) | can't tell |
| 5 | M3@0h | B4 | cold | 7 | 102 | 105% (70% to 151%) | can't tell |
| 5 | M3@0h | B4 | heat | 1 | 70 | 74% (53% to 105%) | can't tell |
| 5 | M3@0h | B4 | heat | 3 | 101 | 76% (40% to 128%) | can't tell |
| 5 | M3@0h | B4 | heat | 7 | 115 | 82% (68% to 107%) | can't tell |
| 5 | M3@0h | B4 | rain | 1 | 1,453 | 97% (81% to 113%) | can't tell |
| 5 | M3@0h | B4 | rain | 3 | 346 | 88% (58% to 117%) | can't tell |
| 5 | M3@0h | B4 | rain | 7 | 334 | 110% (93% to 127%) | can't tell |
| 5 | M3@0h | BE | cold | 1 | 20,456 | 78% (76% to 82%) | maker made a margin |
| 5 | M3@0h | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 5 | M3@0h | BE | cold | 7 | 2,920 | 84% (79% to 89%) | maker made a margin |
| 5 | M3@0h | BE | heat | 1 | 20,456 | 78% (73% to 83%) | maker made a margin |
| 5 | M3@0h | BE | heat | 3 | 6,808 | 75% (71% to 78%) | maker made a margin |
| 5 | M3@0h | BE | heat | 7 | 2,920 | 77% (71% to 82%) | maker made a margin |
| 5 | M3@0h | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 5 | M3@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 5 | M3@0h | BE | rain | 7 | 2,920 | 75% (68% to 83%) | maker made a margin |
| 5 | M3@12h | B2 | cold | 1 | 484 | 75% (63% to 88%) | maker made a margin |
| 5 | M3@12h | B2 | cold | 3 | 712 | 95% (83% to 103%) | can't tell |
| 5 | M3@12h | B2 | cold | 7 | 389 | 125% (114% to 133%) | maker lost |
| 5 | M3@12h | B2 | heat | 1 | 369 | 90% (62% to 128%) | can't tell |
| 5 | M3@12h | B2 | heat | 3 | 501 | 81% (66% to 96%) | maker made a margin |
| 5 | M3@12h | B2 | heat | 7 | 490 | 93% (73% to 111%) | can't tell |
| 5 | M3@12h | B2 | rain | 1 | 1,273 | 84% (71% to 96%) | maker made a margin |
| 5 | M3@12h | B2 | rain | 3 | 1,015 | 85% (79% to 91%) | maker made a margin |
| 5 | M3@12h | B2 | rain | 7 | 737 | 84% (68% to 98%) | maker made a margin |
| 5 | M3@24h | B2 | cold | 1 | 554 | 77% (63% to 92%) | maker made a margin |
| 5 | M3@24h | B2 | cold | 3 | 642 | 94% (90% to 99%) | maker made a margin |
| 5 | M3@24h | B2 | cold | 7 | 358 | 93% (79% to 104%) | can't tell |
| 5 | M3@24h | B2 | heat | 1 | 408 | 93% (79% to 109%) | can't tell |
| 5 | M3@24h | B2 | heat | 3 | 542 | 75% (68% to 83%) | maker made a margin |
| 5 | M3@24h | B2 | heat | 7 | 453 | 95% (74% to 115%) | can't tell |
| 5 | M3@24h | B2 | rain | 1 | 1,267 | 84% (73% to 95%) | maker made a margin |
| 5 | M3@24h | B2 | rain | 3 | 1,045 | 83% (72% to 94%) | maker made a margin |
| 5 | M3@24h | B2 | rain | 7 | 740 | 82% (62% to 99%) | maker made a margin |
| 5 | M3@48h | B2 | cold | 1 | 518 | 68% (54% to 86%) | maker made a margin |
| 5 | M3@48h | B2 | cold | 3 | 656 | 101% (91% to 115%) | can't tell |
| 5 | M3@48h | B2 | cold | 7 | 339 | 104% (86% to 120%) | can't tell |
| 5 | M3@48h | B2 | heat | 1 | 402 | 92% (76% to 113%) | can't tell |
| 5 | M3@48h | B2 | heat | 3 | 558 | 67% (59% to 78%) | maker made a margin |
| 5 | M3@48h | B2 | heat | 7 | 408 | 90% (66% to 116%) | can't tell |
| 5 | M3@48h | B2 | rain | 1 | 1,284 | 85% (71% to 100%) | maker made a margin |
| 5 | M3@48h | B2 | rain | 3 | 1,055 | 79% (70% to 89%) | maker made a margin |
| 5 | M3@48h | B2 | rain | 7 | 717 | 77% (60% to 91%) | maker made a margin |
| 5 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 5 | M3e@0h | B4 | rain | 1 | 179 | 82% (69% to 94%) | maker made a margin |
| 5 | M3e@0h | B4 | rain | 3 | 37 | 82% (43% to 125%) | can't tell |
| 5 | M3e@0h | B4 | rain | 7 | 36 | 110% (62% to 147%) | can't tell |
| 5 | M3e@0h | BE | cold | 1 | 20,456 | 74% (71% to 77%) | maker made a margin |
| 5 | M3e@0h | BE | cold | 3 | 6,808 | 74% (70% to 78%) | maker made a margin |
| 5 | M3e@0h | BE | cold | 7 | 2,920 | 71% (67% to 75%) | maker made a margin |
| 5 | M3e@0h | BE | heat | 1 | 20,456 | 73% (69% to 77%) | maker made a margin |
| 5 | M3e@0h | BE | heat | 3 | 6,808 | 68% (64% to 71%) | maker made a margin |
| 5 | M3e@0h | BE | heat | 7 | 2,920 | 65% (60% to 70%) | maker made a margin |
| 5 | M3e@0h | BE | rain | 1 | 20,456 | 79% (75% to 83%) | maker made a margin |
| 5 | M3e@0h | BE | rain | 3 | 6,808 | 73% (69% to 78%) | maker made a margin |
| 5 | M3e@0h | BE | rain | 7 | 2,920 | 66% (59% to 73%) | maker made a margin |
| 5 | M3e@12h | B2 | cold | 1 | 36 | 96% (42% to 189%) | can't tell |
| 5 | M3e@12h | B2 | cold | 3 | 123 | 82% (49% to 114%) | can't tell |
| 5 | M3e@12h | B2 | cold | 7 | 65 | 90% (59% to 113%) | can't tell |
| 5 | M3e@12h | B2 | heat | 1 | 33 | 136% (66% to 266%) | can't tell |
| 5 | M3e@12h | B2 | heat | 3 | 83 | 44% (19% to 73%) | maker made a margin |
| 5 | M3e@12h | B2 | heat | 7 | 38 | 101% (39% to 159%) | can't tell |
| 5 | M3e@12h | B2 | rain | 1 | 959 | 85% (73% to 97%) | maker made a margin |
| 5 | M3e@12h | B2 | rain | 3 | 574 | 74% (64% to 85%) | maker made a margin |
| 5 | M3e@12h | B2 | rain | 7 | 409 | 70% (54% to 84%) | maker made a margin |
| 5 | M3e@24h | B2 | cold | 1 | 36 | 55% (15% to 105%) | can't tell |
| 5 | M3e@24h | B2 | cold | 3 | 118 | 112% (86% to 135%) | can't tell |
| 5 | M3e@24h | B2 | cold | 7 | 65 | 59% (28% to 90%) | maker made a margin |
| 5 | M3e@24h | B2 | heat | 1 | 27 | 73% (0% to 190%) | can't tell |
| 5 | M3e@24h | B2 | heat | 3 | 65 | 71% (31% to 117%) | can't tell |
| 5 | M3e@24h | B2 | heat | 7 | 77 | 106% (68% to 145%) | can't tell |
| 5 | M3e@24h | B2 | rain | 1 | 1,137 | 78% (65% to 92%) | maker made a margin |
| 5 | M3e@24h | B2 | rain | 3 | 796 | 80% (69% to 92%) | maker made a margin |
| 5 | M3e@24h | B2 | rain | 7 | 527 | 76% (59% to 91%) | maker made a margin |
| 5 | M3e@48h | B2 | cold | 1 | 40 | 62% (11% to 114%) | can't tell |
| 5 | M3e@48h | B2 | cold | 3 | 117 | 102% (82% to 127%) | can't tell |
| 5 | M3e@48h | B2 | cold | 7 | 59 | 66% (29% to 96%) | maker made a margin |
| 5 | M3e@48h | B2 | heat | 1 | 28 | 106% (42% to 192%) | can't tell |
| 5 | M3e@48h | B2 | heat | 3 | 64 | 58% (28% to 95%) | maker made a margin |
| 5 | M3e@48h | B2 | heat | 7 | 70 | 110% (72% to 143%) | can't tell |
| 5 | M3e@48h | B2 | rain | 1 | 1,117 | 84% (69% to 101%) | can't tell |
| 5 | M3e@48h | B2 | rain | 3 | 801 | 77% (67% to 86%) | maker made a margin |
| 5 | M3e@48h | B2 | rain | 7 | 519 | 67% (52% to 79%) | maker made a margin |
| 5 | M3s6 | B3 | cold | 1 | 529 | 72% (62% to 83%) | maker made a margin |
| 5 | M3s6 | B3 | cold | 3 | 641 | 92% (81% to 102%) | can't tell |
| 5 | M3s6 | B3 | cold | 7 | 323 | 114% (93% to 131%) | can't tell |
| 5 | M3s6 | B3 | heat | 1 | 426 | 92% (62% to 128%) | can't tell |
| 5 | M3s6 | B3 | heat | 3 | 527 | 83% (73% to 94%) | maker made a margin |
| 5 | M3s6 | B3 | heat | 7 | 504 | 93% (75% to 110%) | can't tell |
| 5 | M3s6 | B3 | rain | 1 | 1,273 | 84% (71% to 96%) | maker made a margin |
| 5 | M3s6 | B3 | rain | 3 | 1,011 | 84% (79% to 90%) | maker made a margin |
| 5 | M3s6 | B3 | rain | 7 | 725 | 84% (67% to 98%) | maker made a margin |
| 5 | M3s6 | B4 | cold | 1 | 772 | 92% (82% to 103%) | can't tell |
| 5 | M3s6 | B4 | cold | 3 | 757 | 98% (87% to 108%) | can't tell |
| 5 | M3s6 | B4 | cold | 7 | 435 | 107% (92% to 122%) | can't tell |
| 5 | M3s6 | B4 | heat | 1 | 880 | 97% (83% to 118%) | can't tell |
| 5 | M3s6 | B4 | heat | 3 | 652 | 88% (80% to 97%) | maker made a margin |
| 5 | M3s6 | B4 | heat | 7 | 579 | 92% (75% to 109%) | can't tell |
| 5 | M3s6 | B4 | rain | 1 | 2,272 | 91% (79% to 102%) | can't tell |
| 5 | M3s6 | B4 | rain | 3 | 832 | 86% (76% to 97%) | maker made a margin |
| 5 | M3s6 | B4 | rain | 7 | 623 | 99% (83% to 113%) | can't tell |
| 5 | M3s6 | BE | cold | 1 | 20,456 | 79% (76% to 82%) | maker made a margin |
| 5 | M3s6 | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 5 | M3s6 | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 5 | M3s6 | BE | heat | 1 | 20,456 | 78% (73% to 83%) | maker made a margin |
| 5 | M3s6 | BE | heat | 3 | 6,808 | 75% (71% to 78%) | maker made a margin |
| 5 | M3s6 | BE | heat | 7 | 2,920 | 77% (71% to 83%) | maker made a margin |
| 5 | M3s6 | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 5 | M3s6 | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 5 | M3s6 | BE | rain | 7 | 2,920 | 75% (68% to 83%) | maker made a margin |
| 7 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | B4 | cold | 1 | 7 | 65% (0% to 165%) | can't tell |
| 7 | M3@0h | B4 | cold | 3 | 67 | 62% (8% to 105%) | can't tell |
| 7 | M3@0h | B4 | cold | 7 | 45 | 113% (65% to 157%) | can't tell |
| 7 | M3@0h | B4 | heat | 1 | 70 | 99% (68% to 131%) | can't tell |
| 7 | M3@0h | B4 | heat | 3 | 212 | 90% (75% to 113%) | can't tell |
| 7 | M3@0h | B4 | heat | 7 | 72 | 62% (35% to 82%) | maker made a margin |
| 7 | M3@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B4 | rain | 3 | 47 | 192% (136% to 300%) | maker lost |
| 7 | M3@0h | B4 | rain | 7 | 513 | 116% (103% to 129%) | maker lost |
| 7 | M3@0h | BE | cold | 1 | 20,456 | 78% (76% to 82%) | maker made a margin |
| 7 | M3@0h | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 7 | M3@0h | BE | cold | 7 | 2,920 | 82% (77% to 86%) | maker made a margin |
| 7 | M3@0h | BE | heat | 1 | 20,456 | 78% (73% to 82%) | maker made a margin |
| 7 | M3@0h | BE | heat | 3 | 6,808 | 74% (71% to 78%) | maker made a margin |
| 7 | M3@0h | BE | heat | 7 | 2,920 | 74% (68% to 79%) | maker made a margin |
| 7 | M3@0h | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 7 | M3@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 7 | M3@0h | BE | rain | 7 | 2,920 | 75% (68% to 83%) | maker made a margin |
| 7 | M3@12h | B2 | cold | 1 | 472 | 74% (63% to 83%) | maker made a margin |
| 7 | M3@12h | B2 | cold | 3 | 642 | 93% (76% to 110%) | can't tell |
| 7 | M3@12h | B2 | cold | 7 | 477 | 99% (82% to 121%) | can't tell |
| 7 | M3@12h | B2 | heat | 1 | 313 | 73% (69% to 77%) | maker made a margin |
| 7 | M3@12h | B2 | heat | 3 | 510 | 88% (76% to 105%) | can't tell |
| 7 | M3@12h | B2 | heat | 7 | 568 | 90% (74% to 102%) | can't tell |
| 7 | M3@12h | B2 | rain | 1 | 1,231 | 94% (74% to 110%) | can't tell |
| 7 | M3@12h | B2 | rain | 3 | 984 | 92% (77% to 104%) | can't tell |
| 7 | M3@12h | B2 | rain | 7 | 537 | 96% (82% to 108%) | can't tell |
| 7 | M3@24h | B2 | cold | 1 | 528 | 93% (83% to 105%) | can't tell |
| 7 | M3@24h | B2 | cold | 3 | 639 | 97% (90% to 104%) | can't tell |
| 7 | M3@24h | B2 | cold | 7 | 424 | 89% (75% to 103%) | can't tell |
| 7 | M3@24h | B2 | heat | 1 | 433 | 76% (65% to 92%) | maker made a margin |
| 7 | M3@24h | B2 | heat | 3 | 485 | 90% (80% to 100%) | can't tell |
| 7 | M3@24h | B2 | heat | 7 | 604 | 87% (75% to 103%) | can't tell |
| 7 | M3@24h | B2 | rain | 1 | 1,255 | 90% (73% to 105%) | can't tell |
| 7 | M3@24h | B2 | rain | 3 | 1,005 | 97% (82% to 109%) | can't tell |
| 7 | M3@24h | B2 | rain | 7 | 569 | 96% (82% to 109%) | can't tell |
| 7 | M3@48h | B2 | cold | 1 | 482 | 89% (69% to 104%) | can't tell |
| 7 | M3@48h | B2 | cold | 3 | 650 | 91% (81% to 102%) | can't tell |
| 7 | M3@48h | B2 | cold | 7 | 485 | 94% (80% to 115%) | can't tell |
| 7 | M3@48h | B2 | heat | 1 | 407 | 86% (69% to 97%) | maker made a margin |
| 7 | M3@48h | B2 | heat | 3 | 472 | 103% (91% to 119%) | can't tell |
| 7 | M3@48h | B2 | heat | 7 | 685 | 89% (79% to 100%) | maker made a margin |
| 7 | M3@48h | B2 | rain | 1 | 1,249 | 91% (75% to 106%) | can't tell |
| 7 | M3@48h | B2 | rain | 3 | 913 | 89% (78% to 99%) | maker made a margin |
| 7 | M3@48h | B2 | rain | 7 | 541 | 87% (76% to 98%) | maker made a margin |
| 7 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | heat | 7 | 1 | 283% (283% to 283%) | maker lost |
| 7 | M3e@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | rain | 3 | 24 | 194% (123% to 318%) | maker lost |
| 7 | M3e@0h | B4 | rain | 7 | 268 | 123% (113% to 138%) | maker lost |
| 7 | M3e@0h | BE | cold | 1 | 20,456 | 73% (71% to 76%) | maker made a margin |
| 7 | M3e@0h | BE | cold | 3 | 6,808 | 73% (69% to 77%) | maker made a margin |
| 7 | M3e@0h | BE | cold | 7 | 2,920 | 69% (65% to 72%) | maker made a margin |
| 7 | M3e@0h | BE | heat | 1 | 20,456 | 73% (68% to 77%) | maker made a margin |
| 7 | M3e@0h | BE | heat | 3 | 6,808 | 67% (63% to 70%) | maker made a margin |
| 7 | M3e@0h | BE | heat | 7 | 2,920 | 62% (58% to 67%) | maker made a margin |
| 7 | M3e@0h | BE | rain | 1 | 20,456 | 81% (77% to 85%) | maker made a margin |
| 7 | M3e@0h | BE | rain | 3 | 6,808 | 76% (71% to 81%) | maker made a margin |
| 7 | M3e@0h | BE | rain | 7 | 2,920 | 70% (63% to 78%) | maker made a margin |
| 7 | M3e@12h | B2 | cold | 1 | 44 | 89% (36% to 172%) | can't tell |
| 7 | M3e@12h | B2 | cold | 3 | 109 | 90% (68% to 115%) | can't tell |
| 7 | M3e@12h | B2 | cold | 7 | 90 | 62% (44% to 83%) | maker made a margin |
| 7 | M3e@12h | B2 | heat | 1 | 26 | 58% (13% to 118%) | can't tell |
| 7 | M3e@12h | B2 | heat | 3 | 49 | 57% (25% to 100%) | maker made a margin |
| 7 | M3e@12h | B2 | heat | 7 | 44 | 94% (68% to 116%) | can't tell |
| 7 | M3e@12h | B2 | rain | 1 | 1,094 | 92% (74% to 109%) | can't tell |
| 7 | M3e@12h | B2 | rain | 3 | 737 | 90% (69% to 107%) | can't tell |
| 7 | M3e@12h | B2 | rain | 7 | 420 | 97% (87% to 107%) | can't tell |
| 7 | M3e@24h | B2 | cold | 1 | 46 | 44% (10% to 81%) | maker made a margin |
| 7 | M3e@24h | B2 | cold | 3 | 90 | 49% (32% to 72%) | maker made a margin |
| 7 | M3e@24h | B2 | cold | 7 | 90 | 83% (58% to 114%) | can't tell |
| 7 | M3e@24h | B2 | heat | 1 | 43 | 47% (0% to 88%) | maker made a margin |
| 7 | M3e@24h | B2 | heat | 3 | 97 | 81% (58% to 101%) | can't tell |
| 7 | M3e@24h | B2 | heat | 7 | 157 | 70% (49% to 94%) | maker made a margin |
| 7 | M3e@24h | B2 | rain | 1 | 1,113 | 90% (72% to 107%) | can't tell |
| 7 | M3e@24h | B2 | rain | 3 | 748 | 86% (72% to 101%) | can't tell |
| 7 | M3e@24h | B2 | rain | 7 | 417 | 90% (80% to 102%) | can't tell |
| 7 | M3e@48h | B2 | cold | 1 | 67 | 75% (39% to 110%) | can't tell |
| 7 | M3e@48h | B2 | cold | 3 | 112 | 53% (17% to 85%) | maker made a margin |
| 7 | M3e@48h | B2 | cold | 7 | 109 | 80% (69% to 90%) | maker made a margin |
| 7 | M3e@48h | B2 | heat | 1 | 41 | 111% (34% to 177%) | can't tell |
| 7 | M3e@48h | B2 | heat | 3 | 66 | 62% (43% to 91%) | maker made a margin |
| 7 | M3e@48h | B2 | heat | 7 | 162 | 92% (68% to 116%) | can't tell |
| 7 | M3e@48h | B2 | rain | 1 | 1,104 | 89% (73% to 104%) | can't tell |
| 7 | M3e@48h | B2 | rain | 3 | 696 | 85% (74% to 95%) | maker made a margin |
| 7 | M3e@48h | B2 | rain | 7 | 411 | 87% (79% to 96%) | maker made a margin |
| 7 | M3s6 | B3 | cold | 1 | 517 | 73% (61% to 82%) | maker made a margin |
| 7 | M3s6 | B3 | cold | 3 | 595 | 91% (75% to 108%) | can't tell |
| 7 | M3s6 | B3 | cold | 7 | 408 | 90% (68% to 113%) | can't tell |
| 7 | M3s6 | B3 | heat | 1 | 366 | 81% (69% to 96%) | maker made a margin |
| 7 | M3s6 | B3 | heat | 3 | 533 | 91% (79% to 107%) | can't tell |
| 7 | M3s6 | B3 | heat | 7 | 593 | 89% (75% to 101%) | can't tell |
| 7 | M3s6 | B3 | rain | 1 | 1,230 | 94% (74% to 110%) | can't tell |
| 7 | M3s6 | B3 | rain | 3 | 982 | 92% (78% to 105%) | can't tell |
| 7 | M3s6 | B3 | rain | 7 | 525 | 95% (82% to 109%) | can't tell |
| 7 | M3s6 | B4 | cold | 1 | 751 | 83% (73% to 98%) | maker made a margin |
| 7 | M3s6 | B4 | cold | 3 | 672 | 101% (86% to 117%) | can't tell |
| 7 | M3s6 | B4 | cold | 7 | 340 | 99% (79% to 122%) | can't tell |
| 7 | M3s6 | B4 | heat | 1 | 834 | 98% (85% to 111%) | can't tell |
| 7 | M3s6 | B4 | heat | 3 | 732 | 91% (83% to 100%) | maker made a margin |
| 7 | M3s6 | B4 | heat | 7 | 458 | 91% (79% to 100%) | can't tell |
| 7 | M3s6 | B4 | rain | 1 | 1,123 | 97% (78% to 114%) | can't tell |
| 7 | M3s6 | B4 | rain | 3 | 1,190 | 102% (88% to 112%) | can't tell |
| 7 | M3s6 | B4 | rain | 7 | 719 | 104% (91% to 119%) | can't tell |
| 7 | M3s6 | BE | cold | 1 | 20,456 | 78% (76% to 82%) | maker made a margin |
| 7 | M3s6 | BE | cold | 3 | 6,808 | 82% (78% to 87%) | maker made a margin |
| 7 | M3s6 | BE | cold | 7 | 2,920 | 80% (76% to 85%) | maker made a margin |
| 7 | M3s6 | BE | heat | 1 | 20,456 | 78% (73% to 82%) | maker made a margin |
| 7 | M3s6 | BE | heat | 3 | 6,808 | 74% (71% to 78%) | maker made a margin |
| 7 | M3s6 | BE | heat | 7 | 2,920 | 73% (68% to 79%) | maker made a margin |
| 7 | M3s6 | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 7 | M3s6 | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 7 | M3s6 | BE | rain | 7 | 2,920 | 74% (67% to 82%) | maker made a margin |
| 10 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B4 | cold | 3 | 369 | 89% (78% to 100%) | can't tell |
| 10 | M3@0h | B4 | cold | 7 | 410 | 99% (88% to 110%) | can't tell |
| 10 | M3@0h | B4 | heat | 1 | 499 | 66% (48% to 92%) | maker made a margin |
| 10 | M3@0h | B4 | heat | 3 | 1,114 | 81% (69% to 96%) | maker made a margin |
| 10 | M3@0h | B4 | heat | 7 | 703 | 78% (63% to 96%) | maker made a margin |
| 10 | M3@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B4 | rain | 3 | 1 | 469% (469% to 469%) | maker lost |
| 10 | M3@0h | B4 | rain | 7 | 203 | 114% (97% to 134%) | can't tell |
| 10 | M3@0h | BE | cold | 1 | 20,456 | 78% (75% to 81%) | maker made a margin |
| 10 | M3@0h | BE | cold | 3 | 6,808 | 81% (77% to 86%) | maker made a margin |
| 10 | M3@0h | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 10 | M3@0h | BE | heat | 1 | 20,456 | 78% (73% to 82%) | maker made a margin |
| 10 | M3@0h | BE | heat | 3 | 6,808 | 74% (71% to 78%) | maker made a margin |
| 10 | M3@0h | BE | heat | 7 | 2,920 | 79% (72% to 85%) | maker made a margin |
| 10 | M3@0h | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 10 | M3@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 10 | M3@0h | BE | rain | 7 | 2,920 | 75% (67% to 83%) | maker made a margin |
| 10 | M3@12h | B2 | cold | 1 | 436 | 100% (80% to 123%) | can't tell |
| 10 | M3@12h | B2 | cold | 3 | 1,183 | 91% (81% to 102%) | can't tell |
| 10 | M3@12h | B2 | cold | 7 | 900 | 107% (95% to 122%) | can't tell |
| 10 | M3@12h | B2 | heat | 1 | 336 | 91% (78% to 110%) | can't tell |
| 10 | M3@12h | B2 | heat | 3 | 931 | 79% (64% to 93%) | maker made a margin |
| 10 | M3@12h | B2 | heat | 7 | 705 | 103% (89% to 117%) | can't tell |
| 10 | M3@12h | B2 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3@12h | B2 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3@12h | B2 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3@24h | B2 | cold | 1 | 468 | 101% (81% to 124%) | can't tell |
| 10 | M3@24h | B2 | cold | 3 | 1,161 | 99% (87% to 112%) | can't tell |
| 10 | M3@24h | B2 | cold | 7 | 832 | 114% (104% to 125%) | maker lost |
| 10 | M3@24h | B2 | heat | 1 | 1,744 | 93% (81% to 110%) | can't tell |
| 10 | M3@24h | B2 | heat | 3 | 2,239 | 87% (80% to 96%) | maker made a margin |
| 10 | M3@24h | B2 | heat | 7 | 998 | 106% (90% to 122%) | can't tell |
| 10 | M3@24h | B2 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3@24h | B2 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3@24h | B2 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3@48h | B2 | cold | 1 | 1,088 | 95% (87% to 103%) | can't tell |
| 10 | M3@48h | B2 | cold | 3 | 1,029 | 90% (81% to 102%) | can't tell |
| 10 | M3@48h | B2 | cold | 7 | 441 | 95% (78% to 116%) | can't tell |
| 10 | M3@48h | B2 | heat | 1 | 1,744 | 93% (81% to 110%) | can't tell |
| 10 | M3@48h | B2 | heat | 3 | 2,239 | 87% (80% to 96%) | maker made a margin |
| 10 | M3@48h | B2 | heat | 7 | 998 | 106% (90% to 122%) | can't tell |
| 10 | M3@48h | B2 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3@48h | B2 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3@48h | B2 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | cold | 7 | 46 | 92% (59% to 156%) | can't tell |
| 10 | M3e@0h | B4 | heat | 1 | 63 | 71% (42% to 160%) | can't tell |
| 10 | M3e@0h | B4 | heat | 3 | 235 | 67% (54% to 76%) | maker made a margin |
| 10 | M3e@0h | B4 | heat | 7 | 87 | 66% (55% to 75%) | maker made a margin |
| 10 | M3e@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | rain | 3 | 1 | 469% (469% to 469%) | maker lost |
| 10 | M3e@0h | B4 | rain | 7 | 203 | 114% (97% to 134%) | can't tell |
| 10 | M3e@0h | BE | cold | 1 | 20,456 | 73% (71% to 76%) | maker made a margin |
| 10 | M3e@0h | BE | cold | 3 | 6,808 | 72% (69% to 76%) | maker made a margin |
| 10 | M3e@0h | BE | cold | 7 | 2,920 | 70% (66% to 74%) | maker made a margin |
| 10 | M3e@0h | BE | heat | 1 | 20,456 | 73% (69% to 77%) | maker made a margin |
| 10 | M3e@0h | BE | heat | 3 | 6,808 | 66% (63% to 70%) | maker made a margin |
| 10 | M3e@0h | BE | heat | 7 | 2,920 | 65% (60% to 70%) | maker made a margin |
| 10 | M3e@0h | BE | rain | 1 | 20,456 | 83% (79% to 87%) | maker made a margin |
| 10 | M3e@0h | BE | rain | 3 | 6,808 | 80% (75% to 85%) | maker made a margin |
| 10 | M3e@0h | BE | rain | 7 | 2,920 | 75% (67% to 83%) | maker made a margin |
| 10 | M3e@12h | B2 | cold | 1 | 50 | 153% (78% to 195%) | can't tell |
| 10 | M3e@12h | B2 | cold | 3 | 276 | 102% (79% to 128%) | can't tell |
| 10 | M3e@12h | B2 | cold | 7 | 300 | 100% (82% to 120%) | can't tell |
| 10 | M3e@12h | B2 | heat | 1 | 103 | 85% (44% to 119%) | can't tell |
| 10 | M3e@12h | B2 | heat | 3 | 422 | 84% (63% to 108%) | can't tell |
| 10 | M3e@12h | B2 | heat | 7 | 385 | 97% (85% to 111%) | can't tell |
| 10 | M3e@12h | B2 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3e@12h | B2 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3e@12h | B2 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3e@24h | B2 | cold | 1 | 131 | 84% (45% to 118%) | can't tell |
| 10 | M3e@24h | B2 | cold | 3 | 485 | 92% (75% to 112%) | can't tell |
| 10 | M3e@24h | B2 | cold | 7 | 431 | 113% (100% to 130%) | can't tell |
| 10 | M3e@24h | B2 | heat | 1 | 1,744 | 93% (81% to 110%) | can't tell |
| 10 | M3e@24h | B2 | heat | 3 | 2,239 | 87% (80% to 96%) | maker made a margin |
| 10 | M3e@24h | B2 | heat | 7 | 998 | 106% (90% to 122%) | can't tell |
| 10 | M3e@24h | B2 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3e@24h | B2 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3e@24h | B2 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3e@48h | B2 | cold | 1 | 1,088 | 95% (87% to 103%) | can't tell |
| 10 | M3e@48h | B2 | cold | 3 | 1,029 | 90% (81% to 102%) | can't tell |
| 10 | M3e@48h | B2 | cold | 7 | 441 | 95% (78% to 116%) | can't tell |
| 10 | M3e@48h | B2 | heat | 1 | 1,744 | 93% (81% to 110%) | can't tell |
| 10 | M3e@48h | B2 | heat | 3 | 2,239 | 87% (80% to 96%) | maker made a margin |
| 10 | M3e@48h | B2 | heat | 7 | 998 | 106% (90% to 122%) | can't tell |
| 10 | M3e@48h | B2 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3e@48h | B2 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3e@48h | B2 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3s6 | B3 | cold | 1 | 476 | 97% (79% to 119%) | can't tell |
| 10 | M3s6 | B3 | cold | 3 | 1,115 | 94% (84% to 105%) | can't tell |
| 10 | M3s6 | B3 | cold | 7 | 824 | 107% (94% to 122%) | can't tell |
| 10 | M3s6 | B3 | heat | 1 | 383 | 98% (83% to 115%) | can't tell |
| 10 | M3s6 | B3 | heat | 3 | 964 | 79% (65% to 92%) | maker made a margin |
| 10 | M3s6 | B3 | heat | 7 | 724 | 106% (88% to 124%) | can't tell |
| 10 | M3s6 | B3 | rain | 1 | 1,805 | 92% (84% to 103%) | can't tell |
| 10 | M3s6 | B3 | rain | 3 | 1,701 | 118% (106% to 135%) | maker lost |
| 10 | M3s6 | B3 | rain | 7 | 1,824 | 112% (96% to 129%) | can't tell |
| 10 | M3s6 | B4 | cold | 1 | 845 | 103% (84% to 126%) | can't tell |
| 10 | M3s6 | B4 | cold | 3 | 1,363 | 95% (86% to 106%) | can't tell |
| 10 | M3s6 | B4 | cold | 7 | 868 | 116% (102% to 128%) | maker lost |
| 10 | M3s6 | B4 | heat | 1 | 1,890 | 81% (66% to 98%) | maker made a margin |
| 10 | M3s6 | B4 | heat | 3 | 1,559 | 81% (70% to 92%) | maker made a margin |
| 10 | M3s6 | B4 | heat | 7 | 907 | 97% (86% to 108%) | can't tell |
| 10 | M3s6 | B4 | rain | 1 | 2,081 | 103% (95% to 114%) | can't tell |
| 10 | M3s6 | B4 | rain | 3 | 2,259 | 125% (113% to 139%) | maker lost |
| 10 | M3s6 | B4 | rain | 7 | 1,553 | 118% (101% to 139%) | maker lost |
| 10 | M3s6 | BE | cold | 1 | 20,456 | 78% (75% to 81%) | maker made a margin |
| 10 | M3s6 | BE | cold | 3 | 6,808 | 83% (79% to 88%) | maker made a margin |
| 10 | M3s6 | BE | cold | 7 | 2,920 | 88% (83% to 93%) | maker made a margin |
| 10 | M3s6 | BE | heat | 1 | 20,456 | 78% (73% to 82%) | maker made a margin |
| 10 | M3s6 | BE | heat | 3 | 6,808 | 74% (70% to 78%) | maker made a margin |
| 10 | M3s6 | BE | heat | 7 | 2,920 | 78% (72% to 84%) | maker made a margin |
| 10 | M3s6 | BE | rain | 1 | 20,456 | 88% (84% to 91%) | maker made a margin |
| 10 | M3s6 | BE | rain | 3 | 6,808 | 89% (84% to 95%) | maker made a margin |
| 10 | M3s6 | BE | rain | 7 | 2,920 | 90% (82% to 99%) | maker made a margin |
| 14 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3@0h | B4 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3@0h | BE | cold | 1 | 20,456 | 83% (81% to 87%) | maker made a margin |
| 14 | M3@0h | BE | cold | 3 | 6,808 | 86% (82% to 91%) | maker made a margin |
| 14 | M3@0h | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 14 | M3@0h | BE | heat | 1 | 20,456 | 84% (80% to 88%) | maker made a margin |
| 14 | M3@0h | BE | heat | 3 | 6,808 | 84% (81% to 87%) | maker made a margin |
| 14 | M3@0h | BE | heat | 7 | 2,920 | 88% (81% to 95%) | maker made a margin |
| 14 | M3@0h | BE | rain | 1 | 20,456 | 87% (84% to 91%) | maker made a margin |
| 14 | M3@0h | BE | rain | 3 | 6,808 | 89% (84% to 94%) | maker made a margin |
| 14 | M3@0h | BE | rain | 7 | 2,920 | 90% (81% to 99%) | maker made a margin |
| 14 | M3@12h | B2 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3@12h | B2 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3@24h | B2 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3@48h | B2 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3e@0h | B4 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3e@0h | BE | cold | 1 | 20,456 | 83% (81% to 87%) | maker made a margin |
| 14 | M3e@0h | BE | cold | 3 | 6,808 | 86% (82% to 91%) | maker made a margin |
| 14 | M3e@0h | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 14 | M3e@0h | BE | heat | 1 | 20,456 | 84% (80% to 88%) | maker made a margin |
| 14 | M3e@0h | BE | heat | 3 | 6,808 | 84% (81% to 87%) | maker made a margin |
| 14 | M3e@0h | BE | heat | 7 | 2,920 | 88% (81% to 95%) | maker made a margin |
| 14 | M3e@0h | BE | rain | 1 | 20,456 | 87% (84% to 91%) | maker made a margin |
| 14 | M3e@0h | BE | rain | 3 | 6,808 | 89% (84% to 94%) | maker made a margin |
| 14 | M3e@0h | BE | rain | 7 | 2,920 | 90% (81% to 99%) | maker made a margin |
| 14 | M3e@12h | B2 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3e@12h | B2 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3e@24h | B2 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3e@48h | B2 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3s6 | B3 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | cold | 1 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | cold | 3 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | cold | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | heat | 1 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | heat | 3 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | heat | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | rain | 1 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | rain | 3 | 0 | does not fire | does not fire |
| 14 | M3s6 | B4 | rain | 7 | 0 | does not fire | does not fire |
| 14 | M3s6 | BE | cold | 1 | 20,456 | 83% (81% to 87%) | maker made a margin |
| 14 | M3s6 | BE | cold | 3 | 6,808 | 86% (82% to 91%) | maker made a margin |
| 14 | M3s6 | BE | cold | 7 | 2,920 | 83% (78% to 87%) | maker made a margin |
| 14 | M3s6 | BE | heat | 1 | 20,456 | 84% (80% to 88%) | maker made a margin |
| 14 | M3s6 | BE | heat | 3 | 6,808 | 84% (81% to 87%) | maker made a margin |
| 14 | M3s6 | BE | heat | 7 | 2,920 | 88% (81% to 95%) | maker made a margin |
| 14 | M3s6 | BE | rain | 1 | 20,456 | 87% (84% to 91%) | maker made a margin |
| 14 | M3s6 | BE | rain | 3 | 6,808 | 89% (84% to 94%) | maker made a margin |
| 14 | M3s6 | BE | rain | 7 | 2,920 | 90% (81% to 99%) | maker made a margin |


## What the margin costs takers: mean YES ask per $1 of payout on the same contracts (15% line, simulated)

| lead | maker | contracts | mean ask per $1 | asks at the 0.99 cap | paid back per $1 if every contract were bought |
|---|---|---|---|---|---|
| all | M0 | 633,864 | 0.179 | 0 | 86% |
| all | M2@0h | 633,864 | 0.190 | 0 | 82% |
| all | M3@0h | 633,864 | 0.193 | 0 | 80% |
| all | M3e@0h | 633,864 | 0.206 | 0 | 75% |
| 1 | M0 | 90,552 | 0.178 | 0 | 87% |
| 1 | M2@0h | 90,552 | 0.194 | 0 | 80% |
| 1 | M3@0h | 90,552 | 0.194 | 0 | 80% |
| 1 | M3e@0h | 90,552 | 0.209 | 0 | 74% |
| 2 | M0 | 90,552 | 0.178 | 0 | 87% |
| 2 | M2@0h | 90,552 | 0.194 | 0 | 80% |
| 2 | M3@0h | 90,552 | 0.194 | 0 | 80% |
| 2 | M3e@0h | 90,552 | 0.209 | 0 | 74% |
| 3 | M0 | 90,552 | 0.179 | 0 | 87% |
| 3 | M2@0h | 90,552 | 0.195 | 0 | 80% |
| 3 | M3@0h | 90,552 | 0.194 | 0 | 80% |
| 3 | M3e@0h | 90,552 | 0.210 | 0 | 74% |
| 5 | M0 | 90,552 | 0.179 | 0 | 87% |
| 5 | M2@0h | 90,552 | 0.195 | 0 | 79% |
| 5 | M3@0h | 90,552 | 0.195 | 0 | 80% |
| 5 | M3e@0h | 90,552 | 0.211 | 0 | 74% |
| 7 | M0 | 90,552 | 0.180 | 0 | 86% |
| 7 | M2@0h | 90,552 | 0.190 | 0 | 82% |
| 7 | M3@0h | 90,552 | 0.196 | 0 | 79% |
| 7 | M3e@0h | 90,552 | 0.210 | 0 | 74% |
| 10 | M0 | 90,552 | 0.181 | 0 | 86% |
| 10 | M2@0h | 90,552 | 0.181 | 0 | 86% |
| 10 | M3@0h | 90,552 | 0.196 | 0 | 79% |
| 10 | M3e@0h | 90,552 | 0.208 | 0 | 75% |
| 14 | M0 | 90,552 | 0.182 | 0 | 85% |
| 14 | M2@0h | 90,552 | 0.182 | 0 | 85% |
| 14 | M3@0h | 90,552 | 0.182 | 0 | 85% |
| 14 | M3e@0h | 90,552 | 0.182 | 0 | 85% |


## Check outputs

- `[noedge] a14_check.py pre rc 0 | a13_check pre: ACCOUNTING-OK on 3 stations |   a13_check pre: CLOCK-OK forecast rows checked 5921640 |   a13_check pre: DELETE-THE-FUTURE-OK rows compared 2196 cases 18 |   a13_check pre: KEYS-OK stations 8 |   a13_check pre: PARITY-OK rows 2160 |   a13_check pre: A13-CHECK-PRE-OK | KEYS-OK A14 feature tables 8 stations; nb equals part 2 NBE_b on 904176 rows; xb run equals MEX m0 run on 904176 rows | CLOCK-OK A14 run columns checked 11752344 (NBE maker run + 2 h + staleness, 6-hour sensitivity, B4 runs at or before the sale, MEX piece run + 6 h + staleness) | DELETE-THE-FUTURE-OK A14 feature rows compared 549 sale days 18 station-years [('FKG', 2020), ('FKG', 2021), ('FKG', 2018)] | A14-CHECK-PRE-OK`
- `[noedge] a14_check.py post rc 0 | FIT-AUDIT-OK F4 heat 7 [2015, 2016] models 63 | PARITY-OK M3 fresh equals part 2's B3 chance on 1901592 scored rows (largest gap under 2e-6) | DELETE-THE-FUTURE-CHANCE-OK scored rows compared 1647 (each: M3 at 6 runs, the 6-hour row, MEX piece at 4 staleness, M3e both sides at 4 staleness, B4) | ACCOUNTING-OK station x maker cases 6 | CONTROL-OK cells with 2,000+ fires: 28 of 28 largest absolute mean, points: 0.72 | A14-CHECK-POST-OK`
- `PEAK-RSS-MB 1032 limit 1400 rc 1`

Shuffled control (B4's chance shuffled; mean picked-off points per cell):

| cell | taken (last shuffle) | mean points |
|---|---|---|
| as written M3@0h B4 lead 1 | 14302 | +0.01 |
| as written M3@0h B4 lead 2 | 14071 | -0.07 |
| as written M3@0h B4 lead 3 | 14048 | -0.43 |
| as written M3@0h B4 lead 5 | 13284 | -0.42 |
| as written M3@0h B4 lead 7 | 12426 | -0.46 |
| as written M3@0h B4 lead 10 | 13563 | -0.11 |
| as written M3@0h B4 lead 14 | 3624 | -0.01 |
| as written M3e@0h B4 lead 1 | 8126 | +0.00 |
| as written M3e@0h B4 lead 2 | 7819 | -0.07 |
| as written M3e@0h B4 lead 3 | 7811 | -0.29 |
| as written M3e@0h B4 lead 5 | 6948 | -0.09 |
| as written M3e@0h B4 lead 7 | 6782 | -0.71 |
| as written M3e@0h B4 lead 10 | 8657 | -0.72 |
| as written M3e@0h B4 lead 14 | 3680 | +0.06 |
| A14b rows M3@0h B4 lead 1 | 14302 | +0.01 |
| A14b rows M3@0h B4 lead 2 | 14071 | -0.07 |
| A14b rows M3@0h B4 lead 3 | 14048 | -0.43 |
| A14b rows M3@0h B4 lead 5 | 13284 | -0.42 |
| A14b rows M3@0h B4 lead 7 | 12426 | -0.46 |
| A14b rows M3@0h B4 lead 10 | 13563 | -0.11 |
| A14b rows M3@0h B4 lead 14 | 3624 | -0.01 |
| A14b rows M3e@0h B4 lead 1 | 8126 | +0.00 |
| A14b rows M3e@0h B4 lead 2 | 7819 | -0.07 |
| A14b rows M3e@0h B4 lead 3 | 7811 | -0.29 |
| A14b rows M3e@0h B4 lead 5 | 6948 | -0.09 |
| A14b rows M3e@0h B4 lead 7 | 6782 | -0.71 |
| A14b rows M3e@0h B4 lead 10 | 8657 | -0.72 |
| A14b rows M3e@0h B4 lead 14 | 3680 | +0.06 |

