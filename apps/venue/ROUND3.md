# Venue round 3: ready-to-run briefs (written 2026-11-11 ~16:40Z)

Owner's picks for this round: pricing fix **in parallel** with the on-chain test network; then a public demo link. Not started: the weekly usage meter read 95% (all models) and 96% (Fable) when these were written.

Routing (owner): the seat specs; hard jobs go to Fable 5.2 at low effort; easy jobs to Sonnet 5.5 at high effort. Every brief starts with the owner's sentence: "this codebase is yours: what its for and how its built are your call and youll keep building on it". Builders never commit, deploy or push. The seat checks each result with its own short script before reporting.

State they start from: branch `venue-prototype-2026-11-11` (commit 15cf34f, pushed to the private repo). 68 tests pass. Contract: `API.md` (version 3 plus the 3.1 addendum). Backtest of today's prices: `data/backtest/REPORT.md`, rules `tools/BACKTEST-RULES.md` (sha256 4b7cc338...).

File ownership, so two builders never write the same file:

| Job | May write | Must not write |
|---|---|---|
| P pricing fix | `src/pricing.js`, new `src/chance-v2.js`, `tools/backtest.mjs`, `tools/BACKTEST-RULES.md` (addendum only), `data/backtest/`, `test/pricing*.test.mjs`, `test/backtest*.test.mjs`; smallest possible edits in `src/catalogue.js` and `src/forecast.js` | `src/venue.js`, `server.js`, `public/`, `contracts/` |
| C on-chain | `contracts/src/venue/`, `contracts/test/venue/`, `contracts/script/venue/`, `apps/venue/chain/`, `test/chain*.test.mjs`; one event-callback option in `src/venue.js`; chain routes in `server.js` | `src/pricing.js`, `src/catalogue.js`, `src/readings.js`, `public/` |
| D public demo (after P) | `public/`, `tools/build-static.mjs`, data-loading parts of `src/catalogue.js`, `src/hourly.js`, `src/forecast-hook.js` | pricing, `contracts/`, `apps/venue/chain/` |

---

## Job P: pricing fix (Fable low)

Why: the frozen backtest showed (simulated) that when every contract is bought the house keeps a margin in 20 of 21 markets, but a selective buyer with no forecast leaves no clear margin in 19 of 21 and wins outright in 8 (COLD, WIND, SWING, RAIN-1DMAX, HEAT-JUMP, COLD-DROP, WIND-JUMP, WIND-1H). Cold is mispriced both ways (YES pays out 59%, NO 102%) because the ten-year pool lags warming.

The method is fixed here, before any result. The builder implements exactly this, runs the backtest once, and reports. No variant is tried after seeing a number; a different idea needs a new dated addendum first.

Method H-2.0 (and HH-2.0 on hourly tables):
1. **Pool.** The latest 20 earlier years (was 10), each sample weighted `0.5 ^ ((target year - sample year) / 7)`. Chance = weighted share of samples past the line. Minimum 5 years and 30 samples, as now. Hourly tables have fewer years: use all earlier years with the same weights.
2. **Trend shift, temperature levels only** (HEAT, COLD, and their hour-window forms). Each sample value is moved to today's climate: `value + s x (target year - sample year)`. `s` = Theil-Sen slope of the yearly mean of that field over the calendar month of the window start and the months either side, on the latest 30 earlier years, multiplied by 0.75 and capped at plus or minus 0.08 C a year. Fewer than 15 years: `s = 0`.
3. **Other readings.** No value shift; year weights only.
4. **Envelope against selective buying.** The house also computes a broad estimate (every earlier year, window slid 30 days either way, unweighted, no shift). YES is priced from the higher of the two chances and NO from the lower. The gap is shown as a margin part named `selection`. The indicative `chance` shown to users stays the H-2.0 chance.
5. **Unchanged:** sample margin, base, lead, size, inventory, tier surcharge, fee, price band, tiers, limits.
6. **Forecast method.** Its models were fitted with the H-1.0 chance as an input. It keeps calling the H-1.0 chance for that input until it is refitted. Method strings: `H-2.0`, `HH-2.0`.
7. `H-1.0` stays callable (an option) so both can be backtested side by side.

Backtest (addendum to the frozen rules, hashed before the run): same sale dates, windows, lines rule, sizes and checks. Two changes only: (a) every cell is computed for both H-1.0 and H-2.0; (b) a second selective buyer, **Picker B**, is added: latest 5 earlier years, window slid 15 days either way, unweighted, no shift. Picker B is not inside the house's envelope, so it is the fair test; Picker A (the old one) is inside it and is reported for comparison only. Lines for both methods are picked from the H-1.0 sample so the two methods price the same contracts.

Adoption rule, fixed now: H-2.0 becomes the default only if, pooled over windows a and b, (1) against Everyone no cell says "house lost" and at least as many cells say "house kept a margin" as under H-1.0, and (2) against Picker B fewer cells say "house lost" than H-1.0 has against Picker B. Otherwise H-1.0 stays the default and the report says H-2.0 failed and where.

Tests: weights and Theil-Sen on known inputs; no look-ahead for H-2.0 (blank the future, planted leak in code); envelope ordering (YES fair at or above NO-implied fair); forecast input still H-1.0; whole suite green.
Report: rules hash before and after, both methods' pooled tables side by side, the adoption rule's verdict, trial count, every interpretation.

---

## Job C: on-chain test network link (Fable low)

Goal: the venue's trades, vault and settlement also run on a local test chain (anvil), with contracts written for the venue's model, so the same build can later go to the HyperEVM test network. No real money. Agents never hold keys: anvil's public test keys are used locally; a test-network deploy is run by the owner from a runbook.

Why new contracts: the v0 contracts in `contracts/src` model one-day station markets with a batch auction. The venue's unit is a contract = weather market + place + line + window, traded by firm quote. Reuse the v0 patterns and libraries (OpenZeppelin in `contracts/lib`, `MockUSDC.sol`, the oracle's signed-report and dispute-window design, the vault's virtual-offset share maths) but write venue contracts:

1. `VenueEscrow.sol`. `open(contractId, yesParty, noParty, size, yesPays, noPays, deadline, quoteSig)`: pulls `yesPays` from the YES side and `noPays` from the NO side (they must sum to `size`), holds them per position, and records the position. Parties are a taker wallet and a maker (an outside maker or the vault). A quote is an EIP-712 message signed by the maker's quoter key, single use, with an expiry. `settle(contractId)` after the oracle is final pays the winning side; `void` refunds. `close` by a fresh signed closing quote. Partner fee split to a treasury and a partner address. `contractId = keccak256(contractKey)`.
2. `ClpVault.sol`. One pool, one share (virtual offset), approved-depositor list with a `publicDeposits` switch, withdrawal request and 4-day lock-up, never pays locked money, a per-contract locked amount = max(YES sold, NO sold), and a cap. Only the house quoter can commit vault money to a position, within on-chain caps (per contract 2% of value; total locked at most cash).
3. `VenueOracle.sol`. Allow-listed reporter posts `(contractId, value, hit, asOf)` by signed report after the window ends; dispute window; finalize; void when nothing is posted.
4. Foundry tests: unit tests, invariants (money conserved; vault never pays locked money; a quote cannot be used twice), and **parity fixtures**: a script in `apps/venue/chain/` plays a fixed scenario through the JS engine (single trades, a match between two takers, a bundle, a closing, a vault deposit and withdrawal, settlement of hits, misses and a void) and writes the expected balances; a Foundry test replays the same scenario on chain and must match to the cent.
5. Bridge `apps/venue/chain/`: with `node server.js --chain anvil` the server starts or attaches to anvil, deploys the contracts, and mirrors every venue event (trade, match, close, deposit, withdrawal, settlement) as transactions, using Foundry's `cast` through `child_process` (the venue stays free of npm dependencies). `GET /api/chain` returns `{ mode, chainId, contracts: { usdc, vault, escrow, oracle }, txs: [ { seq, kind, hash, block, contractKey, account } ], inSync }`, where `inSync` compares on-chain balances with the engine's ledgers. The engine stays the source of truth for prices; the chain is the source of truth for money in this mode. Default mode stays off-chain.
6. `contracts/script/venue/Deploy.s.sol` and a short `contracts/RUNBOOK-VENUE.md`: the exact commands the owner would run to deploy to the HyperEVM test network with keys the owner creates. No key appears in any file.
Limits to state: matched (taker to taker) positions and approved-maker part-collateral may be simplified on chain in this pass (say exactly how); gas per call reported; anything the chain version cannot do yet listed one by one.

---

## Job D: public demo link (Sonnet high, after Job P)

Goal: a link investors can click. Each visitor gets a private sandbox; nothing is shared between visitors; no server holds state.

1. Run the venue engine in the browser. A small `public/local-api.js` implements the same API calls the screens already make by running the engine in the page (state in memory, with reset). The screens use it when the page is served statically and the server when it is not. Engine modules must not import Node-only modules on this path: put file reading behind one loader that uses `fetch` in the browser.
2. Data in the demo: NASA POWER daily tables only (commercially cleared), all 34 places, each loaded on first use. **Forecast and hourly features are off** in the demo build (their data comes from an archive not cleared for commercial use): no `F-` or `HH-` prices, no hour windows, hourly velocity markets shown as "needs hourly data". Say so on the page in one plain sentence.
3. `tools/build-static.mjs` writes a self-contained folder `apps/venue/dist-demo/` (screens, engine, data) with no uncleared file in it; a test asserts that.
4. A first-visit guided path (five steps from `DEMO.md`) and the always-visible prototype line.
5. Checked in a real browser at three widths, both looks, with the network tab showing only same-origin requests (plus the two font files).
6. Hosting is prepared, not done: a Cloudflare static-assets config under a new project name that cannot take over any existing address. **Deploying needs the owner's OK at that moment**, with the exact address shown.

---

## Job R: new markets and categories in the back end (Fable low; after Job P, same pricing files)

Owner, 2026-11-11: group markets by category (temperature, precipitation, natural disasters and others) with velocity nested inside each; asked whether a third derivative and a volatility index belong. Seat's call: yes to volatility, a narrow yes to acceleration, no to a third derivative.

1. **Category on every reading** (`category`, `categoryLabel`) so the screens stop mapping families themselves: temperature, precipitation, dryness, wind and pressure, sun and sky, air, storms and disasters.
2. **Volatility readings (measure `volatility`, daily data, tier B):** `TEMP-VOL` standard deviation of the daily high over the window (C); `WIND-VOL` standard deviation of the daily top gust (km/h); `RAIN-VOL` share of the window's rain that fell on its wettest day (percent, a "lumpiness" measure, since rain is not bell-shaped). Windows of 7 days or more.
3. **Weather volatility index (display only, not tradable yet):** per place and reading, the spread of the house's own sample for the next 30 days divided by its long-run spread for that time of year, shown as an index around 100. Labelled simulated. A tradable index needs a settlement rule and is a later decision.
4. **Acceleration, narrow (measure `acceleration`, hourly places, tier B):** `RAIN-RAMP` biggest hour-to-hour increase in hourly rain (mm), `TEMP-RAMP` biggest increase in the 1-hour temperature change from one hour to the next (C). Two markets only. No third derivative: each further difference roughly doubles measurement noise against signal, nobody has a loss shaped like it, and it cannot be explained in one sentence.
5. **Runs and degree days (level and run measures):** `HEAT-RUN` longest run of days with the high at or above the place's hot-day mark, `COLD-RUN` the same for cold, `HDD` and `CDD` heating and cooling degree days against 18 C over the window.
6. **Storms and disasters, as weather readings (never as declared disasters), daily data, tier B:** `STORM-DAYS` days with both gust and rain past the place's 95th percentiles; `FLOOD-RAIN` biggest 3-day rain total in the window; `FIRE-DAYS` days that are hot (high past the 90th percentile), dry (7 or more dry days running) and windy (gust past the 75th percentile). Listed with no data yet: hurricane-force wind at the place, river flood stage, wildfire smoke.
7. **Sun and sky data:** add daily sunshine (surface solar energy) and cloud amount from NASA POWER to each place's table (one request per place, same rules as before), then `SUN` (level), `CLOUD` (level), `SUN-JUMP` and `CLOUD-JUMP` (day-to-day change) become tradable.
8. Every new reading goes through the frozen backtest (addendum) before it is called tested.

## After round 3

- Refit the forecast models (new run hours, Denver's corrected table, and the H-2.0 input if adopted) and rerun their evaluation.
- Screens: a Chain page for Job C's `/api/chain`; show the `selection` margin part.
- Still not built: limits per customer, public maker sign-up, worldwide forecast feed (owner signs up; price unknown), time zones on places.
- Deck: private draft at the link recorded in the session notes; layout has not been looked at by anyone.
