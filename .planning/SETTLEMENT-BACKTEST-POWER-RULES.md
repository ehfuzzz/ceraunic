# Settlement check on NASA POWER: rules (written 2026-11-10, before any number was computed)

Simulated demo research. Nothing here is live, and no real money is involved.

## What stays the same

The rules are the first study's (`.planning/SETTLEMENT-BACKTEST.md`, "Rules fixed before any number was computed", and its "Changes from the rules" list). They are unchanged:

- The cities and the period: 16 demo cities, local days 2015-01-01 to 2025-10-31 (3,957 days). Both sources have data for all of it.
- The contracts:
  - heat: TMAX at or above the station's own 90th percentile
  - cold: TMIN at or below the station's 10th percentile
  - wet day: 10 mm or more
  - dry week: 7-day total of 1 mm or less
  - snow day: 1 cm or more, only where the model or the station has at least 11 snow days
  - The same threshold is used on both sources.
- The station values: GHCN-Daily, empty quality flag only, with the same range limits as before.
- The coverage rules:
  - An element under 70% coverage is "not enough data", and the row is kept.
  - A contract needs 70% of days with a complete input window.
- The measures: base rates, mismatch rate, share of disagreement on days either pays, P(model pays | station pays) and P(station pays | model pays). Each has a 95% block bootstrap by year-month (2,000 draws). The pooled intervals use "months" and "cities + months".
- Day labels: shift k compares station day D+k with model day D, for k = -1, 0, +1. The main result is k = 0. "Lined up" is the shift with the highest Spearman correlation, as before.
- Rain sanity flags: the same five rules. Flagged rows stay in, and pooled numbers are shown with and without them.
- The model's own-percentile extra for heat and cold: same code. It stays descriptive, not a verdict.
- The reading:
  - "tracks the station" if the pooled lower 95% bound (months) on P(model pays | station pays) is 0.80 or more, as dated or lined up
  - "partly" if it is 0.50 to 0.80
  - "does not track" if it is under 0.50
- A mismatch is never counted as a model error or a station error.

## The only intended change: the grid source

- The model side is NASA POWER daily data instead of the first study's non-cleared source. It comes from the tables the cleared demo ships, `apps/demo-cleared/data/power/<id>.json`. These were built offline from the cache under `data/cache/wxprice/power/` (`<id>_c.npz`). Tokyo and Delhi are the exception: they come from the two single requests at the demo's own points, cached under `data/cache/wxprice/power-demo/`. The tables are cut to 2015-01-01 to 2025-10-31.
- Columns:
  - `tmax` = T2M_MAX
  - `tmin` = T2M_MIN
  - `rain` = PRECTOTCORR (mm per day)
  - `snow` = PRECSNOLAND, with 1 mm of water counted as 1 cm, the same rule the demo uses
- POWER is a grid of 0.5 by 0.625 degrees, roughly 50 km. The first study's source was a finer grid at the city point. Every place a number is shown will say so.
- POWER daily values use local solar time days ("LST" in its header). The first study's source used a fixed clock offset. The shift test covers this; nothing else is changed for it.
- POWER's own sources change over time (its header lists MERRA-2 and GEOS-IT). This is not checked date by date, the same as before.

## Stations: what is used, decided before results

The first study's working files (the raw station files and `selected.json`) were in a temporary folder that no longer exists. Its station picks are listed in `apps/demo-next/data/backtest.json`, which is only read. The station values on disk are the pricing lane's caches. `data/cache/wxprice/ghcn_ncei/<id>.npz` is read first. It is NCEI's by-station files, empty quality flag only, current to 2026-10. If a city is missing there, `data/cache/wxprice/ghcn/<id>.npz` is used. Each file holds one temperature station (TMAX, TMIN) and one rain station (PRCP, SNOW).

For each city and each element group (temperature; rain and snow):
1. If the station on disk is the first study's pick, it is used. The row counts as like-for-like.
2. If not, the station on disk is used if it is within 40 km of the city point, the first study's distance limit. The row is flagged "different station from the first study" and is not like-for-like.
3. If the station on disk is over 40 km away, the row is "not enough data: no station within 40 km on disk".

Every city has station data on disk, so nothing new is downloaded. Before any result, I listed which picks are on disk:

| City | Temperature | Rain and snow |
|---|---|---|
| london, madrid, seoul, singapore, mumbai, dubai, saopaulo, lagos, newyork | same station | same station |
| paris | same | different (FRM00007150) |
| sydney | same | different (ASN00066006) |
| delhi | same | different (IN022023000) |
| mexicocity | same | different (MXM00076726, over 40 km, so not used) |
| tokyo | different (JA000047662) | different (JA000047662) |
| toronto | different (CAN06152695) | different (CAN06152695) |
| miami | different (USC00083909, the first study's second station) | different (USW00092811) |

The like-for-like comparison of old against new uses only rows where both studies used the same station. On that set, the old pooled point estimates are recomputed from the old rows' own counts. The page's pooled numbers use every row that passes the rules above, as the first study did.

## What cannot be redone, so is left out

- The rain-burst check (hourly gauge against hourly model rain). POWER is daily only. The page will say it is not available on daily data.
- Anything else built on hourly values, including the "finer data" follow-up (`finer.json`).
- The second-station control. None of the first study's second stations is on disk with the needed elements, and the brief allows no new download for a city that already has data.
- The Miami airport sensitivity run. Station USW00012839 is not on disk.

Nothing in this note will be changed after seeing results. Any departure will be written as a deviation in `.planning/SETTLEMENT-BACKTEST-POWER.md`.

## Change after the first POWER run (2026-11-10, written before any new fetch)

Change after the first POWER run, made for comparability and not because of any result: the station set is restored to the first study's stations, so the only difference between the two studies is the grid source. The first POWER run's numbers (stations on disk) are kept in the write-up as a labelled side table.

How this is done:
- The first study's stations that are not fully on disk are fetched once each from NCEI's public by-station files, one request at a time, at least 5 s apart. These are its main picks, its second stations, and the Miami airport station.
- Only TMAX, TMIN, PRCP and SNOW for 2015-01-01 to 2025-10-31 are kept, with an empty quality flag. They are cached under `data/cache/wxprice/ghcn_station/`.
- Nothing else is fetched.
- The second-station control and the Miami airport sensitivity run are then done the first study's way.

Nothing else in these rules changes.
