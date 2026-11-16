# Demo, cleared copy: review (2026-11-10)

## Answer first

- `apps/demo-cleared` exists. It is a copy of `apps/demo-next` that uses no Open-Meteo service and ships no table built from Open-Meteo.
- Past weather comes from NASA POWER. Place search uses a local GeoNames list. The forecast setting is `none`, so every price comes from past weather only.
- Tests: 58 of 58 pass. That is the old 54 (one rewritten) plus 4 new ones. The guard test finds no "open-meteo" text in `public/`, `src/` or `engine.js`. It checks without regard to upper or lower case.
- `apps/demo` and `apps/demo-next` are byte-for-byte unchanged. Every file's SHA-256 hash matches the hash taken before work began. Nothing was committed and nothing was deployed.
- Prices move a lot on the same contract. Take the exact contracts demo-next priced (same city, cover, start date, year and line) and price them on POWER. The median price moves 10.2 cents per $1, which is a median of 58% of the old price. 65% of prices go down and 35% go up. Wind cover drops from 18.3 to 2.9 cents. The cause is that POWER has no gusts, only the day's top wind speed.
- The price check picks each line again from the data it is given. Run that way, the average price barely moves (19.2 to 19.0 cents). Each contract still moves 4.2 cents on average, and only 18% of the lines stay the same.
- Follow-up done: Tokyo and Delhi now come from the demo's own points (one NASA POWER request each). The wind cover is now called "top wind speed" everywhere a visitor reads it. All numbers below describe these final tables.
- This is a simulation. Nothing here says a price is right, or that anything works for a customer.

## What changed, file by file (all under `apps/demo-cleared`)

Copy: `rsync` of demo-next without `node_modules`, `.wrangler` or `.dev.vars`. `node_modules` is the same symlink demo-next has (`../demo/node_modules`).

| File | Change |
|---|---|
| `wrangler.jsonc` | Worker name is `ceraunic-demo-cleared`. I also **removed the `routes`** for `ceraunic.com/demo`. With them left in, a deploy under the new name could still take the live demo's address. Only `workers_dev` is left. |
| `package.json` | Name is `ceraunic-demo-cleared`. The scripts are unchanged. |
| `engine.js` | New history setting `power`: source `nasa-power`, start 1981-01-01, end 2026-10-31, poolYears 10, dataDir `data/power`, Worker timeout 30 s. It is the only setting and the active one. The `current` and `era5-long` settings are gone, along with `historyArchiveUrl` and the archive and ensemble addresses, because the guard bans those addresses in `engine.js`. `fetchHistoryDetailed` now always asks our Worker (`./api/history?...&history=power`). New `FORECAST_SOURCES = { none: null }` and `FORECAST_SOURCE = 'none'`. With `none`, `fetchEnsemble` returns null before any fetch. `tableFromNasaDaily`, `tableFromHourly`, `ensembleToTables` and all pricing code are unchanged. |
| `src/worker.js` | `/api/history` asks NASA POWER only (`historyDailyUrl`), with the setting's timeout, and caches each answer for 30 days. It is still fail-soft: a failure or timeout gives a 502 and the page shows its "busy" message and retries. |
| `public/places.js` (new) | Local place search: `parseGazetteer`, `searchPlaces`, `loadPlaces`. Names that start with the term come first, then names that contain it. Each group is ranked by population. It returns up to 5 results, and ignores accents and case. Results have the old shape: `name, latitude, longitude, country, country_code, admin1, timezone, population`. |
| `public/app.js` | The search calls `searchPlaces` instead of the Open-Meteo geocoder. The list is fetched only on first focus of, or first typing in, the search box. History loading text now says "years of daily weather ... from NASA POWER", with a 35 s timeout because every try goes through the Worker. "Odds today": with no forecast it never says "checking the forecast" or "too far out for a forecast". It adds: "Prices in this build come from past weather only. No weather forecast is used." |
| `public/desk.js`, `desk.html` | Same "past weather only" sentence in the fair-value text. No forecast fetch. "Checking for a forecast..." becomes "Pricing from past weather...". The data span reads 1981 to 2026. |
| `public/prices.html` | New **Data sources** block (see Credits below). The list of limits now says that prices come from past weather only, that there is one source (NASA POWER, a grid about 50 km wide, latest 10 years per price), that wind is the day's top wind and not a gust, and that POWER is daily so there are no rain bursts. The link that said "our settlement check shows..." was taken out. |
| `public/settlement.html`, `settlement.js` | The Open-Meteo credit block is removed. Later redone on NASA POWER (see "Settlement check on NASA POWER" below). The page now names NASA POWER and its 50 km grid, and says the burst check is not available on daily data. |
| `public/index.html`, `desk.html`, `prices.html`, `settlement.html` | Footer link "Data sources and credits", pointing to `prices.html#data-sources`. The map page has only this link, not the block. |
| `data/power/*.json` (new, 16 files, 9.7 MB) | City tables built from the POWER cache. 14 cities come from the pricing lane's `.npz` cache. Tokyo and Delhi come from one request each at the demo's own point (see below). Each one is `tableFromNasaDaily`'s exact output plus `poolYears: 10`, `source: 'nasa-power'`, `dataLat`, `dataLon`. |
| `data/cities.json` | The same cities and coordinates. `defaults` are recomputed from the POWER tables with `suggestThresholds`. `r1h_wet_p90` is null because there is no hourly rain. |
| `data/places.json` (new, 1.7 MB, about 740 KB gzipped) | 34,210 places, 244 countries, 2,714 regions, 356 time zones. |
| `data/price-check.json` | Rebuilt on POWER with `--pool 10 --recent-from 2020`. |
| Removed | `data/<16 cities>.json` (the Open-Meteo tables), the old `data/backtest.json` (later replaced by the NASA POWER run) and `data/finer.json` (the Open-Meteo-based settlement study), their copies in `public/data/`, and `tools/pull-era5-tables.mjs` (an Open-Meteo pull tool that needs the removed `historyArchiveUrl`). |
| `tools/build-power-tables.mjs` (new) | Re-runnable and offline. For each city in `data/cities.json` it reads `data/cache/wxprice/power/<id>_c.npz` through the helper below and runs the engine's own `tableFromNasaDaily`. It writes `data/power/<id>.json` and updates `defaults`. It holds one city in memory at a time (peak about 135 MB). A city with no cache file gets `"data": false` and nothing is fetched. All 16 cities were in the cache. |
| `tools/fetch-power-point.mjs` (new) | Sends the Worker's exact request (`historyDailyUrl`, `power` setting, lat/lon rounded to 2 decimals) for named cities. Saves the raw answer to `data/cache/wxprice/power-demo/<id>.json`, skips cities already saved, and waits 12 s between requests. `build-power-tables.mjs` uses these files instead of the `.npz` when they exist. |
| `tools/power_npz_to_json.py` (new) | Turns one cache file back into the JSON NASA POWER sent. The cache stores float32, with wind already multiplied by 3.6 in float32, so each value is rounded back to its 2 decimals. The script stops if any value fails to give back the cached float32 exactly. |
| `tools/build_gazetteer.py` (new) | Builds `data/places.json` from the cached GeoNames files. No network. |
| `tools/price-check.mjs` | New optional `--rows file.csv` that writes one line per contract. Rows now carry month, day and line. Without `--rows` the output is unchanged: rerun on demo-next's tables, it gives a file identical to demo-next's `price-check.json`. |
| `build.sh` | Copies `engine.js`, `data/*.json` and `data/power/*.json` into `public/`. It publishes nothing. The era5 step is removed. |
| `engine.test.mjs` | See "Test changes" below. |

Outside the folder:
- `data/cache/geonames/`: `cities15000.zip`, `countryInfo.txt` and `admin1CodesASCII.txt` from download.geonames.org. This folder is git-ignored. I also fetched `admin1CodesASCII.txt` (150 KB, same server), because the region name ("England", "Maharashtra") is not in the other two files.
- `.planning/DEMO-CLEARED-PRICE-COMPARE.csv` and `.planning/DEMO-CLEARED-PRICE-COMPARE-SAMELINE.csv`: old against new price for every contract.

## Prices before and after (step 8)

"Old" is demo-next's `data/price-check.json`: Open-Meteo tables from 2015 to 2025, contracts in 2020 to 2025. "New" is the same tool on the POWER tables with a 10-year pool. A price is the best simulated ask per $1 of payout, sold 30 days ahead.

**A. The exact same contracts (same city, cover, start date, year and line), priced on POWER.** File: `DEMO-CLEARED-PRICE-COMPARE-SAMELINE.csv`, 19,987 contracts, all of which could be priced.

- Average price: 19.2 cents, then 17.9 cents.
- Change per contract: mean 12.5 cents, median 10.2 cents, 90th percentile 23.2 cents, largest 87.8 cents. The median change is 58% of the old price.
- 65% went down, 35% went up, and 0.3% did not move.
- Tokyo: average 18.7 to 17.9 cents, median change 6.9 cents, mean 9.0 cents. Delhi: average 19.5 to 23.6 cents, median change 9.2 cents, mean 12.1 cents.

| Cover | Old price | New price | Mean change | Paid per $1, old | Paid per $1, new |
|---|---|---|---|---|---|
| wind | 0.183 | 0.029 | -0.154 | 0.85 | 0.09 |
| swing | 0.187 | 0.135 | -0.052 | 0.93 | 0.74 |
| heat | 0.191 | 0.183 | -0.008 | 1.10 | 0.80 |
| dry | 0.219 | 0.212 | -0.008 | 0.72 | 0.78 |
| rain | 0.173 | 0.176 | +0.003 | 0.98 | 0.97 |
| monsoon | 0.184 | 0.196 | +0.012 | 1.18 | 1.23 |
| drought | 0.215 | 0.229 | +0.013 | 0.61 | 0.79 |
| cold | 0.195 | 0.227 | +0.031 | 0.74 | 0.64 |
| calm | 0.187 | 0.225 | +0.038 | 0.90 | 0.88 |
| snow | 0.161 | 0.210 | +0.049 | 0.86 | 0.77 |

By city, the average price fell most in Miami (0.190 to 0.096), New York, Sydney and Toronto. It rose most in Mexico City (0.199 to 0.305), Mumbai and Delhi. The full list is in the CSV.

**B. The price check as it runs, with each line picked again from the data it is given.** File: `DEMO-CLEARED-PRICE-COMPARE.csv`, 19,746 contracts matched by city, cover, start and year.

- Average price: 19.16 cents, then 19.02 cents. Mean change per contract 4.2 cents, median 2.5 cents, 90th percentile 9.4 cents, largest 54.6 cents. Tokyo: median change 2.0 cents. Delhi: 2.7 cents.
- Only 18% of lines are the same on both sources. For wind, none are.
- On these matched contracts the seller paid out $0.876 per $1 before and $0.819 after.
- 241 old contracts have no match: the new data gave no line in the 5% to 60% band. 1,067 contracts in 2020 to 2025 are new: POWER runs to 2026-10-31, so late-2025 windows now count.

**C. The whole book shown on the cleared prices page.** Contracts from 1986 to 2026: 141,383 of them, paid out $0.789 per $1 collected (range 0.774 to 0.805), "kept". Contracts from 2020 on: $0.824. Demo-next's page said $0.88 (0.816 to 0.987) on contracts from 2020 to 2025. Monsoon is still the cover that lost money: $1.23 per $1 from 2020 on.

**Why the prices moved.**
1. A different source. POWER is a grid about 0.5 by 0.625 degrees (roughly 50 km), so a city's value is an average over a large area. Its levels differ from the Open-Meteo city point. Highs and lows are smoothed, rain is spread out, and wind is lower.
2. Wind is a proxy. The wind cover reads the `gust` column. In POWER that column is the day's top wind speed (`WS10M_MAX`), which runs far below a real gust. London's "1 day in 10" figure fell from 58.7 to 39.3 km/h. A line set for gusts is almost never reached, so its price falls toward the floor.
3. The price pool is the latest 10 years before each sale, from a table that starts in 1981. Demo-next priced from every year it had, 2015 onward. So in 2020 the old price saw 5 years, and the new one sees 10.
4. Tokyo and Delhi now use the demo's own points. In the first pass their cached points sat in a different POWER grid cell. At Tokyo's demo point, highs differed by about 1.0 °C and lows by about 2.2 °C on average.

## Wind wording changes (follow-up)

These are text changes only. The hazard id `wind`, the table field `gust`, the climate key `gust_p90`/`gustP90`, the pricing maths and all line values are unchanged.

| File | Before | After |
|---|---|---|
| `engine.js` (and `public/engine.js` via build.sh) | wind `plainName`: "The peak gust reaches the line" | "Any day's top wind speed reaches the line" |
| `src/prompt.js` | "gust_p90 = gust that 1 day in 10 beats" | "gust_p90 = the day's top wind speed that 1 day in 10 beats; in this build it is the top wind speed of the day, not a gust" |
| `src/prompt.js` | (none) | Added: "The wind type measures the day's top wind speed, not gusts: never call it a gust in any text you write." |
| `src/fallback.js` | "Gusty days" / "Strong gusts close terraces and umbrellas." | "Very windy days" / "Strong wind closes terraces and umbrellas." |
| `src/fallback.js` | "Gusts on event days" / "High gusts can close stages and tents." / "...a gust forces a stop." | "Strong wind on event days" / "Strong wind can close stages and tents." / "...strong wind forces a stop." |
| `src/fallback.js` | "Severe gusts can force panels to stop..." | "Severe wind can force panels to stop..." |
| `src/fallback.js` | "Turbines stop in very high gusts." / "...a day gusts shut the turbines." | "Turbines stop in very high wind." / "...a day high wind shuts the turbines." |
| `src/fallback.js` | "Site work stops in heavy rain, high gusts and extreme heat..." | "...heavy rain, high wind and extreme heat..." |
| `src/fallback.js` | "High gusts halt crane lifts..." | "High wind halts crane lifts..." |
| `src/fallback.js` | "High-gust delays" / "Strong gusts slow or stop movements." | "High-wind delays" / "Strong wind slows or stops movements." |
| `src/fallback.js` | "A damaging gust" / "...if a gust like that hits." | "A damaging wind" / "...if wind like that hits." |
| `public/app.js` | "one day in ten gusts to N km/h" | "one day in ten the top wind speed reaches N km/h" |
| `public/app.js` | "...gets a gust of N km/h or stronger" | "...gets a day with a top wind speed of N km/h or more" |
| `public/app.js` | "day in X with a gust of N km/h or stronger" | "day in X with a top wind speed of N km/h or more" |
| `public/desk.js` | "London gust window, ..." (two presets) | "London top-wind-speed window, ..." |
| `public/prices.html` | "Wind uses the day's top wind speed, not a measured gust..." | "Wind cover uses the day's top wind speed. Gusts are not measured in this build. Real gusts are stronger, so a wind line here is not a gust line." |

After these changes, the only place a visitor sees the word "gust" is the prices-page sentence saying gusts are not measured. The AI is told not to use the word. Its free text cannot be checked ahead of time.

## Test changes

No number in any expectation changed. No assertion was loosened.

1. `history setting: ...` was **rewritten**. The old test checked Open-Meteo archive settings (`models`, `start_date` for `current` and `era5-long`). Those settings cannot exist here, because the guard bans Open-Meteo addresses in `engine.js`. The new test checks three things. Every any-point history request goes to our Worker with `history=power`, even if a caller asks for the old direct path. The Worker's upstream host is `power.larc.nasa.gov`, with the setting's start and end. Two settings never share a cache address.
2. `realCity` (used by "cost rule on real tables" and "vault: on real windows") now reads `cityTablePath(id)`, which is `data/power/<id>.json`, instead of the removed `data/<id>.json`. Both tests pass on the POWER tables with their old limits (more than 20 hedges checked, more than 5 offers; more than 100 takeovers, at least one gap).
3. `network fetches fail soft` is unchanged and passes. Note that in this build its `fetchEnsemble` half returns null before any fetch, so it no longer tests the forecast error path. The `fetchHistory` half still does.
4. The comment at the top now gives the new path.
5. New tests:
   - **guard**: no file under `public/` or `src/`, and not `engine.js`, contains "open-meteo" (any case).
   - **no forecast source**: `FORECAST_SOURCE` is `none`. `fetchEnsemble` makes zero fetch calls and returns null. `fairValue` gives `source: 'climate'` and `w = 0` at leads of 0, 3, 11 and about 120 days.
   - **POWER tables**: the shipped London table equals what `tableFromNasaDaily` makes from the cached file. The same JSON through `fetchHistoryDetailed` (the live path, with a mocked fetch) gives the same columns and `poolYears`. The burst columns are all null, and gust equals wind. It is skipped if the cache folder is missing.
   - **place search**: London gives London, GB, Europe/London. New York gives New York City, US. "Sao Paulo" (ASCII) gives São Paulo, BR, America/Sao_Paulo. Mumbai gives Mumbai, IN, Asia/Kolkata. Each has coordinates within 0.3 degrees and a time zone. There are never more than 5 results, prefix matches come before inside matches, and nonsense terms give nothing.

Count: 58 tests, 58 pass, 0 skipped, about 26 s. Peak memory for the test run is about 950 MB. Demo-next's suite peaks at about 540 MB; the 46-year tables are the reason.

## What this build no longer does

- **No forecast in the price.** `FORECAST_SOURCE` is `none`. The pages say so plainly: "Prices in this build come from past weather only. No weather forecast is used." No other forecast feed was added.
- **No hourly rain bursts.** POWER is daily, so `r1h` and `r3h` are all null. The burst covers were already not offered.
- **No gusts.** The wind cover uses the day's top wind speed, and every visitor-facing text now says so (see "Wind wording changes"). The prices page says gusts are not measured.
- **No hourly settlement checks.** The settlement check is redone on NASA POWER, but its rain-burst and finer-data parts need hourly values and are left out.
- Place search uses GeoNames' main names only. Old names like "Bombay" are not found. Places under 15,000 people are mostly missing.
- Any-point history always goes through our Worker, never straight from the browser.

## Credits: wording and where it sits

The block is on the price check page (`public/prices.html`, section `#data-sources`). It is visible even if the results fail to load. Every page footer, the map page included, has a "Data sources and credits" link to it. The block says:

> **Data sources**
> - Past weather: NASA POWER, daily values for each place. These data were obtained from the NASA Langley Research Center (LaRC) POWER Project funded through the NASA Earth Science/Applied Science Program.
> - Place search: GeoNames (geonames.org), used under the Creative Commons Attribution 4.0 licence (CC BY 4.0). We use a cut-down copy of its list of cities.
> - Prices in this build come from past weather only. No weather forecast is used.

The page links to geonames.org and to the CC BY 4.0 licence. `data/places.json` also carries the credit in its `credit` field.

## What I could not do, or chose not to

- **Tokyo and Delhi (follow-up, done).** The pricing lane's cached points for Tokyo (35.676, 139.65) and Delhi (28.704, 77.102) sat in a different POWER grid cell from the demo's points. I made one NASA POWER request for each at the demo's point (Tokyo 35.69, 139.69; Delhi 28.61, 77.21), 15 s apart, using the Worker's own request. I saved both under `data/cache/wxprice/power-demo/`, rebuilt the tables, and re-ran the price check and both compare files. All 16 tables are now within 0.5 km of the city points.
- **Worker path check.** I made two single NASA POWER requests through `wrangler dev --local`: London and Tokyo. The London answer, run through `tableFromNasaDaily`, matches the shipped London table on every day and column. A repeat request was served from the Worker cache. Each request took about 1.3 to 1.5 s. Counting the two follow-up requests, I made four NASA POWER requests in total.
- **No browser check.** No browser was available in this run, so I did not click through the pages. What I did check: every changed script parses, local `wrangler dev` serves the pages, `places.json` and the city tables, and the tests cover search, history and forecast logic.
- `analysis/` is a straight copy. It is not published. `analysis/build-instances.mjs` reads the removed Open-Meteo tables, so it will not run here. `analysis/results/` holds numbers from the old tables.
- The KV namespace (`LIMITS`) has the same id as the live demo. That only matters if this build is ever deployed. I left it alone.
- The place list is about 740 KB gzipped. It loads only when the search box is first used, and a search then takes under 6 ms.

## Decisions for the owner

1. **Settlement source:** on this check, NASA POWER's 50 km cells and nearby stations often pay on different days, mostly because of level differences in temperature. A live contract would need its settlement source chosen and tested for its market.
2. **Wind:** the wording now says "top wind speed". The lines still come from the AI prompt and fallback rules, which sit about 15 to 35 km/h above the 1-in-10 figure. On top wind speed, those lines are rarely reached, so wind cover prices close to the floor. Either retune the wind lines for top wind speed, or find a cleared gust source.
3. **Forecast:** stays `none` until a cleared forecast source is picked.

## Commands

Run the tests:
```
cd /Users/ehfuzzz/Desktop/weather-insurance/apps/demo-cleared
node --test engine.test.mjs
```
Rebuild the data. Offline and safe to re-run. The first line only fetches cities not already cached, so it makes no request now:
```
cd /Users/ehfuzzz/Desktop/weather-insurance/apps/demo-cleared
node tools/fetch-power-point.mjs tokyo delhi
node tools/build-power-tables.mjs
python3 -I tools/build_gazetteer.py
node tools/price-check.mjs data/power data/price-check.json --pool 10 --recent-from 2020
./build.sh
```
View the site locally (no login needed, deploys nothing; without an AI key in `.dev.vars` the hedge ask uses the built-in fallback):
```
cd /Users/ehfuzzz/Desktop/weather-insurance/apps/demo-cleared
npx wrangler dev --local --port 8787
# then open http://localhost:8787/
```

## Seat's browser check (2026-11-10)

- Ran the copy locally (wrangler dev, port 8788) and opened the map, an unlisted town (Londrina, Brazil), the hedge flow, the price check, the settlement page and the desk. No request left the site except the Worker's own NASA POWER call for the unlisted town.
- Place search, the 1981-2026 history load, the hedge proposal, the 10-year replay and the 40-year walk-forward table all rendered with no console errors.
- One fix: the settlement page still asked for `data/backtest.json`, which was removed, so the console showed a 404. A small placeholder file with no rows now ships; the page reads it and shows the same "Not in this build" message. Tests still pass (58 of 58).

## Settlement check on NASA POWER (2026-11-10, owner's choice)

- I redid the check with the first study's rules, stations and cities. The only difference is the grid source: NASA POWER, daily, one cell about 50 km wide.
  - Rules: `.planning/SETTLEMENT-BACKTEST-POWER-RULES.md`. A dated change there restores the first study's stations for comparability.
  - Report: `.planning/SETTLEMENT-BACKTEST-POWER.md`.
  - Code: `.planning/settlement-scripts/backtest_power_first.py` and `fetch_stations_power.py`. The original scripts are unchanged.
- I fetched 14 station files once each from NCEI, 6.15 MB in total: the first study's missing main picks, its second stations, and the Miami airport station. In all 80 rows the station side matches the first run exactly.
- Headline, same stations, old grid then POWER. Disagreement on pay days:
  - heat 49% then 66%
  - cold 41% then 57%
  - wet day 66% then 63%, lined up
  - dry week 53% then 55%, lined up
- Mismatch over all days:
  - heat 5.3% then 7.0%
  - cold 5.9% then 8.4%
  - wet day 8.9% then 7.5%, lined up
  - dry week 12.0% then 12.2%, lined up
- Readings: heat does not track; cold, wet day and snow partly; dry week does not track.
- Grid against stations: the earlier POWER run on the stations on disk is kept as a labelled side table. Most of its move came from the grid. On heat pay days, 17.7 of the 22.5-point rise is grid and 4.9 is stations. On cold it is 15.3 grid and 2.5 stations. For rain the station change moved things by under 2 points.
- Still untestable: Seoul and Lagos, as in the first run. Left out: rain bursts and the finer-data follow-up, because POWER is daily.
- Page:
  - `data/backtest.json` holds the like-for-like POWER results, including the second-station control and the Miami airport rows.
  - `settlement.js` and `settlement.html` name NASA POWER and its 50 km grid where numbers are shown.
  - The burst section says it is not available on daily data.
  - No sentence says which source is right.
  - `prices.html` has its settlement link back and credits NOAA GHCN-Daily.
- Tests: one test checks that the page's data file has every field the page reads, and that the pooled counts add up from the rows. 59 of 59 pass. The "open-meteo" guard is clean.
