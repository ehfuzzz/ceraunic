# Live weather source: what it is, what was measured, and its limits

Everything the live testnet prices and settles on comes from one service: NASA POWER (`power.larc.nasa.gov`), public NASA data, cleared for commercial use like the cleared demo's tables (NASA asks for a credit line). Nothing in this folder is data: cell records are fetched by the running server and kept under `var/cache/power/` (not in the repo).

All figures below were measured on 2026-11-11 between 22:24 and 22:55 UTC, with 23 requests (about 25 MB: 21 by hand, 23.0 MB, and 2 daily records by the running server, about 1.1 MB each; the service sent every answer uncompressed although compression was asked for). Code: `src/live/power.js`, `src/cells.js`.

## 1. The grid

1. Weather values sit on the MERRA-2 grid: cells 0.5 degrees of latitude by 0.625 of longitude, centred on multiples of 0.5 and on -180 + k x 0.625. A point gets the record of the nearest centre. Checked: (40.6, -74.05) answered exactly like the centre (40.5, -73.75); (40.6, -74.07), 0.02 degrees further west, answered exactly like (40.5, -74.375); (40.76, -74.05) like (41, -73.75).
2. Cloud amount and solar energy come from a coarser satellite grid (1 degree). The venue always asks at the weather cell's centre, so a cell has one sky record, but that record is the sky cell holding the centre, not the point the user typed.
3. A cell is about 56 km north to south and 69 km x cos(latitude) east to west. The screens say "about 50 km".
4. Values are model and satellite estimates for the whole cell, not a station reading. A coastal cell (New York's is mostly sea) runs cooler in summer and windier than the city.

## 2. Daily record (one request per cell, CSV, about 1.1 MB, 2 s)

Request: daily point API, community RE, local solar days (the service's default and what the cleared demo's tables use), 1981-01-01 to today.

| Column | POWER parameter | From | Complete (5 cells) | Published after |
|---|---|---|---|---|
| tmax, tmin | T2M_MAX, T2M_MIN | 1981 | 100% | 3 days |
| rain | PRECTOTCORR | 1981 | 100% | 3 days |
| snow | PRECSNO | 1981 | 100% | 3 days |
| wind, gust | WS10M_MAX x 3.6 | 1981 | 100% | 3 days |
| rh | RH2M | 1981 | 100% | 3 days |
| pres | PS x 10 | 1981 | 100% | 3 days |
| sun | ALLSKY_SFC_SW_DWN | 1984 | 99.99% (1 day missing in 2 of 5 cells) | 8 days |
| cloud | CLOUD_AMT | 1984 | 100% | 73 days |

1. Cells checked: (41, -73.75), (40.5, -73.75), (51.5, 0), (1.5, 103.75), (-34, 151.25); later also (-1.5, 36.875) through the running server.
2. "Published after": on 2026-11-11 the newest local day with a value was 2026-11-08 (weather), 2026-11-03 (solar energy), 2026-08-30 (cloud). The newest days of a record are simply missing until then.
3. Solar energy is recent only in local-day answers. Asked in UTC days it stops with cloud (73 days behind). This is one reason the daily record uses local days.
4. Snow. The cleared demo and the backtest read PRECSNOLAND (snow over the land part of a cell). That column was 42 days behind (newest value 2026-09-30). PRECSNO (snow over the whole cell) is 3 days behind, so the live tables use it. The two differ: at the New York cell PRECSNO totals 16% more over 1981 to 2026 and differs by more than 0.1 mm on 8% of days. So the live snow readings are not the backtested column; `SNOW` is tier B in live mode. PRECSNO is not bias-corrected like the rain column and on some days exceeds it.
5. The live table equals the cleared demo's table builder on every shared column (tmax, tmin, rain, wind, gust, swing: 16,748 days compared at the New York cell, 0 different).
6. First published value stands: a refresh fills missing days and never changes a stored value. POWER later replaces its near-real-time values with final ones; the venue does not follow that.

## 3. Hourly record (one request per cell, CSV, about 3.9 MB, 2.4 s)

Request: hourly point API, community RE, UTC, 2015-01-01 to today (the span the hourly method was tested on). The service has hours from 2001-01-01; a JSON answer for more than a few years is refused, CSV is not.

1. Columns: temp (T2M), rain (PRECTOTCORR, mm in the hour), wind (WS10M x 3.6), pres (PS x 10), snow (PRECSNO, mm of water in the hour, counted as cm). No gust.
2. Complete: 0 hours missing from 2015-01-01 to the newest hour at both cells checked.
3. Published after: on 2026-11-11 22:26 UTC the newest hour was 2026-11-09 23:00, so 2 days. The venue tells holders 3.
4. Against the station tables, 2015-01-01 to 2026-10-31 (Dallas cell 33, -96.875 against KDFW; New York cell against KNYC):

| | Dallas | New York |
|---|---|---|
| Temperature: correlation, mean gap | 0.974, 2.0 C | 0.971, 1.9 C |
| Daily high p50 / p99, station vs grid | 27.2 / 40.6 vs 26.8 / 42.9 C | 18.3 / 33.9 vs 15.7 / 29.5 C |
| Rain a year, station vs grid | 1,033 vs 961 mm | 1,231 vs 1,449 mm |
| Wettest hour of a day p90 / p99 | 3.8 / 23.9 vs 1.4 / 7.1 mm | 4.1 / 18.0 vs 2.4 / 8.7 mm |
| Wind rise in one hour p50 / p99 | 9.3 / 31.5 vs 3.7 / 13.4 km/h | 9.3 / 18.5 vs 2.8 / 13.0 km/h |
| Pressure fall in 3 hours p50 / p99 | 2.5 / 5.6 vs 2.3 / 4.9 hPa | 1.8 / 7.1 vs 1.7 / 6.9 hPa |
| 3-hour pressure change, correlation | 0.86 | 0.91 |

5. Reading: temperature and pressure track a station closely. Hourly rain and hour-to-hour wind are much smoother than a gauge (a cell average): the extremes are about a third of a station's. The grid is priced and settled on itself, so the contracts are consistent, but a line that is common at a station can be rare on the grid. The live grids for `RAIN-1H` and `WIND-1H` are finer for that reason.
6. Pressure is surface pressure, not sea-level pressure. Changes are comparable; levels are not.
7. The station archive files (`data/hourly/`) and the forecast files (`data/forecast/`) are not read by a server started with `--mode live`.

## 4. Markets that had no data

| Market | Result | Source | Limits |
|---|---|---|---|
| HUMIDITY | sourced | daily RH2M, 1981 on, 100%, 3 days | daily mean of a cell |
| SUNSHINE | sourced | daily ALLSKY_SFC_SW_DWN, 1984 on, 99.99%, 8 days | solar energy in kWh per square metre, not hours of sun; 1-degree grid |
| CLOUD, CLOUD-JUMP | sourced | daily CLOUD_AMT, 1984 on, 100%, 73 days | settles about 11 weeks after the window; 1-degree grid |
| SUN-JUMP | sourced | as SUNSHINE | as SUNSHINE |
| PRESSURE-DROP | sourced | daily PS, 1981 on, 100%, 3 days | surface pressure |
| RAIN-1H, TEMP-3H, WIND-1H, PRESSURE-3H, hour windows | sourced, worldwide | hourly record above, 2015 on in the venue, 100%, 2 days | cell averages, smoother than a station; no gust |
| SNOW-1H | sourced | hourly PRECSNO, as above | model snowfall as water, 1 mm counted as 1 cm; not a snow-depth measurement |
| HAIL | removed | none wired | One search. Candidate: NOAA NCEI Severe Weather Data Inventory, `nx3hail` (radar hail signatures, US only, point and radius). Not verified: its dates, delay and terms page were not read, and this job could take data from POWER only. The inventory itself says radar signatures are probable, not confirmed, hail |
| LIGHTNING, LIGHTNING-RATE | removed | none found | One search. The US network's strike data is restricted (government and partners only); NOAA's public summary tiles exist but their reuse terms were not confirmed and they are daily; the satellite mapper has no point API; the rest are paid services |

Replay mode (the local demo and the public demo build) is unchanged: it lists the old no-data readings and cannot fill them, because its bundled tables have no such columns.
