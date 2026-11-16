# REPORT A15: a quote priced from both public forecasts together (M4) and the same with half the markup (M4h) (draft, written by a15_table.py)

**Not tested:** any buyer with forecasts not in this data: the European model (ECMWF), member-level ensembles (any model), paid forecast services, the 07Z and 19Z National Blend runs, and the 06Z and 18Z short-range (MAV) runs. A buyer holding those could do better than any buyer here.

**Simulation only.** No real maker, buyer, fill or trade. Every number below is simulated on past public weather data at 20 US stations. Nothing here is a price that works or a maker that agreed.

## The answer first

- **M4 (priced from both forecasts, full markup)** passes all three marks (K1 no buyer here beats it, K2 a taker who buys everything gets 85 cents or more back per dollar, K3 the maker keeps a margin) at leads: **none** (simulated).
  - Fails at: lead 1: K1, K2; lead 2: K1, K2; lead 3: K1, K2; lead 5: K1, K2; lead 7: K1; lead 10: K1, K2; lead 14: K2 (simulated).
  - K1, buyers B3, B5, B6, B7: 60 failing cell(s) in all (simulated); lead 1: heat 1d B6: 4,039 taken, 113% (110% to 117%); heat 3d B6: 1,511 taken, 117% (114% to 122%); heat 7d B6: 778 taken, 135% (127% to 142%); cold 1d B6: 2,232 taken, 112% (109% to 114%); cold 3d B6: 866 taken, 115% (112% to 119%); cold 7d B6: 468 taken, 117% (110% to 126%); rain 1d B3: 1,014 taken, 164% (146% to 175%); rain 1d B6: 2,331 taken, 146% (140% to 151%); rain 1d B7: 1,411 taken, 132% (125% to 139%); rain 3d B3: 654 taken, 164% (135% to 194%); rain 3d B6: 913 taken, 135% (128% to 144%); rain 7d B6: 383 taken, 146% (125% to 165%); lead 2: heat 1d B6: 3,647 taken, 111% (107% to 115%); heat 3d B6: 1,453 taken, 114% (109% to 120%); heat 7d B6: 714 taken, 126% (113% to 137%); cold 1d B6: 2,007 taken, 110% (108% to 113%); cold 3d B6: 797 taken, 113% (108% to 117%); cold 7d B6: 458 taken, 113% (106% to 121%); rain 1d B3: 991 taken, 160% (137% to 184%); rain 1d B6: 1,905 taken, 130% (121% to 137%); rain 1d B7: 1,457 taken, 123% (120% to 127%); rain 3d B3: 719 taken, 168% (153% to 187%); rain 3d B6: 644 taken, 135% (127% to 144%); rain 7d B3: 351 taken, 124% (102% to 144%); rain 7d B6: 379 taken, 148% (118% to 173%); lead 3: heat 1d B6: 2,730 taken, 112% (108% to 116%); heat 3d B6: 1,305 taken, 111% (106% to 116%); heat 7d B3: 474 taken, 113% (101% to 125%); heat 7d B6: 664 taken, 119% (110% to 130%); cold 3d B6: 682 taken, 111% (107% to 114%); rain 1d B3: 1,252 taken, 158% (149% to 171%); rain 1d B5: 1,433 taken, 106% (101% to 113%); rain 1d B6: 585 taken, 126% (120% to 135%); rain 3d B3: 867 taken, 163% (141% to 188%); rain 3d B6: 244 taken, 131% (118% to 149%); rain 7d B3: 464 taken, 126% (104% to 138%); rain 7d B6: 269 taken, 130% (103% to 148%); lead 5: heat 1d B6: 253 taken, 135% (131% to 141%); heat 3d B3: 1,741 taken, 112% (102% to 123%); heat 3d B6: 266 taken, 122% (116% to 129%); heat 7d B3: 524 taken, 114% (101% to 122%); heat 7d B6: 168 taken, 129% (113% to 143%); rain 1d B3: 1,559 taken, 142% (128% to 156%); rain 1d B5: 1,604 taken, 106% (100% to 117%); rain 3d B3: 1,007 taken, 143% (127% to 152%); rain 3d B6: 809 taken, 139% (127% to 151%); rain 7d B3: 458 taken, 147% (107% to 169%); rain 7d B6: 1,016 taken, 132% (103% to 160%); lead 7: heat 1d B3: 5,522 taken, 114% (107% to 123%); heat 1d B6: 5,360 taken, 128% (119% to 146%); heat 3d B3: 2,213 taken, 120% (114% to 129%); heat 3d B6: 2,661 taken, 132% (118% to 155%); heat 7d B3: 630 taken, 121% (112% to 136%); heat 7d B6: 921 taken, 140% (118% to 172%); cold 1d B6: 1,066 taken, 149% (138% to 163%); cold 3d B6: 650 taken, 138% (119% to 155%); cold 7d B3: 395 taken, 127% (108% to 154%); cold 7d B6: 434 taken, 157% (125% to 197%); rain 3d B3: 596 taken, 117% (108% to 127%); lead 10: rain 1d B3: 554 taken, 128% (109% to 148%).
  - How long the quote can stay open (K4, every hazard and window must hold): lead 1: 0 h, lead 2: 0 h, lead 3: 0 h, lead 5: 0 h, lead 7: 0 h, lead 10: 0 h, lead 14: 48 h (simulated).
- **M4h (same chance, half the markup)** passes all three marks (K1 no buyer here beats it, K2 a taker who buys everything gets 85 cents or more back per dollar, K3 the maker keeps a margin) at leads: **[14]** (simulated).
  - Fails at: lead 1: K1; lead 2: K1; lead 3: K1; lead 5: K1; lead 7: K1, K3; lead 10: K1 (simulated).
  - K1, buyers B3, B5, B6, B7: 59 failing cell(s) in all (simulated); lead 1: heat 1d B6: 4,253 taken, 115% (111% to 119%); heat 3d B6: 1,586 taken, 119% (115% to 124%); heat 7d B6: 860 taken, 135% (129% to 141%); cold 1d B6: 2,588 taken, 113% (111% to 116%); cold 3d B6: 963 taken, 116% (113% to 120%); cold 7d B6: 521 taken, 117% (109% to 125%); rain 1d B3: 1,923 taken, 177% (158% to 188%); rain 1d B6: 2,652 taken, 152% (144% to 159%); rain 3d B6: 1,019 taken, 139% (129% to 150%); rain 7d B6: 624 taken, 131% (117% to 143%); lead 2: heat 1d B6: 4,034 taken, 112% (108% to 116%); heat 3d B6: 1,581 taken, 116% (110% to 122%); heat 7d B6: 817 taken, 126% (113% to 138%); cold 1d B6: 2,580 taken, 111% (107% to 114%); cold 3d B6: 925 taken, 113% (109% to 117%); cold 7d B6: 525 taken, 115% (111% to 119%); rain 1d B3: 1,960 taken, 183% (160% to 200%); rain 1d B6: 2,319 taken, 137% (128% to 145%); rain 3d B6: 830 taken, 142% (131% to 153%); rain 7d B6: 618 taken, 130% (111% to 143%); lead 3: heat 1d B6: 3,541 taken, 110% (106% to 115%); heat 3d B6: 1,520 taken, 112% (106% to 118%); heat 7d B3: 866 taken, 113% (102% to 127%); heat 7d B6: 812 taken, 119% (110% to 130%); cold 1d B6: 1,856 taken, 107% (105% to 110%); cold 3d B6: 848 taken, 111% (109% to 113%); rain 1d B3: 2,372 taken, 173% (162% to 182%); rain 1d B6: 1,043 taken, 134% (128% to 141%); rain 3d B6: 425 taken, 145% (130% to 172%); rain 7d B6: 411 taken, 135% (112% to 149%); lead 5: heat 1d B3: 5,872 taken, 109% (101% to 118%); heat 1d B6: 827 taken, 135% (131% to 142%); heat 3d B3: 2,571 taken, 114% (101% to 129%); heat 3d B6: 714 taken, 121% (116% to 132%); heat 7d B3: 886 taken, 119% (107% to 135%); heat 7d B6: 421 taken, 119% (112% to 125%); rain 1d B3: 3,038 taken, 160% (148% to 169%); rain 1d B6: 286 taken, 202% (171% to 287%); rain 3d B3: 1,625 taken, 161% (142% to 172%); rain 3d B6: 1,721 taken, 160% (142% to 173%); rain 7d B3: 1,049 taken, 153% (117% to 179%); lead 7: heat 1d B3: 7,542 taken, 118% (110% to 128%); heat 1d B6: 11,087 taken, 124% (113% to 144%); heat 3d B3: 3,054 taken, 127% (119% to 139%); heat 3d B6: 4,246 taken, 134% (117% to 163%); heat 7d B3: 1,001 taken, 129% (120% to 145%); heat 7d B6: 1,633 taken, 145% (128% to 183%); cold 1d B3: 6,133 taken, 107% (105% to 109%); cold 3d B3: 1,503 taken, 112% (106% to 121%); cold 3d B6: 2,425 taken, 114% (101% to 126%); cold 7d B3: 705 taken, 128% (109% to 154%); cold 7d B6: 1,070 taken, 140% (116% to 180%); rain 1d B3: 1,859 taken, 114% (102% to 122%); rain 3d B3: 801 taken, 128% (115% to 141%); lead 10: heat 1d B6: 11,773 taken, 119% (106% to 152%); heat 3d B6: 3,525 taken, 135% (111% to 212%); heat 7d B6: 1,724 taken, 132% (112% to 183%); rain 1d B3: 981 taken, 140% (120% to 161%); rain 3d B6: 4,319 taken, 115% (101% to 126%).
  - How long the quote can stay open (K4, every hazard and window must hold): lead 1: 0 h, lead 2: 0 h, lead 3: 0 h, lead 5: 0 h, lead 7: 0 h, lead 10: 0 h, lead 14: 48 h (simulated).

## What a taker gets back (simulated)

- A taker who buys every contract (BE), pooled loss ratio: lead 1: M4 82%, M4h 90%, lead 2: M4 81%, M4h 89%, lead 3: M4 81%, M4h 89%, lead 5: M4 84%, M4h 92%, lead 7: M4 86%, M4h 95%, lead 10: M4 84%, M4h 93%, lead 14: M4 84%, M4h 92% (simulated).
- Mean YES ask per $1 of payout, all leads, same contracts: M0 0.176, M3@0h 0.179, M3e@0h 0.239, M4 0.179, M4h 0.163 (simulated).

## How sure

- Intervals resample four label years (2023 to 2026, the last partial). They are weak. A mark that holds means "can't tell or better", not proof of a margin.
- K1 needs every hazard and window to hold, so it can fail at a lead by chance alone (A14c); the failing cells and their sizes are listed above.
- Contracts sold after the Blend archive ends (2026-05-05) are left out (A14b rule 1): 107,575 pooled rows (15% line).

## Checks that ran (outputs as logged)

- `CLOCK-OK A15 run columns checked 16219639 (Blend run + 2 h + staleness, MEX run + 6 h + staleness, B6 runs at or before the sale, MAV run + 6 h); B5/B7 saved runs equal the newest run at or before the sale on 3671359 rows`
- `join heat 1d scored 592053 | MEX saved 592053 joined 592053 covered 422895 | MAV saved 1565217 joined 253737 covered 169158`
- `join heat 3d scored 196980 | MEX saved 196980 joined 196980 covered 140700 | MAV saved 521586 joined 84420 covered 56280`
- `join heat 7d scored 84000 | MEX saved 84000 joined 84000 covered 60000 | MAV no file`
- `join cold 1d scored 592053 | MEX saved 592053 joined 592053 covered 422895 | MAV saved 1565217 joined 253737 covered 253677`
- `join cold 3d scored 196980 | MEX saved 196980 joined 196980 covered 140700 | MAV saved 521556 joined 84420 covered 84420`
- `join cold 7d scored 84000 | MEX saved 84000 joined 84000 covered 60000 | MAV no file`
- `join rain 1d scored 549955 | MEX saved 549955 joined 549955 covered 314260 | MAV saved 1405713 joined 235695 covered 157082`
- `join rain 3d scored 190820 | MEX saved 190820 joined 190820 covered 109040 | MAV saved 484536 joined 81780 covered 54466`
- `join rain 7d scored 82348 | MEX saved 82348 joined 82348 covered 47056 | MAV no file`
- `JOIN-OK B5 (MEX) saved/joined/covered [2569189, 2569189, 1717546] B7 (MAV) saved/joined/covered [6063825, 993789, 775083] (each saved chance joins to at most one scored row)`
- `FILL-OK every stored F4 model uses A14b rule 2 (feature): 36 models`
- `A15-CHECK-PRE-OK`
- `PEAK-RSS-MB 290 limit 1400 rc 0`
- `2026-11-13T02:20:18Z END check-pre rc=0 PEAK-RSS-MB 290 limit 1400 rc 0`
- `PEAK-RSS-MB 890 limit 1400 rc 0`
- `2026-11-13T02:20:45Z END fit rc=0 PEAK-RSS-MB 890 limit 1400 rc 0`
- `PARITY-OK fresh M4 (Blend run + 2 h, MEX run + 6 h) equals A14's saved F4 on 2569189 scored rows (largest gap under 2e-6)`
- `CLOCK-OK A15 chance-file run columns checked 26685679`
- `FIT-AUDIT-OK B6 heat 7 leads [1, 2] models 216`
- `DELETE-THE-FUTURE-CHANCE-OK scored rows compared 1675 (each: fresh M4, stale M4 at 12, 24, 48 h, B6) station-years [('KSEA', 2023), ('KSEA', 2024), ('KPHX', 2024)]`
- `ACCOUNTING-OK station x maker cases 6`
- `CONTROL-OK cells with 2,000+ fires: 42 of 56 largest absolute mean, points: 0.17`
- `A15-CHECK-POST-OK`
- `PEAK-RSS-MB 529 limit 1400 rc 0`
- `2026-11-13T02:21:17Z END check-post rc=0 PEAK-RSS-MB 529 limit 1400 rc 0`
- `PEAK-RSS-MB 579 limit 1400 rc 0`
- `2026-11-13T02:30:50Z END score rc=0 PEAK-RSS-MB 579 limit 1400 rc 0`

Real scorer runs: 1. Peak memory of any step: 890 MB (limit 1,400).

## Not done

- NO-side rows and the 5% and 40% lines are in score.json, secondary, not read for any mark.
- B4 against M4@0h is a code check only (the maker's own chance).
- The PRICING-WALKFORWARD.md section is for the seat to write.
