# Ceraunic venue prototype: API contract, version 3

Prototype. Test dollars only. Simulated clock over past weather. Not deployed.
Design: `docs/RFQ-SPEC.md` (sections 3, 6 to 9, 17 to 23).

Version 3 (owner, 2026-11-11, later the same day): **a market is a weather type, nothing else.** Timing joins place, line (strike), side and size as a choice inside the quote request. Standard windows stay as one-click **presets**, and presets are the only place opposite requests can rest and match. Version 3 also adds velocity readings for most weather types. Everything else from version 2 stands: bundles, matching, part-collateral for approved makers, the forecast hook.

**Changes from version 2, in short:** Market loses its window; `window` moves into the request, the contract key, Position, Interest and ContractPrice; `meta.presets` lists the standard windows; the yearly window is gone (a year is a strip of four seasons); custom dates are back; new readings (rule 2a); interest only on preset windows; limit "per market" replaced by "per reading family".

Server: `node server.js [--port 8790]`, 127.0.0.1 only. JSON in and out. Static files from `public/`. State in memory; `POST /api/reset` restores the seed. Node built-ins only.

Two modes. Everything from here down to "Version 4: the live testnet" describes **replay mode** (the default, `node server.js`): version 3 exactly, unchanged. `node server.js --mode live` runs the live testnet; what differs there is in the last section. Both modes add three fields to `Reading` (`category`, `categoryLabel`, `measureLabel`) and a `label` to each entry of a house quote's `parts`; replay mode adds `mode: "replay"` to `/api/state` and nothing else.

Money: test dollars, 2 decimals. Prices: per $1 of payout, 0 to 1, 3 decimals. `size`: dollars of maximum payout. `simDate`: `YYYY-MM-DD` on the simulated clock. `validUntil`: real wall-clock milliseconds.

Errors: HTTP 4xx, `{ "error": "<code>", "message": "<plain sentence>" }`. Codes: `not_found`, `bad_request`, `quote_expired`, `quote_used`, `closed_for_sale`, `no_fill_tier`, `limit_reached`, `insufficient_funds`, `locked`, `not_owner`, `not_allowed`, `match_failed`, `maker_stopped`.

## Words

- **Market** = one reading. Id = the reading's code, e.g. `RAIN`, `RAIN-1DMAX`, `HEAT`, `COLD-DROP`.
- **Window** = when. Either a preset (`{ code }`, e.g. `2025W47`, `20251118`, `2025M12`, `2026Q1`) or custom dates (`{ start, days }`). Custom dates that equal a preset are stored as that preset.
- **Contract** = market + place + line + window. Key `MARKET@PLACE:LINE:WINDOW`, e.g. `RAIN@NYC:58:2025W47`, `HEAT@MIA:35:20251120D3` (custom: start date, `D`, days). Positions, settlement, vault netting and limits work on contracts.
- **Leg** = contract + side + size.

## Objects

```
Reading { id, label, unit, plain, family, measure, fillable, velocity }
  // family: heat|cold|rain|snow|wind|dry|humidity|pressure|sun|cloud|hail|lightning
  // measure: level|intensity|change|run        velocity: true for intensity, change and run readings
Window { kind, code, label, start, end, days, preset }   // kind: day|week|month|season|custom
Market {
  id, reading: Reading,
  tier, tierReason,          // base tier from the reading alone: "A"|"B"|"C". A contract may be B when it is close in
  status,                    // open | listed (tier C, cannot fill)
  openInterest, trades, requests, placesTraded, interestCount,
  windows: [ { code, openInterest, trades, interestCount } ]   // activity per preset window, only presets with activity
}
ContractPrice {              // indicative, never firm
  contractKey, place: { id, code, name, country }, line, unit, window: Window,
  leadDays, status,          // open | running | settled | void | closed (window start has passed or is beyond the data)
  chance, bid, ask,          // YES side, null if it cannot be filled
  tier, tierReason, method,  // method "H-1.x" past weather, "F-1.x" forecast
  plain,                     // one sentence: what pays, where, when, on which data source
  vaultRoom: { yes, no }
}
MarketDetail = Market + {
  place, window,             // what the detail was asked for (defaults: first place, first weekly preset)
  lines: [ContractPrice],    // suggested lines for that place and window, near 5%, 15%, 40% chance
  lineGrid: { min, max, step, unit },
  source,                    // plain sentence naming the data source for that place
  byPlace: [ { place, openInterest, trades } ],   // only places with activity
  interest: [Interest]       // resting interest in this market, all places and presets
}
Quote {
  quoteId, requestId, maker, makerName,     // maker: "house" | maker id | "match"
  side,                      // single leg: the side the TAKER gets. Bundle: null
  price,                     // single leg: per $1 the taker pays (closing quote: what the taker receives). Bundle: null
  total,                     // dollars the taker pays for everything quoted, before fee
  fee, maxSize, validUntil, closing,
  legs: [ { contractKey, side, size, price } ],   // one entry for a single leg
  strip, stripDiscount,      // bundle only: true when the legs form a strip; discount in dollars
  parts: [ { name, value } ],// house only, per $1: fair, base, sample, lead, size, inventory, tier, forecast, and `selection` on H-2.0 / HH-2.0 quotes (the envelope's gap, 0 or more to open)
  method, tier,
  matchedWith                // interest id when maker is "match"
}
Position {
  id, account, contractKey, market, place, line, window: Window, side, size,
  pricePaid, cost, feePaid, maker, partner, bundleId,
  openedOn, status,          // open|closed|settled|void
  value, payout, closedOn
}
Interest {                   // a request left resting at a limit price; preset windows only
  id, account, contractKey, market, place, line, window: Window, side, size, remaining, limit, postedOn
}
```

## Endpoints

| Method and path | Body or query | Returns |
|---|---|---|
| GET `/api/state` | | `{ simDate, dataEnd, counts: { markets, fillable, velocity, presets, marketWindows (fillable markets x presets), places, contractsTraded, contractsOpen }, stats, ledgers }`; `stats = { requests, quotes, trades, fillRate (0 to 1), premium, payouts, fees, matched, vaultReturnPct }`; `ledgers = { wallets, escrow, vault, makers, defaultFund, treasury, partners, total, expected }` |
| GET `/api/meta` | | `{ places: [ { id, code, name, country, lat, lon, forecast } ], readings: [Reading], presets: [Window] (the standard windows open for sale today), windowKinds: [ { kind, label } ], families: [ { id, label } ], tiers: { A, B, C }, makers: [ { id, name, approved } ] }` |
| GET `/api/markets` | `family, measure, velocity (true, false), tier, status, q, sort (id, openInterest, trades), dir (asc, desc)` | `{ total, markets: [Market] }` (a few dozen rows; no paging) |
| GET `/api/markets/:id` | `place`, and `window` (preset code) or `start` + `days` | `MarketDetail` |
| GET `/api/markets/:id/price` | `place, line`, and `window` or `start` + `days` | `ContractPrice + { history: [ { year, value, hit } ], hitYears, totalYears }` for any line on the grid and any window. History uses only years before `simDate` |
| POST `/api/rfq` | single: `{ account, market, place, line, window, side, size, partner? }` where `window` is `{ code }` or `{ start, days }`. Bundle: `{ account, legs: [ { market, place, line, window, side, size } ], partner? }` (2 to 60 legs) | `{ requestId, legs, quotes: [Quote], expiresIn (seconds) }` best first |
| GET `/api/rfq/:requestId` | | `{ requestId, status (open, filled, expired), legs, quotes }` |
| POST `/api/rfq/:requestId/accept` | `{ quoteId, size? }` (`size` only for a single leg; a bundle or a closing quote is all or nothing) | `{ positions: [Position], wallet }` |
| POST `/api/positions/:id/close` | `{ account }` | `{ requestId, quotes }` closing quotes |
| POST `/api/interest` | `{ account, market, place, line, window: { code }, side, size, limit }` (preset windows only, else `bad_request`) | `{ interest: Interest, matched: [Position] }`. Rests the request at a limit price (per $1). If opposite interest on the same contract already crosses it, they match at once |
| GET `/api/interest` | `market?, account?, window?` | `{ interest: [Interest] }` |
| POST `/api/interest/:id/cancel` | `{ account }` | `{ ok: true }` |
| GET `/api/accounts/:account` | | `{ account, wallet, positions: [Position] (every status), events: [ { simDate, type, text } ], interest: [Interest], vault: { shares, value, pending, mayDeposit }, totals: { paid, received } }` |
| POST `/api/faucet` | `{ account }` | `{ wallet }`; 10,000 once per simulated day, else `locked` |
| GET `/api/vault` | | `{ value, sharePrice, shares, cash, locked, free, cap, lockupDays, returnPct, worstFallPct, publicDeposits, approvedDepositors, depositors (count), history: [ { simDate, value, sharePrice } ], limits: [ { name, where, used, limit } ] (dollars), exposure: { byReading, byPlace, byWindow, byTier } each `[ { key, label, locked } ]`, holdings: [ { contractKey, yesSold, noSold, locked, value } ] }` |
| POST `/api/vault/deposit` | `{ account, amount }` | `{ shares, sharePrice, wallet }`; approved depositors only, else `not_allowed` |
| POST `/api/vault/withdraw` | `{ account, shares }` | `{ requestId, claimableOn }` |
| GET `/api/maker/requests` | `maker` | `{ requests: [ { requestId, legs, closing, houseQuote: { price, total }, expiresIn } ] }` |
| POST `/api/maker/quote` | `{ maker, requestId, price, maxSize }` (single leg) or `{ maker, requestId, total }` (bundle) | `{ quote }`; `maker_stopped` if the maker is stopped |
| GET `/api/maker/:maker` | | `{ maker, name, approved, collateral, required, locked, free, marginStatus (ok, call, stopped), callDueOn, defaultFundPaid, positions }` |
| POST `/api/maker/:maker/topup` | `{ amount }` | `{ collateral, required, marginStatus }` (prototype: mints test dollars to the maker, counted like the faucet) |
| GET `/api/default-fund` | | `{ balance, paidIn: [ { maker, amount } ], uses: [ { simDate, maker, amount, contractKey } ] }` |
| GET `/api/activity` | `limit (default 100), offset, type?` | `{ total, events: [ { seq, simDate, at, type, text, data } ] }` newest first |
| POST `/api/clock/advance` | `{ days }` (1 to 400) | `{ simDate, settled: [ { contractKey, hit, value, paid } ], voided: [ { contractKey } ], withdrawalsPaid: [ { account, amount } ], marginCalls: [ { maker, required, collateral } ], stopped: [ { maker } ] }` |
| POST `/api/reset` | | `{ ok: true, simDate }` |

Event `type` values: `request`, `quote`, `trade`, `match`, `close`, `settle`, `void`, `deposit`, `withdraw_request`, `withdraw_paid`, `faucet`, `clock`, `limit`, `interest`, `interest_cancel`, `margin_call`, `maker_stopped`, `default`, `topup`.

## Rules the server enforces

1. **No look-ahead.** Every price uses only weather and forecasts dated before `simDate`.
2. **Markets.** One market per reading. Markets do not open or close; contracts do.
   **2a. Readings.** The 10 level readings from the engine (heat, cold, rain, dry spell, snow, wind gust, calm, long-season rain, drought, temperature swing). Velocity readings on daily data, all fillable: `RAIN-1DMAX` wettest single day in the window (mm); `SNOW-1DMAX` biggest one-day snowfall (cm); `HEAT-JUMP` biggest day-to-day rise in the high (C); `COLD-DROP` biggest day-to-day fall in the low (C); `WIND-JUMP` biggest day-to-day rise in the top gust (km/h); `RAIN-RUN` longest run of days with 1 mm or more (days); `DRY-RUN` longest run of days under 1 mm (days). Temperature swing counts as a velocity reading. No-data readings, listed and never fillable (tier C), each with the missing source in `tierReason`: `RAIN-1H` most rain in one hour, `SNOW-1H`, `TEMP-3H` biggest change within 3 hours, `WIND-1H` rise within an hour, `PRESSURE-3H` fall, `LIGHTNING-RATE` flashes per hour, plus hail, lightning, humidity, sunshine, cloud cover. A day-to-day change is counted when both days lie inside the window; a run is counted inside the window only.
   **2b. Presets** (`meta.presets`, rolled forward with the clock): each of the next 14 days; the next 6 weeks; the next 6 months; the next 4 seasons. A year is a strip of four seasons (rule 7), not a window.
3. **Timing, place and line are free.** Any listed place; any line on the reading's grid; a preset, or custom dates starting after `simDate`, 1 to 366 days long, ending inside the data. A contract exists once it is quoted and closes for sale when its window starts.
4. **Tiers** are per contract. A: the eight tested level readings (heat, cold, rain, dry spell, snow, wind gust, calm, drought) when the window starts 14 or more days ahead. B: long-season rain, temperature swing and every velocity reading at any lead; any contract closer than 14 days (including forecast-priced US contracts); any custom window longer than 100 days. C: no data source.
5. **Quotes.** Firm, signed by id, single use, die at `validUntil` or when the clock moves. Life: 120 s when the window starts within 14 days, else 600 s. Best price first; tie goes to the earlier quote. At accept the house re-checks vault limits and may answer `limit_reached`.
6. **Custody.** Takers hold no venue balance. On accept, price and fee leave the wallet; the price sits in that contract's escrow. Payouts go from escrow to the wallet at settlement.
7. **Bundles.** One request, several legs, one all-or-nothing quote per maker. A **strip** = 4 or more legs with the same place, reading, line and side on consecutive preset windows of one kind (four seasons = a year). The house halves its base and sample margin on strip legs, because the buyer cannot pick the best ones. Limits are checked on all legs together.
8. **Matching.** Interest may rest only on preset windows, so interest gathers at a few points. Resting interest on the opposite side of the same contract is offered to a new request as a quote from maker `match` at `1 - resting limit`. On accept both wallets pay and the two hold positions against each other, fully funded, with no vault and no maker. If the resting wallet cannot pay, the interest is cancelled and the accept returns `match_failed`. Two resting interests that cross match at the older one's limit.
9. **Vault.** Locks the full possible payout of what the house sells, net of opposite positions on the same contract. Limits as a share of vault value: per contract 2%; per place and reading 5%; per place 10%; per reading 15%; per reading family 25%; per window bucket (calendar month of the window start) 25%; all tier B together 10%; one tier B contract 0.5%. Only approved depositors may deposit.
10. **Makers.** An ordinary maker locks the full payout less the price it received. An **approved** maker must hold collateral of at least `required = max(20% of its net payout sold, expected payout + the full net payout of its largest place-and-reading group)`. `required` is recomputed at every trade, clock step and settlement. Below it: `margin_call`, due the next simulated day. Scripted makers top up from their free balance if they can. Still short when due: the maker is `stopped`, quotes nothing, and each open position is taken over by the house at the house's closing price, paid from the maker's collateral. If a maker cannot pay a payout or a take-over, the default fund pays next, then the vault; each use is logged as `default`. Each approved maker pays 10,000 into the default fund when approved.
11. **Forecast method.** If `src/forecast.js` exists and `forecastChance(...)` returns a value for a contract, the house prices from it (method `F-1.x`), adds a `forecast` margin part that grows with forecast disagreement, and keeps the contract in tier B. Otherwise it prices from past weather (method `H-1.x`).
12. **Settlement.** Per contract, from the place's daily table, with the same statistic the price used. Void (refund price and fee) when more than 10% of the window's values are missing.
13. **Conservation.** Total test dollars across all ledgers change only by the faucet and maker top-ups. `state.ledgers.total == state.ledgers.expected` always.

## Internal interface: forecast method (built separately)

```
// apps/venue/src/forecast.js
export function forecastPlaces()            // -> [placeId] that have forecast data
export function forecastChance({ placeId, readingId, line, start, days, simDate })
  // -> null when not covered (place, reading, lead over 10 days, window over 7 days, no run before simDate)
  // -> { chance, method: "F-1.0", disagree, runTime, coverage, sources: [..] }
  //    chance: 0..1 for YES. disagree: absolute gap between the forecast products' chances, 0..1.
```

Places and tables are data-driven: the server reads `apps/venue/data/places.json` when present (else `../demo-cleared/data/cities.json`), and each place's table from `apps/venue/data/power/<id>.json` when present (else `../demo-cleared/data/power/<id>.json`).

## Version 3.1 addendum: hours and hourly velocity (US places with hourly data)

Owner picked hours as a time frame and velocity for most weather types. This adds both for places that have hourly station data.

- **Hourly places.** `meta.places[].hourly` is true where an hourly station table exists (`apps/venue/data/hourly/<id>.json.gz`): the 20 US forecast places.
- **Hour windows.** `Window.kind` gains `hours`. A window may be `{ start: "YYYY-MM-DDTHH", hours: N }` (UTC, N from 1 to 72), starting on a date after `simDate`. Presets (in `meta.presets`, `kind: "hours"`): the four 6-hour UTC blocks (00, 06, 12, 18) of each of the next 3 days, codes like `20251112H06x6`. `Window` gains `startHour` and `hours` (null for day-based windows); `label` says the hours in UTC. Contract key window part for custom hours: `20251112H09x5`.
- **Which markets take hour windows.** `Reading.hours` is true for: `HEAT` (highest hourly temperature), `COLD` (lowest), `RAIN` (total rain), `WIND` (peak gust), and the hourly velocity readings below. On an hour window these settle on the place's hourly station table, not the daily grid; `plain` and `source` name it. All other readings refuse hour windows with `bad_request`.
- **Hourly velocity readings become fillable at hourly places** (tier B): `RAIN-1H` most rain in one hour (mm); `TEMP-3H` biggest temperature change within 3 hours (C); `WIND-1H` biggest rise in wind speed within one hour (km/h); `PRESSURE-3H` biggest pressure fall within 3 hours (hPa). They accept hour windows and day-based windows of up to 31 days (the statistic runs over every hour of the window). At places without hourly data they stay unfillable (`no_fill_tier`). `Reading.fillable` is true for these four; `ContractPrice` says per place whether it can fill. `SNOW-1H` and `LIGHTNING-RATE` stay tier C.
- **Pricing.** Past weather on the hourly table (method `HH-1.x`): the same hours of the day in the same part of the year, in years before `simDate`. Always tier B, quote life 120 s. No look-ahead: only hours before 00:00Z of `simDate`.
- **Sale and settlement.** An hour window closes for sale when `simDate` reaches its start date, and settles on the first clock step after its last hour. Void when more than 10% of its hours are missing.
- **Interest and bundles.** Interest may rest on hour presets. A strip may be 4 or more consecutive 6-hour presets.
- **Forecast margin (changes rule 11).** The `forecast` part is `0.5 x disagree` (capped at 0.10) when two products priced the contract, and a flat `0.02` when only one did.

### How the back end implements the 3.1 addendum (2026-11-11)

- **Sending an hour window.** In a request or interest body: `window: { start: "2025-11-12T06", hours: 6 }` or `window: { code: "20251112H06x6" }`. In a read (`/api/markets/:id`, `/api/markets/:id/price`): `start=2025-11-12T06&hours=6`, or `window=20251112H06x6`. Custom hours that equal a standard block (6 hours from 00, 06, 12 or 18 UTC) are stored as that block (`preset: true`); interest rests only on the 12 blocks in `meta.presets` today.
- **Window fields for hours.** `start` and `end` are the dates of the first and last hour, `days` the calendar days touched, `startHour` 0 to 23, `hours` 1 to 72. A day on the daily grid (`20251112`) and the 24 hours of that day on the station table (`20251112H00x24`) are different contracts.
- **What an hourly value is.** The value of hour H is the routine station report nearest H:00 (US stations report at about 53 minutes past, so about H-1:53); its rain is the rain of roughly the hour ending at H:00. Hour windows statistics: `HEAT` highest and `COLD` lowest hourly temperature; `RAIN` the sum of the hourly rain; `WIND` the highest reported gust, taking the wind speed in an hour with no gust reported; `RAIN-1H` the wettest hour; `TEMP-3H` the biggest change, up or down, between two hours at most 3 hours apart; `WIND-1H` the biggest rise in wind speed from one hour to the next; `PRESSURE-3H` the biggest fall between two hours at most 3 hours apart. Both hours of a change must lie inside the window; a window with no such pair reads 0.
- **Line grids.** Hour windows on `HEAT`, `COLD`, `RAIN`, `WIND` use the reading's usual grid. `RAIN-1H` 0.5 to 100 mm in steps of 0.5; `TEMP-3H` 1 to 30 C in steps of 1; `WIND-1H` 2 to 100 km/h in steps of 2; `PRESSURE-3H` 0.5 to 30 hPa in steps of 0.5 (all in `meta.readings`).
- **Refusals.** An hour window on a reading with `hours: false`, more than 72 hours, or an hourly velocity reading on a day-based window over 31 days: `bad_request` (reads too). Any hourly contract at a place with `hourly: false`: `no_fill_tier` on a request; a read answers with `chance`, `bid`, `ask` null, `tier: "C"` and the reason in `tierReason`.
- **Default methods `H-2.0` (daily) and `HH-2.0` (hourly), since 2026-11-11** (`src/chance-v2.js`; adopted after the frozen backtest's rule passed, simulated, `data/backtest/REPORT-v2.md`). Pool: the latest 20 earlier years on daily tables, every earlier year on hourly ones, each sample weighted `0.5 ^ (years back / 7)`; HEAT and COLD samples are moved to the window year's climate by a capped trend. The house also works out a broad estimate (every earlier year, window slid 30 days each way) and prices YES from the higher of the two chances and NO from the lower; the gap is the `selection` part. `chance` stays the method's own. `H-1.0` / `HH-1.0` stay available: `new Venue({ houseMethod: 'H-1.0' })`. The forecast method still takes the H-1.0 chance as its model input, and suggested lines are still picked from the H-1.0 sample.
- **Method `HH-1.0`** (an option; HH-2.0 slides its windows the same way)**.** Chance = the share of past windows that met the line, over the latest 10 earlier years in which the same calendar window had ended before the clock, each slid from 15 days earlier to 15 days later in whole days (same UTC hours): up to 310 windows. Fewer than 30 windows or 5 years: no price. The forecast method never prices an hourly contract.
- **Indicative `bid` and `ask`.** Both numbers or both null. When the chance is so near 0 or 1 that one side's price would cross the 0.01 to 0.99 band, the house gives no firm quote on that side and the indicative value is the band's edge (`bid: 0.01` or `ask: 0.99`).
- **`counts.marketWindows`** counts, for each fillable market, only the presets it takes.
- Data notes: `data/hourly/SOURCES.md`.

## Chain mode (round 3, Job C)

Default: off. `node server.js --chain anvil` also keeps the venue's money on a local test chain (Foundry's anvil, started by the server on a free 127.0.0.1 port and stopped with it; `--chain-rpc http://127.0.0.1:<port>` attaches to one already running). Needs Foundry (`anvil`, `cast`, `forge`). Test money, local only, no keys: the bridge uses anvil's own unlocked accounts and impersonation, which exist on no public network. Code: `chain/` (bridge, event translator, parity fixture); contracts: `contracts/src/venue/`.

The engine stays the source of truth for prices; the chain is the source of truth for money. Every venue event that moves money is sent to the chain in order, from a queue, so API calls do not wait for the chain.

| Method and path | Returns |
|---|---|
| GET `/api/chain` | `{ mode, chainId, contracts: { usdc, vault, escrow, oracle, lens }, txs: [ { seq, kind, hash, block, contractKey, account, gas, ok, error? } ], inSync }` plus `rpcUrl, txCount, pending, failed, unsupported: [ { type, text } ], error, ledgersCompared, diffs: [ { ledger, engine, chain } ] (dollars), gas: { kind: { calls, min, avg, max } }`. Off-chain mode answers `{ mode: "off", chainId: null, contracts: null, txs: [], inSync: null }` |

- `mode`: `off` or `anvil`. The call waits until the queue is empty, then compares.
- `inSync`: true when every ledger the engine keeps equals the chain to the cent (each wallet, each maker, each partner, treasury, default fund, escrow, vault cash, vault locked, vault value, vault shares), no transaction failed, and no event was unsupported. `diffs` lists what differs.
- `txs`: the latest 500. `kind`: `deploy`, `setup` (an address's first token allowance), `mint`, `trade`, `match`, `close`, `mark`, `deposit`, `withdraw_request`, `withdraw_paid`, `report`, `finalize`, `settle`, `void`.
- `POST /api/reset` rolls the chain back to empty and deploys fresh contracts.

What is mirrored, event by event:

| Venue event | On the chain |
|---|---|
| `faucet`, a maker's manual `topup` | test dollars minted to that address |
| `trade` (house or outside maker; one per bundle leg) | `VenueEscrow.open` with a quote signed by the quoter key; the taker's price and fee move; the vault locks the payout, or the maker's `size - price` moves into escrow |
| `match` | `VenueEscrow.open` with both takers as parties, signed by the match operator: two positions, both prices held |
| `close` | `VenueEscrow.close` with a signed closing quote |
| `deposit`, `withdraw_request`, `withdraw_paid` | `ClpVault.deposit`, `requestWithdraw`, `processWithdrawals` (4-day lock-up, free cash only) |
| `settle`, `void` (the contract-level line) | a signed report to `VenueOracle`, the dispute window (60 s on anvil), `finalize`, then `VenueEscrow.settle` pays every position |
| any house trade, close or settlement; before a deposit or a withdrawal payment | `ClpVault.setMark`: the engine's modelled value of what open house positions are owed, which the vault's share price needs |
| the clock moving | the next block is stamped 00:00 UTC of the new simulated date |

Not mirrored: requests, quotes, resting interest, limits and margin calls (no money moves); a stopped maker, a house take-over and any use of the default fund (`maker_stopped`, `default`), which the contracts cannot do yet. Those show in `unsupported` and turn `inSync` false.


## Version 4: the live testnet (`node server.js --mode live`)

Owner, 2026-11-11 evening: real dates, test balances, quotes for any coordinates, the past record so a buyer can see the risk, and no market without data. Spec: `ROUND4.md`. Code: `src/cells.js`, `src/risk.js`, `src/live/` (Node only), and the `mode: 'live'` paths of `src/venue.js`. Data notes: `data/live/NOTES.md`.

Run: `node server.js --mode live [--port 8790] [--state var/live-state.json] [--cache var/cache/power]`. One Node process, 127.0.0.1 only. The state file is rewritten after every change and read at start; weather records are kept in the cache folder for good. `--chain` is not available in live mode.

### What changes against replay mode

1. **Clock.** `state.mode` is `"live"` and `state.today` is the real UTC date (`simDate` and `dataEnd` are absent). Presets roll at 00:00 UTC. Every open quote dies at 00:00 UTC, as it does when the replay clock moves. `POST /api/clock/advance` and `POST /api/reset` answer `not_allowed`.
2. **Network and money.** `meta.network` and `state.network` are `{ name: "Ceraunic testnet", token: "tUSDC" }`. Amounts are plain numbers as before; every sentence the server writes (events, messages, `plain`) says `tUSDC`, never dollars.
3. **Accounts.** `POST /api/session` with `{}` returns `{ account, token }`: `account` is `0x` and 40 hex digits, `token` 64 hex digits. Send `Authorization: Bearer <token>`. The state file keeps a hash of the token, not the token. Calls that need the token of the account they act for: `POST /api/rfq`, `/api/rfq/:id/accept` (the request's account), `/api/positions/:id/close`, `/api/interest`, `/api/interest/:id/cancel`, `/api/faucet`, `/api/vault/deposit`, `/api/vault/withdraw`, and `GET /api/accounts/:account`. `POST /api/maker/quote` and `/api/maker/:maker/topup` need the token of any test account. No token, or one the server does not know: 401 `unauthorized`. A token of another account: 403 `not_owner`. A new account holds 0; `POST /api/faucet` gives 10,000 once per UTC day, then 429 `locked`.
4. **Places.** A place is a grid cell of NASA POWER's weather grid: 0.5 degrees of latitude by 0.625 of longitude, centred on multiples of 0.5 and on -180 + k x 0.625; a point belongs to the nearest centre. Cell id: `c:<lat>,<lon>` of the centre, for example `c:40.5,-73.75`. `place` in any request or read may be a named place (id or code), coordinates `"40.71,-74.01"`, or a cell id. All three resolve to the cell; contracts, positions, vault limits and netting are keyed by the cell id, so a named place and every point in its cell are the same contract (`RAIN@c:40.5,-73.75:58:2026W47`).
   `Place = { id, code, kind: "named" | "point", name, country, lat, lon, tz?, forecast: false, hourly: true, cell: { lat, lon, widthKm: 50 }, source }`. A named place keeps its own id and coordinates; a point's id is its cell's and its name is the coordinates asked for (or the named place's name when the cell centre itself is asked for and a named place lies in the cell). `meta.places` lists the named places only (`data/places.json`).
   `GET /api/markets/:id`, `/price` and `/api/risk` return `place` as the `Place` that was asked for; `POST /api/rfq` adds a top-level `place` (the first leg's). `legs[].place`, `Position.place` and `Interest.place` are the cell id.
5. **Loading a cell.** The first call that names a new cell (a market read, a price, a risk read, a quote request, an interest) asks NASA POWER for the cell's record at its centre, once: the daily record from 1981 (about 2 seconds), and for an hourly contract the hourly record from 2015 (about 3 seconds more). Requests to the source go one at a time, at least 2 seconds apart. If the source does not answer or has nothing usable: 404 `data_unavailable` with a plain message. Brakes: at most 4 new records per request and 120 new cells an hour, also `data_unavailable`. `GET /api/places/resolve` loads nothing.
6. **`GET /api/places/resolve?q=`** returns `{ places: [Place] }`: for a name fragment up to 8 named places (names that start with it first), for coordinates the one point; `{ places: [] }` when nothing matches; 400 `bad_request` for coordinates that are not on Earth or half typed.
7. **`GET /api/risk?market=&place=&line=&size=&side=`** plus `window=<code>`, or `start=`+`days=`, or `start=YYYY-MM-DDTHH`+`hours=`. `side` is `yes` (default) or `no`; `size` defaults to 1,000. Returns
   `{ market, place, window, line, unit, side, years: [ { year, value, hit } ], hitYears, totalYears, percentiles: { p5, p25, p50, p75, p95 }, byMonth: [ { month, chance, samples } ], price: { ask, bid }, status, method, replay: { size, price, feeRate, years: [ { year, cost, payout, net } ], totalCost, totalPayout, worstYear: { year, net }, bestYear: { year, net } } }`.
   `years` is the `history` of `/price`: the same calendar window in every past year that had ended before today. `percentiles` are of those yearly values. `byMonth` has all twelve months: the share of past windows of the same length that met the line, over every start day in that month in every past year (every 3rd day for windows over 31 days, every 7th over 100; an hour window keeps its UTC start hour); `samples` says how many. `price` is today's indicative ask and bid for YES. `replay` is the requested side bought every past year at today's indicative price: `price` per 1 of payout (the ask for YES, 1 - bid for NO), `cost` = price x size plus the 1% fee, `payout` = size when that side won, `net` = payout - cost; the totals are the sums of `years` and the worst and best are its extremes. When there is no indicative price (the window is closed, or too little history) `replay.years` is empty and the two extremes are null. Only weather dated before today is read.
8. **Markets.** 28, all fillable (`GET /api/markets` rows have `status: "open"`). Sourced in this round, all tier B: `HUMIDITY` (%), `SUNSHINE` (average daily solar energy at the ground, kWh/m2, pays at or under the line), `CLOUD` (%), `CLOUD-JUMP` (biggest day-to-day rise in cloud cover, %), `SUN-JUMP` (biggest day-to-day rise in daily solar energy, kWh/m2), `PRESSURE-DROP` (biggest day-to-day fall in the daily average surface pressure, hPa), `SNOW-1H` (snowiest hour, cm). The four hourly velocity readings and hour windows on `HEAT`, `COLD`, `RAIN`, `WIND` now work at every cell, on NASA POWER's hourly record (UTC hours; `WIND` over hours is the highest hourly wind speed, the source has no gust). Line grids that differ from replay: `RAIN-1H` 0.2 to 60 in steps of 0.2, `WIND-1H` 1 to 60 in steps of 1. `SNOW` is tier B (its live column is not the backtested one). Removed, absent from every list: `HAIL`, `LIGHTNING`, `LIGHTNING-RATE` (no cleared source; `data/live/NOTES.md`).
9. **Pricing.** Methods `H-2.0` (daily record) and `HH-2.0` (hourly record), as in replay. (Superseded for close-in day windows by version 4.2, method `G-1.0`, when `data/world-forecast/models.json` serves the reading.) **The station forecast method F-1.0 is off in live mode**: its inputs are not cleared for commercial use and have no live feed, and a server started with `--mode live` does not load `src/forecast.js` or read `data/forecast/` and `data/hourly/`. A contract that starts within 14 days is therefore priced from past weather and is tier B: the surcharge, the 0.5% per-contract and 10% all-tier-B vault limits, and a 120-second quote. Anyone reading a forecast can beat such a price; `tierReason` says so. `meta.places[].forecast` is false everywhere.
10. **No look-ahead.** A price, a suggested line and a risk read use only values dated before today (tables are cut at today, as in replay). The source also runs behind: the newest days are not in a table until they are published (weather 3 days, solar energy 8, cloud about 73, hours 2; measured 2026-11-11).
11. **Days and sale close.** Daily records hold local solar days (the source's default, and what the cleared tables use); hourly records hold UTC hours. A window closes for sale when today (UTC) reaches its start date. East of Greenwich (cell longitude above 0) the local day begins before 00:00 UTC, so there a day-based window on the daily record closes one UTC day earlier (`closed_for_sale`, and `status: "closed"` on a read); hour windows and the hourly velocity readings are not affected.
12. **Settlement.** The server looks every 15 minutes: it rolls the date, refreshes the records of cells that hold open positions (every 6 hours while one of their contracts waits for data, once a day otherwise; a refresh asks for the last 120 days, or 12 days of hours, and never changes a value already stored), and settles what it can. A contract settles once every value of its window is published. Until then its positions show `status: "awaiting_data"`, `settlesAfter` (the window's end plus the usual delay: 3 days, 9 for sunshine, 75 for cloud; never before today), `value: null`, `payout: null`; they cannot be closed early. If values are still missing once the source has published 14 days past the window, the 10% rule decides: settle on what is there, or void and refund. If the source goes quiet, the same rule is applied 150 days after the window.
13. **Housekeeping.** The activity log keeps the latest 3,000 events and each account's history its latest 50. A request is forgotten an hour after it died. A contract that was quoted and never traded is forgotten after its window. At most 50,000 test accounts.

### Engine interface added for this

```
new Venue({ mode: 'live', now, data: { cities, tables, hourly } })   // tables, hourly: has(id), get(id) by cell id
venue.tick()            // live: roll to the real date, settle what has its data -> { rolled, settled, voided, ... }
venue.dataChanged()     // live: a table gained days
venue.snapshot()        // both modes: the whole state as plain JSON
venue.restore(snapshot) // both modes: on a fresh venue built with the same options
venue.risk(query), venue.resolve({ q }), venue.locate(ref), venue.openSession(tokenHash, account)
```

`src/live/power.js`: `PowerSource({ dir, fetchText })`, the only code that talks to the data source; tests hand in a fake `fetchText`. `src/live/live.js`: `LiveVenue` (sessions, loading cells before a call, the refresh cycle, the state file). `tools/power-cell.mjs` shows or fills the cache by hand without the network.

## Version 4.1: public mode (`node server.js --mode live --public`)

Spec: `ROUND5.md`, Job H. Code: `src/live/public.js` (every number is in its `PUBLIC` object), the public paths of `server.js` and `src/live/live.js`, the deploy kit in `deploy/`. `--public` is refused without `--mode live`. Without it nothing below applies, except `meta.features` and `GET /healthz`, which every live server has.

1. **Visitor.** The server still listens on 127.0.0.1; a tunnel carries the public name to it. When the socket peer is loopback the visitor's address is read from `X-Ceraunic-Visitor` (set by the Worker in front), then `CF-Connecting-IP`, then the first entry of `X-Forwarded-For`, then the socket. From any other peer those headers are ignored and the socket address is used. An IPv6 visitor is their /64. Addresses are kept only as a hash with a salt made at start and never written anywhere.
2. **Limits per visitor per rolling hour** (counted in one-minute slots): 10 new sessions, 600 API calls, 20 loads of a weather record that is not yet on disk (a cell's daily and hourly records are one load each). Over a limit: 429 `{ error: "rate_limited", message }` with a `Retry-After` header in seconds. A refused call is not counted. Static files, `/robots.txt` and `/healthz` are not counted. The table holds 20,000 visitors; the one seen longest ago is dropped first. The brake of 120 new cells an hour for everyone together stays (`data_unavailable`).
3. **Maker desk closed.** Every `POST` under `/api/maker/` (quote, top-up, anything that would change a maker) answers 403 `not_allowed`, "The maker desk is closed on the public testnet.", before the token is looked at. `POST /api/vault/deposit` answers 403 `not_allowed`, "Vault deposits are closed on the public testnet." The reads (`GET /api/makers`, `/api/maker/:maker`, `/api/maker/requests`, `/api/default-fund`, `/api/vault`) stay, and the built-in outside makers keep quoting.
4. **`meta.features`** `= { makerDesk, vaultDeposits, reset }`, in every mode. Public: all `false`. Local live: `{ true, true, false }`. Replay and the static demo: all `true`. The screens hide the Maker desk entry (and send `#/maker` to the markets) when `makerDesk` is false, and the deposit form when `vaultDeposits` is false.
5. **Headers on every answer:** `X-Robots-Tag: noindex, nofollow`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. The page has no inline script or style and no `data:` address (`public/theme.js`, `public/favicon.svg`). `GET /robots.txt` answers `User-agent: *` / `Disallow: /`.
6. **`GET /healthz`** (live mode, never limited, not logged): `{ ok: true, mode: "live", public, today, accounts, positionsOpen, cellsOnDisk, cellsInMemory, uptimeSeconds, lastSettleCheck, lastSourceError }`. `cellsOnDisk` and `cellsInMemory` count records of both kinds. `lastSettleCheck` is the UTC time the engine last looked at the clock and at what can settle. `lastSourceError` is null or `{ at, what, message }` of the last request the data source failed (`what` is the kind and cell, for example `daily c:40.5,-73.75`).
7. **State file.** Written at most once every 2 seconds (a change inside the gap is written when the gap ends), always at once on SIGTERM or SIGINT, still to a temporary file that is then renamed. One dated copy a UTC day beside it, taken at that day's first write (`live-state-YYYY-MM-DD.json`); the newest 7 are kept.
8. **Request log**, one line per API call on stdout: UTC time, the visitor's hash (first 10 hex digits), method, path (a `token` in the query keeps its name and loses its value), status, milliseconds. No body, no token, no address.
9. **Deploy kit** (`deploy/`, files only): `pack.mjs` writes `dist-testnet/ceraunic-testnet-<git short sha>[-dirty].tar.gz` and prints its size and sha256; `ceraunic-testnet.service`; `install.sh <tarball> <sha256>`. The tarball mirrors the repo (`venue/…` and `demo-cleared/engine.js`, which the engine imports), so `/opt/ceraunic/current` points at `releases/<sha256>/venue`.

## Version 4.2: world forecast pricing in live mode (method `G-1.0`)

Owner, 2026-11-12: a quality quote from nearly anywhere in the world. Code: `src/live/geos.js` (the source), `src/forecast-world.js` (the method), the forecast paths of `src/live/live.js`, `src/venue.js`, `src/pricing.js`, `server.js`. Fit and evidence: `tools/fit-world.mjs`, `tools/WORLD-FORECAST-RULES.md`, `data/world-forecast/REPORT.md`.

1. **Source.** NASA GMAO GEOS FP 00Z forecast runs (240 hourly means) on `opendap.nccs.nasa.gov`, read at the GEOS grid point at the cell's centre; hours are turned into POWER's local solar days (tmax, tmin, rain, highest hourly wind). A run is read only from run time + 12 hours (measured publication 8.6 to 11.4 hours), and never when older than 48 hours. At most 4 requests are out at once, their starts at least 0.5 seconds apart; a cell's 240 hours of one variable are asked as 4 pieces of 60 hours at once. Every complete answer is kept under `var/cache/geos/` for good (answers kept earlier in pieces of 48 hours are still read).
2. **Which contracts.** Day windows of 1 to 7 days on the readings `data/world-forecast/models.json` serves (those that passed the pre-registered marks), starting 1 day to the reading's served lead (at most 9) after today, when the newest readable run holds a day of the window. Everything else is priced as before: far-dated windows, hour windows, windows over 7 days, readings G-1.0 does not serve.
3. **Price.** `method: "G-1.0"`, tier B (surcharge, tier-B limits, 120-second quote). The chance is the model's; the part `forecast` ("Forecast doubt") is half the gap between the G-1.0 chance and the past-weather chance, at least 0.02 and at most 0.10 per 1 of payout (a stand-in until a second forecast product exists).
4. **Fields.** A house quote priced by G-1.0 and the `/price` answer (and each contract price in a market read) carry `forecast: { method: "G-1.0", runTime: "2026-11-12T00:00Z", coverage: 0..1 (share of the window's days the run holds), sources: ["GEOS"], sourceNames: ["NASA GEOS FP"] }`. `tierReason` reads "Tier B: priced from the weather forecast (method G-1.0). …".
5. **Loading.** Before a call about such a contract (a market read, a price, a quote request, an interest, a close), the server loads the cell's run for the reading's variables, waiting at most 8 seconds; the load continues after the call has answered. Measured 2026-11-13 for a new cell: HEAT (one variable) 17 to 20 seconds, WIND (two variables) about 38 seconds, longer when the NASA server is slow and requests are retried (one WIND load took 107 seconds). Before this version one variable took 61 to 79 seconds. Such a load counts as a new weather record for the per-request and per-visitor brakes (asking again while it runs does not); at most 30 new forecast loads an hour for everyone.
   - **While it loads**, a read of such a contract shows `bid: null`, `ask: null`, `forecastMissing: true`, `forecastLoading: true`, `retryAfter` (seconds until it is worth asking again, now 5) and `tierReason` "No price yet: the weather forecast for this place is loading now, which usually takes under a minute. Ask again in a few seconds."; `POST /api/rfq` answers 503 `data_unavailable` with "The weather forecast for <contract> is loading now (this usually takes under a minute), …" and a `Retry-After` of the same seconds. Once the load lands the next read has the price; when it fails, `forecastLoading` is gone and the "not available" answer below applies.
   - **Market screen.** While `forecastLoading` is true the ticket shows "Getting the latest weather forecast for this place. This usually takes under a minute." where the price would be, keeps the request button off, and asks again by itself after `retryAfter` seconds, for at most 3 minutes; then it shows "No price right now: the weather forecast for this place is not available. Try again in a few minutes."
   - **Loading ahead.** About a second after the server starts, and on every timer turn (15 minutes) once a newer readable run is out, the server loads in the background the newest run (every variable G-1.0 serves) for the cells with open positions, then the cells asked about with a reading G-1.0 serves in the last 48 hours (newest first), then the named places' cells. Caps: at most 60 cells a run, one background job at a time, one background request out at a time with a 2-second pause after each. Background requests cover a box of nearby cells at once (up to 400 grid points; the 34 named places make 15 boxes, 180 requests a run); each cell's hours are kept on disk as the answer a one-cell request would have had. A visitor's requests always start before any queued background request, and a visitor never waits on a background box: their own cell's load runs at once.
6. **No forecast, no sale.** When the run cannot be had (the server is down, slow, or the load is still running), a contract that needs it is not sold at the past-weather price: `POST /api/rfq` and a close of a house position answer 503 `data_unavailable` with a `Retry-After` header and "A weather forecast for <contract> is not available right now, and its window starts inside the forecast's reach, so the house will not price it from past weather alone. Try again in a few minutes." A read of such a contract shows `bid: null`, `ask: null`, `forecastMissing: true` and `tierReason` "No price: the window starts inside the weather forecast's reach and the forecast for this place is not available right now, …".
7. **`GET /healthz`** (on a server started with a models file) adds `forecast: { method: "G-1.0" | null, served: [reading ids], modelsAsOf, newestRun, lastError }`; `newestRun` is the newest run time any cell has loaded, `lastError` null or `{ at, what, message }`.
8. **No models file, no forecast.** A server without `data/world-forecast/models.json` prices as version 4 did.


## Version 4.3: limits per account

Owner, 2026-11-12: a quality quote means one account cannot drain the house. Our simulations showed the house price holds against a buyer covering their own need, and loses to a buyer who picks the contracts closest to the date. Code: `TAKER_LIMITS` in `src/vault.js` (every number is there), the taker-limit paths of `src/venue.js`. Every mode (replay, live, public).

1. **Two caps per account, on house cover only.** Near-dated: at most 5,000.00 of open house payout per place (a grid cell in live mode) on windows that start fewer than 14 days after today, all readings and sides together. Total: at most 50,000.00 of open house payout in all. A position counts by its payout size while it is open; once it settles, is void or is closed early, its room is free again at once. Positions from outside makers, matches with resting interest, and positions the house took over from a stopped maker do not count and are never blocked.
2. **Quote.** The house quote's `maxSize` is cut to the room left (the screen shows "fills X of Y"). With no room left the house does not quote, and the request's answer (`POST /api/rfq`, `GET /api/rfq/:id`) carries `houseReason`, one plain sentence, for example: "This account has reached its limit for house cover at this place that starts within 14 days (5,000.00 tUSDC). Other makers may still quote, and dates further out are not affected." or "This account has reached its limit for house cover in all (50,000.00 tUSDC). Other makers may still quote, and the room comes back as its house positions settle or are closed early." `houseReason` also carries a full vault limit ("The house did not quote …: a vault limit for it is full."); it is left out when the house quoted.
3. **Accept.** Checked again at accept (an account may hold two open quotes): over a cap, `limit_reached` with the sentence ("This account has room for only X more of house cover …" when some room is left), and no money moves. A bundle counts all its legs together, all or nothing.
4. **Reads.** `GET /api/meta` adds `takerLimits: { nearDatedPerPlace, total, nearDatedDays }` (dollars, days). `GET /api/accounts/:account` adds `takerLimits: { total: { used, limit }, nearDated: [ { place, used, limit } ] }`, one row per place where the account holds near-dated house cover.

## Version 4.4: outside makers with their own keys (live mode, `--makers <file>`)

Added 2026-11-16. Lets the owner admit named market makers to quote on the public testnet by API, without opening the shared maker desk. Code: `src/live/outside-makers.js`. Tests: `test/outside-makers.test.mjs`.

1. **The makers file.** `--makers <file>` names a JSON list, `[ { "id", "name", "keyHash", "collateral" } ]`. If the file is missing, there are no outside makers. A bad entry (id clash, malformed hash, collateral outside 0 to 1,000,000) stops the start with a plain message. `node tools/new-maker.mjs --id acme --name "Acme Trading" --collateral 50000` makes a key, prints it once, and prints the entry to add. Only the key's sha256 is stored.
2. **Quoting.** `POST /api/maker/quote` with `Authorization: Maker <key>` and `{ maker: <its own id>, requestId, price, maxSize }` (or `total` for a bundle). This is the one maker route open in public mode. Errors: no `Maker` header gets 403 `not_allowed` (the desk is closed, as before). A maker with no key gets 403 `not_allowed`. A malformed key gets 401 `unauthorized`. A wrong key, or another maker's key, gets 403 `not_owner`. Outside the public mode, a maker with a key also needs its key; the others are unchanged.
3. **Finding requests.** `GET /api/maker/requests?maker=<id>` (open, as before) lists open requests with the house's quote. A maker polls it and quotes inside each request's `expiresIn`. Visitor limits still apply, so poll at most every 10 seconds at the default 600 calls an hour.
4. **Collateral.** An outside maker is an ordinary maker with full collateral: on a trade it locks the payout less the price. The `collateral` in the file is minted once, as a top-up, the first time the server starts with that entry, so `ledgers.total == ledgers.expected` still holds. A restart does not mint it again. Top-ups stay closed in public mode, even with the key. More collateral needs a new entry or a state edit by the owner.
5. **Removing a maker.** Taking an entry out of the file while the state file still holds that maker stops the server at start. To retire a maker, leave the entry and replace its `keyHash` with a new hash nobody holds.
6. **What is not here.** No approved (part-collateral) outside makers, no key rotation endpoint, no per-maker rate limit separate from the visitor's, and no maker screen in public mode.
