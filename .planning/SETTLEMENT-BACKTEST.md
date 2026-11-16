# Settlement backtest: gridded model data vs one station

Simulated demo research. Nothing here is live and no real money is involved.

## The answer

Settling on gridded model data would often pay differently from settling on the nearest station. Counted over all days the two disagree on only 5% to 12% of days (snow about 1%, New York only), but that is because these events are rare. On the days at least one of them pays, they disagree 41% of the time for cold, 49% for heat, 53% for dry weeks and 66% for wet days (rain figures with the day label lined up).

When the station pays, the model also pays: heat 53%, cold 82%, wet day 49% as dated (57% once the day label is lined up), dry week 51%. Snow is 89%, but only New York could be tested.

This does not say the model is wrong. A mismatch only says the two differ; this test cannot say which one is right.

Much of the temperature gap is level, not timing. The model reads cooler than these stations in most cities, so a threshold copied from a station under-pays heat and over-pays cold. If the threshold is set at the model's own 90th or 10th percentile instead, P(model pays | station pays) goes to 80% for heat and 81% for cold. This was tried after the first look and uses the same years to set the threshold, so treat it as a lead, not a result.

A second nearby station is closer to the first station than the model is, on the same days in 6 cities (P of paying when the first station pays): heat 76% vs model 53%, wet day 71% vs 58%, dry week 86% vs 56%. But stations are not one truth either: the second station still misses 3 in 10 of the first station's wet days.

**Rain bursts: the model smooths them, plainly. Burst contracts cannot settle on this data as is.** When a real gauge recorded at least 10 mm in one hour, the model showed at least 10 mm in any hour that day only 36% of the time in New York (21-55%) and 11% in Miami (5-17%). On the top 20 gauge bursts, the highest model hour of the whole day is about 27% of the gauge peak in New York and 14% in Miami.

The biggest limit is station data outside the US: 34 of 80 city x contract rows are "not enough data" and Seoul, Lagos have no testable contract at all. London cannot be tested on heat or cold. That is a limit of this free archive, not proof those cities lack stations.

## Pooled results

Pooled = all testable days added up. Two intervals: "months" resamples year-months (as briefed); "cities + months" also resamples cities, is wider, and is the fairer one to quote if you mean cities in general. Cities were hand-picked, not random.

| Contract | Cities | Mismatch, all days (months) | Disagree share of pay days (months; cities + months) | P(model pays given station pays) (months; cities + months) | P(station pays given model pays) (months) | Lowest to highest city |
|---|---|---|---|---|---|---|
| Heat (as dated) | 7 | 5.3% (4.2-6.3%) | 49% (45-53%; 32-67%) | 53% (48-58%; 34-72%) | 93% (91-95%) | miami 6%, madrid 90% |
| Cold (as dated) | 8 | 5.9% (5.0-6.9%) | 41% (38-45%; 34-49%) | 82% (79-84%; 67-93%) | 67% (63-71%) | mumbai 40%, newyork 98% |
| Wet day (as dated) | 12 | 10.0% (9.6-10.5%) | 71% (70-73%; 60-80%) | 49% (47-51%; 38-60%) | 40% (39-42%) | paris 23%, newyork 76% |
| Wet day (day label lined up) | 12 | 8.9% (8.5-9.3%) | 66% (64-67%; 56-73%) | 57% (55-59%; 48-65%) | 46% (44-48%) | mexicocity 37%, newyork 76% |
| Dry week (as dated) | 9 | 12.3% (11.5-13.1%) | 54% (51-56%; 41-71%) | 50% (47-53%; 32-64%) | 85% (83-87%) | singapore 1%, madrid 74% |
| Dry week (day label lined up) | 9 | 12.0% (11.2-12.8%) | 53% (50-55%; 41-69%) | 51% (48-54%; 33-64%) | 87% (85-89%) | singapore 1%, madrid 74% |
| Snow day (as dated) | 1 | 1.1% (0.7-1.7%) | 36% (25-47%; 25-47%) | 89% (83-95%; 83-95%) | 70% (58-81%) | newyork 89%, newyork 89% |

Without stations whose rain failed a sanity check: wet day 62% (59-64%; 48-72%) over 7 cities; dry week 51% (47-54%; 45-56%) over 6 cities.

Reading against the rules fixed before the run (lower months bound on P(model pays | station pays), as dated or lined up):

- Heat: lower bound 48% = does not track
- Cold: lower bound 79% = partly
- Wet day: lower bound 55% = partly
- Dry week: lower bound 48% = does not track
- Snow day: lower bound 83% = tracks the station (New York only, so this does not generalise)
- Burst contracts: New York 36%, Miami 11%, both under 50% = cannot settle on this data as is. New York's interval (21-55%) just reaches past 50%; Miami's does not.

Extra, added after the first look (not part of the rules above):

| Check | Result |
|---|---|
| Heat with the model's own percentile as its threshold | P(model pays given station pays) 80% (76-82%; 68-88%); P(station given model) 81%; 7 cities |
| Cold with the model's own percentile as its threshold | P(model pays given station pays) 81% (79-83%; 76-86%); P(station given model) 80%; 8 cities |
| Heat, second station vs model, same days, 6 cities | Pays when first station pays: second station 76% (60-92%), model 53% (32-73%). Mismatch all days: second station 4.5% (3.6-5.5%), model 5.2% (4.2-6.2%) |
| Cold, second station vs model, same days, 6 cities | Pays when first station pays: second station 97% (94-99%), model 91% (82-98%). Mismatch all days: second station 6.4% (5.9-6.9%), model 6.1% (5.3-7.0%) |
| Wet day, second station vs model, same days, 6 cities | Pays when first station pays: second station 71% (63-80%), model 58% (44-70%). Mismatch all days: second station 5.1% (4.6-5.5%), model 6.7% (6.2-7.1%) |
| Dry week, second station vs model, same days, 6 cities | Pays when first station pays: second station 86% (76-93%), model 56% (33-73%). Mismatch all days: second station 6.9% (6.2-7.6%), model 12.0% (11.1-13.0%) |

The second station is often a few km to about 20 km away, and it uses the first station's threshold. Per-city numbers are in backtest.json. In some rows a second station does worse than the model (Toronto heat, New York wet day and snow).

## Keeping station error and model error apart

**A mismatch does not say which is right.** No third, trusted record was used. What each side could be getting wrong:

Station side: one instrument at one spot; site moves; gauge under-catch; missing reports; reports pulled from a summary feed; a day label that differs by country; an airport or coast that does not stand for the area (Miami's nearest station is on Key Biscayne; Tokyo's usable station is in Yokohama).

Model side: a smoothed value for a whole grid cell; a daily high read from hourly values, which can miss the true peak; thunderstorms spread over more area and time; a cell elevation that differs from the site; inputs to the blend that change over time (I did not check them date by date).

What can be said from this test: the two differ in a steady direction on temperature (model cooler on average in most cities), and rain differs more than temperature does. Whether a buyer's real loss follows the station or the area was not tested.

## Day alignment

Shift k compares station day D+k with model day D. Main results are k = 0, as written. Temperature lines up at k = 0 in every city but Miami heat (no real difference). Rain lines up at k = +1 for London, Paris, Sydney, Singapore, Dubai, São Paulo, Mexico City and Miami's Cape Florida station, meaning the station dates its rain a day later than the local day. Sydney fits the known 9 am reading dated to the day it ends. The effect is large: London wet day goes from 27% to 46%. A real contract would have to state the day definition, or it would pay on the wrong day. Each row in the table below shows the mismatch at k = -1, 0, +1.

The model day is a fixed clock offset all year (the offset at download time), not daylight-saving local time; Sydney uses +11 and London +0 all year. Heat and cold thresholds come from the same years they are tested on, so they are not forward-looking.

## Rain bursts in detail

Hourly gauge: NOAA Global Hourly AA1 rows with period 01 only, 2022-2024, quality codes 2, 3, 6, 7 dropped. The gauge check row compares summed hourly rows with the same site's daily record.

| | New York (Central Park) | Miami (airport) | Singapore (Changi, thin) |
|---|---|---|---|
| Hours with a 1-hour gauge row | 98% | 97% | 17% |
| Top 20 gauge hours (one per day): gauge peak, median | 20.4 mm (16.0-24.2) | 39.9 mm (36.7-48.1) | 24.0 mm (20.5-29.5) |
| Model, same hour | 0.5 mm (0.1-2.2) | 0.2 mm (0.1-0.8) | 0.3 mm (0.2-4.1) |
| Model, best hour within 3 hours | 2.3 mm (1.6-6.2) | 3.1 mm (1.6-6.7) | 4.5 mm (3.6-5.7) |
| Model, best hour of that day | 5.5 mm (2.3-11.6) | 5.8 mm (3.3-7.2) | 4.9 mm (3.7-6.5) |
| Model as share of gauge: same hour | 3% (0-12%) | 1% (0-2%) | 1% (1-13%) |
| Share: best within 3 hours | 15% (9-25%) | 9% (3-15%) | 18% (10-23%) |
| Share: best hour of the day | 27% (15-41%) | 14% (9-16%) | 19% (10-25%) |
| Share of day total on those days | 41% (24-66%) | 19% (14-27%) | 27% (21-45%) |
| Largest hour in 3 years, gauge / model | 47.5 / 26.9 mm | 59.4 / 28.5 mm | 50.0 / 33.7 mm |
| P(model r1h >= 10 mm given gauge r1h >= 10 mm), by day | 36%, 13 of 36 (21-55%) | 11%, 11 of 101 (5-17%) | 7%, 2 of 28 (0-16%) |
| P(model r1h >= 5 mm given gauge >= 10 mm) | 58%, 21 of 36 (42-76%) | 41%, 41 of 101 (29-54%) | 50%, 14 of 28 (38-67%) |
| P(model day total >= 10 mm given gauge r1h >= 10 mm) | 69%, 25 of 36 (50-89%) | 52%, 52 of 101 (41-64%) | 54%, 15 of 28 (33-79%) |
| P(model r1h >= 10 mm given gauge r1h >= 20 mm) | 46%, 5 of 11 (12-88%) | 14%, 6 of 44 (3-25%) | 7%, 1 of 15 (0-25%) |
| P(gauge >= 10 mm given model >= 10 mm), days with 18+ gauge hours | 59%, 13 of 22 (37-81%) | 34%, 11 of 32 (18-54%) | n/a |
| Hourly correlation, best lag | 0.41 (lag 0 h) | 0.23 (lag 0 h) | 0.17 (lag -1 h) |
| Gauge check: hourly sum vs daily record | 3989 vs 3860 mm, r = 0.98 | 5743 vs 5706 mm, r = 0.99 | not run |

Tokyo and Toronto (Pearson): zero AA1 1-hour rows in 2023, only longer periods, so they were not used. Singapore has real 1-hour rows, but 5090 in 2022, 698 in 2023 and 8 in 2024, so it is a thin sample of hours, not a full record. Treat it as a weak signal. Result: no non-US city has a full hourly gauge check here.

This is point vs grid cell, so some gap is expected even with a perfect model; a burst can miss the gauge and still fall inside the cell. That does not rescue a burst contract: the model's value is too flat to trigger on what a gauge sees. A lower model trigger catches more (see the 5 mm row) but it would no longer mean the same event. The hourly model day total also comes short on these days, so this is not only about spreading rain through the day.

## Station rain checks (non-US PRCP)

No station shows near-zero rain for a whole wet month (0 such months at all 16). Blanket false zeros were not found. But individual days are less clean. "Zero on big days" = station reports exactly 0 on days the model has 20+ mm; "zero 3 days" = also 0 the day before and after, which rules out a simple date offset. Reference: Central Park 0%, Toronto City 1.4%, Miami airport 3.2%.

Flag rules: station wet days under 60% of model wet days, rain total under half the model, near-zero wet months in 5%+ of checked months, station gaps on much wetter model days, or zero-3-days on 10%+ of 20+ mm days (needs 20+ such days). A flag does not say the station is the wrong one; models of this kind often report too many light-rain days in the tropics, which alone could trip the first rule. The first four rules were set before the rain numbers; the last was added after the first look.

| City | Station | km | Elev station / model (m) | TMAX | TMIN | PRCP | SNOW | Wind element | PRCP source flag | Wet days per year, station / model | Zero on big days | Zero 3 days | Flag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| london | UKM00003772 HEATHROW | 23.3 | 25 / 16 | 40% | 46% | 92% | 0% | none | S | 111.5 / 135.7 | 16% | 0% |  |
| paris | FRM00007156 PARIS-MONTSOURIS | 4.1 | 75 / 40 | 88% | 75% | 91% | 0% | none | S | 109.3 / 136.7 | 12% | 3% |  |
| madrid | SP000003195 MADRID - RETIRO | 2.2 | 667 / 660 | 98% | 98% | 97% | 0% | none | E | 58.1 / 70.6 | 3% | 3% | station gaps fall on wetter model days |
| tokyo | JA000047670 YOKOHAMA | 28.8 | 42 / 36 | 89% | 57% | 89% | 0% | none | S | 100.9 / 132.3 | 8% | 0% |  |
| seoul | KSM00047108 SEOUL CITY | 1.0 | 87 / 34 | 22% | 56% | 29% | 0% | none | S | 187.8 / 179.7 | 8% | 0% |  |
| singapore | SNM00048698 SINGAPORE CHANGI INTL | 19.3 | 7 / 57 | 19% | 52% | 90% | 0% | none | S | 146.9 / 307.2 | 29% | 2% | station reports far fewer wet days than the model |
| mumbai | IN012070800 BOMBAY/SANTACRUZ | 5.4 | 14 / 6 | 13% | 87% | 34% | 0% | none | S | 272.0 / 333.3 | 3% | 0% |  |
| delhi | IN022021900 NEW DELHI/SAFDARJUN | 3.6 | 216 / 214 | 63% | 86% | 25% | 0% | none | S | 175.5 / 210.6 | 13% | 3% |  |
| dubai | AEM00041194 DUBAI INTL | 11.0 | 10 / 3 | 65% | 55% | 79% | 0% | none | S | 7.6 / 11.4 | 33% | 0% |  |
| sydney | ASN00066037 SYDNEY AIRPORT AMO | 9.2 | 6 / 63 | 100% | 100% | 99% | 0% | none | a | 98.6 / 123.7 | 5% | 0% |  |
| saopaulo | BR00E3-0520 SAO PAULO (AEROPORT | 7.5 | 802 / 758 | 18% | 30% | 77% | 0% | none | S | 101.0 / 173.8 | 20% | 2% | station reports far fewer wet days than the model |
| lagos | NIM00065201 MURTALA MUHAMMED | 8.7 | 41 / 11 | 60% | 63% | 14% | 0% | none | S | 162.1 / 296.9 | 23% | 7% | station reports far fewer wet days than the model |
| mexicocity | MXM00076680 MEXICO CITY | 6.4 | 2303 / 2230 | 66% | 66% | 72% | 0% | none | S | 66.8 / 147.6 | 48% | 7% | station reports far fewer wet days than the model |
| toronto | CAN06158355 TORONTO CITY | 2.0 | 112 / 99 | 98% | 98% | 97% | 0% | none | C | 102.2 / 125.7 | 1% | 0% |  |
| newyork | USW00094728 NY CITY CNTRL PARK | 8.0 | 43 / 32 | 100% | 100% | 100% | 100% | AWND, WSF2, WSF5 | W | 103.8 / 127.7 | 0% | 0% |  |
| miami | USC00081306 CAPE FLORIDA | 10.6 | 2 / 5 | 100% | 100% | 99% | 0% | none | 7 | 101.5 / 195.8 | 21% | 1% | station reports far fewer wet days than the model; station gaps fall on wetter model days |

Source flag S is the summary-of-the-day feed; it is most non-US stations here. Same-day zeros at London (16%) and Paris (12%) vanish across three days, so that is a date offset. Mexico City (48%), Singapore (29%) and São Paulo (20%) have high same-day zeros and small but not zero three-day zeros; Mexico City is the one I would trust least. Treat rain rows at flagged stations as weak. Tokyo's nearest station (6.8 km) had TMAX 45%, so the pick is Yokohama, 28.8 km away, which adds real distance to every Tokyo row.

Wind was not tested as a contract: only Central Park has wind elements among the picked stations.

Miami sensitivity (airport USW00012839, 12.8 km, instead of Cape Florida): 
Heat P(model given station) 7% (2-12%), mismatch 14.7%; Cold P(model given station) 80% (75-84%), mismatch 3.2%; Wet day P(model given station) 43% (38-49%), mismatch 13.2%; Dry week P(model given station) 15% (11-21%), mismatch 15.6%. The model reads far below the Miami heat threshold at both stations, so the low heat number is not just the island site.

## All city x contract rows

Shift 0 unless stated. Intervals are block bootstrap by year-month. "Base" is how often the contract pays.

| City | Contract | Threshold | Days | Base model | Base station | Mismatch (95%) | P(model given station) (95%) | P(station given model) | Mismatch at k = -1 / 0 / +1 | Lined up k: P(model given station) |
|---|---|---|---|---|---|---|---|---|---|---|
| london | Heat | | | | | not enough data: TMAX coverage 40% under 70% | | | | |
| london | Cold | | | | | not enough data: TMIN coverage 46% under 70% | | | | |
| london | Wet day | 10.0 mm | 3640 | 4.6% | 4.5% | 6.7% (5.6-7.7%) | 27% (20-35%) | 26% | 8.5% / 6.7% / 5.0% | +1: 46% |
| london | Dry week | 1.0 mm | 3490 | 12.1% | 19.8% | 11.3% (9.1-13.5%) | 52% (45-59%) | 85% | 13.5% / 11.3% / 10.5% | +1: 54% |
| london | Snow day | | | | | not enough data: SNOW coverage 0% under 70% | | | | |
| paris | Heat | 28.5 C | 3499 | 5.5% | 10.1% | 4.7% (3.4-6.2%) | 54% (48-59%) | 98% | 6.9% / 4.7% / 7.0% | +0: 54% |
| paris | Cold | 2.2 C | 2974 | 17.8% | 10.2% | 8.0% (6.0-10.0%) | 98% (96-99%) | 56% | 9.4% / 8.0% / 9.9% | +0: 98% |
| paris | Wet day | 10.0 mm | 3593 | 5.0% | 4.9% | 7.6% (6.4-8.8%) | 23% (18-30%) | 23% | 9.2% / 7.6% / 5.5% | +1: 46% |
| paris | Dry week | 1.0 mm | 3418 | 12.9% | 19.8% | 12.7% (10.2-15.5%) | 51% (43-58%) | 77% | 15.4% / 12.7% / 11.8% | +1: 52% |
| paris | Snow day | | | | | not enough data: SNOW coverage 0% under 70% | | | | |
| madrid | Heat | 34.6 C | 3897 | 10.0% | 10.3% | 1.7% (1.1-2.3%) | 91% (85-95%) | 93% | 5.2% / 1.7% / 4.4% | +0: 91% |
| madrid | Cold | 2.9 C | 3897 | 18.1% | 10.1% | 8.6% (6.6-10.9%) | 97% (96-99%) | 54% | 11.0% / 8.6% / 10.9% | +0: 97% |
| madrid (rain flag) | Wet day | 10.0 mm | 3848 | 3.7% | 3.8% | 3.7% (2.9-4.6%) | 49% (41-57%) | 51% | 4.8% / 3.7% / 6.1% | +0: 49% |
| madrid (rain flag) | Dry week | 1.0 mm | 3721 | 41.2% | 50.0% | 16.7% (14.0-19.6%) | 75% (69-79%) | 90% | 17.7% / 16.7% / 20.5% | +0: 75% |
| madrid | Snow day | | | | | not enough data: SNOW coverage 0% under 70% | | | | |
| tokyo | Heat | 32.4 C | 3520 | 7.2% | 10.2% | 4.3% (2.7-6.0%) | 64% (53-75%) | 91% | 5.5% / 4.3% / 6.3% | +0: 64% |
| tokyo | Cold | | | | | not enough data: TMIN coverage 57% under 70% | | | | |
| tokyo | Wet day | 10.0 mm | 3512 | 12.3% | 12.1% | 8.1% (6.8-9.3%) | 67% (62-72%) | 66% | 20.8% / 8.1% / 15.9% | +0: 67% |
| tokyo | Dry week | 1.0 mm | 2919 | 10.5% | 19.7% | 11.6% (9.3-14.1%) | 47% (39-54%) | 89% | 14.2% / 11.6% / 12.4% | +0: 47% |
| tokyo | Snow day | | | | | not enough data: SNOW coverage 0% under 70% | | | | |
| seoul | Heat | | | | | not enough data: TMAX coverage 22% under 70% | | | | |
| seoul | Cold | | | | | not enough data: TMIN coverage 56% under 70% | | | | |
| seoul | Wet day | | | | | not enough data: PRCP coverage 29% under 70% | | | | |
| seoul | Dry week | | | | | not enough data: PRCP coverage 29% under 70% | | | | |
| seoul | Snow day | | | | | not enough data: SNOW coverage 0% under 70% | | | | |
| singapore | Heat | | | | | not enough data: TMAX coverage 19% under 70% | | | | |
| singapore | Cold | | | | | not enough data: TMIN coverage 52% under 70% | | | | |
| singapore (rain flag) | Wet day | 10.0 mm | 3548 | 32.0% | 17.9% | 33.8% (31.2-36.3%) | 45% (40-50%) | 25% | 35.9% / 33.8% / 29.7% | +1: 59% |
| singapore (rain flag) | Dry week | 1.0 mm | 3038 | 0.1% | 10.4% | 10.3% (7.4-13.4%) | 1% (0-3%) | 100% | 10.3% / 10.3% / 10.3% | +1: 1% |
| singapore | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| mumbai | Heat | | | | | not enough data: TMAX coverage 13% under 70% | | | | |
| mumbai | Cold | 17.6 C | 3437 | 4.3% | 10.0% | 6.3% (4.0-8.8%) | 40% (27-53%) | 94% | 7.0% / 6.3% / 7.2% | +0: 40% |
| mumbai | Wet day | | | | | not enough data: PRCP coverage 34% under 70% | | | | |
| mumbai | Dry week | | | | | not enough data: PRCP coverage 34% under 70% | | | | |
| mumbai | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| delhi | Heat | | | | | not enough data: TMAX coverage 63% under 70% | | | | |
| delhi | Cold | 7.6 C | 3403 | 6.9% | 10.3% | 4.4% (2.7-6.2%) | 62% (51-73%) | 92% | 6.0% / 4.4% / 6.0% | +0: 62% |
| delhi | Wet day | | | | | not enough data: PRCP coverage 25% under 70% | | | | |
| delhi | Dry week | | | | | not enough data: PRCP coverage 25% under 70% | | | | |
| delhi | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| dubai | Heat | | | | | not enough data: TMAX coverage 65% under 70% | | | | |
| dubai | Cold | | | | | not enough data: TMIN coverage 55% under 70% | | | | |
| dubai | Wet day | 10.0 mm | 3144 | 0.5% | 0.6% | 0.8% (0.4-1.2%) | 30% (12-44%) | 38% | 1.1% / 0.8% / 0.4% | +1: 60% |
| dubai | Dry week | | | | | not enough data: only 52% of days have a complete input window | | | | |
| dubai | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| sydney | Heat | 30.2 C | 3956 | 4.5% | 10.0% | 5.9% (4.7-7.2%) | 43% (37-49%) | 96% | 9.3% / 5.9% / 11.6% | +0: 43% |
| sydney | Cold | 8.4 C | 3956 | 14.8% | 10.1% | 7.9% (6.1-9.9%) | 84% (79-88%) | 57% | 11.9% / 7.9% / 12.4% | +0: 84% |
| sydney | Wet day | 10.0 mm | 3930 | 7.5% | 9.2% | 9.0% (7.9-10.1%) | 41% (36-46%) | 51% | 13.4% / 9.0% / 8.6% | +1: 44% |
| sydney | Dry week | 1.0 mm | 3836 | 14.8% | 23.4% | 13.9% (11.7-16.3%) | 52% (45-59%) | 82% | 16.7% / 13.9% / 13.6% | +1: 53% |
| sydney | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| saopaulo | Heat | | | | | not enough data: TMAX coverage 18% under 70% | | | | |
| saopaulo | Cold | | | | | not enough data: TMIN coverage 30% under 70% | | | | |
| saopaulo (rain flag) | Wet day | 10.0 mm | 3046 | 13.2% | 9.3% | 15.7% (13.5-18.0%) | 37% (30-43%) | 26% | 18.2% / 15.7% / 13.9% | +1: 49% |
| saopaulo | Dry week | | | | | not enough data: only 54% of days have a complete input window | | | | |
| saopaulo | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| lagos | Heat | | | | | not enough data: TMAX coverage 60% under 70% | | | | |
| lagos | Cold | | | | | not enough data: TMIN coverage 63% under 70% | | | | |
| lagos | Wet day | | | | | not enough data: PRCP coverage 14% under 70% | | | | |
| lagos | Dry week | | | | | not enough data: PRCP coverage 14% under 70% | | | | |
| lagos | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| mexicocity | Heat | | | | | not enough data: TMAX coverage 66% under 70% | | | | |
| mexicocity | Cold | | | | | not enough data: TMIN coverage 66% under 70% | | | | |
| mexicocity (rain flag) | Wet day | 10.0 mm | 2859 | 9.9% | 5.0% | 12.0% (9.4-14.6%) | 28% (19-36%) | 14% | 13.4% / 12.0% / 11.3% | +1: 37% |
| mexicocity | Dry week | | | | | not enough data: only 36% of days have a complete input window | | | | |
| mexicocity | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |
| toronto | Heat | 28.0 C | 3885 | 5.9% | 10.4% | 4.8% (3.5-6.2%) | 55% (47-62%) | 97% | 7.8% / 4.8% / 8.4% | +0: 55% |
| toronto | Cold | -6.7 C | 3885 | 11.7% | 10.1% | 2.3% (1.6-3.1%) | 96% (94-98%) | 83% | 6.2% / 2.3% / 6.8% | +0: 96% |
| toronto | Wet day | 10.0 mm | 3836 | 7.8% | 6.6% | 4.4% (3.6-5.2%) | 76% (70-81%) | 64% | 12.6% / 4.4% / 13.1% | +0: 76% |
| toronto | Dry week | 1.0 mm | 3477 | 6.2% | 11.5% | 8.2% (6.5-10.0%) | 41% (32-51%) | 76% | 9.5% / 8.2% / 10.0% | +0: 41% |
| toronto | Snow day | | | | | not enough data: SNOW coverage 0% under 70% | | | | |
| newyork | Heat | 30.6 C | 3957 | 7.5% | 10.1% | 4.1% (3.0-5.4%) | 67% (59-74%) | 90% | 7.8% / 4.1% / 8.3% | +0: 67% |
| newyork | Cold | -2.1 C | 3957 | 15.7% | 10.2% | 5.8% (4.3-7.5%) | 99% (97-100%) | 64% | 8.7% / 5.8% / 10.3% | +0: 99% |
| newyork | Wet day | 10.0 mm | 3957 | 11.8% | 11.5% | 5.8% (4.9-6.8%) | 76% (71-81%) | 74% | 18.7% / 5.8% / 19.4% | +0: 76% |
| newyork | Dry week | 1.0 mm | 3951 | 7.3% | 11.9% | 6.5% (5.1-7.9%) | 53% (45-61%) | 87% | 8.7% / 6.5% / 8.7% | +0: 53% |
| newyork | Snow day | 1.0 cm | 3957 | 2.9% | 2.3% | 1.1% (0.7-1.7%) | 89% (83-95%) | 70% | 4.2% / 1.1% / 4.4% | +0: 89% |
| miami | Heat | 33.3 C | 3952 | 1.1% | 11.5% | 11.1% (8.0-14.6%) | 6% (2-12%) | 69% | 11.4% / 11.1% / 10.9% | +1: 7% |
| miami | Cold | 16.1 C | 3952 | 8.6% | 10.3% | 4.0% (2.8-5.3%) | 72% (67-77%) | 87% | 9.2% / 4.0% / 4.6% | +0: 72% |
| miami (rain flag) | Wet day | 10.0 mm | 3919 | 11.3% | 10.7% | 14.3% (12.5-16.0%) | 36% (31-41%) | 34% | 17.8% / 14.3% / 11.8% | +1: 48% |
| miami (rain flag) | Dry week | 1.0 mm | 3835 | 3.9% | 20.4% | 18.8% (15.8-21.9%) | 14% (9-18%) | 72% | 19.6% / 18.8% / 18.2% | +1: 15% |
| miami | Snow day | | | | | does not apply: fewer than 11 snow days in sample (model or station; max 0) | | | | |

## Caveats

- This is reanalysis data with a lag of days. It is not the real-time product a live contract would need, and a real-time product may behave differently.
- Radar was not tested.
- It is one grid cell vs one station, not an area vs an area.
- The licences of these sources have not been cleared for commercial use. The project rules already say Open-Meteo is non-commercial: fine for research, not for a product. GHCN non-US data may also carry limits.
- A mismatch does not say which source is right.
- Dry-week windows overlap, so those days are not independent; the bootstrap blocks by month to allow for it, not fully.
- Pooled numbers weigh cities by usable days and only cover cities with enough data, which lean toward the US, Canada, Spain, France and Australia.
- This says nothing yet about the first market, whichever is chosen, beyond the rows above.

## Data and how it was made

- Site files: `apps/demo/data/<id>.json` for all 16 cities, 3,957 days, no missing values except the first swing, at most 144 KB. `cities.json` holds defaults; "wet" there means at least 1 mm. `rain` is all precipitation as water, including melted snow.
- `apps/demo/data/backtest.json`: `rows` (80 city x contract rows), `pooled`, `stations`, `rain_burst`, extras.
- GHCN by-station files about 11 MB. Global Hourly 109 MB of the 150 MB limit. The Global Hourly address given by NOAA now redirects to NOAA's public open-data bucket on S3, so the same files were read from there anonymously over HTTPS, no account and no cloud compute.
- New York heat was recomputed by separate code from the raw files and matched to 4 decimals. The summed gauge rows match the same sites' daily records within about 3% (table above), which supports the hourly parsing.

## Changes from the rules below

- If no station within 40 km met 70% on all three of TMAX, TMIN, PRCP, I took the one with the most elements over 70%, then the best worst-element coverage, and marked the short elements "not enough data". This is how Tokyo became Yokohama.
- Dry week also needs 70% of days to have a complete 7-day window. A 90% daily record can fail this. It removed Dubai, São Paulo and Mexico City from dry week.
- Snow: only New York has station SNOW over 70% among the picks.
- Sanity flag thresholds were not set in the rules below; they were written into the code before the rain numbers came out, except the 3-day zero rule.
- Second-station control, own-percentile thresholds, and Miami airport sensitivity were added after the first results. They are descriptive, not verdicts.

## Rules fixed before any number was computed (written 2026-11-03 02:20Z)

Question: if a contract settles on gridded model data for the area instead of one station, how often does it pay differently?

Sample: 16 cities, local days 2015-01-01 to 2025-10-31. Model = Open-Meteo archive at the city point. Station = nearest GHCN-Daily station within 40 km with TMAX, TMIN, PRCP, at least 70% coverage of each, empty quality flag only. Under 70% for an element = "not enough data", row kept.

Contracts: heat (tmax >= station p90), cold (tmin <= station p10), wet day (rain >= 10 mm), dry week (7-day total <= 1 mm), snow day (>= 1 cm, only where model or station has at least 11 snow days in the sample). Same threshold on both sources.

Measures: base rates, mismatch rate, P(model pays | station pays), P(station pays | model pays), 95% block bootstrap by year-month. Shift test: station day D+k vs model day D for k in -1, 0, +1. Main result = k 0, as written.

How the numbers will be read (set now so they cannot be moved later):
- A contract type "tracks the station" if the pooled lower 95% bound on P(model pays | station pays) is at least 0.80, in the shift 0 or the aligned result. Between 0.50 and 0.80 = "partly". Lower bound under 0.50 = "does not track".
- Burst contracts "cannot settle on this data as is" if P(model r1h >= 10 mm | gauge r1h >= 10 mm), by day, is under 0.50 at both New York and Miami.
- A mismatch is never counted as a model error or a station error. It only says the two differ.
- Precipitation rows at a station with a failed sanity check stay in the table, flagged, and pooled numbers are shown with and without them.
