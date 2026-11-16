# World forecast method G-1.0: rules fixed before any outcome is joined to any forecast

Written 2026-11-13 (UTC), before any forecast value was pulled for the cells below and before any outcome was joined
to any forecast. Its sha256 is in `data/world-forecast/RULES.sha256`. A change after that is a deviation and is listed
at the end of `data/world-forecast/REPORT.md`.

This is a prototype fitted on weeks of forecasts, not years. Every number it produces is labelled with the run days
it was measured on.

## 1. Sources

- Forecast: NASA GMAO GEOS FP forecasts, `opendap.nccs.nasa.gov`, collections `tavg1_2d_slv_Nx` (`t2m`, `u10m`,
  `v10m`) and `tavg1_2d_flx_Nx` (`prectot`), hourly means, 0.25 x 0.3125 degree grid. Only the 00Z runs (240 hours,
  about 10 days) are used, for fitting and for serving.
- Outcome and past weather: NASA POWER daily records of the same cells (`src/live/power.js`, the live house's own
  records), local solar days.
- Point: the GEOS grid point at the POWER cell's centre (a POWER centre is always a GEOS grid point:
  lat index = (lat + 90) x 4, lon index = (lon + 180) / 0.3125).

## 2. What a forecast day is (POWER's day)

Measured on 2026-11-13 against POWER itself (hourly UTC answers against daily answers, September 2026, six cells at
longitudes 151.25, -120, 7.5, -97.5, 163.75, 22.5): POWER's daily value for local day D is made of the 24 UTC hours
starting at D 00:00 UTC minus `off` hours, where `off` = longitude / 15 rounded to the nearest whole hour with halves
rounded toward zero (7.5 -> 0, 22.5 -> 1, -97.5 -> -6, 163.75 -> 11). With that rule the daily low, high, rain sum
and highest hourly wind matched to POWER's rounding at all six cells; one hour off did not.

GEOS hour k of a run (the mean over run time + k h to + k+1 h) is the UTC hour starting at run time + k h. A forecast
day is: tmax, tmin = highest and lowest hourly `t2m` - 273.15 (C); rain = sum of hourly `prectot` x 3600 (mm); wind =
highest hourly sqrt(`u10m`^2 + `v10m`^2) x 3.6 (km/h). A day counts only when all 24 of its hours are in the run and
none is missing.

## 3. Runs a maker may read

- A run is readable at time t only when run time + 12 h <= t. 12 h is above every publication delay measured from
  the server's own import stamps on 2026-11-13 (8.6 h to 11.4 h for five recent runs); the floor is 6 h.
- A run older than 48 h is never read.
- Fitting rows are priced on the run's own date (simDate = run date), so the forecast lead equals the window's lead
  from that date.

## 4. Cells (fixed list; 79 cells on a 10-degree lattice so one request serves all of them)

Lattice: latitude -40 to 60, longitude -180 to 170, both every 10 degrees (GEOS indices lat 200:40:600,
lon 0:32:1120). The cells below are the lattice points meant to be on land on every inhabited continent, from polar
edge (60 N) through temperate, arid, monsoon and equatorial climates. Listed in this order; the order fixes the
hold-out.

North America: 60,-120; 60,-110; 50,-120; 50,-110; 50,-100; 50,-90; 40,-120; 40,-110; 40,-100; 40,-90; 40,-80;
30,-110; 30,-100; 20,-100.
South America: 10,-70; 0,-60; -10,-70; -10,-60; -10,-50; -10,-40; -20,-60; -20,-50; -30,-70; -30,-60; -40,-70.
Europe: 60,10; 60,40; 60,50; 50,10; 50,20; 50,30; 50,40; 40,30; 40,40.
Africa: 30,0; 30,10; 30,30; 20,0; 20,10; 20,30; 10,0; 10,10; 10,20; 10,30; 10,40; 0,20; 0,30; -10,20; -10,30;
-20,20; -20,30; -30,20; -30,30.
Asia: 60,90; 60,120; 50,80; 50,90; 50,100; 50,110; 40,60; 40,70; 40,110; 30,60; 30,70; 30,80; 30,90; 30,110;
30,120; 20,40; 20,50; 20,80; 20,100; 0,110.
Oceania: -20,130; -20,140; -30,120; -30,130; -30,140; -30,150.

Hold-out: the cell at position p (0-based, in the order above) is held out when p mod 3 = 2. Held-out cells are never
in any evaluation fit.

## 5. Runs used

Every 00Z run the server lists at pull time. If fewer than 30 run days have outcomes, the models are marked "thin".
Outcomes exist for a window only when POWER has published every day of it (a window whose statistic is void under
the venue's 10% missing rule is left out).

## 6. Rows

For each cell, readable run R (simDate = R's date), reading in HEAT, COLD, RAIN, WIND, window length in 1, 2, 3, 5,
7 days, lead (window start minus simDate) 1 to 9 days:
- lines: the venue's `pickLines` (targets near 5%, 15%, 40%) on the H-1.0 past-weather sample cut at simDate;
- past-weather chance: the house's live method H-2.0 (`buildSampleV2` + `chanceOfV2` on the POWER table cut at
  simDate); a row with no H-2.0 chance is left out;
- forecast statistic: over the window days the run covers (section 2), max of tmax (HEAT), min of tmin (COLD), sum
  of rain (RAIN), max of wind (WIND); a window with no covered day gives no row;
- outcome: the venue's settlement statistic (`windowStat`) on the POWER table, against the line (`meetsLine`).

## 7. Features and fit

Four features, `featureRow` of `src/forecast.js`: forecast statistic minus line; share of window days covered; logit
of the H-2.0 chance; lead in days. One plain logistic model per reading (`fitLogit`), all leads and window lengths
pooled. Served chance clipped to 0.01-0.99. `disagree` = |G-1.0 chance - H-2.0 chance|.

No look-ahead: a model used on date D is fitted only on rows whose window's last day E satisfies E + 4 <= D (POWER
publishes a local day 3 days later; one more day for local days that end after 00Z UTC).

## 8. Evaluation

- Hold-out: models fitted on the non-held-out cells with every row (E + 4 <= the fit date), scored on the held-out
  cells.
- Walk-forward: for each run date D, models fitted on all cells with E + 4 <= D, scored on the rows of the run of D.
  A run date whose training set has fewer than 200 rows for a reading is not scored for that reading.
- Production model set: fitted on all cells with E + 4 <= the fit date, served only on dates >= the fit date.

## 9. Pass marks (fixed by the seat)

For each reading, separately on the hold-out rows and on the walk-forward rows, with leads 1 to 5 pooled:
1. the G-1.0 Brier score is lower than the H-2.0 Brier score;
2. in the 10-bin reliability table (bins of the G-1.0 chance, 0-0.1, ..., 0.9-1.0), no bin with 200 or more rows
   has |mean chance - hit rate| > 0.10.
A reading with fewer than 200 rows at leads 1 to 5 on either set fails (not measurable).

A reading that passes is served by G-1.0 at leads 1 to 5. It is also served at leads 6 to 9 only if, with leads 6 to
9 pooled, its G-1.0 Brier is lower than H-2.0 on both sets as well. A reading that fails is not served by G-1.0: the
house prices it as before (past weather, tier B). Per-lead Brier scores are reported for every lead 1 to 9.

## 10. Limits stated in advance

Weeks of runs, not years: one season per hemisphere. Windows of different lengths and lines of one window overlap,
so rows are not independent; the row counts overstate the evidence. Cells are model grid averages, not stations.
