# Venue round 4: a streamlined live testnet (specced 2026-11-11 evening)

Owner's words: "the page is too complicated if u look at actual rfq portals. make it see like actual testnet not a simulation. refine the look make it more streamlined because it seems unusable rn. allow coords based quotes. allow hsitorical data so users can see their risk. sm markets dont have data so find data and if u cant find it remvoe that market."

Owner's picks (GSD, same evening):
- Main screen: **markets list, then ticket.** The list has three columns only (name, level or how fast or how long, status). Clicking a row opens one screen: ticket, quotes, history, positions.
- Testnet: **real dates, test balances now, chain next.** The clock is today's real date. Contracts are for real upcoming days and settle when the real reading arrives. The "move time forward" control goes away in this mode.
- Coordinates: **50 km grid now, 9 km next** (the seat prices the finer grid and shows the cost first).
- Out of the main view: Maker desk, Activity and Stats (under a "More" menu); tiers, method names and price parts (inside a quote's details); bundles as a page (the ticket gets "add another leg"); resting interest and limits (under "Advanced").

Routing: hard jobs to Fable 5.2 at low effort, easy jobs to Sonnet 5.5 at high effort. Every brief starts with the owner's sentence about the codebase. Builders never commit, deploy or push.

## API version 4 (changes on top of `API.md` version 3 and its addenda)

1. **Modes.** `state.mode` is `"live"` or `"replay"`. Live: `state.today` is the real UTC date, there is no `/api/clock/advance` (it answers `not_allowed`), and presets roll at 00:00 UTC. Replay: today's behaviour (simulated clock over past weather), used by the local demo and the static demo. `meta.network = { name: "Ceraunic testnet", token: "tUSDC" }`. Money is shown in `tUSDC` in live mode.
2. **Accounts (live).** `POST /api/session` creates a test account and returns `{ account, token }`. `account` looks like an address (`0x` and 40 hex). The page keeps the token and sends `Authorization: Bearer <token>`; every account-changing call needs it. `POST /api/faucet` gives 10,000 tUSDC once per UTC day. In replay mode named accounts keep working without a token.
3. **Places by name or coordinates.** `place` may be a named place id or `"lat,lon"` (for example `40.71,-74.01`). The server resolves either to a grid cell. `Place = { id, kind: "named" | "point", name, lat, lon, cell: { lat, lon, widthKm }, source }`; a point's id is the cell's (`c:40.5,-74.375`), so two points in one cell are the same contract. `GET /api/places/resolve?q=` takes a name fragment or coordinates and returns up to 8 `Place`s. The first quote in a new cell loads that cell's weather record from the data source (a few seconds); if none exists the answer is `data_unavailable`. Contract keys use the cell id for points.
4. **Risk and history.** `GET /api/risk?market=&place=&line=&size=` plus `window=` or `start=`+`days=` returns:
   `{ place, window, line, unit, years: [ { year, value, hit } ], hitYears, totalYears, percentiles: { p5, p25, p50, p75, p95 }, byMonth: [ { month, chance } ], price: { ask, bid }, replay: { size, years: [ { year, cost, payout, net } ], totalCost, totalPayout, worstYear, bestYear } }`.
   `years` is the same calendar window in every past year. `byMonth` is the chance of the same line for a window of the same length starting in each month. `replay` is "if you had bought this at today's price every year". Only weather before today is used.
5. **Live settlement.** A position whose window has ended but whose reading is not published yet has status `awaiting_data` and a `settlesAfter` date. The server checks for new readings on a timer and settles when every day of the window is present (or voids under the 10% rule once the source has passed the window by 14 days).
6. **Readings.** `Reading` gains `category`, `categoryLabel` and `measureLabel` ("Level", "How fast", "How long"). Markets with no data source are either sourced or removed (job L, part D). `GET /api/markets` rows need only `id`, `reading`, `status`.
7. Everything else (bundles, resting interest, maker desk, activity, stats, vault) keeps its routes.

## Job U: streamlined screens (Sonnet high; `public/` only; can start now)

- **Header:** "Ceraunic" and a small "testnet" mark; the account as a short address with its tUSDC balance and a "Get test tokens" action; one "More" menu (Positions, Vault, Advanced: Maker desk, Activity, Stats; look switch). In live mode the page creates a session on first visit and remembers the token. No simulated date, no move-time control, no reset in live mode; in replay mode they stay, inside the More menu, and a slim line says it is a replay on past weather.
- **Home: markets list.** Categories as section heads; each row: name, "Level" / "How fast" / "How long", status. Search box. Nothing else. No rail on phones; on desktop the category rail may stay if it does not add clutter.
- **Market screen: one screen, four parts.**
  1. Ticket: Where (one field that takes a city name or coordinates like `40.71, -74.01`, with suggestions from `/api/places/resolve`, and a line saying which grid cell the point falls in and that the cell is about 50 km wide), When (preset chips for the kind chosen, or custom dates; hours only where offered), Line (with three suggested lines as quick picks), Side, Size, "Request quote". "Add another leg" and "Advanced" (rest at my price) are small links, closed by default.
  2. Quotes: a short table (maker, price, size, time left, Take), best first. Details (fee, price parts, tier, method) open per row.
  3. History and risk, from `/api/risk`: bars for every past year with the line drawn and hit years solid; "hit N of M years"; the usual range (percentiles) in one line; a twelve-cell month strip of the chance by month; and "If you had bought this every year at today's price": total paid, total received, worst and best year. A size input drives the replay figures.
  4. Positions: the account's open, awaiting-data and settled positions, with "Close" on open ones.
- Remove every "simulation / simulated / prototype / test dollars / demo" phrase in live mode. One slim line only: "Testnet. Test tokens have no value." Model-based numbers are labelled "indicative" or "model estimate" where shown. Replay mode keeps honest replay wording.
- Keep both looks (monochrome terminal dark; editorial light), the single table style, plain short words, no "insurance" or "coverage".
- Works against: the Node server in replay mode today; the static demo; and the version 4 live API (build against a mock of the shapes above until the server has them). Feature-detect by `state.mode` and by whether `/api/risk` and `/api/places/resolve` exist; when they do not, fall back to the place picker and the existing history chart.

## Job L: live testnet back end (Fable low; after the pricing and on-chain jobs finish, since it edits the same files)

- **A. Live mode** per API version 4: real clock, sessions and tokens, tUSDC labels, no clock advance, settlement timer, `awaiting_data`, state saved to disk after every change and restored at start (the engine gets `snapshot()` and `restore()`), replay mode untouched.
- **B. Points.** Resolve coordinates to the NASA POWER daily grid cell; fetch that cell's full daily record from POWER's public daily point API on first use (one request per cell, at least 2 seconds apart, cached on disk for good; a refresh once a day for cells with open positions brings in new days); named places become aliases of cells. Limits per place apply per cell.
- **C. Risk endpoint** as specified.
- **D. Data for the no-data markets, cleared sources only.** Check NASA POWER's daily parameters for relative humidity, cloud amount, surface solar energy (as the sunshine measure) and surface pressure; where the record is long and complete enough, add them to every cell's table and make `HUMIDITY`, `CLOUD`, `SUNSHINE` tradable, plus day-to-day change markets `CLOUD-JUMP`, `SUN-JUMP` and `PRESSURE-DROP`. Check POWER's hourly point API (temperature, rain, wind, pressure) as a cleared, worldwide replacement for the station archive behind hour windows and the hourly velocity markets; if it is usable, switch `HH` pricing and settlement to it and drop the uncleared files from the live build. For hail, lightning, lightning rate and hourly snow: look for a public, cleared, point-addressable source; if none is found in the time boxed for it, remove the market. Report each market as sourced (with the source and its limits) or removed (with what was tried).
- **E. Categories** on readings (`category`, `categoryLabel`, `measureLabel`).
- **F. Hosting prepared, not done:** the live server runs as one Node process with a state file; a Cloudflare Worker with a Durable Object is the target for a public testnet. Prepare it under a new project name, deploy nothing, and list what the owner must approve (address, and that the forecast-priced close-in method is off in the live build until a cleared live forecast feed exists).
- Tests for all of the above; replay mode and the existing suite stay green.

## Later

- A cleared live forecast feed for close-in pricing (US public forecasts first). Until then close-in contracts in live mode are priced from past weather with small limits, and anyone reading a forecast can beat them: say so in the limits text, not on the main screen.
- The 9 km worldwide grid: verify the licence and price the data job before starting.
- Job R (volatility, narrow acceleration, runs, degree days, storm readings) from `ROUND3.md`.
- Wallet sign-in and on-chain balances once the on-chain job lands.

## Appendix: what the screens (built) expect from the version 4 server

The screens are already built to these. Job L implements them exactly.

1. `/api/state` has `mode: "live"` and `today: "YYYY-MM-DD"` (UTC). The page reads `state.today ?? state.simDate`; `dataEnd` may be absent. No `mode` means replay.
2. The page uses the version 4 features (`/api/places/resolve`, `/api/risk`) when `state.mode === "live"` or `meta.network` is present. So send `meta.network = { name, token }` in every mode that has those routes, replay included.
3. `POST /api/session` takes `{}` and returns `{ account: "0x" + 40 hex, token }`. The page sends `Authorization: Bearer <token>` on every call. No valid token on an account-changing call: 401 `unauthorized`. A token for another account: `not_owner`. `GET /api/accounts/:account` answering 401, 403 or 404 in live mode makes the page open a new session.
4. `POST /api/faucet` takes `{ account }`; a second call the same UTC day answers `locked` (429). Balance is `GET /api/accounts/:account` -> `wallet`.
5. `GET /api/places/resolve?q=` returns `{ places: [Place] }`. `q` is a name fragment or `lat,lon` (sent as `40.71,-74.01`). No match: `{ places: [] }`, not 404. Out-of-range coordinates: 400 `bad_request`.
6. `Place = { id, kind: "named" | "point", name, country?, lat, lon, forecast?, hourly?, cell: { lat, lon, widthKm }, source }`. A point's `name` may be null or `"40.71, -74.01"`. `meta.places` lists named places only.
7. Wherever a request or read takes `place`, the page sends a named id, or `"cellLat,cellLon"` (the centre of the point's cell) for a point; it never sends a `c:` id. Positions' `contractKey` and `place` use the cell id `c:40.5,-74.375`. Keys look like `MARKET@c:lat,lon:LINE:WINDOW`.
8. `GET /api/markets/:id`, `/price` and `POST /api/rfq` accept a point as `place` and return `place` as a full `Place`. A new cell may take seconds. No data: `data_unavailable` (404) with a plain `message`.
9. `GET /api/risk` takes `market`, `place`, `line`, `size`, `side` (`yes` or `no`) and `window=<code>` or `start=`+`days=` (or `start=...THH`+`hours=`). Response as in "API version 4" item 4, with `byMonth` holding all twelve months (`month` 1 to 12, `chance` 0 to 1) and `replay` for the requested side: `{ size, years: [ { year, cost, payout, net } ], totalCost, totalPayout, worstYear: { year, net }, bestYear: { year, net } }`. The totals must equal the sums and extremes of `years`. The page rescales by size itself and refetches only when place, dates, line or side change.
10. Positions may have status `awaiting_data` with `settlesAfter: "YYYY-MM-DD"` and `value: null`.
11. `/api/clock/advance` answers `not_allowed` in live mode.
12. Readings carry `category` (ids `temperature`, `precipitation`, `dryness`, `wind`, `sky`, `air`, `storms`), `categoryLabel` and `measureLabel` ("Level", "How fast", "How long").
13. `GET /api/markets` rows need `id`, `reading`, `status`. A removed market is absent. `status: "open"` with `reading.fillable !== false` is tradable; anything else is listed last as "No data yet".
14. Money in live mode is shown as `tUSDC`. Quote shapes are unchanged.
15. The house quote's `selection` part should carry a plain label for the screens: add `label` to each entry of `parts` ("Fair value", "Base margin", "Few past years", "Time to start", "Size", "Vault balance", "Untested market", "Forecast doubt", "Selective buying").
