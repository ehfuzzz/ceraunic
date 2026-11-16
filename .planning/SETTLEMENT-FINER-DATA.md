# Finer data for burst settlement

Simulated demo research. Nothing here is live and no real money is involved.

## Which source, if any, could settle a burst contract, and where?

**None of them can settle a contract that is meant to pay when a gauge pays. No source passed the rule set before the run, in either city.**

**The closest is NOAA's MRMS radar, US only.** It is far better than the model data from the first report. The nearest 1 km cell shows a burst the gauge saw on 53% (radar only) to 72% (radar plus gauges) of New York burst days, and 62% to 84% in Miami. The first report had 36% and 11%. The peak hour went from 27% and 14% of the gauge to about 54-86%.

**The only realistic use is a contract written on MRMS itself:** "pays if the MRMS cell shows at least 10 mm in an hour". That is a different bet from a gauge, and a buyer has to accept the gap. It also needs a bigger false-alarm test first, because the download limit left that side poorly measured. Radar-only is the fairer number for a place with no gauge nearby. The radar-plus-gauge number at these two sites is partly reading a gauge.

**HRRR, the 3 km forecast, should not settle bursts.** It got the hit up to about 45%, but it gets the hour wrong: its same-hour value is 4% and 1% of the gauge peak. When it shows a burst, the gauge agrees only about 36% of the time.

**Outside the US, nothing tested can settle a burst.** Regional models were only checked by day, and they are not clearly better than the old model data. IMERG needs a NASA login, which is the owner's to set up.

## Results against the hourly gauges

New York is Central Park. Miami is the airport. Both use 2022-2024 and the same gauge rows as the first report: 36 burst days in New York, 101 in Miami. MRMS and HRRR were read at the gauge's own coordinates; the first report read its model at the city point. The first number is the estimate; brackets are 95% intervals; n is the days or bursts behind it.

| Source | City | Hit: source >= 10 mm given gauge >= 10 mm | Gauge >= 10 mm given source >= 10 mm | Peak ratio, top-20 gauge bursts |
|---|---|---|---|---|
| Reanalysis, city point (first report) | New York | 36% (21-55%), n 36, any hour | 59% (37-81%), n 22 | day best 27% (15-41%); same hour 3% (0-12%) |
| Reanalysis, gauge point (control) | New York | 25% (12-43%), n 36, any hour | 41% (20-65%), n 22 | day best 29% (17-38%); same hour 4% (1-21%) |
| HRRR, nearest | New York | 44% (27-64%), n 36, any hour | 38% (22-51%), n 40 | day best 33% (13-95%); same hour 4% (0-15%) |
| HRRR, 5 km max, 2023 only | New York | 75% (56-100%), n 16, any hour | 35% (14-53%), n 31 | day best 122% (81-238%); same hour 20% (8-75%) |
| MRMS radar-only, nearest | New York | 53% (30-69%), n 36, within 1 h; 47% (27-62%) same hour | no false alarm in 30 sampled hours; floor 3% | within 1 h 71% (58-79%); same hour 67% (44-79%) |
| MRMS radar-only, 5 km max | New York | 78% (56-93%), n 36, within 1 h | no false alarm in 30 sampled hours; floor 5% | within 1 h 109% (91-122%) |
| MRMS radar + gauge, nearest | New York | 72% (59-84%), n 36, within 1 h; 64% (52-75%) same hour | no false alarm in 30 sampled hours; floor 5% | within 1 h 74% (64-78%); same hour 74% (64-78%) |
| MRMS radar + gauge, 5 km max | New York | 94% (86-100%), n 36, within 1 h | 76% (floor 6%, top 100%), 2 of 30 hours | within 1 h 100% (90-109%) |
| Reanalysis, city point (first report) | Miami | 11% (5-17%), n 101, any hour | 34% (18-54%), n 32 | day best 14% (9-16%); same hour 1% (0-2%) |
| Reanalysis, gauge point (control) | Miami | 23% (15-30%), n 101, any hour | 48% (34-62%), n 48 | day best 21% (14-28%); same hour 1% (0-2%) |
| HRRR, nearest | Miami | 45% (34-55%), n 101, any hour | 35% (27-43%), n 128 | day best 41% (23-145%); same hour 1% (0-20%) |
| HRRR, 5 km max, 2023 only | Miami | 76% (58-91%), n 37, any hour | 32% (25-41%), n 89 | day best 160% (71-202%); same hour 1% (0-37%) |
| MRMS radar-only, nearest | Miami | 62% (43-82%), n 35 sampled, same hour | 77% (floor 8%, top 100%), 3 of 26 hours | same hour 54% (41-63%) |
| MRMS radar-only, 5 km max | Miami | 95% (83-100%), n 35 sampled, same hour | 19% (floor 8%, top 87%), 9 of 26 hours | same hour 101% (86-123%) |
| MRMS radar + gauge, nearest | Miami | 84% (62-100%), n 35 sampled, same hour | 93% (floor 10%, top 100%), 1 of 26 hours | same hour 86% (75-93%) |
| MRMS radar + gauge, 5 km max | Miami | 89% (66-100%), n 35 sampled, same hour | 53% (floor 10%, top 93%), 6 of 26 hours | same hour 99% (87-110%) |

The MRMS hit rates are floors. The other hours of the day were not read, because a full day costs about 11 MB. The HRRR rows do cover the whole day, so a MRMS row and a HRRR row are not measured quite the same way.

A hit in the same hour is the useful test. HRRR's "day best" can exceed the gauge because it may show a large burst at some other hour or within 5 km.

The MRMS false-alarm figures are thin. Read the floor as "this sample cannot rule out worse", not as a measured value.

**The point test.** Reanalysis at the gauge point went down in New York (36% to 25%) and up in Miami (11% to 23%). So part of the first report's gap was where the point sat, not only how coarse the data is. The first report's numbers stay as the comparison, as asked.

**One clear pattern.** A 5 km max finds almost every burst, but it pays much more often than the gauge does. In Miami, radar-only at 5 km sees 10 mm far more often than the gauge does (estimate 19%). That is an area bet, not a stand-in for one gauge.

## Reading against the rules set before the numbers

"Could settle" needed both lower bounds at 80% or more. "Partly" needed both at 50% or more. The nearest cell was the main reading, with radar-only as the main MRMS product.

| Source, nearest cell | New York | Miami |
|---|---|---|
| MRMS radar-only (main) | cannot settle against a gauge: hit floor 30% | cannot settle against a gauge: hit floor 43% |
| MRMS radar + gauge | hit side is "partly" (59%); false-alarm side not resolved | hit side is "partly" (62%); false-alarm side not resolved |
| HRRR | cannot settle: hit floor 27%, gauge side floor 22% | cannot settle: hit floor 34%, gauge side floor 27% |

## How independent is MRMS?

**Radar + gauge is not independent at these sites.** The bucket's gauge influence index at the gauge's cell was 1.0 in 8 of 9 burst hours read (the ninth was 0.27). I read 1.0 as strong gauge influence. It shows that a gauge affected the cell, not which gauge, so I can't say it was this exact one. Central Park and Miami airport are the kind of stations such products usually take in, but I did not confirm that.

The errors agree with this. On the top-20 bursts, the typical gap to the gauge in Miami is 14% with gauges and 46% without. In New York it is 28% and 38%.

So the radar + gauge numbers here are likely a best case for that product. Away from gauges it should fall toward the radar-only numbers. That was not tested.

## What is free and what needs an account

| Source | Access | Coverage and dates | Notes |
|---|---|---|---|
| MRMS radar-only, 1 km, hourly total updated every 2 min | Free, no account | US only, from 2020-10-14 | One file appeared about 3 min after its hour |
| MRMS radar + gauge, Pass 2, 1 km, hourly | Free, no account | US only, from 2020-10-14 | One file appeared about 56 min after its hour |
| HRRR through Open-Meteo | Free, no account | Data found from 2018-01 | A forecast, not an observation. Non-commercial under the project rules |
| UK 2 km through Open-Meteo | Free, no account | From 2022-03-01 | A forecast. Non-commercial |
| ICON-D2 through Open-Meteo | Free, no account | From 2022-11-13 | A forecast. Non-commercial |
| AROME France HD through Open-Meteo | Free, no account | From 2023-12-29; this is why an earlier test date returned null | A forecast. Non-commercial |
| JMA MSM through Open-Meteo | Free, no account | Data found from 2016-01 | A forecast. Non-commercial |
| NASA IMERG, half-hourly, 0.1 degree, global | Listing is open, but a file request redirects to NASA Earthdata login | Global | **Needs an account; the owner's to set up.** Not tested. About 10 km, so coarser than HRRR |

MRMS licence terms were not checked. Each lag above comes from one file, so treat it as a rough figure.

## Outside the US: a daily check, not a burst check

There are no usable hourly gauges for these cities in this archive, so this cannot say anything about bursts. It tests wet days (10 mm or more) against the same GHCN station as the first report, using the first report's day-label shift. Regional and reanalysis numbers are on the same days, at the city point.

There is no German city in the list, so ICON-D2 was run on London and Paris, which sit inside its area. Toronto with HRRR was added before any numbers came out.

| Model | City | Days | Dates | Station shift | Station wet days | P(model given station): regional | Same, reanalysis | P(station given model): regional | Same, reanalysis | Mismatch: regional / reanalysis |
|---|---|---|---|---|---|---|---|---|---|---|
| UK 2 km | London | 1040 | 2022-03 to 2025-08 | +1 | 55 | 56% (46-67%) | 45% (36-54%) | 44% (35-54%) | 43% (31-56%) | 6.1% / 6.1% |
| ICON-D2 | London | 783 | 2022-11 to 2025-08 | +1 | 45 | 49% (37-60%) | 49% (40-58%) | 43% (31-57%) | 46% (35-59%) | 6.6% / 6.3% |
| AROME HD | Paris | 338 | 2023-12 to 2024-12 | +1 | 24 | 50% (28-69%) | 54% (35-74%) | 60% (35-80%) | 43% (29-55%) | 5.9% / 8.3% |
| ICON-D2 | Paris | 763 | 2022-11 to 2024-12 | +1 | 48 | 58% (43-73%) | 50% (37-62%) | 46% (31-61%) | 43% (32-52%) | 6.9% / 7.3% |
| JMA MSM | Tokyo | 2782 | 2017-01 to 2025-10 | 0 | 314 | 70% (64-75%) | 75% (69-79%) | 72% (67-77%) | 70% (65-75%) | 6.5% / 6.5% |
| HRRR | Toronto | 2821 | 2018-01 to 2025-10 | 0 | 194 | 56% (48-63%) | 76% (70-82%) | 62% (53-70%) | 64% (58-71%) | 5.4% / 4.5% |

Going finer did not clearly help on daily rain. Most intervals overlap, the Tokyo reading is slightly lower, and Toronto is plainly worse. These are forecasts at 2-3 km against a point, so a sharp storm in slightly the wrong place costs them. Rows with shift 0 for London and Paris are in `finer.json`.

Tokyo's station is Yokohama, 28.8 km from the point, and London's is Heathrow, 23.3 km away, as in the first report. That hurts every model in those rows.

**What this means for coverage outside the US:**
- A burst contract has no tested settlement source there today.
- HRRR's same-hour peak of 1-4% gives no reason to expect other regional forecasts to time bursts well. That is an inference from the US, not a measurement.
- The next things to test are national radar products and IMERG. Germany's open RADOLAN folder responded, but I only checked the listing. Other countries were not checked.
- Each of those also needs an hourly gauge record to test against, which this archive lacks for these cities.

## How the sample was drawn

The full plan did not fit. 150 days per city would be about 3 GB per product against a 200 MB cap, so MRMS was sampled by hour.

**Reading files.** Each file was read in memory by range request, stopping once the city's row was decoded. New York cost about 0.25 MB per hour and Miami about 0.55 MB. The decoder matched a standard GRIB library on a test file.

**Burst days.**
- New York: all 36 days.
- Miami: the top 20 days at weight 1, plus 15 random days from the other 81 at weight 5.4. That is 35 days standing for 101.
- The hour read is the gauge's largest hour that day. The next and previous hours were read only if the nearest cell was below the test level at that hour (or below the gauge value, for a top-20 burst).

**False-alarm sample.** Hours on non-burst days were drawn at random within groups, using only gauge and reanalysis values. Each carries its inverse-probability weight.

| Group | Rule | New York: read of total | Miami: read of total |
|---|---|---|---|
| S1 | gauge 5 mm or more in the hour | 10 of 83 | 10 of 97 |
| S2 | gauge 1 to 5 mm | 10 of 750 | 8 of 340 |
| S3 | trace at the gauge, or reanalysis 1 mm or more within 1 hour | 6 of 1,616 | 4 of 1,959 |
| S4 | everything else | 4 of 22,588 | 4 of 20,652 |

Weighted hours became days by dividing by the gauge's own hours per burst day (about 1.58 in both cities). `finer.json` holds the point values; the per-group counts are in the working folder.

**Intervals.** Year-month block bootstrap, 2000 draws, as in the first report. Medians use the same resampling as the first report's top-20 rows.

**The false-alarm interval had to change.** The bootstrap gives 100-100% when no false alarm is found, which is meaningless. So the floor is an exact one-sided bound on groups S1-S3. S4 is left out of it, so even the floor is generous: with only 4 hours read, S4 could hold many false alarms, and the sample cannot rule that out. All-dry-gauge storms in Miami are the likely miss.

## Changes from the brief and choices made after seeing numbers

- **Any hour that day:** not measured for MRMS. It is same-hour for both cities, and within 1 hour for New York only.
- **Miami within 1 hour:** dropped. After seeing the burst numbers I spent the remaining download budget on the false-alarm sample instead of Miami's neighbouring hours, so 85 planned neighbour files were skipped.
- **False-alarm sample:** drawn after the burst numbers were seen. Its draw used no MRMS values.
- **An avoidable cost:** the gauge influence check used about 25 MB because those files are about 4.4 MB each, not the 0.4 MB I assumed. It was stopped at 9 readings. That budget would otherwise have paid for about 40 more Miami false-alarm files.
- **HRRR 5 km max:** 2023 only, centre plus 4 points at 3 km, because the API slowed and I stopped at the time limit. Its top-20 rows are 2023's top 20 and so are not the same events as the other rows. The 3-year nearest row and the 2023 nearest row differ a lot in New York (44% and 69%), so one year is weak. The planned 9 points were not finished.
- **Open-Meteo slowdown:** it returned "too many concurrent requests" for about 10 minutes. My first multi-point call may have caused part of that.
- **Sample design:** the rules said the draw would use gauge and HRRR values. HRRR was not reachable at that moment, so it used gauge and reanalysis values.
- **Time:** the run took about 35 minutes, slightly over the 30 asked.

## Don't overread this

- 1 km of radar against one point gauge has its own error. A storm can sit over the cell and miss the funnel.
- Gauges can be wrong too, and a mismatch does not say which side is right.
- The hours do not line up exactly: gauge rows are mostly ending at :51, and MRMS hours end at :00.
- Near-miss hours are a large part of the false alarms, for example gauge 9.6 mm and radar 10.5 mm. Any fixed trigger will flip on those, even with good data.
- Only two US cities and three years were tested. New York's burst count is small.
- The 5 km max was fixed by the brief, not chosen after the numbers.
- No second gauge was used as a yardstick here, so "how close is close enough" remains open.

## Downloads and files

Total about 194 MB: MRMS 162 MB, decoder test 3 MB, gauge influence check about 25 MB, API about 2 MB, listings about 2 MB. Python packages for the decoder are not counted. No AWS account was used.

- Summary rows: `apps/demo/data/finer.json`.
- Scripts and working results: the `finer` folder in the session's scratch directory, which is temporary.

## Rules fixed before any number (written 2026-11-03 about 02:50Z)

Same gauges, years, quality filter and fixed-offset day as the first report. Read at the gauge's coordinates: nearest cell, and max within 5 km. Main row: nearest cell, radar-only for MRMS.

A source "could settle" a burst contract in a city only if both lower 95% bounds, P(source >= 10 given gauge >= 10) and P(gauge >= 10 given source >= 10), are at least 0.80. "Partly" if both are at least 0.50. Otherwise "cannot settle against a gauge". Point estimates alone do not pass.

Intervals: year-month block bootstrap, 2000 draws, with sampled rows carrying inverse-probability weights. Controls: the first report's numbers stay as given; reanalysis re-pulled at the gauge point. Outside the US: daily wet day of 10 mm or more against the same station, same days as reanalysis, shift 0 and the first report's lined-up shift. Toronto with HRRR and ICON-D2 on London and Paris were added at this point, before numbers.
