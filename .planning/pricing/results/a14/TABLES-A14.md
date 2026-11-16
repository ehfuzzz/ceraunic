# A14 tables (all numbers simulated)

Rows: part 2's NBE chance rows, labels [2023, 2024, 2025, 2026]. A14b rows only (sold before the NBE archive ends): True. Pooled rows (15% line): 739,348; left out as sold after the NBE archive end: 107,575.

## Pass marks, M3@0h (simulated)

| lead | K1 | K1 cells failed (100+ taken, lower bound > 100%) | barely fires (1-99 taken) | K1 pooled reading: buyers failing | K2 (BE loss ratio >= 85%) | K3 (BE upper < 100%) | works for all three | K4 quote life, every cell | K4 pooled |
|---|---|---|---|---|---|---|---|---|---|
| 1 | FAILS | heat 1d B4; heat 3d B4; heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4; rain 1d B4; rain 3d B4; rain 7d B4 | - | B4 | FAILS (83%) | holds (upper 87%) | no: K1, K2 | 0 h | 0 h |
| 2 | FAILS | heat 1d B4; heat 3d B4; heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4; rain 1d B4; rain 3d B4; rain 7d B4 | - | B4 | FAILS (82%) | holds (upper 86%) | no: K1, K2 | 0 h | 0 h |
| 3 | FAILS | heat 1d B4; heat 3d B4; heat 7d B4; cold 1d B4; cold 3d B4; cold 7d B4; rain 1d B4; rain 3d B4; rain 7d B4 | - | B4 | FAILS (81%) | holds (upper 84%) | no: K1, K2 | 0 h | 0 h |
| 5 | FAILS | heat 1d B4; cold 1d B4; cold 3d B4; rain 1d B4; rain 3d B4 | - | B4 | FAILS (81%) | holds (upper 85%) | no: K1, K2 | 0 h | 0 h |
| 7 | FAILS | heat 1d B4; cold 1d B4 | - | B4 | FAILS (83%) | holds (upper 87%) | no: K1, K2 | 0 h | 0 h |
| 10 | FAILS | heat 1d B4; heat 3d B4 | - | B4 | holds (89%) | holds (upper 94%) | no: K1 | 0 h | 0 h |
| 14 | holds | - | - | none | FAILS (84%) | holds (upper 90%) | no: K2 | 48 h | 48 h |


## Pass marks, M3e@0h (simulated)

| lead | K1 | K1 cells failed (100+ taken, lower bound > 100%) | barely fires (1-99 taken) | K1 pooled reading: buyers failing | K2 (BE loss ratio >= 85%) | K3 (BE upper < 100%) | works for all three | K4 quote life, every cell | K4 pooled |
|---|---|---|---|---|---|---|---|---|---|
| 1 | FAILS | rain 1d B4; rain 3d B4 | heat 1d B4; heat 3d B4; rain 7d B4 | B4 | FAILS (60%) | holds (upper 64%) | no: K1, K2 | 0 h | 0 h |
| 2 | FAILS | rain 1d B4; rain 3d B4 | rain 7d B4 | B4 | FAILS (59%) | holds (upper 62%) | no: K1, K2 | 0 h | 0 h |
| 3 | FAILS | rain 1d B4; rain 3d B4 | heat 3d B4; rain 7d B4 | B4 | FAILS (58%) | holds (upper 61%) | no: K1, K2 | 0 h | 0 h |
| 5 | FAILS | rain 1d B4 | rain 3d B4; rain 7d B4 | B4 | FAILS (56%) | holds (upper 59%) | no: K1, K2 | 0 h | 0 h |
| 7 | holds | - | - | none | FAILS (55%) | holds (upper 58%) | no: K2 | 0 h | 0 h |
| 10 | holds | - | heat 1d B3; heat 1d B4; heat 7d B3; heat 7d B4; cold 1d B3; cold 1d B4; cold 7d B3; cold 7d B4 | none | FAILS (62%) | holds (upper 66%) | no: K2 | 0 h | 0 h |
| 14 | holds | - | - | none | FAILS (84%) | holds (upper 90%) | no: K2 | 48 h | 48 h |


## Pass marks, M3s6 (sensitivity: A13 6-hour rule, never a verdict) (simulated)

| lead | K1 | K1 cells failed (100+ taken, lower bound > 100%) | barely fires (1-99 taken) | K1 pooled reading: buyers failing | K2 (BE loss ratio >= 85%) | K3 (BE upper < 100%) | works for all three |
|---|---|---|---|---|---|---|---|
| 1 | FAILS | heat 1d B3; heat 1d B4; heat 3d B3; heat 3d B4; heat 7d B3; heat 7d B4; cold 1d B3; cold 1d B4; cold 3d B3; cold 3d B4; cold 7d B3; cold 7d B4; rain 1d B3; rain 1d B4; rain 3d B3; rain 3d B4; rain 7d B3; rain 7d B4 | - | B3, B4 | FAILS (83%) | holds (upper 87%) | no: K1, K2 |
| 2 | FAILS | heat 1d B3; heat 1d B4; heat 3d B3; heat 3d B4; heat 7d B3; heat 7d B4; cold 1d B3; cold 1d B4; cold 3d B3; cold 3d B4; cold 7d B3; cold 7d B4; rain 1d B3; rain 1d B4; rain 3d B3; rain 3d B4; rain 7d B3; rain 7d B4 | - | B3, B4 | FAILS (82%) | holds (upper 86%) | no: K1, K2 |
| 3 | FAILS | heat 1d B3; heat 1d B4; heat 3d B3; heat 3d B4; heat 7d B3; heat 7d B4; cold 1d B3; cold 1d B4; cold 3d B3; cold 3d B4; cold 7d B3; cold 7d B4; rain 1d B3; rain 1d B4; rain 3d B3; rain 3d B4; rain 7d B3; rain 7d B4 | - | B3, B4 | FAILS (81%) | holds (upper 85%) | no: K1, K2 |
| 5 | FAILS | heat 1d B3; heat 1d B4; heat 3d B3; heat 3d B4; heat 7d B3; heat 7d B4; cold 1d B3; cold 1d B4; cold 3d B3; cold 3d B4; cold 7d B3; cold 7d B4; rain 1d B3; rain 1d B4; rain 3d B3; rain 3d B4; rain 7d B3 | - | B3, B4 | FAILS (83%) | holds (upper 87%) | no: K1, K2 |
| 7 | FAILS | heat 1d B3; heat 1d B4; heat 3d B3; heat 3d B4; cold 1d B3; cold 1d B4; cold 3d B3; cold 3d B4; rain 1d B3; rain 1d B4; rain 3d B3; rain 3d B4; rain 7d B3; rain 7d B4 | - | B3, B4 | FAILS (84%) | holds (upper 89%) | no: K1, K2 |
| 10 | FAILS | heat 1d B3; heat 1d B4; heat 3d B4; cold 1d B3; cold 1d B4; cold 3d B3; cold 3d B4; rain 1d B3; rain 1d B4 | - | B3, B4 | holds (87%) | holds (upper 92%) | no: K1 |
| 14 | holds | - | - | none | FAILS (84%) | holds (upper 90%) | no: K2 |


## Money results, all stations, hazards and windows pooled, 15% line, YES side (simulated)

| lead | maker | buyer | offered | taken | share | loss ratio (95% year-block interval) | word | picked-off points | second interval (stations and years) | offered at the 0.99 cap (left out) | taken at the cap (left out) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | M3@0h | B0 | 104,004 | 68,607 | 66% | 30% (29% to 32%) | maker made a margin | +0.0 | 26% to 35% | 815 | 0 |
| 1 | M3@0h | B3 | 104,004 | 0 | 0% | does not fire | does not fire |  |  | 815 | 14 |
| 1 | M3@0h | B4 | 104,004 | 11,461 | 11% | 129% (127% to 133%) | maker lost | +4.8 | 123% to 135% | 815 | 23 |
| 1 | M3@0h | BE | 104,004 | 104,004 | 100% | 83% (79% to 87%) | maker made a margin |  | 79% to 88% | 815 | 815 |
| 1 | M3@12h | B2 | 104,026 | 8,769 | 8% | 140% (138% to 142%) | maker lost | +9.9 | 133% to 146% | 793 | 12 |
| 1 | M3@24h | B2 | 104,009 | 10,898 | 10% | 150% (147% to 153%) | maker lost | +12.9 | 142% to 157% | 810 | 12 |
| 1 | M3@48h | B2 | 103,981 | 13,082 | 13% | 160% (156% to 163%) | maker lost | +16.3 | 152% to 169% | 838 | 11 |
| 1 | M3e@0h | B0 | 103,010 | 56,729 | 55% | 18% (17% to 20%) | maker made a margin | -0.0 | 15% to 23% | 1809 | 0 |
| 1 | M3e@0h | B3 | 103,010 | 0 | 0% | does not fire | does not fire |  |  | 1809 | 14 |
| 1 | M3e@0h | B4 | 103,010 | 593 | 1% | 138% (134% to 141%) | maker lost | +7.4 | 125% to 150% | 1809 | 23 |
| 1 | M3e@0h | BE | 103,010 | 103,010 | 100% | 60% (57% to 64%) | maker made a margin |  | 57% to 64% | 1809 | 1809 |
| 1 | M3e@12h | B2 | 102,984 | 1,603 | 2% | 175% (170% to 179%) | maker lost | +19.4 | 161% to 189% | 1835 | 12 |
| 1 | M3e@24h | B2 | 102,944 | 2,316 | 2% | 181% (173% to 187%) | maker lost | +22.8 | 167% to 194% | 1875 | 12 |
| 1 | M3e@48h | B2 | 102,876 | 3,737 | 4% | 181% (174% to 186%) | maker lost | +26.7 | 168% to 193% | 1943 | 11 |
| 1 | M3s6 | B3 | 104,033 | 9,327 | 9% | 140% (138% to 142%) | maker lost | +9.6 | 133% to 145% | 786 | 12 |
| 1 | M3s6 | B4 | 104,033 | 13,472 | 13% | 136% (134% to 139%) | maker lost | +8.6 | 131% to 142% | 786 | 21 |
| 1 | M3s6 | BE | 104,033 | 104,033 | 100% | 83% (79% to 87%) | maker made a margin |  | 79% to 88% | 786 | 786 |
| 2 | M3@0h | B0 | 104,063 | 67,916 | 65% | 34% (32% to 36%) | maker made a margin | +0.0 | 29% to 39% | 814 | 0 |
| 2 | M3@0h | B3 | 104,063 | 0 | 0% | does not fire | does not fire |  |  | 814 | 12 |
| 2 | M3@0h | B4 | 104,063 | 11,322 | 11% | 124% (120% to 128%) | maker lost | +4.5 | 118% to 130% | 814 | 28 |
| 2 | M3@0h | BE | 104,063 | 104,063 | 100% | 82% (78% to 86%) | maker made a margin |  | 78% to 87% | 814 | 814 |
| 2 | M3@12h | B2 | 104,052 | 9,121 | 9% | 135% (127% to 141%) | maker lost | +9.9 | 125% to 145% | 825 | 9 |
| 2 | M3@24h | B2 | 104,038 | 11,164 | 11% | 146% (139% to 153%) | maker lost | +13.1 | 137% to 156% | 839 | 8 |
| 2 | M3@48h | B2 | 104,065 | 14,581 | 14% | 158% (151% to 165%) | maker lost | +15.7 | 148% to 169% | 812 | 8 |
| 2 | M3e@0h | B0 | 102,990 | 55,691 | 54% | 21% (20% to 23%) | maker made a margin | +0.0 | 17% to 26% | 1887 | 0 |
| 2 | M3e@0h | B3 | 102,990 | 0 | 0% | does not fire | does not fire |  |  | 1887 | 12 |
| 2 | M3e@0h | B4 | 102,990 | 615 | 1% | 133% (125% to 139%) | maker lost | +8.1 | 120% to 146% | 1887 | 28 |
| 2 | M3e@0h | BE | 102,990 | 102,990 | 100% | 59% (56% to 62%) | maker made a margin |  | 55% to 63% | 1887 | 1887 |
| 2 | M3e@12h | B2 | 102,914 | 1,394 | 1% | 161% (145% to 174%) | maker lost | +16.0 | 140% to 182% | 1963 | 9 |
| 2 | M3e@24h | B2 | 102,924 | 2,359 | 2% | 171% (156% to 181%) | maker lost | +23.5 | 153% to 189% | 1953 | 9 |
| 2 | M3e@48h | B2 | 102,900 | 4,304 | 4% | 171% (163% to 178%) | maker lost | +25.7 | 158% to 184% | 1977 | 8 |
| 2 | M3s6 | B3 | 104,064 | 9,723 | 9% | 135% (129% to 141%) | maker lost | +10.1 | 126% to 146% | 813 | 9 |
| 2 | M3s6 | B4 | 104,064 | 13,427 | 13% | 130% (126% to 136%) | maker lost | +8.4 | 123% to 138% | 813 | 25 |
| 2 | M3s6 | BE | 104,064 | 104,064 | 100% | 82% (79% to 86%) | maker made a margin |  | 78% to 87% | 813 | 813 |
| 3 | M3@0h | B0 | 104,093 | 67,158 | 65% | 38% (36% to 39%) | maker made a margin | +0.0 | 33% to 43% | 842 | 0 |
| 3 | M3@0h | B3 | 104,093 | 0 | 0% | does not fire | does not fire |  |  | 842 | 17 |
| 3 | M3@0h | B4 | 104,093 | 10,631 | 10% | 120% (116% to 125%) | maker lost | +4.8 | 113% to 127% | 842 | 27 |
| 3 | M3@0h | BE | 104,093 | 104,093 | 100% | 81% (77% to 84%) | maker made a margin |  | 76% to 85% | 842 | 842 |
| 3 | M3@12h | B2 | 104,103 | 11,432 | 11% | 133% (127% to 140%) | maker lost | +10.1 | 124% to 142% | 832 | 17 |
| 3 | M3@24h | B2 | 104,119 | 13,570 | 13% | 141% (135% to 148%) | maker lost | +12.3 | 132% to 151% | 816 | 17 |
| 3 | M3@48h | B2 | 104,184 | 16,782 | 16% | 158% (154% to 163%) | maker lost | +16.2 | 148% to 169% | 751 | 14 |
| 3 | M3e@0h | B0 | 102,971 | 54,458 | 53% | 24% (23% to 25%) | maker made a margin | +0.0 | 19% to 28% | 1964 | 0 |
| 3 | M3e@0h | B3 | 102,971 | 0 | 0% | does not fire | does not fire |  |  | 1964 | 17 |
| 3 | M3e@0h | B4 | 102,971 | 522 | 1% | 121% (118% to 123%) | maker lost | +9.1 | 106% to 136% | 1964 | 27 |
| 3 | M3e@0h | BE | 102,971 | 102,971 | 100% | 58% (54% to 61%) | maker made a margin |  | 54% to 61% | 1964 | 1964 |
| 3 | M3e@12h | B2 | 102,954 | 1,786 | 2% | 146% (130% to 156%) | maker lost | +17.8 | 125% to 163% | 1981 | 17 |
| 3 | M3e@24h | B2 | 102,945 | 2,872 | 3% | 161% (152% to 169%) | maker lost | +22.8 | 147% to 174% | 1990 | 17 |
| 3 | M3e@48h | B2 | 102,967 | 5,359 | 5% | 169% (161% to 175%) | maker lost | +25.7 | 158% to 179% | 1968 | 15 |
| 3 | M3s6 | B3 | 104,113 | 12,072 | 12% | 133% (128% to 140%) | maker lost | +9.9 | 124% to 143% | 822 | 17 |
| 3 | M3s6 | B4 | 104,113 | 13,810 | 13% | 132% (128% to 138%) | maker lost | +9.9 | 124% to 140% | 822 | 27 |
| 3 | M3s6 | BE | 104,113 | 104,113 | 100% | 81% (78% to 85%) | maker made a margin |  | 77% to 86% | 822 | 822 |
| 5 | M3@0h | B0 | 104,408 | 66,456 | 64% | 53% (52% to 56%) | maker made a margin | +0.1 | 47% to 59% | 759 | 0 |
| 5 | M3@0h | B3 | 104,408 | 0 | 0% | does not fire | does not fire |  |  | 759 | 3 |
| 5 | M3@0h | B4 | 104,408 | 9,284 | 9% | 118% (113% to 122%) | maker lost | +6.6 | 111% to 125% | 759 | 15 |
| 5 | M3@0h | BE | 104,408 | 104,408 | 100% | 81% (78% to 85%) | maker made a margin |  | 77% to 86% | 759 | 759 |
| 5 | M3@12h | B2 | 104,507 | 13,584 | 13% | 133% (129% to 139%) | maker lost | +11.0 | 126% to 143% | 660 | 3 |
| 5 | M3@24h | B2 | 104,468 | 15,687 | 15% | 144% (141% to 149%) | maker lost | +13.4 | 136% to 154% | 699 | 3 |
| 5 | M3@48h | B2 | 104,612 | 18,852 | 18% | 161% (156% to 167%) | maker lost | +16.2 | 150% to 172% | 555 | 3 |
| 5 | M3e@0h | B0 | 103,175 | 51,231 | 50% | 32% (31% to 34%) | maker made a margin | +0.1 | 27% to 38% | 1992 | 0 |
| 5 | M3e@0h | B3 | 103,175 | 0 | 0% | does not fire | does not fire |  |  | 1992 | 3 |
| 5 | M3e@0h | B4 | 103,175 | 282 | 0% | 113% (108% to 126%) | maker lost | +9.1 | 97% to 134% | 1992 | 15 |
| 5 | M3e@0h | BE | 103,175 | 103,175 | 100% | 56% (53% to 59%) | maker made a margin |  | 52% to 60% | 1992 | 1992 |
| 5 | M3e@12h | B2 | 103,192 | 2,533 | 2% | 139% (130% to 148%) | maker lost | +17.5 | 126% to 152% | 1975 | 3 |
| 5 | M3e@24h | B2 | 103,256 | 4,433 | 4% | 158% (154% to 163%) | maker lost | +20.4 | 148% to 169% | 1911 | 3 |
| 5 | M3e@48h | B2 | 103,352 | 6,685 | 6% | 167% (163% to 173%) | maker lost | +24.6 | 159% to 177% | 1815 | 3 |
| 5 | M3s6 | B3 | 104,516 | 14,260 | 14% | 134% (129% to 139%) | maker lost | +10.7 | 126% to 143% | 651 | 3 |
| 5 | M3s6 | B4 | 104,516 | 13,919 | 13% | 134% (130% to 140%) | maker lost | +11.3 | 127% to 143% | 651 | 12 |
| 5 | M3s6 | BE | 104,516 | 104,516 | 100% | 83% (80% to 87%) | maker made a margin |  | 78% to 88% | 651 | 651 |
| 7 | M3@0h | B0 | 104,774 | 65,722 | 63% | 72% (68% to 80%) | maker made a margin | +0.2 | 64% to 82% | 565 | 0 |
| 7 | M3@0h | B3 | 104,774 | 0 | 0% | does not fire | does not fire |  |  | 565 | 17 |
| 7 | M3@0h | B4 | 104,774 | 6,945 | 7% | 107% (100% to 116%) | maker lost | +4.4 | 96% to 119% | 565 | 14 |
| 7 | M3@0h | BE | 104,774 | 104,774 | 100% | 83% (80% to 87%) | maker made a margin |  | 77% to 88% | 565 | 565 |
| 7 | M3@12h | B2 | 104,896 | 15,243 | 15% | 127% (125% to 133%) | maker lost | +9.3 | 120% to 136% | 443 | 0 |
| 7 | M3@24h | B2 | 104,961 | 17,538 | 17% | 144% (141% to 149%) | maker lost | +12.3 | 136% to 153% | 378 | 0 |
| 7 | M3@48h | B2 | 105,008 | 20,285 | 19% | 164% (161% to 173%) | maker lost | +15.3 | 154% to 178% | 331 | 0 |
| 7 | M3e@0h | B0 | 103,508 | 48,455 | 47% | 49% (47% to 53%) | maker made a margin | +0.2 | 42% to 55% | 1831 | 0 |
| 7 | M3e@0h | B3 | 103,508 | 0 | 0% | does not fire | does not fire |  |  | 1831 | 17 |
| 7 | M3e@0h | B4 | 103,508 | 0 | 0% | does not fire | does not fire |  |  | 1831 | 14 |
| 7 | M3e@0h | BE | 103,508 | 103,508 | 100% | 55% (52% to 58%) | maker made a margin |  | 51% to 59% | 1831 | 1831 |
| 7 | M3e@12h | B2 | 103,602 | 3,533 | 3% | 137% (129% to 147%) | maker lost | +15.6 | 126% to 151% | 1737 | 0 |
| 7 | M3e@24h | B2 | 103,621 | 5,442 | 5% | 141% (137% to 146%) | maker lost | +17.7 | 134% to 149% | 1718 | 0 |
| 7 | M3e@48h | B2 | 103,978 | 8,858 | 9% | 156% (154% to 164%) | maker lost | +22.2 | 147% to 168% | 1361 | 0 |
| 7 | M3s6 | B3 | 104,908 | 15,932 | 15% | 128% (125% to 134%) | maker lost | +9.4 | 120% to 136% | 431 | 0 |
| 7 | M3s6 | B4 | 104,908 | 14,482 | 14% | 131% (126% to 138%) | maker lost | +9.6 | 120% to 142% | 431 | 1 |
| 7 | M3s6 | BE | 104,908 | 104,908 | 100% | 84% (81% to 89%) | maker made a margin |  | 79% to 91% | 431 | 431 |
| 10 | M3@0h | B0 | 105,364 | 66,246 | 63% | 106% (100% to 121%) | can't tell | +0.4 | 96% to 123% | 204 | 0 |
| 10 | M3@0h | B3 | 105,364 | 0 | 0% | does not fire | does not fire |  |  | 204 | 0 |
| 10 | M3@0h | B4 | 105,364 | 11,783 | 11% | 122% (111% to 139%) | maker lost | +1.7 | 105% to 146% | 204 | 0 |
| 10 | M3@0h | BE | 105,364 | 105,364 | 100% | 89% (86% to 94%) | maker made a margin |  | 82% to 98% | 204 | 204 |
| 10 | M3@12h | B2 | 105,344 | 19,037 | 18% | 120% (116% to 127%) | maker lost | +6.5 | 109% to 132% | 224 | 0 |
| 10 | M3@24h | B2 | 105,496 | 24,436 | 23% | 163% (149% to 181%) | maker lost | +10.7 | 143% to 186% | 72 | 0 |
| 10 | M3@48h | B2 | 105,568 | 24,270 | 23% | 175% (159% to 196%) | maker lost | +13.4 | 154% to 200% | 0 | 0 |
| 10 | M3e@0h | B0 | 104,477 | 51,861 | 50% | 85% (80% to 97%) | maker made a margin | +0.5 | 76% to 99% | 1091 | 0 |
| 10 | M3e@0h | B3 | 104,477 | 81 | 0% | 217% (0% to 351%) | can't tell | +6.2 | 0% to 454% | 1091 | 0 |
| 10 | M3e@0h | B4 | 104,477 | 81 | 0% | 217% (0% to 351%) | can't tell | +7.2 | 0% to 454% | 1091 | 0 |
| 10 | M3e@0h | BE | 104,477 | 104,477 | 100% | 62% (59% to 66%) | maker made a margin |  | 57% to 67% | 1091 | 1091 |
| 10 | M3e@12h | B2 | 104,733 | 11,134 | 11% | 115% (110% to 121%) | maker lost | +8.1 | 103% to 128% | 835 | 0 |
| 10 | M3e@24h | B2 | 105,357 | 21,659 | 21% | 164% (146% to 185%) | maker lost | +11.5 | 143% to 189% | 211 | 0 |
| 10 | M3e@48h | B2 | 105,568 | 24,270 | 23% | 175% (159% to 196%) | maker lost | +13.7 | 154% to 200% | 0 | 0 |
| 10 | M3s6 | B3 | 105,348 | 19,517 | 19% | 121% (116% to 127%) | maker lost | +6.5 | 110% to 132% | 220 | 0 |
| 10 | M3s6 | B4 | 105,348 | 27,068 | 26% | 132% (124% to 144%) | maker lost | +4.9 | 117% to 150% | 220 | 0 |
| 10 | M3s6 | BE | 105,348 | 105,348 | 100% | 87% (84% to 92%) | maker made a margin |  | 80% to 95% | 220 | 220 |
| 14 | M3@0h | B0 | 105,913 | 31,265 | 30% | 101% (96% to 108%) | can't tell | +3.5 | 93% to 111% | 0 | 0 |
| 14 | M3@0h | B3 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@0h | B4 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@0h | BE | 105,913 | 105,913 | 100% | 84% (79% to 90%) | maker made a margin |  | 79% to 92% | 0 | 0 |
| 14 | M3@12h | B2 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@24h | B2 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3@48h | B2 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@0h | B0 | 105,913 | 31,265 | 30% | 101% (96% to 108%) | can't tell | +3.4 | 93% to 111% | 0 | 0 |
| 14 | M3e@0h | B3 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@0h | B4 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@0h | BE | 105,913 | 105,913 | 100% | 84% (79% to 90%) | maker made a margin |  | 79% to 92% | 0 | 0 |
| 14 | M3e@12h | B2 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@24h | B2 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3e@48h | B2 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3s6 | B3 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3s6 | B4 | 105,913 | 0 | 0% | does not fire | does not fire |  |  | 0 | 0 |
| 14 | M3s6 | BE | 105,913 | 105,913 | 100% | 84% (79% to 90%) | maker made a margin |  | 79% to 92% | 0 | 0 |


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
| 1 | M3@0h | B4 | cold | 1 | 2,088 | 119% (118% to 121%) | maker lost |
| 1 | M3@0h | B4 | cold | 3 | 716 | 122% (117% to 129%) | maker lost |
| 1 | M3@0h | B4 | cold | 7 | 235 | 120% (106% to 135%) | maker lost |
| 1 | M3@0h | B4 | heat | 1 | 4,066 | 122% (117% to 126%) | maker lost |
| 1 | M3@0h | B4 | heat | 3 | 1,707 | 126% (117% to 137%) | maker lost |
| 1 | M3@0h | B4 | heat | 7 | 419 | 143% (136% to 154%) | maker lost |
| 1 | M3@0h | B4 | rain | 1 | 1,271 | 157% (148% to 165%) | maker lost |
| 1 | M3@0h | B4 | rain | 3 | 694 | 160% (154% to 164%) | maker lost |
| 1 | M3@0h | B4 | rain | 7 | 265 | 193% (171% to 215%) | maker lost |
| 1 | M3@0h | BE | cold | 1 | 24,071 | 74% (71% to 77%) | maker made a margin |
| 1 | M3@0h | BE | cold | 3 | 8,012 | 74% (71% to 78%) | maker made a margin |
| 1 | M3@0h | BE | cold | 7 | 3,441 | 72% (66% to 78%) | maker made a margin |
| 1 | M3@0h | BE | heat | 1 | 24,099 | 85% (80% to 92%) | maker made a margin |
| 1 | M3@0h | BE | heat | 3 | 8,050 | 89% (81% to 100%) | maker made a margin |
| 1 | M3@0h | BE | heat | 7 | 3,463 | 94% (85% to 106%) | can't tell |
| 1 | M3@0h | BE | rain | 1 | 21,795 | 86% (80% to 90%) | maker made a margin |
| 1 | M3@0h | BE | rain | 3 | 7,697 | 89% (80% to 95%) | maker made a margin |
| 1 | M3@0h | BE | rain | 7 | 3,376 | 86% (73% to 94%) | maker made a margin |
| 1 | M3@12h | B2 | cold | 1 | 1,824 | 118% (114% to 122%) | maker lost |
| 1 | M3@12h | B2 | cold | 3 | 663 | 123% (118% to 128%) | maker lost |
| 1 | M3@12h | B2 | cold | 7 | 289 | 134% (119% to 149%) | maker lost |
| 1 | M3@12h | B2 | heat | 1 | 2,241 | 123% (118% to 128%) | maker lost |
| 1 | M3@12h | B2 | heat | 3 | 817 | 130% (119% to 143%) | maker lost |
| 1 | M3@12h | B2 | heat | 7 | 401 | 140% (129% to 155%) | maker lost |
| 1 | M3@12h | B2 | rain | 1 | 1,610 | 200% (197% to 204%) | maker lost |
| 1 | M3@12h | B2 | rain | 3 | 626 | 181% (174% to 187%) | maker lost |
| 1 | M3@12h | B2 | rain | 7 | 298 | 161% (145% to 190%) | maker lost |
| 1 | M3@24h | B2 | cold | 1 | 2,305 | 125% (123% to 128%) | maker lost |
| 1 | M3@24h | B2 | cold | 3 | 753 | 132% (125% to 141%) | maker lost |
| 1 | M3@24h | B2 | cold | 7 | 349 | 136% (129% to 145%) | maker lost |
| 1 | M3@24h | B2 | heat | 1 | 2,967 | 138% (135% to 141%) | maker lost |
| 1 | M3@24h | B2 | heat | 3 | 1,080 | 144% (130% to 156%) | maker lost |
| 1 | M3@24h | B2 | heat | 7 | 487 | 158% (144% to 181%) | maker lost |
| 1 | M3@24h | B2 | rain | 1 | 1,854 | 214% (204% to 218%) | maker lost |
| 1 | M3@24h | B2 | rain | 3 | 761 | 196% (187% to 203%) | maker lost |
| 1 | M3@24h | B2 | rain | 7 | 342 | 181% (166% to 197%) | maker lost |
| 1 | M3@48h | B2 | cold | 1 | 2,664 | 132% (131% to 134%) | maker lost |
| 1 | M3@48h | B2 | cold | 3 | 945 | 141% (130% to 148%) | maker lost |
| 1 | M3@48h | B2 | cold | 7 | 444 | 147% (140% to 160%) | maker lost |
| 1 | M3@48h | B2 | heat | 1 | 3,656 | 144% (141% to 147%) | maker lost |
| 1 | M3@48h | B2 | heat | 3 | 1,244 | 155% (150% to 161%) | maker lost |
| 1 | M3@48h | B2 | heat | 7 | 626 | 171% (159% to 187%) | maker lost |
| 1 | M3@48h | B2 | rain | 1 | 2,126 | 233% (222% to 240%) | maker lost |
| 1 | M3@48h | B2 | rain | 3 | 946 | 222% (212% to 230%) | maker lost |
| 1 | M3@48h | B2 | rain | 7 | 431 | 204% (162% to 247%) | maker lost |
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
| 1 | M3e@0h | B4 | heat | 1 | 1 | 114% (114% to 114%) | maker lost |
| 1 | M3e@0h | B4 | heat | 3 | 2 | 131% (131% to 131%) | maker lost |
| 1 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 1 | M3e@0h | B4 | rain | 1 | 325 | 129% (119% to 139%) | maker lost |
| 1 | M3e@0h | B4 | rain | 3 | 202 | 142% (136% to 146%) | maker lost |
| 1 | M3e@0h | B4 | rain | 7 | 63 | 183% (168% to 199%) | maker lost |
| 1 | M3e@0h | BE | cold | 1 | 23,782 | 49% (47% to 51%) | maker made a margin |
| 1 | M3e@0h | BE | cold | 3 | 7,936 | 49% (47% to 50%) | maker made a margin |
| 1 | M3e@0h | BE | cold | 7 | 3,419 | 47% (44% to 50%) | maker made a margin |
| 1 | M3e@0h | BE | heat | 1 | 23,684 | 59% (54% to 65%) | maker made a margin |
| 1 | M3e@0h | BE | heat | 3 | 7,986 | 62% (56% to 71%) | maker made a margin |
| 1 | M3e@0h | BE | heat | 7 | 3,460 | 68% (61% to 78%) | maker made a margin |
| 1 | M3e@0h | BE | rain | 1 | 21,692 | 73% (68% to 77%) | maker made a margin |
| 1 | M3e@0h | BE | rain | 3 | 7,678 | 77% (69% to 82%) | maker made a margin |
| 1 | M3e@0h | BE | rain | 7 | 3,373 | 75% (63% to 83%) | maker made a margin |
| 1 | M3e@12h | B2 | cold | 1 | 83 | 132% (115% to 145%) | maker lost |
| 1 | M3e@12h | B2 | cold | 3 | 16 | 113% (78% to 158%) | can't tell |
| 1 | M3e@12h | B2 | cold | 7 | 16 | 172% (134% to 256%) | maker lost |
| 1 | M3e@12h | B2 | heat | 1 | 37 | 107% (94% to 155%) | can't tell |
| 1 | M3e@12h | B2 | heat | 3 | 10 | 149% (64% to 272%) | can't tell |
| 1 | M3e@12h | B2 | heat | 7 | 17 | 157% (99% to 252%) | can't tell |
| 1 | M3e@12h | B2 | rain | 1 | 1,012 | 188% (175% to 196%) | maker lost |
| 1 | M3e@12h | B2 | rain | 3 | 283 | 181% (171% to 189%) | maker lost |
| 1 | M3e@12h | B2 | rain | 7 | 129 | 154% (124% to 197%) | maker lost |
| 1 | M3e@24h | B2 | cold | 1 | 210 | 128% (117% to 138%) | maker lost |
| 1 | M3e@24h | B2 | cold | 3 | 40 | 160% (137% to 174%) | maker lost |
| 1 | M3e@24h | B2 | cold | 7 | 29 | 186% (111% to 238%) | maker lost |
| 1 | M3e@24h | B2 | heat | 1 | 111 | 137% (126% to 154%) | maker lost |
| 1 | M3e@24h | B2 | heat | 3 | 54 | 147% (136% to 164%) | maker lost |
| 1 | M3e@24h | B2 | heat | 7 | 38 | 159% (134% to 183%) | maker lost |
| 1 | M3e@24h | B2 | rain | 1 | 1,237 | 202% (191% to 209%) | maker lost |
| 1 | M3e@24h | B2 | rain | 3 | 407 | 197% (175% to 215%) | maker lost |
| 1 | M3e@24h | B2 | rain | 7 | 190 | 169% (146% to 208%) | maker lost |
| 1 | M3e@48h | B2 | cold | 1 | 361 | 126% (117% to 138%) | maker lost |
| 1 | M3e@48h | B2 | cold | 3 | 140 | 139% (122% to 158%) | maker lost |
| 1 | M3e@48h | B2 | cold | 7 | 76 | 150% (125% to 188%) | maker lost |
| 1 | M3e@48h | B2 | heat | 1 | 528 | 146% (135% to 162%) | maker lost |
| 1 | M3e@48h | B2 | heat | 3 | 171 | 149% (111% to 178%) | maker lost |
| 1 | M3e@48h | B2 | heat | 7 | 93 | 171% (153% to 189%) | maker lost |
| 1 | M3e@48h | B2 | rain | 1 | 1,496 | 222% (203% to 233%) | maker lost |
| 1 | M3e@48h | B2 | rain | 3 | 600 | 206% (195% to 212%) | maker lost |
| 1 | M3e@48h | B2 | rain | 7 | 272 | 195% (161% to 228%) | maker lost |
| 1 | M3s6 | B3 | cold | 1 | 1,877 | 118% (114% to 122%) | maker lost |
| 1 | M3s6 | B3 | cold | 3 | 748 | 127% (120% to 134%) | maker lost |
| 1 | M3s6 | B3 | cold | 7 | 336 | 135% (126% to 142%) | maker lost |
| 1 | M3s6 | B3 | heat | 1 | 2,362 | 123% (117% to 128%) | maker lost |
| 1 | M3s6 | B3 | heat | 3 | 903 | 130% (120% to 142%) | maker lost |
| 1 | M3s6 | B3 | heat | 7 | 469 | 139% (130% to 153%) | maker lost |
| 1 | M3s6 | B3 | rain | 1 | 1,650 | 201% (198% to 205%) | maker lost |
| 1 | M3s6 | B3 | rain | 3 | 649 | 182% (175% to 187%) | maker lost |
| 1 | M3s6 | B3 | rain | 7 | 333 | 161% (149% to 181%) | maker lost |
| 1 | M3s6 | B4 | cold | 1 | 2,564 | 124% (121% to 126%) | maker lost |
| 1 | M3s6 | B4 | cold | 3 | 919 | 132% (127% to 138%) | maker lost |
| 1 | M3s6 | B4 | cold | 7 | 391 | 136% (125% to 143%) | maker lost |
| 1 | M3s6 | B4 | heat | 1 | 4,293 | 123% (119% to 127%) | maker lost |
| 1 | M3s6 | B4 | heat | 3 | 1,779 | 130% (121% to 141%) | maker lost |
| 1 | M3s6 | B4 | heat | 7 | 609 | 143% (136% to 154%) | maker lost |
| 1 | M3s6 | B4 | rain | 1 | 1,745 | 183% (178% to 191%) | maker lost |
| 1 | M3s6 | B4 | rain | 3 | 800 | 182% (180% to 183%) | maker lost |
| 1 | M3s6 | B4 | rain | 7 | 372 | 193% (172% to 215%) | maker lost |
| 1 | M3s6 | BE | cold | 1 | 24,093 | 74% (71% to 78%) | maker made a margin |
| 1 | M3s6 | BE | cold | 3 | 8,012 | 74% (72% to 78%) | maker made a margin |
| 1 | M3s6 | BE | cold | 7 | 3,439 | 72% (65% to 79%) | maker made a margin |
| 1 | M3s6 | BE | heat | 1 | 24,100 | 85% (79% to 92%) | maker made a margin |
| 1 | M3s6 | BE | heat | 3 | 8,050 | 89% (82% to 100%) | maker made a margin |
| 1 | M3s6 | BE | heat | 7 | 3,463 | 94% (85% to 107%) | can't tell |
| 1 | M3s6 | BE | rain | 1 | 21,796 | 86% (80% to 90%) | maker made a margin |
| 1 | M3s6 | BE | rain | 3 | 7,705 | 90% (80% to 96%) | maker made a margin |
| 1 | M3s6 | BE | rain | 7 | 3,375 | 86% (73% to 94%) | maker made a margin |
| 2 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 2 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 2 | M3@0h | B4 | cold | 1 | 2,062 | 116% (113% to 118%) | maker lost |
| 2 | M3@0h | B4 | cold | 3 | 678 | 122% (117% to 129%) | maker lost |
| 2 | M3@0h | B4 | cold | 7 | 197 | 118% (106% to 130%) | maker lost |
| 2 | M3@0h | B4 | heat | 1 | 4,213 | 117% (114% to 121%) | maker lost |
| 2 | M3@0h | B4 | heat | 3 | 1,544 | 127% (119% to 138%) | maker lost |
| 2 | M3@0h | B4 | heat | 7 | 454 | 132% (124% to 146%) | maker lost |
| 2 | M3@0h | B4 | rain | 1 | 1,274 | 142% (132% to 150%) | maker lost |
| 2 | M3@0h | B4 | rain | 3 | 688 | 144% (141% to 148%) | maker lost |
| 2 | M3@0h | B4 | rain | 7 | 212 | 177% (136% to 202%) | maker lost |
| 2 | M3@0h | BE | cold | 1 | 24,110 | 74% (71% to 77%) | maker made a margin |
| 2 | M3@0h | BE | cold | 3 | 8,011 | 73% (70% to 76%) | maker made a margin |
| 2 | M3@0h | BE | cold | 7 | 3,438 | 70% (64% to 76%) | maker made a margin |
| 2 | M3@0h | BE | heat | 1 | 24,125 | 85% (79% to 91%) | maker made a margin |
| 2 | M3@0h | BE | heat | 3 | 8,051 | 88% (80% to 99%) | maker made a margin |
| 2 | M3@0h | BE | heat | 7 | 3,464 | 92% (82% to 106%) | can't tell |
| 2 | M3@0h | BE | rain | 1 | 21,791 | 85% (78% to 89%) | maker made a margin |
| 2 | M3@0h | BE | rain | 3 | 7,699 | 89% (80% to 96%) | maker made a margin |
| 2 | M3@0h | BE | rain | 7 | 3,374 | 84% (71% to 92%) | maker made a margin |
| 2 | M3@12h | B2 | cold | 1 | 1,875 | 118% (114% to 122%) | maker lost |
| 2 | M3@12h | B2 | cold | 3 | 692 | 118% (110% to 127%) | maker lost |
| 2 | M3@12h | B2 | cold | 7 | 358 | 123% (121% to 126%) | maker lost |
| 2 | M3@12h | B2 | heat | 1 | 2,385 | 120% (109% to 129%) | maker lost |
| 2 | M3@12h | B2 | heat | 3 | 976 | 129% (118% to 139%) | maker lost |
| 2 | M3@12h | B2 | heat | 7 | 456 | 123% (108% to 141%) | maker lost |
| 2 | M3@12h | B2 | rain | 1 | 1,395 | 181% (167% to 192%) | maker lost |
| 2 | M3@12h | B2 | rain | 3 | 662 | 196% (183% to 210%) | maker lost |
| 2 | M3@12h | B2 | rain | 7 | 322 | 150% (133% to 164%) | maker lost |
| 2 | M3@24h | B2 | cold | 1 | 2,095 | 122% (116% to 131%) | maker lost |
| 2 | M3@24h | B2 | cold | 3 | 819 | 126% (116% to 133%) | maker lost |
| 2 | M3@24h | B2 | cold | 7 | 421 | 121% (107% to 133%) | maker lost |
| 2 | M3@24h | B2 | heat | 1 | 3,198 | 134% (131% to 139%) | maker lost |
| 2 | M3@24h | B2 | heat | 3 | 1,193 | 139% (133% to 148%) | maker lost |
| 2 | M3@24h | B2 | heat | 7 | 572 | 149% (126% to 176%) | maker lost |
| 2 | M3@24h | B2 | rain | 1 | 1,692 | 199% (182% to 217%) | maker lost |
| 2 | M3@24h | B2 | rain | 3 | 812 | 197% (189% to 207%) | maker lost |
| 2 | M3@24h | B2 | rain | 7 | 362 | 184% (145% to 217%) | maker lost |
| 2 | M3@48h | B2 | cold | 1 | 3,138 | 135% (134% to 139%) | maker lost |
| 2 | M3@48h | B2 | cold | 3 | 1,100 | 135% (129% to 141%) | maker lost |
| 2 | M3@48h | B2 | cold | 7 | 533 | 142% (134% to 152%) | maker lost |
| 2 | M3@48h | B2 | heat | 1 | 4,038 | 144% (139% to 150%) | maker lost |
| 2 | M3@48h | B2 | heat | 3 | 1,436 | 152% (141% to 167%) | maker lost |
| 2 | M3@48h | B2 | heat | 7 | 721 | 157% (145% to 174%) | maker lost |
| 2 | M3@48h | B2 | rain | 1 | 2,143 | 223% (206% to 241%) | maker lost |
| 2 | M3@48h | B2 | rain | 3 | 1,013 | 215% (206% to 229%) | maker lost |
| 2 | M3@48h | B2 | rain | 7 | 459 | 200% (160% to 243%) | maker lost |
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
| 2 | M3e@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 2 | M3e@0h | B4 | rain | 1 | 389 | 128% (119% to 136%) | maker lost |
| 2 | M3e@0h | B4 | rain | 3 | 174 | 134% (126% to 138%) | maker lost |
| 2 | M3e@0h | B4 | rain | 7 | 52 | 171% (149% to 230%) | maker lost |
| 2 | M3e@0h | BE | cold | 1 | 23,796 | 48% (47% to 50%) | maker made a margin |
| 2 | M3e@0h | BE | cold | 3 | 7,910 | 47% (46% to 48%) | maker made a margin |
| 2 | M3e@0h | BE | cold | 7 | 3,418 | 45% (42% to 48%) | maker made a margin |
| 2 | M3e@0h | BE | heat | 1 | 23,675 | 58% (52% to 63%) | maker made a margin |
| 2 | M3e@0h | BE | heat | 3 | 7,986 | 60% (55% to 69%) | maker made a margin |
| 2 | M3e@0h | BE | heat | 7 | 3,456 | 64% (57% to 75%) | maker made a margin |
| 2 | M3e@0h | BE | rain | 1 | 21,704 | 74% (68% to 78%) | maker made a margin |
| 2 | M3e@0h | BE | rain | 3 | 7,672 | 76% (68% to 81%) | maker made a margin |
| 2 | M3e@0h | BE | rain | 7 | 3,373 | 74% (62% to 81%) | maker made a margin |
| 2 | M3e@12h | B2 | cold | 1 | 66 | 87% (71% to 111%) | can't tell |
| 2 | M3e@12h | B2 | cold | 3 | 19 | 132% (119% to 147%) | maker lost |
| 2 | M3e@12h | B2 | cold | 7 | 17 | 113% (81% to 359%) | can't tell |
| 2 | M3e@12h | B2 | heat | 1 | 37 | 105% (92% to 130%) | can't tell |
| 2 | M3e@12h | B2 | heat | 3 | 23 | 111% (101% to 138%) | maker lost |
| 2 | M3e@12h | B2 | heat | 7 | 7 | 122% (62% to 246%) | can't tell |
| 2 | M3e@12h | B2 | rain | 1 | 739 | 173% (155% to 186%) | maker lost |
| 2 | M3e@12h | B2 | rain | 3 | 309 | 183% (160% to 200%) | maker lost |
| 2 | M3e@12h | B2 | rain | 7 | 177 | 139% (126% to 156%) | maker lost |
| 2 | M3e@24h | B2 | cold | 1 | 147 | 115% (108% to 119%) | maker lost |
| 2 | M3e@24h | B2 | cold | 3 | 77 | 140% (127% to 155%) | maker lost |
| 2 | M3e@24h | B2 | cold | 7 | 48 | 126% (91% to 238%) | can't tell |
| 2 | M3e@24h | B2 | heat | 1 | 264 | 129% (113% to 158%) | maker lost |
| 2 | M3e@24h | B2 | heat | 3 | 97 | 140% (124% to 184%) | maker lost |
| 2 | M3e@24h | B2 | heat | 7 | 36 | 161% (139% to 180%) | maker lost |
| 2 | M3e@24h | B2 | rain | 1 | 1,015 | 197% (172% to 217%) | maker lost |
| 2 | M3e@24h | B2 | rain | 3 | 461 | 190% (173% to 207%) | maker lost |
| 2 | M3e@24h | B2 | rain | 7 | 214 | 168% (139% to 195%) | maker lost |
| 2 | M3e@48h | B2 | cold | 1 | 563 | 129% (122% to 135%) | maker lost |
| 2 | M3e@48h | B2 | cold | 3 | 207 | 133% (114% to 152%) | maker lost |
| 2 | M3e@48h | B2 | cold | 7 | 115 | 120% (99% to 160%) | can't tell |
| 2 | M3e@48h | B2 | heat | 1 | 665 | 147% (136% to 162%) | maker lost |
| 2 | M3e@48h | B2 | heat | 3 | 239 | 148% (139% to 161%) | maker lost |
| 2 | M3e@48h | B2 | heat | 7 | 97 | 146% (120% to 189%) | maker lost |
| 2 | M3e@48h | B2 | rain | 1 | 1,432 | 215% (198% to 233%) | maker lost |
| 2 | M3e@48h | B2 | rain | 3 | 652 | 200% (188% to 218%) | maker lost |
| 2 | M3e@48h | B2 | rain | 7 | 334 | 177% (140% to 213%) | maker lost |
| 2 | M3s6 | B3 | cold | 1 | 1,925 | 118% (115% to 122%) | maker lost |
| 2 | M3s6 | B3 | cold | 3 | 788 | 119% (110% to 127%) | maker lost |
| 2 | M3s6 | B3 | cold | 7 | 416 | 124% (121% to 127%) | maker lost |
| 2 | M3s6 | B3 | heat | 1 | 2,489 | 120% (110% to 129%) | maker lost |
| 2 | M3s6 | B3 | heat | 3 | 1,096 | 128% (119% to 137%) | maker lost |
| 2 | M3s6 | B3 | heat | 7 | 522 | 125% (112% to 144%) | maker lost |
| 2 | M3s6 | B3 | rain | 1 | 1,445 | 182% (169% to 193%) | maker lost |
| 2 | M3s6 | B3 | rain | 3 | 683 | 199% (189% to 209%) | maker lost |
| 2 | M3s6 | B3 | rain | 7 | 359 | 154% (132% to 175%) | maker lost |
| 2 | M3s6 | B4 | cold | 1 | 2,498 | 121% (119% to 123%) | maker lost |
| 2 | M3s6 | B4 | cold | 3 | 878 | 125% (123% to 127%) | maker lost |
| 2 | M3s6 | B4 | cold | 7 | 409 | 131% (127% to 133%) | maker lost |
| 2 | M3s6 | B4 | heat | 1 | 4,460 | 119% (114% to 124%) | maker lost |
| 2 | M3s6 | B4 | heat | 3 | 1,740 | 130% (122% to 140%) | maker lost |
| 2 | M3s6 | B4 | heat | 7 | 639 | 133% (123% to 147%) | maker lost |
| 2 | M3s6 | B4 | rain | 1 | 1,632 | 166% (159% to 174%) | maker lost |
| 2 | M3s6 | B4 | rain | 3 | 835 | 173% (166% to 180%) | maker lost |
| 2 | M3s6 | B4 | rain | 7 | 336 | 178% (149% to 214%) | maker lost |
| 2 | M3s6 | BE | cold | 1 | 24,113 | 74% (71% to 76%) | maker made a margin |
| 2 | M3s6 | BE | cold | 3 | 8,002 | 73% (70% to 76%) | maker made a margin |
| 2 | M3s6 | BE | cold | 7 | 3,440 | 72% (65% to 78%) | maker made a margin |
| 2 | M3s6 | BE | heat | 1 | 24,120 | 84% (78% to 91%) | maker made a margin |
| 2 | M3s6 | BE | heat | 3 | 8,052 | 89% (81% to 99%) | maker made a margin |
| 2 | M3s6 | BE | heat | 7 | 3,463 | 92% (83% to 106%) | can't tell |
| 2 | M3s6 | BE | rain | 1 | 21,795 | 85% (79% to 89%) | maker made a margin |
| 2 | M3s6 | BE | rain | 3 | 7,704 | 89% (80% to 96%) | maker made a margin |
| 2 | M3s6 | BE | rain | 7 | 3,375 | 85% (72% to 93%) | maker made a margin |
| 3 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 3 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 3 | M3@0h | B4 | cold | 1 | 2,027 | 112% (110% to 115%) | maker lost |
| 3 | M3@0h | B4 | cold | 3 | 613 | 118% (117% to 120%) | maker lost |
| 3 | M3@0h | B4 | cold | 7 | 205 | 111% (104% to 120%) | maker lost |
| 3 | M3@0h | B4 | heat | 1 | 3,846 | 114% (108% to 121%) | maker lost |
| 3 | M3@0h | B4 | heat | 3 | 1,320 | 122% (116% to 130%) | maker lost |
| 3 | M3@0h | B4 | heat | 7 | 449 | 125% (112% to 144%) | maker lost |
| 3 | M3@0h | B4 | rain | 1 | 1,283 | 133% (127% to 137%) | maker lost |
| 3 | M3@0h | B4 | rain | 3 | 714 | 156% (151% to 162%) | maker lost |
| 3 | M3@0h | B4 | rain | 7 | 174 | 176% (147% to 189%) | maker lost |
| 3 | M3@0h | BE | cold | 1 | 24,113 | 72% (69% to 75%) | maker made a margin |
| 3 | M3@0h | BE | cold | 3 | 7,997 | 71% (70% to 74%) | maker made a margin |
| 3 | M3@0h | BE | cold | 7 | 3,440 | 69% (63% to 75%) | maker made a margin |
| 3 | M3@0h | BE | heat | 1 | 24,124 | 83% (77% to 89%) | maker made a margin |
| 3 | M3@0h | BE | heat | 3 | 8,055 | 86% (79% to 97%) | maker made a margin |
| 3 | M3@0h | BE | heat | 7 | 3,462 | 91% (82% to 105%) | can't tell |
| 3 | M3@0h | BE | rain | 1 | 21,823 | 84% (78% to 87%) | maker made a margin |
| 3 | M3@0h | BE | rain | 3 | 7,706 | 88% (80% to 95%) | maker made a margin |
| 3 | M3@0h | BE | rain | 7 | 3,373 | 82% (70% to 89%) | maker made a margin |
| 3 | M3@12h | B2 | cold | 1 | 2,525 | 119% (115% to 126%) | maker lost |
| 3 | M3@12h | B2 | cold | 3 | 762 | 121% (115% to 127%) | maker lost |
| 3 | M3@12h | B2 | cold | 7 | 438 | 120% (108% to 128%) | maker lost |
| 3 | M3@12h | B2 | heat | 1 | 3,239 | 123% (116% to 129%) | maker lost |
| 3 | M3@12h | B2 | heat | 3 | 1,248 | 124% (109% to 144%) | maker lost |
| 3 | M3@12h | B2 | heat | 7 | 547 | 126% (110% to 150%) | maker lost |
| 3 | M3@12h | B2 | rain | 1 | 1,611 | 174% (169% to 182%) | maker lost |
| 3 | M3@12h | B2 | rain | 3 | 694 | 183% (166% to 202%) | maker lost |
| 3 | M3@12h | B2 | rain | 7 | 368 | 158% (120% to 186%) | maker lost |
| 3 | M3@24h | B2 | cold | 1 | 3,108 | 124% (120% to 128%) | maker lost |
| 3 | M3@24h | B2 | cold | 3 | 973 | 123% (114% to 135%) | maker lost |
| 3 | M3@24h | B2 | cold | 7 | 485 | 121% (114% to 126%) | maker lost |
| 3 | M3@24h | B2 | heat | 1 | 3,770 | 132% (128% to 139%) | maker lost |
| 3 | M3@24h | B2 | heat | 3 | 1,325 | 137% (121% to 150%) | maker lost |
| 3 | M3@24h | B2 | heat | 7 | 656 | 139% (123% to 166%) | maker lost |
| 3 | M3@24h | B2 | rain | 1 | 1,979 | 188% (178% to 196%) | maker lost |
| 3 | M3@24h | B2 | rain | 3 | 853 | 196% (176% to 214%) | maker lost |
| 3 | M3@24h | B2 | rain | 7 | 421 | 169% (131% to 203%) | maker lost |
| 3 | M3@48h | B2 | cold | 1 | 3,739 | 134% (130% to 140%) | maker lost |
| 3 | M3@48h | B2 | cold | 3 | 1,263 | 142% (137% to 150%) | maker lost |
| 3 | M3@48h | B2 | cold | 7 | 748 | 144% (137% to 154%) | maker lost |
| 3 | M3@48h | B2 | heat | 1 | 4,690 | 147% (144% to 152%) | maker lost |
| 3 | M3@48h | B2 | heat | 3 | 1,602 | 153% (144% to 165%) | maker lost |
| 3 | M3@48h | B2 | heat | 7 | 749 | 154% (138% to 182%) | maker lost |
| 3 | M3@48h | B2 | rain | 1 | 2,390 | 222% (216% to 232%) | maker lost |
| 3 | M3@48h | B2 | rain | 3 | 1,055 | 223% (212% to 234%) | maker lost |
| 3 | M3@48h | B2 | rain | 7 | 546 | 181% (159% to 195%) | maker lost |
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
| 3 | M3e@0h | B4 | heat | 1 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | heat | 3 | 1 | 124% (124% to 124%) | maker lost |
| 3 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 3 | M3e@0h | B4 | rain | 1 | 357 | 117% (111% to 125%) | maker lost |
| 3 | M3e@0h | B4 | rain | 3 | 136 | 129% (115% to 138%) | maker lost |
| 3 | M3e@0h | B4 | rain | 7 | 28 | 127% (77% to 161%) | can't tell |
| 3 | M3e@0h | BE | cold | 1 | 23,770 | 46% (45% to 48%) | maker made a margin |
| 3 | M3e@0h | BE | cold | 3 | 7,895 | 45% (45% to 46%) | maker made a margin |
| 3 | M3e@0h | BE | cold | 7 | 3,410 | 43% (40% to 46%) | maker made a margin |
| 3 | M3e@0h | BE | heat | 1 | 23,716 | 57% (52% to 62%) | maker made a margin |
| 3 | M3e@0h | BE | heat | 3 | 7,976 | 59% (53% to 67%) | maker made a margin |
| 3 | M3e@0h | BE | heat | 7 | 3,457 | 63% (55% to 73%) | maker made a margin |
| 3 | M3e@0h | BE | rain | 1 | 21,716 | 73% (67% to 77%) | maker made a margin |
| 3 | M3e@0h | BE | rain | 3 | 7,660 | 75% (67% to 80%) | maker made a margin |
| 3 | M3e@0h | BE | rain | 7 | 3,371 | 73% (62% to 80%) | maker made a margin |
| 3 | M3e@12h | B2 | cold | 1 | 177 | 110% (106% to 117%) | maker lost |
| 3 | M3e@12h | B2 | cold | 3 | 34 | 124% (113% to 141%) | maker lost |
| 3 | M3e@12h | B2 | cold | 7 | 20 | 96% (16% to 173%) | can't tell |
| 3 | M3e@12h | B2 | heat | 1 | 106 | 91% (73% to 109%) | can't tell |
| 3 | M3e@12h | B2 | heat | 3 | 58 | 72% (57% to 85%) | maker made a margin |
| 3 | M3e@12h | B2 | heat | 7 | 16 | 59% (37% to 88%) | maker made a margin |
| 3 | M3e@12h | B2 | rain | 1 | 867 | 165% (148% to 176%) | maker lost |
| 3 | M3e@12h | B2 | rain | 3 | 314 | 171% (154% to 188%) | maker lost |
| 3 | M3e@12h | B2 | rain | 7 | 194 | 142% (111% to 174%) | maker lost |
| 3 | M3e@24h | B2 | cold | 1 | 336 | 126% (109% to 137%) | maker lost |
| 3 | M3e@24h | B2 | cold | 3 | 86 | 122% (101% to 148%) | maker lost |
| 3 | M3e@24h | B2 | cold | 7 | 42 | 145% (110% to 192%) | maker lost |
| 3 | M3e@24h | B2 | heat | 1 | 321 | 135% (130% to 142%) | maker lost |
| 3 | M3e@24h | B2 | heat | 3 | 94 | 143% (111% to 172%) | maker lost |
| 3 | M3e@24h | B2 | heat | 7 | 39 | 117% (85% to 149%) | can't tell |
| 3 | M3e@24h | B2 | rain | 1 | 1,174 | 182% (175% to 190%) | maker lost |
| 3 | M3e@24h | B2 | rain | 3 | 494 | 182% (161% to 206%) | maker lost |
| 3 | M3e@24h | B2 | rain | 7 | 286 | 155% (116% to 181%) | maker lost |
| 3 | M3e@48h | B2 | cold | 1 | 776 | 128% (122% to 138%) | maker lost |
| 3 | M3e@48h | B2 | cold | 3 | 252 | 131% (116% to 151%) | maker lost |
| 3 | M3e@48h | B2 | cold | 7 | 170 | 132% (119% to 148%) | maker lost |
| 3 | M3e@48h | B2 | heat | 1 | 909 | 141% (136% to 149%) | maker lost |
| 3 | M3e@48h | B2 | heat | 3 | 295 | 149% (134% to 174%) | maker lost |
| 3 | M3e@48h | B2 | heat | 7 | 125 | 169% (128% to 250%) | maker lost |
| 3 | M3e@48h | B2 | rain | 1 | 1,670 | 209% (203% to 218%) | maker lost |
| 3 | M3e@48h | B2 | rain | 3 | 729 | 216% (197% to 235%) | maker lost |
| 3 | M3e@48h | B2 | rain | 7 | 433 | 183% (155% to 209%) | maker lost |
| 3 | M3s6 | B3 | cold | 1 | 2,577 | 120% (116% to 126%) | maker lost |
| 3 | M3s6 | B3 | cold | 3 | 862 | 122% (117% to 128%) | maker lost |
| 3 | M3s6 | B3 | cold | 7 | 500 | 121% (111% to 133%) | maker lost |
| 3 | M3s6 | B3 | heat | 1 | 3,361 | 123% (118% to 129%) | maker lost |
| 3 | M3s6 | B3 | heat | 3 | 1,349 | 125% (111% to 143%) | maker lost |
| 3 | M3s6 | B3 | heat | 7 | 644 | 127% (113% to 150%) | maker lost |
| 3 | M3s6 | B3 | rain | 1 | 1,651 | 175% (169% to 183%) | maker lost |
| 3 | M3s6 | B3 | rain | 3 | 722 | 182% (164% to 204%) | maker lost |
| 3 | M3s6 | B3 | rain | 7 | 406 | 160% (117% to 197%) | maker lost |
| 3 | M3s6 | B4 | cold | 1 | 2,747 | 123% (121% to 126%) | maker lost |
| 3 | M3s6 | B4 | cold | 3 | 863 | 130% (126% to 136%) | maker lost |
| 3 | M3s6 | B4 | cold | 7 | 468 | 127% (122% to 132%) | maker lost |
| 3 | M3s6 | B4 | heat | 1 | 4,493 | 121% (116% to 127%) | maker lost |
| 3 | M3s6 | B4 | heat | 3 | 1,660 | 129% (120% to 142%) | maker lost |
| 3 | M3s6 | B4 | heat | 7 | 688 | 129% (116% to 150%) | maker lost |
| 3 | M3s6 | B4 | rain | 1 | 1,762 | 166% (161% to 172%) | maker lost |
| 3 | M3s6 | B4 | rain | 3 | 820 | 175% (166% to 185%) | maker lost |
| 3 | M3s6 | B4 | rain | 7 | 309 | 185% (147% to 209%) | maker lost |
| 3 | M3s6 | BE | cold | 1 | 24,106 | 73% (70% to 75%) | maker made a margin |
| 3 | M3s6 | BE | cold | 3 | 8,001 | 72% (69% to 75%) | maker made a margin |
| 3 | M3s6 | BE | cold | 7 | 3,436 | 71% (64% to 78%) | maker made a margin |
| 3 | M3s6 | BE | heat | 1 | 24,143 | 84% (78% to 91%) | maker made a margin |
| 3 | M3s6 | BE | heat | 3 | 8,056 | 88% (80% to 100%) | maker made a margin |
| 3 | M3s6 | BE | heat | 7 | 3,463 | 93% (83% to 107%) | can't tell |
| 3 | M3s6 | BE | rain | 1 | 21,832 | 84% (78% to 88%) | maker made a margin |
| 3 | M3s6 | BE | rain | 3 | 7,704 | 89% (80% to 96%) | maker made a margin |
| 3 | M3s6 | BE | rain | 7 | 3,372 | 83% (71% to 91%) | maker made a margin |
| 5 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 5 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 5 | M3@0h | B4 | cold | 1 | 1,830 | 115% (114% to 117%) | maker lost |
| 5 | M3@0h | B4 | cold | 3 | 517 | 121% (112% to 137%) | maker lost |
| 5 | M3@0h | B4 | cold | 7 | 195 | 109% (92% to 135%) | can't tell |
| 5 | M3@0h | B4 | heat | 1 | 3,458 | 112% (102% to 119%) | maker lost |
| 5 | M3@0h | B4 | heat | 3 | 962 | 114% (100% to 128%) | can't tell |
| 5 | M3@0h | B4 | heat | 7 | 531 | 113% (97% to 130%) | can't tell |
| 5 | M3@0h | B4 | rain | 1 | 1,365 | 143% (142% to 149%) | maker lost |
| 5 | M3@0h | B4 | rain | 3 | 319 | 161% (139% to 190%) | maker lost |
| 5 | M3@0h | B4 | rain | 7 | 107 | 90% (58% to 131%) | can't tell |
| 5 | M3@0h | BE | cold | 1 | 24,155 | 73% (70% to 75%) | maker made a margin |
| 5 | M3@0h | BE | cold | 3 | 8,035 | 73% (71% to 76%) | maker made a margin |
| 5 | M3@0h | BE | cold | 7 | 3,466 | 75% (68% to 84%) | maker made a margin |
| 5 | M3@0h | BE | heat | 1 | 24,206 | 83% (78% to 90%) | maker made a margin |
| 5 | M3@0h | BE | heat | 3 | 8,079 | 86% (78% to 97%) | maker made a margin |
| 5 | M3@0h | BE | heat | 7 | 3,483 | 90% (81% to 104%) | can't tell |
| 5 | M3@0h | BE | rain | 1 | 21,864 | 84% (78% to 89%) | maker made a margin |
| 5 | M3@0h | BE | rain | 3 | 7,724 | 88% (80% to 95%) | maker made a margin |
| 5 | M3@0h | BE | rain | 7 | 3,396 | 82% (70% to 91%) | maker made a margin |
| 5 | M3@12h | B2 | cold | 1 | 2,784 | 124% (122% to 126%) | maker lost |
| 5 | M3@12h | B2 | cold | 3 | 991 | 128% (120% to 135%) | maker lost |
| 5 | M3@12h | B2 | cold | 7 | 294 | 131% (103% to 163%) | maker lost |
| 5 | M3@12h | B2 | heat | 1 | 4,218 | 125% (118% to 134%) | maker lost |
| 5 | M3@12h | B2 | heat | 3 | 1,433 | 130% (119% to 145%) | maker lost |
| 5 | M3@12h | B2 | heat | 7 | 718 | 125% (116% to 135%) | maker lost |
| 5 | M3@12h | B2 | rain | 1 | 1,851 | 172% (165% to 180%) | maker lost |
| 5 | M3@12h | B2 | rain | 3 | 869 | 165% (156% to 173%) | maker lost |
| 5 | M3@12h | B2 | rain | 7 | 426 | 147% (100% to 175%) | maker lost |
| 5 | M3@24h | B2 | cold | 1 | 3,421 | 129% (126% to 136%) | maker lost |
| 5 | M3@24h | B2 | cold | 3 | 1,232 | 137% (123% to 148%) | maker lost |
| 5 | M3@24h | B2 | cold | 7 | 429 | 140% (106% to 180%) | maker lost |
| 5 | M3@24h | B2 | heat | 1 | 4,674 | 136% (131% to 142%) | maker lost |
| 5 | M3@24h | B2 | heat | 3 | 1,624 | 142% (130% to 158%) | maker lost |
| 5 | M3@24h | B2 | heat | 7 | 698 | 139% (134% to 147%) | maker lost |
| 5 | M3@24h | B2 | rain | 1 | 2,175 | 192% (186% to 195%) | maker lost |
| 5 | M3@24h | B2 | rain | 3 | 1,006 | 182% (163% to 194%) | maker lost |
| 5 | M3@24h | B2 | rain | 7 | 428 | 157% (118% to 182%) | maker lost |
| 5 | M3@48h | B2 | cold | 1 | 4,267 | 147% (144% to 151%) | maker lost |
| 5 | M3@48h | B2 | cold | 3 | 1,453 | 154% (141% to 174%) | maker lost |
| 5 | M3@48h | B2 | cold | 7 | 543 | 164% (139% to 205%) | maker lost |
| 5 | M3@48h | B2 | heat | 1 | 5,672 | 153% (147% to 161%) | maker lost |
| 5 | M3@48h | B2 | heat | 3 | 1,983 | 153% (144% to 167%) | maker lost |
| 5 | M3@48h | B2 | heat | 7 | 825 | 150% (141% to 164%) | maker lost |
| 5 | M3@48h | B2 | rain | 1 | 2,520 | 217% (210% to 222%) | maker lost |
| 5 | M3@48h | B2 | rain | 3 | 1,043 | 192% (170% to 211%) | maker lost |
| 5 | M3@48h | B2 | rain | 7 | 546 | 176% (129% to 205%) | maker lost |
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
| 5 | M3e@0h | B4 | rain | 1 | 228 | 111% (104% to 130%) | maker lost |
| 5 | M3e@0h | B4 | rain | 3 | 44 | 126% (102% to 154%) | maker lost |
| 5 | M3e@0h | B4 | rain | 7 | 10 | 109% (69% to 152%) | can't tell |
| 5 | M3e@0h | BE | cold | 1 | 23,797 | 46% (44% to 47%) | maker made a margin |
| 5 | M3e@0h | BE | cold | 3 | 7,920 | 44% (43% to 45%) | maker made a margin |
| 5 | M3e@0h | BE | cold | 7 | 3,442 | 46% (41% to 50%) | maker made a margin |
| 5 | M3e@0h | BE | heat | 1 | 23,740 | 54% (49% to 59%) | maker made a margin |
| 5 | M3e@0h | BE | heat | 3 | 7,992 | 54% (48% to 63%) | maker made a margin |
| 5 | M3e@0h | BE | heat | 7 | 3,471 | 61% (53% to 71%) | maker made a margin |
| 5 | M3e@0h | BE | rain | 1 | 21,708 | 72% (66% to 75%) | maker made a margin |
| 5 | M3e@0h | BE | rain | 3 | 7,709 | 75% (67% to 80%) | maker made a margin |
| 5 | M3e@0h | BE | rain | 7 | 3,396 | 75% (62% to 83%) | maker made a margin |
| 5 | M3e@12h | B2 | cold | 1 | 252 | 120% (114% to 132%) | maker lost |
| 5 | M3e@12h | B2 | cold | 3 | 63 | 134% (126% to 148%) | maker lost |
| 5 | M3e@12h | B2 | cold | 7 | 16 | 116% (0% to 182%) | can't tell |
| 5 | M3e@12h | B2 | heat | 1 | 266 | 111% (100% to 126%) | can't tell |
| 5 | M3e@12h | B2 | heat | 3 | 54 | 151% (118% to 194%) | maker lost |
| 5 | M3e@12h | B2 | heat | 7 | 39 | 126% (66% to 140%) | can't tell |
| 5 | M3e@12h | B2 | rain | 1 | 1,037 | 154% (150% to 157%) | maker lost |
| 5 | M3e@12h | B2 | rain | 3 | 544 | 146% (131% to 161%) | maker lost |
| 5 | M3e@12h | B2 | rain | 7 | 262 | 129% (85% to 164%) | can't tell |
| 5 | M3e@24h | B2 | cold | 1 | 491 | 133% (124% to 155%) | maker lost |
| 5 | M3e@24h | B2 | cold | 3 | 154 | 146% (132% to 156%) | maker lost |
| 5 | M3e@24h | B2 | cold | 7 | 40 | 95% (66% to 157%) | can't tell |
| 5 | M3e@24h | B2 | heat | 1 | 540 | 126% (110% to 145%) | maker lost |
| 5 | M3e@24h | B2 | heat | 3 | 150 | 149% (114% to 168%) | maker lost |
| 5 | M3e@24h | B2 | heat | 7 | 81 | 138% (105% to 170%) | maker lost |
| 5 | M3e@24h | B2 | rain | 1 | 1,791 | 181% (174% to 186%) | maker lost |
| 5 | M3e@24h | B2 | rain | 3 | 818 | 177% (167% to 191%) | maker lost |
| 5 | M3e@24h | B2 | rain | 7 | 368 | 146% (108% to 169%) | maker lost |
| 5 | M3e@48h | B2 | cold | 1 | 989 | 146% (137% to 161%) | maker lost |
| 5 | M3e@48h | B2 | cold | 3 | 297 | 150% (123% to 180%) | maker lost |
| 5 | M3e@48h | B2 | cold | 7 | 132 | 145% (126% to 177%) | maker lost |
| 5 | M3e@48h | B2 | heat | 1 | 1,210 | 141% (131% to 155%) | maker lost |
| 5 | M3e@48h | B2 | heat | 3 | 359 | 156% (148% to 165%) | maker lost |
| 5 | M3e@48h | B2 | heat | 7 | 173 | 171% (143% to 196%) | maker lost |
| 5 | M3e@48h | B2 | rain | 1 | 2,148 | 206% (198% to 213%) | maker lost |
| 5 | M3e@48h | B2 | rain | 3 | 876 | 187% (168% to 201%) | maker lost |
| 5 | M3e@48h | B2 | rain | 7 | 501 | 169% (124% to 196%) | maker lost |
| 5 | M3s6 | B3 | cold | 1 | 2,846 | 124% (122% to 127%) | maker lost |
| 5 | M3s6 | B3 | cold | 3 | 1,073 | 128% (120% to 134%) | maker lost |
| 5 | M3s6 | B3 | cold | 7 | 344 | 130% (102% to 165%) | maker lost |
| 5 | M3s6 | B3 | heat | 1 | 4,397 | 125% (119% to 134%) | maker lost |
| 5 | M3s6 | B3 | heat | 3 | 1,551 | 130% (120% to 145%) | maker lost |
| 5 | M3s6 | B3 | heat | 7 | 786 | 123% (115% to 131%) | maker lost |
| 5 | M3s6 | B3 | rain | 1 | 1,898 | 173% (165% to 180%) | maker lost |
| 5 | M3s6 | B3 | rain | 3 | 887 | 169% (157% to 178%) | maker lost |
| 5 | M3s6 | B3 | rain | 7 | 478 | 147% (108% to 168%) | maker lost |
| 5 | M3s6 | B4 | cold | 1 | 2,724 | 128% (125% to 131%) | maker lost |
| 5 | M3s6 | B4 | cold | 3 | 904 | 141% (131% to 149%) | maker lost |
| 5 | M3s6 | B4 | cold | 7 | 284 | 133% (111% to 162%) | maker lost |
| 5 | M3s6 | B4 | heat | 1 | 4,648 | 125% (119% to 131%) | maker lost |
| 5 | M3s6 | B4 | heat | 3 | 1,418 | 132% (122% to 145%) | maker lost |
| 5 | M3s6 | B4 | heat | 7 | 880 | 120% (104% to 138%) | maker lost |
| 5 | M3s6 | B4 | rain | 1 | 1,993 | 173% (165% to 183%) | maker lost |
| 5 | M3s6 | B4 | rain | 3 | 679 | 182% (174% to 195%) | maker lost |
| 5 | M3s6 | B4 | rain | 7 | 389 | 117% (90% to 134%) | can't tell |
| 5 | M3s6 | BE | cold | 1 | 24,178 | 73% (70% to 76%) | maker made a margin |
| 5 | M3s6 | BE | cold | 3 | 8,052 | 74% (71% to 79%) | maker made a margin |
| 5 | M3s6 | BE | cold | 7 | 3,464 | 72% (64% to 80%) | maker made a margin |
| 5 | M3s6 | BE | heat | 1 | 24,253 | 86% (81% to 93%) | maker made a margin |
| 5 | M3s6 | BE | heat | 3 | 8,089 | 88% (80% to 100%) | maker made a margin |
| 5 | M3s6 | BE | heat | 7 | 3,483 | 95% (85% to 110%) | can't tell |
| 5 | M3s6 | BE | rain | 1 | 21,876 | 85% (78% to 89%) | maker made a margin |
| 5 | M3s6 | BE | rain | 3 | 7,724 | 90% (81% to 96%) | maker made a margin |
| 5 | M3s6 | BE | rain | 7 | 3,397 | 87% (73% to 95%) | maker made a margin |
| 7 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | B4 | cold | 1 | 1,502 | 109% (104% to 120%) | maker lost |
| 7 | M3@0h | B4 | cold | 3 | 852 | 101% (96% to 114%) | can't tell |
| 7 | M3@0h | B4 | cold | 7 | 246 | 82% (57% to 96%) | maker made a margin |
| 7 | M3@0h | B4 | heat | 1 | 2,826 | 112% (103% to 121%) | maker lost |
| 7 | M3@0h | B4 | heat | 3 | 897 | 108% (94% to 129%) | can't tell |
| 7 | M3@0h | B4 | heat | 7 | 622 | 91% (81% to 103%) | can't tell |
| 7 | M3@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3@0h | B4 | rain | 3 | 0 | does not fire | does not fire |
| 7 | M3@0h | B4 | rain | 7 | 0 | does not fire | does not fire |
| 7 | M3@0h | BE | cold | 1 | 24,250 | 75% (71% to 78%) | maker made a margin |
| 7 | M3@0h | BE | cold | 3 | 8,069 | 76% (72% to 81%) | maker made a margin |
| 7 | M3@0h | BE | cold | 7 | 3,474 | 72% (63% to 82%) | maker made a margin |
| 7 | M3@0h | BE | heat | 1 | 24,333 | 86% (81% to 93%) | maker made a margin |
| 7 | M3@0h | BE | heat | 3 | 8,117 | 87% (79% to 100%) | maker made a margin |
| 7 | M3@0h | BE | heat | 7 | 3,482 | 89% (79% to 104%) | can't tell |
| 7 | M3@0h | BE | rain | 1 | 21,924 | 85% (78% to 90%) | maker made a margin |
| 7 | M3@0h | BE | rain | 3 | 7,728 | 87% (79% to 94%) | maker made a margin |
| 7 | M3@0h | BE | rain | 7 | 3,397 | 86% (72% to 95%) | maker made a margin |
| 7 | M3@12h | B2 | cold | 1 | 3,366 | 120% (117% to 127%) | maker lost |
| 7 | M3@12h | B2 | cold | 3 | 1,323 | 130% (125% to 138%) | maker lost |
| 7 | M3@12h | B2 | cold | 7 | 378 | 116% (88% to 158%) | can't tell |
| 7 | M3@12h | B2 | heat | 1 | 4,523 | 122% (116% to 129%) | maker lost |
| 7 | M3@12h | B2 | heat | 3 | 1,503 | 117% (106% to 133%) | maker lost |
| 7 | M3@12h | B2 | heat | 7 | 768 | 108% (98% to 121%) | can't tell |
| 7 | M3@12h | B2 | rain | 1 | 2,107 | 160% (146% to 172%) | maker lost |
| 7 | M3@12h | B2 | rain | 3 | 946 | 160% (146% to 171%) | maker lost |
| 7 | M3@12h | B2 | rain | 7 | 329 | 181% (128% to 231%) | maker lost |
| 7 | M3@24h | B2 | cold | 1 | 4,046 | 133% (130% to 140%) | maker lost |
| 7 | M3@24h | B2 | cold | 3 | 1,493 | 145% (140% to 151%) | maker lost |
| 7 | M3@24h | B2 | cold | 7 | 547 | 136% (114% to 162%) | maker lost |
| 7 | M3@24h | B2 | heat | 1 | 5,176 | 141% (136% to 150%) | maker lost |
| 7 | M3@24h | B2 | heat | 3 | 1,776 | 138% (126% to 155%) | maker lost |
| 7 | M3@24h | B2 | heat | 7 | 771 | 133% (128% to 142%) | maker lost |
| 7 | M3@24h | B2 | rain | 1 | 2,315 | 172% (163% to 179%) | maker lost |
| 7 | M3@24h | B2 | rain | 3 | 1,047 | 165% (144% to 180%) | maker lost |
| 7 | M3@24h | B2 | rain | 7 | 367 | 185% (146% to 221%) | maker lost |
| 7 | M3@48h | B2 | cold | 1 | 4,728 | 153% (149% to 158%) | maker lost |
| 7 | M3@48h | B2 | cold | 3 | 1,934 | 166% (154% to 179%) | maker lost |
| 7 | M3@48h | B2 | cold | 7 | 659 | 153% (112% to 205%) | maker lost |
| 7 | M3@48h | B2 | heat | 1 | 6,224 | 164% (156% to 181%) | maker lost |
| 7 | M3@48h | B2 | heat | 3 | 1,984 | 158% (138% to 192%) | maker lost |
| 7 | M3@48h | B2 | heat | 7 | 935 | 151% (141% to 165%) | maker lost |
| 7 | M3@48h | B2 | rain | 1 | 2,138 | 183% (169% to 193%) | maker lost |
| 7 | M3@48h | B2 | rain | 3 | 1,257 | 200% (177% to 217%) | maker lost |
| 7 | M3@48h | B2 | rain | 7 | 426 | 194% (150% to 242%) | maker lost |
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
| 7 | M3e@0h | B4 | heat | 7 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | rain | 3 | 0 | does not fire | does not fire |
| 7 | M3e@0h | B4 | rain | 7 | 0 | does not fire | does not fire |
| 7 | M3e@0h | BE | cold | 1 | 23,794 | 43% (42% to 45%) | maker made a margin |
| 7 | M3e@0h | BE | cold | 3 | 7,929 | 41% (40% to 45%) | maker made a margin |
| 7 | M3e@0h | BE | cold | 7 | 3,457 | 44% (39% to 49%) | maker made a margin |
| 7 | M3e@0h | BE | heat | 1 | 23,815 | 51% (46% to 57%) | maker made a margin |
| 7 | M3e@0h | BE | heat | 3 | 8,014 | 51% (45% to 61%) | maker made a margin |
| 7 | M3e@0h | BE | heat | 7 | 3,478 | 59% (51% to 70%) | maker made a margin |
| 7 | M3e@0h | BE | rain | 1 | 21,900 | 78% (72% to 83%) | maker made a margin |
| 7 | M3e@0h | BE | rain | 3 | 7,724 | 81% (72% to 86%) | maker made a margin |
| 7 | M3e@0h | BE | rain | 7 | 3,397 | 84% (70% to 93%) | maker made a margin |
| 7 | M3e@12h | B2 | cold | 1 | 313 | 121% (97% to 142%) | can't tell |
| 7 | M3e@12h | B2 | cold | 3 | 147 | 124% (109% to 152%) | maker lost |
| 7 | M3e@12h | B2 | cold | 7 | 49 | 109% (69% to 161%) | can't tell |
| 7 | M3e@12h | B2 | heat | 1 | 276 | 110% (105% to 117%) | maker lost |
| 7 | M3e@12h | B2 | heat | 3 | 72 | 93% (82% to 103%) | can't tell |
| 7 | M3e@12h | B2 | heat | 7 | 65 | 103% (82% to 149%) | can't tell |
| 7 | M3e@12h | B2 | rain | 1 | 1,616 | 146% (135% to 160%) | maker lost |
| 7 | M3e@12h | B2 | rain | 3 | 734 | 150% (135% to 164%) | maker lost |
| 7 | M3e@12h | B2 | rain | 7 | 261 | 178% (131% to 219%) | maker lost |
| 7 | M3e@24h | B2 | cold | 1 | 696 | 117% (105% to 137%) | maker lost |
| 7 | M3e@24h | B2 | cold | 3 | 285 | 119% (108% to 130%) | maker lost |
| 7 | M3e@24h | B2 | cold | 7 | 106 | 129% (85% to 219%) | can't tell |
| 7 | M3e@24h | B2 | heat | 1 | 830 | 132% (122% to 152%) | maker lost |
| 7 | M3e@24h | B2 | heat | 3 | 333 | 133% (97% to 173%) | can't tell |
| 7 | M3e@24h | B2 | heat | 7 | 154 | 105% (96% to 122%) | can't tell |
| 7 | M3e@24h | B2 | rain | 1 | 1,856 | 159% (150% to 165%) | maker lost |
| 7 | M3e@24h | B2 | rain | 3 | 865 | 160% (143% to 172%) | maker lost |
| 7 | M3e@24h | B2 | rain | 7 | 317 | 178% (136% to 215%) | maker lost |
| 7 | M3e@48h | B2 | cold | 1 | 1,477 | 138% (126% to 152%) | maker lost |
| 7 | M3e@48h | B2 | cold | 3 | 746 | 147% (143% to 152%) | maker lost |
| 7 | M3e@48h | B2 | cold | 7 | 239 | 126% (97% to 167%) | can't tell |
| 7 | M3e@48h | B2 | heat | 1 | 2,227 | 154% (143% to 173%) | maker lost |
| 7 | M3e@48h | B2 | heat | 3 | 678 | 157% (130% to 193%) | maker lost |
| 7 | M3e@48h | B2 | heat | 7 | 355 | 141% (125% to 158%) | maker lost |
| 7 | M3e@48h | B2 | rain | 1 | 1,637 | 165% (153% to 175%) | maker lost |
| 7 | M3e@48h | B2 | rain | 3 | 1,103 | 197% (178% to 215%) | maker lost |
| 7 | M3e@48h | B2 | rain | 7 | 396 | 193% (144% to 246%) | maker lost |
| 7 | M3s6 | B3 | cold | 1 | 3,448 | 121% (117% to 127%) | maker lost |
| 7 | M3s6 | B3 | cold | 3 | 1,391 | 130% (125% to 139%) | maker lost |
| 7 | M3s6 | B3 | cold | 7 | 425 | 115% (87% to 147%) | can't tell |
| 7 | M3s6 | B3 | heat | 1 | 4,713 | 122% (116% to 130%) | maker lost |
| 7 | M3s6 | B3 | heat | 3 | 1,640 | 118% (106% to 134%) | maker lost |
| 7 | M3s6 | B3 | heat | 7 | 840 | 110% (97% to 128%) | can't tell |
| 7 | M3s6 | B3 | rain | 1 | 2,147 | 161% (149% to 172%) | maker lost |
| 7 | M3s6 | B3 | rain | 3 | 967 | 160% (146% to 170%) | maker lost |
| 7 | M3s6 | B3 | rain | 7 | 361 | 180% (128% to 232%) | maker lost |
| 7 | M3s6 | B4 | cold | 1 | 2,741 | 128% (121% to 138%) | maker lost |
| 7 | M3s6 | B4 | cold | 3 | 1,388 | 126% (122% to 134%) | maker lost |
| 7 | M3s6 | B4 | cold | 7 | 355 | 100% (85% to 119%) | can't tell |
| 7 | M3s6 | B4 | heat | 1 | 4,103 | 126% (119% to 135%) | maker lost |
| 7 | M3s6 | B4 | heat | 3 | 1,299 | 121% (104% to 144%) | maker lost |
| 7 | M3s6 | B4 | heat | 7 | 884 | 105% (97% to 119%) | can't tell |
| 7 | M3s6 | B4 | rain | 1 | 2,189 | 171% (160% to 181%) | maker lost |
| 7 | M3s6 | B4 | rain | 3 | 1,129 | 163% (155% to 168%) | maker lost |
| 7 | M3s6 | B4 | rain | 7 | 394 | 172% (138% to 211%) | maker lost |
| 7 | M3s6 | BE | cold | 1 | 24,303 | 76% (72% to 80%) | maker made a margin |
| 7 | M3s6 | BE | cold | 3 | 8,093 | 81% (76% to 89%) | maker made a margin |
| 7 | M3s6 | BE | cold | 7 | 3,470 | 68% (60% to 80%) | maker made a margin |
| 7 | M3s6 | BE | heat | 1 | 24,368 | 88% (82% to 96%) | maker made a margin |
| 7 | M3s6 | BE | heat | 3 | 8,117 | 89% (80% to 103%) | can't tell |
| 7 | M3s6 | BE | heat | 7 | 3,483 | 94% (83% to 110%) | can't tell |
| 7 | M3s6 | BE | rain | 1 | 21,931 | 86% (78% to 91%) | maker made a margin |
| 7 | M3s6 | BE | rain | 3 | 7,746 | 89% (80% to 96%) | maker made a margin |
| 7 | M3s6 | BE | rain | 7 | 3,397 | 90% (75% to 101%) | can't tell |
| 10 | M3@0h | B3 | cold | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | cold | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | heat | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | heat | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | B4 | cold | 1 | 2,689 | 106% (97% to 117%) | can't tell |
| 10 | M3@0h | B4 | cold | 3 | 445 | 121% (94% to 135%) | can't tell |
| 10 | M3@0h | B4 | cold | 7 | 114 | 65% (47% to 78%) | maker made a margin |
| 10 | M3@0h | B4 | heat | 1 | 5,737 | 133% (119% to 161%) | maker lost |
| 10 | M3@0h | B4 | heat | 3 | 2,548 | 118% (103% to 142%) | maker lost |
| 10 | M3@0h | B4 | heat | 7 | 250 | 97% (82% to 136%) | can't tell |
| 10 | M3@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3@0h | B4 | rain | 3 | 0 | does not fire | does not fire |
| 10 | M3@0h | B4 | rain | 7 | 0 | does not fire | does not fire |
| 10 | M3@0h | BE | cold | 1 | 24,461 | 85% (82% to 90%) | maker made a margin |
| 10 | M3@0h | BE | cold | 3 | 8,133 | 80% (75% to 88%) | maker made a margin |
| 10 | M3@0h | BE | cold | 7 | 3,480 | 75% (65% to 89%) | maker made a margin |
| 10 | M3@0h | BE | heat | 1 | 24,476 | 92% (86% to 103%) | can't tell |
| 10 | M3@0h | BE | heat | 3 | 8,136 | 87% (77% to 104%) | can't tell |
| 10 | M3@0h | BE | heat | 7 | 3,482 | 89% (78% to 110%) | can't tell |
| 10 | M3@0h | BE | rain | 1 | 22,022 | 91% (83% to 96%) | maker made a margin |
| 10 | M3@0h | BE | rain | 3 | 7,777 | 98% (84% to 107%) | can't tell |
| 10 | M3@0h | BE | rain | 7 | 3,397 | 90% (74% to 101%) | can't tell |
| 10 | M3@12h | B2 | cold | 1 | 3,983 | 130% (122% to 136%) | maker lost |
| 10 | M3@12h | B2 | cold | 3 | 494 | 134% (117% to 156%) | maker lost |
| 10 | M3@12h | B2 | cold | 7 | 405 | 101% (84% to 112%) | can't tell |
| 10 | M3@12h | B2 | heat | 1 | 5,269 | 117% (111% to 126%) | maker lost |
| 10 | M3@12h | B2 | heat | 3 | 2,245 | 104% (93% to 119%) | can't tell |
| 10 | M3@12h | B2 | heat | 7 | 1,167 | 104% (87% to 127%) | can't tell |
| 10 | M3@12h | B2 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3@12h | B2 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3@12h | B2 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3@24h | B2 | cold | 1 | 5,679 | 148% (144% to 152%) | maker lost |
| 10 | M3@24h | B2 | cold | 3 | 901 | 146% (133% to 162%) | maker lost |
| 10 | M3@24h | B2 | cold | 7 | 703 | 111% (92% to 126%) | can't tell |
| 10 | M3@24h | B2 | heat | 1 | 7,504 | 194% (170% to 228%) | maker lost |
| 10 | M3@24h | B2 | heat | 3 | 2,810 | 181% (149% to 222%) | maker lost |
| 10 | M3@24h | B2 | heat | 7 | 1,365 | 163% (135% to 199%) | maker lost |
| 10 | M3@24h | B2 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3@24h | B2 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3@24h | B2 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3@48h | B2 | cold | 1 | 4,710 | 191% (184% to 213%) | maker lost |
| 10 | M3@48h | B2 | cold | 3 | 1,652 | 173% (167% to 193%) | maker lost |
| 10 | M3@48h | B2 | cold | 7 | 755 | 146% (131% to 160%) | maker lost |
| 10 | M3@48h | B2 | heat | 1 | 7,504 | 194% (170% to 228%) | maker lost |
| 10 | M3@48h | B2 | heat | 3 | 2,810 | 181% (149% to 222%) | maker lost |
| 10 | M3@48h | B2 | heat | 7 | 1,365 | 163% (135% to 199%) | maker lost |
| 10 | M3@48h | B2 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3@48h | B2 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3@48h | B2 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3e@0h | B3 | cold | 1 | 27 | 57% (0% to 148%) | can't tell |
| 10 | M3e@0h | B3 | cold | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | cold | 7 | 13 | 0% (0% to 0%) | maker made a margin |
| 10 | M3e@0h | B3 | heat | 1 | 27 | 49% (0% to 101%) | can't tell |
| 10 | M3e@0h | B3 | heat | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | heat | 7 | 14 | 1041% (1041% to 1041%) | maker lost |
| 10 | M3e@0h | B3 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | rain | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B3 | rain | 7 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | cold | 1 | 27 | 57% (0% to 148%) | can't tell |
| 10 | M3e@0h | B4 | cold | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | cold | 7 | 13 | 0% (0% to 0%) | maker made a margin |
| 10 | M3e@0h | B4 | heat | 1 | 27 | 49% (0% to 101%) | can't tell |
| 10 | M3e@0h | B4 | heat | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | heat | 7 | 14 | 1041% (1041% to 1041%) | maker lost |
| 10 | M3e@0h | B4 | rain | 1 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | rain | 3 | 0 | does not fire | does not fire |
| 10 | M3e@0h | B4 | rain | 7 | 0 | does not fire | does not fire |
| 10 | M3e@0h | BE | cold | 1 | 24,161 | 51% (49% to 53%) | maker made a margin |
| 10 | M3e@0h | BE | cold | 3 | 8,066 | 49% (46% to 52%) | maker made a margin |
| 10 | M3e@0h | BE | cold | 7 | 3,468 | 51% (44% to 60%) | maker made a margin |
| 10 | M3e@0h | BE | heat | 1 | 24,092 | 56% (52% to 63%) | maker made a margin |
| 10 | M3e@0h | BE | heat | 3 | 8,029 | 57% (50% to 67%) | maker made a margin |
| 10 | M3e@0h | BE | heat | 7 | 3,465 | 63% (54% to 77%) | maker made a margin |
| 10 | M3e@0h | BE | rain | 1 | 22,022 | 91% (83% to 96%) | maker made a margin |
| 10 | M3e@0h | BE | rain | 3 | 7,777 | 98% (84% to 107%) | can't tell |
| 10 | M3e@0h | BE | rain | 7 | 3,397 | 90% (74% to 101%) | can't tell |
| 10 | M3e@12h | B2 | cold | 1 | 1,088 | 118% (112% to 126%) | maker lost |
| 10 | M3e@12h | B2 | cold | 3 | 123 | 133% (80% to 157%) | can't tell |
| 10 | M3e@12h | B2 | cold | 7 | 136 | 79% (68% to 84%) | maker made a margin |
| 10 | M3e@12h | B2 | heat | 1 | 2,397 | 107% (95% to 120%) | can't tell |
| 10 | M3e@12h | B2 | heat | 3 | 1,214 | 96% (85% to 109%) | can't tell |
| 10 | M3e@12h | B2 | heat | 7 | 702 | 104% (83% to 130%) | can't tell |
| 10 | M3e@12h | B2 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3e@12h | B2 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3e@12h | B2 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3e@24h | B2 | cold | 1 | 3,535 | 138% (131% to 144%) | maker lost |
| 10 | M3e@24h | B2 | cold | 3 | 502 | 145% (130% to 156%) | maker lost |
| 10 | M3e@24h | B2 | cold | 7 | 469 | 107% (81% to 123%) | can't tell |
| 10 | M3e@24h | B2 | heat | 1 | 7,504 | 194% (170% to 228%) | maker lost |
| 10 | M3e@24h | B2 | heat | 3 | 2,810 | 181% (149% to 222%) | maker lost |
| 10 | M3e@24h | B2 | heat | 7 | 1,365 | 163% (135% to 199%) | maker lost |
| 10 | M3e@24h | B2 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3e@24h | B2 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3e@24h | B2 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3e@48h | B2 | cold | 1 | 4,710 | 191% (184% to 213%) | maker lost |
| 10 | M3e@48h | B2 | cold | 3 | 1,652 | 173% (167% to 193%) | maker lost |
| 10 | M3e@48h | B2 | cold | 7 | 755 | 146% (131% to 160%) | maker lost |
| 10 | M3e@48h | B2 | heat | 1 | 7,504 | 194% (170% to 228%) | maker lost |
| 10 | M3e@48h | B2 | heat | 3 | 2,810 | 181% (149% to 222%) | maker lost |
| 10 | M3e@48h | B2 | heat | 7 | 1,365 | 163% (135% to 199%) | maker lost |
| 10 | M3e@48h | B2 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3e@48h | B2 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3e@48h | B2 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3s6 | B3 | cold | 1 | 4,055 | 130% (121% to 137%) | maker lost |
| 10 | M3s6 | B3 | cold | 3 | 514 | 133% (116% to 155%) | maker lost |
| 10 | M3s6 | B3 | cold | 7 | 439 | 104% (85% to 115%) | can't tell |
| 10 | M3s6 | B3 | heat | 1 | 5,494 | 117% (110% to 126%) | maker lost |
| 10 | M3s6 | B3 | heat | 3 | 2,336 | 106% (95% to 121%) | can't tell |
| 10 | M3s6 | B3 | heat | 7 | 1,205 | 105% (88% to 128%) | can't tell |
| 10 | M3s6 | B3 | rain | 1 | 2,783 | 170% (146% to 189%) | maker lost |
| 10 | M3s6 | B3 | rain | 3 | 1,810 | 99% (90% to 105%) | can't tell |
| 10 | M3s6 | B3 | rain | 7 | 881 | 101% (87% to 110%) | can't tell |
| 10 | M3s6 | B4 | cold | 1 | 6,645 | 134% (123% to 145%) | maker lost |
| 10 | M3s6 | B4 | cold | 3 | 808 | 152% (124% to 181%) | maker lost |
| 10 | M3s6 | B4 | cold | 7 | 564 | 103% (87% to 122%) | can't tell |
| 10 | M3s6 | B4 | heat | 1 | 8,866 | 136% (122% to 158%) | maker lost |
| 10 | M3s6 | B4 | heat | 3 | 3,546 | 124% (110% to 151%) | maker lost |
| 10 | M3s6 | B4 | heat | 7 | 1,359 | 122% (95% to 161%) | can't tell |
| 10 | M3s6 | B4 | rain | 1 | 2,412 | 175% (144% to 201%) | maker lost |
| 10 | M3s6 | B4 | rain | 3 | 1,902 | 99% (89% to 107%) | can't tell |
| 10 | M3s6 | B4 | rain | 7 | 966 | 100% (86% to 109%) | can't tell |
| 10 | M3s6 | BE | cold | 1 | 24,465 | 88% (84% to 94%) | maker made a margin |
| 10 | M3s6 | BE | cold | 3 | 8,114 | 61% (56% to 69%) | maker made a margin |
| 10 | M3s6 | BE | cold | 7 | 3,478 | 67% (58% to 81%) | maker made a margin |
| 10 | M3s6 | BE | heat | 1 | 24,470 | 98% (91% to 109%) | can't tell |
| 10 | M3s6 | BE | heat | 3 | 8,140 | 99% (87% to 118%) | can't tell |
| 10 | M3s6 | BE | heat | 7 | 3,483 | 104% (92% to 126%) | can't tell |
| 10 | M3s6 | BE | rain | 1 | 22,024 | 80% (73% to 85%) | maker made a margin |
| 10 | M3s6 | BE | rain | 3 | 7,777 | 82% (71% to 89%) | maker made a margin |
| 10 | M3s6 | BE | rain | 7 | 3,397 | 82% (68% to 92%) | maker made a margin |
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
| 14 | M3@0h | BE | cold | 1 | 24,627 | 70% (63% to 77%) | maker made a margin |
| 14 | M3@0h | BE | cold | 3 | 8,176 | 67% (62% to 76%) | maker made a margin |
| 14 | M3@0h | BE | cold | 7 | 3,505 | 64% (56% to 77%) | maker made a margin |
| 14 | M3@0h | BE | heat | 1 | 24,624 | 101% (89% to 116%) | can't tell |
| 14 | M3@0h | BE | heat | 3 | 8,174 | 103% (90% to 123%) | can't tell |
| 14 | M3@0h | BE | heat | 7 | 3,504 | 108% (95% to 131%) | can't tell |
| 14 | M3@0h | BE | rain | 1 | 22,092 | 80% (72% to 85%) | maker made a margin |
| 14 | M3@0h | BE | rain | 3 | 7,795 | 82% (71% to 89%) | maker made a margin |
| 14 | M3@0h | BE | rain | 7 | 3,416 | 81% (67% to 91%) | maker made a margin |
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
| 14 | M3e@0h | BE | cold | 1 | 24,627 | 70% (63% to 77%) | maker made a margin |
| 14 | M3e@0h | BE | cold | 3 | 8,176 | 67% (62% to 76%) | maker made a margin |
| 14 | M3e@0h | BE | cold | 7 | 3,505 | 64% (56% to 77%) | maker made a margin |
| 14 | M3e@0h | BE | heat | 1 | 24,624 | 101% (89% to 116%) | can't tell |
| 14 | M3e@0h | BE | heat | 3 | 8,174 | 103% (90% to 123%) | can't tell |
| 14 | M3e@0h | BE | heat | 7 | 3,504 | 108% (95% to 131%) | can't tell |
| 14 | M3e@0h | BE | rain | 1 | 22,092 | 80% (72% to 85%) | maker made a margin |
| 14 | M3e@0h | BE | rain | 3 | 7,795 | 82% (71% to 89%) | maker made a margin |
| 14 | M3e@0h | BE | rain | 7 | 3,416 | 81% (67% to 91%) | maker made a margin |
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
| 14 | M3s6 | BE | cold | 1 | 24,627 | 70% (63% to 77%) | maker made a margin |
| 14 | M3s6 | BE | cold | 3 | 8,176 | 67% (62% to 76%) | maker made a margin |
| 14 | M3s6 | BE | cold | 7 | 3,505 | 64% (56% to 77%) | maker made a margin |
| 14 | M3s6 | BE | heat | 1 | 24,624 | 101% (89% to 116%) | can't tell |
| 14 | M3s6 | BE | heat | 3 | 8,174 | 103% (90% to 123%) | can't tell |
| 14 | M3s6 | BE | heat | 7 | 3,504 | 108% (95% to 131%) | can't tell |
| 14 | M3s6 | BE | rain | 1 | 22,092 | 80% (72% to 85%) | maker made a margin |
| 14 | M3s6 | BE | rain | 3 | 7,795 | 82% (71% to 89%) | maker made a margin |
| 14 | M3s6 | BE | rain | 7 | 3,416 | 81% (67% to 91%) | maker made a margin |


## What the margin costs takers: mean YES ask per $1 of payout on the same contracts (15% line, simulated)

| lead | maker | contracts | mean ask per $1 | asks at the 0.99 cap | paid back per $1 if every contract were bought |
|---|---|---|---|---|---|
| all | M0 | 736,618 | 0.176 | 0 | 85% |
| all | M2@0h | 736,618 | 0.181 | 2478 | 83% |
| all | M3@0h | 736,618 | 0.179 | 3999 | 83% |
| all | M3e@0h | 736,618 | 0.239 | 10574 | 63% |
| 1 | M0 | 104,819 | 0.175 | 0 | 86% |
| 1 | M2@0h | 104,819 | 0.183 | 656 | 82% |
| 1 | M3@0h | 104,819 | 0.179 | 815 | 84% |
| 1 | M3e@0h | 104,819 | 0.238 | 1809 | 63% |
| 2 | M0 | 104,877 | 0.175 | 0 | 86% |
| 2 | M2@0h | 104,877 | 0.185 | 634 | 81% |
| 2 | M3@0h | 104,877 | 0.181 | 814 | 83% |
| 2 | M3e@0h | 104,877 | 0.243 | 1887 | 62% |
| 3 | M0 | 104,935 | 0.175 | 0 | 85% |
| 3 | M2@0h | 104,935 | 0.185 | 617 | 81% |
| 3 | M3@0h | 104,935 | 0.184 | 842 | 81% |
| 3 | M3e@0h | 104,935 | 0.249 | 1964 | 60% |
| 5 | M0 | 105,167 | 0.176 | 0 | 85% |
| 5 | M2@0h | 105,167 | 0.180 | 473 | 83% |
| 5 | M3@0h | 105,167 | 0.183 | 759 | 82% |
| 5 | M3e@0h | 105,167 | 0.258 | 1992 | 58% |
| 7 | M0 | 105,339 | 0.176 | 0 | 85% |
| 7 | M2@0h | 105,339 | 0.177 | 98 | 85% |
| 7 | M3@0h | 105,339 | 0.181 | 565 | 83% |
| 7 | M3e@0h | 105,339 | 0.267 | 1831 | 56% |
| 10 | M0 | 105,568 | 0.177 | 0 | 84% |
| 10 | M2@0h | 105,568 | 0.177 | 0 | 84% |
| 10 | M3@0h | 105,568 | 0.169 | 204 | 89% |
| 10 | M3e@0h | 105,568 | 0.242 | 1091 | 62% |
| 14 | M0 | 105,913 | 0.178 | 0 | 84% |
| 14 | M2@0h | 105,913 | 0.178 | 0 | 84% |
| 14 | M3@0h | 105,913 | 0.178 | 0 | 84% |
| 14 | M3e@0h | 105,913 | 0.178 | 0 | 84% |


## For comparison, copied from A13 part 2 (block X, not scored again): M0 and M2 against B3 (simulated)

| lead | maker | taken by B3 | loss ratio (interval) | word |
|---|---|---|---|---|
| 1 | M0 | 25,525 | 296% (281% to 317%) | maker lost |
| 1 | M2@0h | 24,133 | 139% (103% to 162%) | maker lost |
| 2 | M0 | 25,987 | 285% (269% to 307%) | maker lost |
| 2 | M2@0h | 24,516 | 137% (104% to 158%) | maker lost |
| 3 | M0 | 26,405 | 273% (258% to 293%) | maker lost |
| 3 | M2@0h | 26,113 | 138% (109% to 155%) | maker lost |
| 5 | M0 | 26,475 | 248% (233% to 271%) | maker lost |
| 5 | M2@0h | 27,797 | 144% (119% to 160%) | maker lost |
| 7 | M0 | 26,313 | 219% (206% to 238%) | maker lost |
| 7 | M2@0h | 28,370 | 154% (143% to 160%) | maker lost |
| 10 | M0 | 24,280 | 175% (159% to 196%) | maker lost |
| 10 | M2@0h | 24,280 | 175% (159% to 196%) | maker lost |
| 14 | M0 | 0 | does not fire | does not fire |
| 14 | M2@0h | 0 | does not fire | does not fire |


## Check outputs

- `PEAK-RSS-MB 176 limit 1400 rc 0`
- `2026-11-13T01:16:48Z END feat rc=0 PEAK-RSS-MB 176 limit 1400 rc 0`
- `a13_check pre: ACCOUNTING-OK on 3 stations`
- `a13_check pre: CLOCK-OK forecast rows checked 16064061`
- `a13_check pre: DELETE-THE-FUTURE-OK rows compared 2190 cases 18`
- `a13_check pre: UNITS-OK station-days 30`
- `a13_check pre: KEYS-OK stations 20`
- `a13_check pre: PARITY-OK rows 2160`
- `a13_check pre: A13-CHECK-PRE-OK`
- `KEYS-OK A14 feature tables 20 stations; nb equals part 2 NBE_b on 1381867 rows; xb run equals MEX m0 run on 1381867 rows`
- `CLOCK-OK A14 run columns checked 18102888 (NBE maker run + 2 h + staleness, 6-hour sensitivity, B4 runs at or before the sale, MEX piece run + 6 h + staleness)`
- `UNITS-OK raw XND rows checked against the table spread 30`
- `DELETE-THE-FUTURE-OK A14 feature rows compared 561 sale days 18 station-years [('KSEA', 2023), ('KSEA', 2024), ('KPHX', 2024)]`
- `A14-CHECK-PRE-OK`
- `PEAK-RSS-MB 349 limit 1400 rc 0`
- `2026-11-13T01:17:03Z END check-pre rc=0 PEAK-RSS-MB 349 limit 1400 rc 0`
- `PEAK-RSS-MB 642 limit 1400 rc 0`
- `2026-11-13T01:17:29Z END fit rc=0 PEAK-RSS-MB 642 limit 1400 rc 0`
- `FIT-AUDIT-OK F4 heat 7 [2023, 2024] models 36`
- `PARITY-OK M3 fresh equals part 2's B3 chance on 2569189 scored rows (largest gap under 2e-6)`
- `DELETE-THE-FUTURE-CHANCE-OK scored rows compared 1675 (each: M3 at 6 runs, the 6-hour row, MEX piece at 4 staleness, M3e both sides at 4 staleness, B4)`
- `ACCOUNTING-OK station x maker cases 6`
- `CONTROL-OK cells with 2,000+ fires: 28 of 28 largest absolute mean, points: 0.17`
- `A14-CHECK-POST-OK`
- `PEAK-RSS-MB 753 limit 1400 rc 0`
- `2026-11-13T01:18:07Z END check-post rc=0 PEAK-RSS-MB 753 limit 1400 rc 0`
- `PEAK-RSS-MB 596 limit 1400 rc 0`
- `2026-11-13T01:27:06Z END score rc=0 PEAK-RSS-MB 596 limit 1400 rc 0`

Shuffled control (B4's chance shuffled; mean picked-off points per cell):

| cell | taken (last shuffle) | mean points |
|---|---|---|
| as written M3@0h B4 lead 1 | 38070 | -0.05 |
| as written M3@0h B4 lead 2 | 38434 | -0.06 |
| as written M3@0h B4 lead 3 | 38137 | +0.07 |
| as written M3@0h B4 lead 5 | 38067 | -0.04 |
| as written M3@0h B4 lead 7 | 40122 | +0.01 |
| as written M3@0h B4 lead 10 | 44132 | -0.01 |
| as written M3@0h B4 lead 14 | 17366 | -0.09 |
| as written M3e@0h B4 lead 1 | 34623 | -0.08 |
| as written M3e@0h B4 lead 2 | 34291 | -0.03 |
| as written M3e@0h B4 lead 3 | 34369 | +0.02 |
| as written M3e@0h B4 lead 5 | 33611 | -0.02 |
| as written M3e@0h B4 lead 7 | 33346 | -0.00 |
| as written M3e@0h B4 lead 10 | 35177 | +0.03 |
| as written M3e@0h B4 lead 14 | 17357 | -0.00 |
| A14b rows M3@0h B4 lead 1 | 33056 | -0.05 |
| A14b rows M3@0h B4 lead 2 | 33109 | -0.04 |
| A14b rows M3@0h B4 lead 3 | 32914 | +0.06 |
| A14b rows M3@0h B4 lead 5 | 32510 | -0.04 |
| A14b rows M3@0h B4 lead 7 | 34524 | -0.04 |
| A14b rows M3@0h B4 lead 10 | 41168 | -0.04 |
| A14b rows M3@0h B4 lead 14 | 14728 | -0.03 |
| A14b rows M3e@0h B4 lead 1 | 27227 | -0.10 |
| A14b rows M3e@0h B4 lead 2 | 27077 | -0.17 |
| A14b rows M3e@0h B4 lead 3 | 26910 | -0.04 |
| A14b rows M3e@0h B4 lead 5 | 25760 | -0.02 |
| A14b rows M3e@0h B4 lead 7 | 26934 | +0.07 |
| A14b rows M3e@0h B4 lead 10 | 32322 | -0.08 |
| A14b rows M3e@0h B4 lead 14 | 14871 | +0.05 |

