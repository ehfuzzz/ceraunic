# Settlement check on NASA POWER: grid data against one station

Simulated demo research. Nothing here is live, and no real money is involved.

The rules were written before any number was computed: `.planning/SETTLEMENT-BACKTEST-POWER-RULES.md`. They are the first study's rules (`SETTLEMENT-BACKTEST.md`). One change was made after the first POWER run, and it is dated in that file. The first study's stations were restored so the two studies differ only in the grid source. That change was made for comparability, not because of any result.

Throughout this file, "grid" on the new side means **NASA POWER: daily values, one grid cell of 0.5 by 0.625 degrees (about 50 km)**. That is coarser than the first run's source.

## Answer first

- **Settling on NASA POWER grid data would often pay differently from settling on the nearest station.** On the same stations as the first run, the gap is bigger than with the first run's finer grid for heat, cold and snow. It is about the same for rain.
- **Same stations, old grid then NASA POWER. Disagreement on the days at least one source pays:**
  - heat 49% then 66%
  - cold 41% then 57%
  - wet day 66% then 63% (day label lined up)
  - dry week 53% then 55% (lined up)
  - snow (New York only) 36% then 46%
- **Mismatch over all days:**
  - heat 5.3% then 7.0%
  - cold 5.9% then 8.4%
  - wet day 8.9% then 7.5% (lined up)
  - dry week 12.0% then 12.2% (lined up)
- **When the station pays, the grid also pays:**
  - heat 53% then 34%
  - cold 82% then 63%
  - wet day 57% then 54% (lined up)
  - dry week 51% then 47% (lined up)
  - snow 89% then 82%
- **Readings under the fixed rules:**
  - Heat: does not track.
  - Cold: partly.
  - Wet day: partly.
  - Dry week: does not track.
  - Snow day: drops from "tracks the station" to "partly". This is New York only.
  - Burst contracts: cannot be checked on daily data.
- **Almost all of the earlier old-to-new move came from the grid, not the station change.** On heat, the share of pay days in disagreement rose 22.5 points in the first POWER run. 17.7 of those points come from the grid and 4.9 from the different stations. On cold it was 15.3 from the grid and 2.5 from the stations. On rain the station change moved things by about 1 to 2 points either way. See the table "How much of the move came from the grid".
- **Much of the temperature gap is level, not timing.** A cell about 50 km wide often includes sea or higher ground. New York's cell reads 2.5 °C cooler on highs than Central Park, so with the station's line it pays on 3% of the station's hot days (first run 67%). Sydney's cell reads 1.7 °C warmer on lows, giving 2% (first run 84%). With the grid's own percentile as its line (descriptive, as in the first run), heat comes back to 78% and cold to 79%. That is close to the first run's 80% and 81%.
- **Stations disagree with each other too.** A second station near the same city pays on 71% of the first station's wet days. On those same days the grid pays on 52%.
- **A mismatch does not say which source is right.** This test cannot say which one is.
- **Coverage is now the same as the first run:** 37 of 80 city-and-contract rows can be tested. Seoul and Lagos have no testable row, as before. In every row the station, line, testable days and station pay days match the first run exactly.

## What was redone, and what was not

- Redone, same code path (`.planning/settlement-scripts/backtest_power_first.py`, a copy of `backtest.py` with only the inputs swapped; the originals are unchanged):
  - all five daily contracts, the pooled results and both kinds of interval
  - the shift test and the lined-up day
  - rain sanity flags and the own-percentile extra
  - the second-station control and the Miami airport sensitivity run
- Left out: **rain bursts** and the "finer data" follow-up. Both need hourly values, and POWER is daily only.
- Station data:
  - 14 station files were fetched once each from NCEI's public by-station service, 6 s apart, 6.15 MB in total: the first study's 7 main picks that were not fully on disk, its 6 second stations, and the Miami airport station. They are cached under `data/cache/wxprice/ghcn_station/` (2015-01-01 to 2025-10-31; TMAX, TMIN, PRCP, SNOW; empty quality flag only). The script is `.planning/settlement-scripts/fetch_stations_power.py`.
  - The other 9 cities use `data/cache/wxprice/ghcn_ncei/`, which holds the first study's station for all four elements there.

### Headline: same stations, old grid beside NASA POWER

Every row uses the first study's station, so the only difference is the grid. Old = the first run's finer, non-cleared grid at the city point. New = NASA POWER, one cell about 50 km wide, daily. Cells read "old / new". The intervals are 95%: months, and cities + months.

| Contract | Cities | Mismatch, all days (months) | Disagree share of pay days (months; cities + months) | P(grid pays given station pays) (months; cities + months) | P(station pays given grid pays) (months) |
|---|---|---|---|---|---|
| Heat (as dated) | 7 / 7 | 5.3% (4.2-6.3%) / 7.0% (5.6-8.5%) | 49% (45-53%; 32-67%) / 66% (63-70%; 43-86%) | 53% (48-58%; 34-72%) / 34% (30-38%; 14-60%) | 93% (91-95%) / 94% (93-95%) |
| Cold (as dated) | 8 / 8 | 5.9% (5.0-6.9%) / 8.4% (7.2-9.6%) | 41% (38-45%; 34-49%) / 57% (52-63%; 43-71%) | 82% (79-84%; 67-93%) / 63% (56-68%; 36-87%) | 67% (63-71%) / 58% (52-63%) |
| Wet day (as dated) | 12 / 12 | 10.0% (9.6-10.5%) / 8.9% (8.6-9.3%) | 71% (70-73%; 60-80%) / 71% (70-72%; 62-79%) | 49% (47-51%; 38-60%) / 45% (43-47%; 32-56%) | 40% (39-42%) / 45% (43-47%) |
| Wet day (lined up) | 12 / 12 | 8.9% (8.5-9.3%) / 7.5% (7.2-7.8%) | 66% (64-67%; 56-73%) / 63% (62-65%; 57-70%) | 57% (55-59%; 48-65%) / 54% (52-56%; 43-63%) | 46% (44-48%) / 54% (52-55%) |
| Dry week (as dated) | 9 / 9 | 12.3% (11.5-13.1%) / 12.5% (11.7-13.3%) | 54% (51-56%; 41-71%) / 56% (54-59%; 43-74%) | 50% (47-53%; 32-64%) / 47% (44-49%; 27-60%) | 85% (83-87%) / 89% (87-91%) |
| Dry week (lined up) | 9 / 9 | 12.0% (11.2-12.8%) / 12.2% (11.4-13.0%) | 53% (50-55%; 41-69%) / 55% (53-58%; 42-74%) | 51% (48-54%; 33-64%) / 47% (45-50%; 27-61%) | 87% (85-89%) / 90% (88-92%) |
| Snow day (as dated) | 1 / 1 | 1.1% (0.7-1.7%) / 1.6% (1.1-2.2%) | 36% (25-47%; 25-47%) / 46% (38-55%; 37-55%) | 89% (83-95%; 83-95%) / 82% (73-91%; 72-91%) | 70% (58-81%) / 61% (52-69%) |

Without stations whose rain failed a sanity check (as dated), P(grid pays given station pays): Wet day 57% over 7 cities / 46% over 4 cities; Dry week 50% over 6 cities / 51% over 4 cities. The rain flags compare the station with the grid, so a flag can change with the grid.

### Reading against the fixed rules (lower months bound on P(grid pays | station pays), best of as dated and lined up)

| Contract | First run | NASA POWER, same stations | NASA POWER, stations on disk (side run) |
|---|---|---|---|
| Heat | 48% = does not track | 30% = does not track | 26% = does not track |
| Cold | 79% = partly | 56% = partly | 56% = partly |
| Wet day | 55% = partly | 52% = partly | 53% = partly |
| Dry week | 48% = does not track | 45% = does not track | 46% = does not track |
| Snow day | 83% = tracks the station | 73% = partly | 73% = partly |
| Burst contracts | New York 36%, Miami 11% = cannot settle on that data | not available on daily data | not available on daily data |

### How much of the move came from the grid, and how much from the stations

Pooled, as dated (wet and dry lined up). Grid effect = same stations, old grid to POWER. Station effect = POWER on both sides, first study's stations to the stations on disk (the earlier side run). The two add up to the earlier old-to-new move.

| Contract | Measure | First run | POWER, same stations | POWER, stations on disk | Grid effect | Station effect |
|---|---|---|---|---|---|---|
| Heat | Disagree share of pay days | 48.8% | 66.5% | 71.3% | +17.7 pts | +4.9 pts |
| Heat | Mismatch, all days | 5.3% | 7.0% | 8.4% | +1.8 pts | +1.3 pts |
| Heat | P(grid given station) | 53.2% | 34.2% | 29.3% | -19.0 pts | -4.9 pts |
| Cold | Disagree share of pay days | 41.4% | 56.7% | 59.2% | +15.3 pts | +2.5 pts |
| Cold | Mismatch, all days | 5.9% | 8.4% | 9.2% | +2.5 pts | +0.8 pts |
| Cold | P(grid given station) | 81.6% | 62.8% | 62.3% | -18.8 pts | -0.5 pts |
| Wet day | Disagree share of pay days | 65.8% | 63.0% | 63.3% | -2.8 pts | +0.3 pts |
| Wet day | Mismatch, all days | 8.9% | 7.5% | 8.5% | -1.4 pts | +1.0 pts |
| Wet day | P(grid given station) | 57.0% | 54.3% | 54.9% | -2.7 pts | +0.6 pts |
| Dry week | Disagree share of pay days | 52.9% | 55.0% | 53.7% | +2.2 pts | -1.4 pts |
| Dry week | Mismatch, all days | 12.0% | 12.2% | 12.7% | +0.2 pts | +0.5 pts |
| Dry week | P(grid given station) | 50.8% | 47.2% | 49.0% | -3.6 pts | +1.8 pts |
| Snow day | Disagree share of pay days | 35.7% | 46.0% | 46.0% | +10.3 pts | +0.0 pts |
| Snow day | Mismatch, all days | 1.1% | 1.6% | 1.6% | +0.5 pts | +0.0 pts |
| Snow day | P(grid given station) | 89.0% | 82.4% | 82.4% | -6.6 pts | +0.0 pts |

### Second station near the same city (control), same days

| Contract | Cities | Second station pays, given first pays (old / new run) | Grid pays, given first pays (old grid / POWER) | Mismatch all days: second station (old / new) | Mismatch all days: grid (old / POWER) |
|---|---|---|---|---|---|
| Heat | 6 / 6 | 76% / 76% | 53% (49-57%) / 32% (29-36%) | 4.5% / 4.5% | 5.2% / 7.2% |
| Cold | 6 / 6 | 97% / 97% | 91% (89-92%) / 57% (51-63%) | 6.4% / 6.4% | 6.1% / 9.1% |
| Wet day | 6 / 6 | 71% / 71% | 58% (55-60%) / 52% (49-54%) | 5.1% / 5.1% | 6.7% / 6.1% |
| Dry week | 6 / 6 | 86% / 86% | 56% (53-60%) / 55% (52-58%) | 6.9% / 6.9% | 12.0% / 11.7% |
| Snow day | 1 / 1 | 71% / 71% | 90% (84-96%) / 82% (73-91%) | 1.6% / 1.6% | 1.1% / 1.6% |

The second-station column is station against station, so it should match the first run. Small gaps come from the rows the run can use.

### Miami airport instead of Cape Florida (sensitivity), old grid / POWER

| Contract | Mismatch | P(grid pays given station pays) |
|---|---|---|
| Heat | 14.7% / 15.7% | 7% / 0% (0-0%) |
| Cold | 3.2% / 8.8% | 80% / 23% (18-28%) |
| Wet day | 13.2% / 11.6% | 43% / 40% (35-45%) |
| Dry week | 15.6% / 13.9% | 15% / 22% (16-29%) |
| Snow day | not applicable | |

### Extra, descriptive: heat and cold with the grid's own percentile as its line

| Contract | First run | NASA POWER, same stations |
|---|---|---|
| Heat | 80% (76-82%), 7 cities | 78% (74-81%; 69-87%), 7 cities |
| Cold | 81% (79-83%), 8 cities | 79% (75-81%; 72-85%), 8 cities |

### Every city and contract, same stations

Shift 0. The station, line, testable days and station pay days are identical to the first run in all 80 rows and the Miami airport rows (checked). Intervals are for the POWER run, block bootstrap by year-month.

| City | Contract | Line | Station | Old: mismatch, P(grid given station) | New: mismatch (95%) | New: P(grid given station) (95%) | New: base grid / station | New: grid minus station | Lined-up k, new |
|---|---|---|---|---|---|---|---|---|---|
| london | Heat | | UKM00003772 | not enough data: TMAX coverage 40% under 70% | | | | | |
| london | Cold | | UKM00003772 | not enough data: TMIN coverage 46% under 70% | | | | | |
| london | Wet day | 10.0 mm | UKM00003772 | 6.7%, 27% | 6.3% (5.3-7.3%) | 24% (17-31%) | 4.0% / 4.5% | +0.27 | +1: 39% |
| london | Dry week | 1.0 mm | UKM00003772 | 11.3%, 52% | 14.1% (11.5-16.9%) | 35% (28-42%) | 8.0% / 19.8% | +0.27 | +1: 35% |
| london | Snow day | | UKM00003772 | not enough data: SNOW coverage 0% under 70% | | | | | |
| paris | Heat | 28.5 C | FRM00007156 | 4.7%, 54% | 5.8% (4.2-7.6%) | 43% (36-50%) | 4.3% / 10.1% | -1.34 | +0: 43% |
| paris | Cold | 2.2 C | FRM00007156 | 8.0%, 98% | 11.5% (8.9-14.1%) | 99% (97-100%) | 21.4% / 10.2% | -2.63 | +0: 99% |
| paris | Wet day | 10.0 mm | FRM00007156 | 7.6%, 23% | 6.9% (5.9-7.9%) | 22% (16-28%) | 4.2% / 4.9% | +0.09 | +1: 48% |
| paris | Dry week | 1.0 mm | FRM00007156 | 12.7%, 51% | 10.4% (8.3-12.7%) | 54% (46-61%) | 12.0% / 19.8% | +0.09 | +1: 56% |
| paris | Snow day | | FRM00007156 | not enough data: SNOW coverage 0% under 70% | | | | | |
| madrid | Heat | 34.6 C | SP000003195 | 1.7%, 91% | 1.9% (1.2-2.5%) | 93% (89-96%) | 10.7% / 10.3% | -0.42 | +0: 93% |
| madrid | Cold | 2.9 C | SP000003195 | 8.6%, 97% | 18.2% (14.8-21.8%) | 100% (100-100%) | 28.3% / 10.1% | -3.24 | +0: 100% |
| madrid (rain flag) | Wet day | 10.0 mm | SP000003195 | 3.7%, 49% | 3.2% (2.6-3.8%) | 53% (44-61%) | 3.4% / 3.8% | +0.09 | +0: 53% |
| madrid (rain flag) | Dry week | 1.0 mm | SP000003195 | 16.7%, 75% | 15.6% (13.1-18.2%) | 72% (67-76%) | 37.4% / 50.0% | +0.09 | +0: 72% |
| madrid | Snow day | | SP000003195 | not enough data: SNOW coverage 0% under 70% | | | | | |
| tokyo | Heat | 32.4 C | JA000047670 | 4.3%, 64% | 5.0% (3.3-6.9%) | 53% (43-61%) | 5.5% / 10.2% | -0.72 | +0: 53% |
| tokyo | Cold | | JA000047670 | not enough data: TMIN coverage 57% under 70% | | | | | |
| tokyo (rain flag) | Wet day | 10.0 mm | JA000047670 | 8.1%, 67% | 8.6% (7.4-9.9%) | 70% (65-75%) | 13.4% / 12.1% | +0.05 | +0: 70% |
| tokyo (rain flag) | Dry week | 1.0 mm | JA000047670 | 11.6%, 47% | 13.0% (10.4-15.7%) | 37% (29-44%) | 7.7% / 19.7% | +0.05 | +0: 37% |
| tokyo | Snow day | | JA000047670 | not enough data: SNOW coverage 0% under 70% | | | | | |
| seoul | Heat | | KSM00047108 | not enough data: TMAX coverage 22% under 70% | | | | | |
| seoul | Cold | | KSM00047108 | not enough data: TMIN coverage 56% under 70% | | | | | |
| seoul | Wet day | | KSM00047108 | not enough data: PRCP coverage 29% under 70% | | | | | |
| seoul | Dry week | | KSM00047108 | not enough data: PRCP coverage 29% under 70% | | | | | |
| seoul | Snow day | | KSM00047108 | not enough data: SNOW coverage 0% under 70% | | | | | |
| singapore | Heat | | SNM00048698 | not enough data: TMAX coverage 19% under 70% | | | | | |
| singapore | Cold | | SNM00048698 | not enough data: TMIN coverage 52% under 70% | | | | | |
| singapore (rain flag) | Wet day | 10.0 mm | SNM00048698 | 33.8%, 45% | 27.4% (24.9-29.8%) | 47% (43-52%) | 26.5% / 17.9% | +2.9 | +1: 63% |
| singapore (rain flag) | Dry week | 1.0 mm | SNM00048698 | 10.3%, 1% | 9.9% (7.3-13.0%) | 4% (0-10%) | 0.5% / 10.4% | +2.9 | +1: 5% |
| singapore | Snow day | | SNM00048698 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |
| mumbai | Heat | | IN012070800 | not enough data: TMAX coverage 13% under 70% | | | | | |
| mumbai | Cold | 17.6 C | IN012070800 | 6.3%, 40% | 7.0% (5.0-9.1%) | 84% (76-91%) | 13.8% / 10.0% | -0.59 | +0: 84% |
| mumbai | Wet day | | IN012070800 | not enough data: PRCP coverage 34% under 70% | | | | | |
| mumbai | Dry week | | IN012070800 | not enough data: PRCP coverage 34% under 70% | | | | | |
| mumbai | Snow day | | IN012070800 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |
| delhi | Heat | | IN022021900 | not enough data: TMAX coverage 63% under 70% | | | | | |
| delhi | Cold | 7.6 C | IN022021900 | 4.4%, 62% | 5.5% (3.7-7.3%) | 77% (69-83%) | 11.0% / 10.3% | +0.29 | +0: 77% |
| delhi | Wet day | | IN022021900 | not enough data: PRCP coverage 25% under 70% | | | | | |
| delhi | Dry week | | IN022021900 | not enough data: PRCP coverage 25% under 70% | | | | | |
| delhi | Snow day | | IN022021900 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |
| dubai | Heat | | AEM00041194 | not enough data: TMAX coverage 65% under 70% | | | | | |
| dubai | Cold | | AEM00041194 | not enough data: TMIN coverage 55% under 70% | | | | | |
| dubai (rain flag) | Wet day | 10.0 mm | AEM00041194 | 0.8%, 30% | 1.3% (0.7-1.9%) | 25% (7-46%) | 0.9% / 0.6% | +0.17 | +1: 60% |
| dubai | Dry week | | AEM00041194 | not enough data: only 52% of days have a complete input window | | | | | |
| dubai | Snow day | | AEM00041194 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |
| sydney | Heat | 30.2 C | ASN00066037 | 5.9%, 43% | 7.7% (6.2-9.3%) | 24% (19-30%) | 2.5% / 10.0% | -2.01 | +0: 24% |
| sydney | Cold | 8.4 C | ASN00066037 | 7.9%, 84% | 9.9% (7.3-12.7%) | 2% (1-4%) | 0.2% / 10.1% | +1.71 | +0: 2% |
| sydney | Wet day | 10.0 mm | ASN00066037 | 9.0%, 41% | 9.2% (8.0-10.4%) | 36% (30-41%) | 6.5% / 9.2% | -0.87 | +1: 47% |
| sydney | Dry week | 1.0 mm | ASN00066037 | 13.9%, 52% | 13.2% (11.2-15.3%) | 62% (53-70%) | 18.8% / 23.4% | -0.87 | +1: 64% |
| sydney | Snow day | | ASN00066037 | not applicable: fewer than 11 snow days in sample (model or station; max 1) | | | | | |
| saopaulo | Heat | | BR00E3-0520 | not enough data: TMAX coverage 18% under 70% | | | | | |
| saopaulo | Cold | | BR00E3-0520 | not enough data: TMIN coverage 30% under 70% | | | | | |
| saopaulo (rain flag) | Wet day | 10.0 mm | BR00E3-0520 | 15.7%, 37% | 13.5% (11.4-15.7%) | 38% (32-44%) | 11.2% / 9.3% | +0.82 | +1: 58% |
| saopaulo | Dry week | | BR00E3-0520 | not enough data: only 54% of days have a complete input window | | | | | |
| saopaulo | Snow day | | BR00E3-0520 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |
| lagos | Heat | | NIM00065201 | not enough data: TMAX coverage 60% under 70% | | | | | |
| lagos | Cold | | NIM00065201 | not enough data: TMIN coverage 63% under 70% | | | | | |
| lagos | Wet day | | NIM00065201 | not enough data: PRCP coverage 14% under 70% | | | | | |
| lagos | Dry week | | NIM00065201 | not enough data: PRCP coverage 14% under 70% | | | | | |
| lagos | Snow day | | NIM00065201 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |
| mexicocity | Heat | | MXM00076680 | not enough data: TMAX coverage 66% under 70% | | | | | |
| mexicocity | Cold | | MXM00076680 | not enough data: TMIN coverage 66% under 70% | | | | | |
| mexicocity (rain flag) | Wet day | 10.0 mm | MXM00076680 | 12.0%, 28% | 6.9% (5.2-8.6%) | 14% (7-22%) | 3.3% / 5.0% | +0.52 | +1: 14% |
| mexicocity | Dry week | | MXM00076680 | not enough data: only 36% of days have a complete input window | | | | | |
| mexicocity | Snow day | | MXM00076680 | not applicable: fewer than 11 snow days in sample (model or station; max 1) | | | | | |
| toronto | Heat | 28.0 C | CAN06158355 | 4.8%, 55% | 7.2% (5.2-9.3%) | 32% (23-39%) | 3.4% / 10.4% | -1.27 | +0: 32% |
| toronto | Cold | -6.7 C | CAN06158355 | 2.3%, 96% | 3.7% (2.5-4.9%) | 65% (56-73%) | 6.7% / 10.1% | +0.77 | +0: 65% |
| toronto (rain flag) | Wet day | 10.0 mm | CAN06158355 | 4.4%, 76% | 4.6% (3.9-5.2%) | 35% (29-41%) | 2.6% / 6.6% | -0.35 | +0: 35% |
| toronto (rain flag) | Dry week | 1.0 mm | CAN06158355 | 8.2%, 41% | 10.9% (8.6-13.1%) | 8% (2-14%) | 1.1% / 11.5% | -0.35 | +0: 8% |
| toronto | Snow day | | CAN06158355 | not enough data: SNOW coverage 0% under 70% | | | | | |
| newyork | Heat | 30.6 C | USW00094728 | 4.1%, 67% | 9.8% (7.1-12.7%) | 3% (1-6%) | 0.4% / 10.1% | -2.5 | +0: 3% |
| newyork | Cold | -2.1 C | USW00094728 | 5.8%, 99% | 2.8% (2.0-3.8%) | 73% (65-79%) | 7.5% / 10.2% | +0.16 | +0: 73% |
| newyork | Wet day | 10.0 mm | USW00094728 | 5.8%, 76% | 6.7% (5.9-7.6%) | 73% (68-77%) | 11.9% / 11.5% | +0.62 | +0: 73% |
| newyork | Dry week | 1.0 mm | USW00094728 | 6.5%, 53% | 6.3% (5.0-7.9%) | 50% (41-58%) | 6.3% / 11.9% | +0.62 | +0: 50% |
| newyork | Snow day | 1.0 cm | USW00094728 | 1.1%, 89% | 1.6% (1.1-2.2%) | 82% (73-91%) | 3.1% / 2.3% | +0.06 | +0: 82% |
| miami | Heat | 33.3 C | USC00081306 | 11.1%, 6% | 11.5% (8.2-15.2%) | 0% (0-0%) | 0.0% / 11.5% | -2.4 | +1: 0% |
| miami | Cold | 16.1 C | USC00081306 | 4.0%, 72% | 8.6% (6.1-11.0%) | 18% (13-23%) | 1.9% / 10.3% | +1.82 | +0: 18% |
| miami (rain flag) | Wet day | 10.0 mm | USC00081306 | 14.3%, 36% | 12.9% (11.3-14.5%) | 30% (26-35%) | 8.7% / 10.7% | -0.25 | +1: 43% |
| miami (rain flag) | Dry week | 1.0 mm | USC00081306 | 18.8%, 14% | 18.6% (15.7-21.6%) | 15% (10-20%) | 4.3% / 20.4% | -0.25 | +1: 16% |
| miami | Snow day | | USC00081306 | not applicable: fewer than 11 snow days in sample (model or station; max 0) | | | | | |

Rain sanity flags, POWER run: madrid: station gaps fall on wetter model days, station shows zero across day before, same day and day after on 10%+ of days the model has 20+ mm; tokyo: station gaps fall on wetter model days; singapore: station reports far fewer wet days than the model, station gaps fall on wetter model days; dubai: station reports far fewer wet days than the model, station shows about zero rain in months the model has 50+ mm; saopaulo: station reports far fewer wet days than the model; lagos: station reports far fewer wet days than the model; mexicocity: station reports far fewer wet days than the model; toronto: station reports far fewer wet days than the model; miami: station reports far fewer wet days than the model, station gaps fall on wetter model days

### Side table: the earlier POWER run on the stations on disk

Kept for the record, labelled. Some stations differ from the first study: Tokyo, Toronto, Miami, and the rain side of Paris, Sydney, Delhi and Mexico City. Toronto and Mexico City had no testable row.

| Contract | Cities | Mismatch, all days | Disagree share of pay days | P(grid given station) (months) |
|---|---|---|---|---|
| Heat (as dated) | 5 | 8.4% | 71% | 29% (26-32%) |
| Cold (as dated) | 7 | 9.2% | 59% | 62% (56-67%) |
| Wet day (as dated) | 10 | 10.3% | 72% | 44% (42-46%) |
| Wet day (lined up) | 10 | 8.5% | 63% | 55% (53-57%) |
| Dry week (as dated) | 8 | 13.1% | 55% | 48% (45-51%) |
| Dry week (lined up) | 8 | 12.7% | 54% | 49% (46-52%) |
| Snow day (as dated) | 1 | 1.6% | 46% | 82% (73-91%) |

## What moved, same stations

- **Heat:** P(grid pays given station pays) went from 53% to 34%.
  - New York 67% to 3%, Sydney 43% to 24%, Toronto 55% to 32%, Paris 54% to 43%, Tokyo 64% to 53%.
  - Madrid stayed about the same (91% to 93%). Miami went from 6% to 0%.
  - In most of these cities the POWER cell reads 1 to 2.5 °C cooler on highs than the station.
- **Cold:** 82% to 63%.
  - Sydney 84% to 2%, Miami 72% to 18% (cells warmer on lows), Toronto 96% to 65%, New York 99% to 73%.
  - Mumbai rose from 40% to 84%, and Delhi from 62% to 77%.
  - Paris and Madrid stay near 99 to 100%. Their all-days mismatch rose (Madrid 8.6% to 18.2%) because the cell is colder and pays more often.
- **Wet day:** about the same (57% to 54% lined up).
  - Toronto fell from 76% to 35% and Mexico City from 28% to 14%.
  - Tokyo rose a little (67% to 70%). The rest are within a few points.
  - The all-days mismatch fell a little (8.9% to 7.5% lined up).
- **Dry week:** about the same (51% to 47% lined up).
  - Toronto fell from 41% to 7%, London from 52% to 35%, and Tokyo from 47% to 37%.
  - Sydney rose from 52% to 62%.
- **Snow** (New York only): 89% to 82%. The interval is wide (73% to 91%). POWER's snow is water, with 1 mm counted as 1 cm.
- **Day labels:** rain still lines up best at k = +1 in most cities outside North America. Temperature lines up at k = 0. A contract still has to state its day.

## Limits

- **A coarser grid.** One POWER cell is about 50 km wide. A coastal or hilly city's cell can be mostly sea or high ground, which moves the levels. This is the main reason temperature moved.
- **Daily only.** No hourly values, so no rain bursts and no check inside a day.
- **One grid cell against one station.** A station is a point, and the cell is an area. Some gap is expected even if both are right.
- **Station gaps.** 34 of 80 rows are "not enough data", the same as in the first run. Station data outside the US is thin.
- **Reanalysis.** POWER arrives days late. It is not the real-time feed a live contract would need. Its sources change over time (MERRA-2, then GEOS-IT).
- The cities were picked by hand. The pooled numbers lean toward the US, Canada, Spain, France and Australia.
- Dry-week windows overlap. The bootstrap blocks by month, which does not fully allow for that.
- The rain sanity flags compare the station with the grid, so some flags change with the grid (Tokyo, Dubai and Toronto are newly flagged). The "without flagged stations" numbers therefore cover a different set of cities from the first run.

## What can and can't be said

- Can: on these cities, years and stations, NASA POWER grid data and the nearest station often pay on different days. For heat, cold and snow the gap is bigger than with the first run's finer data. For rain it is about the same.
- Can: most of the temperature gap is a steady level difference between a 50 km cell and one station. Using the grid's own percentile brings agreement back near the first run's.
- Can: the change between our two POWER runs was mostly the grid, not the stations.
- Can't: which source is right. A mismatch only says they differ.
- Can't: anything about rain bursts on this data.
- Can't: how a real-time product would behave, or whether a buyer's real loss follows the station or the area.

## Deviations from the rules note

- The dated change in the rules note: the first study's stations were restored. The earlier run on stations on disk is kept above as a labelled side table.
- Nothing else changed. In all 80 rows and the Miami airport rows, the station side (station, line, testable days, station pay days) matches the first run exactly.

## Files

- Rules: `.planning/SETTLEMENT-BACKTEST-POWER-RULES.md`
- Station fetch: `.planning/settlement-scripts/fetch_stations_power.py`. It skips cached stations, so running it again fetches nothing.
- Main run: `python3 -I .planning/settlement-scripts/backtest_power_first.py apps/demo-cleared apps/demo-next/data/backtest.json apps/demo-cleared/data/backtest.json`. It takes a few seconds and holds one city in memory at a time.
- Side run (stations on disk): `.planning/settlement-scripts/backtest_power.py`
- Page data: `apps/demo-cleared/data/backtest.json`, copied to `public/data/` by `build.sh`.
