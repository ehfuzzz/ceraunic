All four changes are built in `~/Desktop/weather-insurance/apps/demo-next`. Nothing is published, nothing is committed, and `apps/demo` is unchanged. Tests are 54 of 54 passing (40 before). The real browser run showed no console errors at desktop or 375 px.

**Prices and data use**
- Today's prices for flows without bursts did not change.
- Open-Meteo was blocked in the browser and I made no calls to it. The queued arm E jobs (pids 13695, 26268) are still waiting.
- There is about 8.9 GB free. `node_modules` is a symlink and `.dev.vars` was not copied.

## What changed

**1. Bursts hidden**
- **Engine:** the 1-hour and 3-hour contracts are gone from the engine, so the AI schema, the desk dropdown and validation all reject them.
- **Removed from the pages:** burst warnings, "(velocity)" and the burst wording. Maker C is now "Rain specialist", and its prices are unchanged.
- **Flows that relied on bursts:**

| Flow | What it does now |
|---|---|
| Home insurer | "A very wet month" and "A very wet week" (2 hedges, was 3) |
| Flood repair | "A quiet wet season" (monsoon, no side) and "No very wet week" |
| Roofing | "No very wet week" |
| Airline, delivery | "Very heavy rain days" (rain per day) |
| Events | Third hedge dropped (2 left) |
| Generic | Cloudburst replaced by "A damaging gust" |
| AI prompt | Told to use rain with per-day for heavy days, and that bursts aren't offered |

- **Cached AI answers:** the Worker's cache key changed from `c:` to `c2:`, so old answers naming bursts aren't reused.
- **Kept on purpose:** the settlement page's rain-burst check, because it is research rather than an offer. It now says "so this demo does not offer them". The r1h and r3h columns stay in the tables, unused.
- **Files:** `engine.js`, `src/fallback.js`, `src/prompt.js`, `src/worker.js`, `public/app.js`, `app.css`, `desk.js`, `desk.html`, `settlement.js`, `mock-hedges.json`.

**2. Walk-forward replay**
- **Engine:** new `replayCoverForward` in `engine.js`. Each year is priced 30 days before the window, using only windows that ended before that sale date, with no forecast. At least 5 earlier years are required.
- **Why not the patch's method:** I did not use its `beforeYear` as written. Going by year labels leaks on long windows, because last year's shifted window can run past the sale date. A mutation check confirmed that label-only pricing fails the test.
- **Hedge card:** new section "Did the price hold up in past years?" with a year-by-year table, losing years in red with the word "lost", and a line for that kind of cover across all cities.
- **New page:** "Price check" (`public/prices.html`, `prices.js`), with data from `tools/price-check.mjs` into `data/price-check.json`.
- **Results on the 16 cities, 2020-2025, paid out per $1 collected:**

| Cover | Paid per $1 | Rough range | Reading |
|---|---|---|---|
| Overall | $0.88 | 0.82-0.99 | Kept a margin |
| Monsoon | $1.18 | 1.09-1.25 | Lost |
| Heat | $1.10 | 0.89-1.32 | Too close |
| Rain | $0.98 | 0.90-1.07 | Too close |
| Swing | $0.93 | 0.85-1.01 | Too close |
| Calm | $0.90 | 0.42-1.76 | Too close |
| Snow | $0.86 | 0.63-1.09 | Too close |
| Wind | $0.85 | 0.69-1.02 | Too close |
| Cold | $0.74 | 0.60-0.88 | Kept |
| Dry | $0.72 | 0.65-0.79 | Kept |
| Drought | $0.61 | 0.52-0.73 | Kept |

- **Other results:** the worst year was 2025 at $1.17, and the worst city was Singapore at $1.33. With the test year left in the history, the same book reads $0.77.
- **Check against the pricing report:** heat and monsoon match it closely ($1.10 and $1.18 here, 111% and 120% there). Its 94.7% overall included the burst contracts. My $0.88 leaves them out, which accounts for most of the gap, so $0.88 is flattered by removing the contracts that lost.

**3. Vault at $1 per $1**
- **Engine:** `simulateFuture` now reserves the position's full size up front and refuses a position it can't back.
- **Simulated cash:** $100,000 of made-up money. That figure is my choice, in one constant.
- **Desk:** new "Vault set aside" fact, a line in the takeover result, and a refusal message.
- **Price check:** new vault section explaining why, using the report's small-vault figures ($0.24, $0.40, $0.46, $0.97, and $1.44 for one city and one hazard). It says these are rough, come from the earlier formula, and that no maker or investor has agreed to anything.
- **On the current formula:** only three of those figures have been rerun, as $0.20, $0.40 and $1.36. The other two aren't available.

**4. era5 and long tables behind one setting**
- **Setting:** `HISTORY_SETTING` in `engine.js`, now `'current'`. The current mode's request is the same as before.
- **`'era5-long'`:**
  - pins `models=era5`
  - covers 2000-01-01 to 2026-10-25
  - prices from the latest 10 years only
  - reads tables from `data/era5-long/`
  - keeps separate cache addresses, so the two modes don't mix
- **Pull tool:** `tools/pull-era5-tables.mjs`. Dry-run is the default, and I only ran the dry-run.
- **Dry run of the switch:** I flipped the setting in a throwaway copy using NASA tables as stand-ins, and ran the full browser flows. It worked with no errors, then I deleted the copy.
- **Licence:** Open-Meteo's non-commercial limit is noted in the code comment and here. I added no credit to the map page, following the owner's earlier ruling.

**Numbers it would use today (only stand-in data is on disk, no era5 yet)**

These are NASA POWER, same 16 cities, 2000-2025. Wind isn't comparable because POWER has no gusts.

| Table | Test years | Overall | Heat 2020-25 | Monsoon 2020-25 | Cold 2020-25 |
|---|---|---|---|---|---|
| Current demo tables | 2020-25 | 0.88 | 1.10 | 1.18 | 0.74 |
| NASA, same short span | 2020-25 | 0.81 | 0.77 | 1.20 | 0.47 |
| NASA long, 10-year pool (recommended) | 2005-25 | 0.80 (0.82 for 2020-25) | 0.85 | 1.25 | 0.41 |
| NASA long, all years | 2005-25 | 0.81 (0.84 for 2020-25) | 1.04 | 1.38 | 0.33 |

- **What the 10-year pool buys:** 21 test years instead of 6, and better heat pricing than using all years.
- **Costs of switching on:**
  - Table files grow about 3x (Tokyo 134 KB to about 393 KB, about 79 KB gzipped, about 6 MB for all 16).
  - Each any-spot click is about 350 request units, up from about 141.

## Before and after prices
Price is the best simulated quote per $1. Cost is a year's cost against the worst year. Forward is 2020-2025 paid out per $1, and years the seller lost.

**Flows that changed**

| Flow | Before | After | Forward |
|---|---|---|---|
| Tokyo, home insurer | One-hour cloudburst line 20: $0.143, 14% | Very wet month line 262: $0.242, 24% | $0.00, 0 of 6 |
| | Three-hour downpour line 33: $0.350, 35% | removed | |
| | Very wet week line 87: $0.143, 14% | same | $1.08, 1 of 6 |
| London, home insurer | One-hour cloudburst line 9: $0.141, 14% | Very wet month line 99: $0.193, 19% | $0.95, 1 of 6 |
| | Three-hour downpour line 15: $0.139, 14% | removed | |
| | Very wet week line 33: $0.115, 12% | same | $1.79, 1 of 6 |
| Mumbai, flood repair | Season with no cloudbursts line 19: $0.316, 32% | Quiet wet season (monsoon no, line 2000): $0.408, 41% | $0.75, 2 of 6 |
| | No very wet week line 1: $0.246, no bad year | same | $0.00, 0 of 6 |

**Rooftop bar (price and cost unchanged)**

| City | Wet weekend evenings | Gusty days | Cool summer days |
|---|---|---|---|
| Tokyo | $0.049, 49%, fwd $0.92, 3/6 | $0.035, 46%, fwd $0.65, 1/6 | $0.073, 62%, fwd $0.44, 0/6 |
| London | $0.048, 48%, fwd $1.05, 2/6 | $0.032, 59%, fwd $0.48, 1/6 | $0.059, 61%, fwd $0.72, 2/6 |
| Mumbai | $0.122, 49%, fwd $1.24, 3/6 | $0.039, 72%, fwd $0.84, 2/6 | $0.121, 56%, fwd $0.69, 1/6 |

## Tests
There are now 54, all passing, in about 25 seconds. The 14 new ones only cover ways the page could silently mislead:
- **Look-ahead:** 5 contract shapes, mutation-checked. Removing the cut-off fails all 5, and using year labels only fails the near-year window.
- **Forward sums:** 2 worked by hand, covering both sides and per-day.
- **Cost rule:** 2, one of them on real Tokyo, London and Mumbai tables.
- **Vault:** 2. One runs 1,500 real-window simulations at up to 10x leverage and checks the loss never passes the backing. The other checks oversized positions are refused.
- **Bursts:** 1, confirming they can't reach a page.
- **History setting:** 2.

I also edited 5 old tests that named bursts.

## What I verified
- **Browser:** headless Chrome against a local Worker, at 1280 and 375 px. Page width stayed within the screen on every page, and there were no console errors.
- **Map flows:** Tokyo rooftop bar, London home insurer and Mumbai flood repair, including quotes, accept and positions, using the template answers.
- **Other pages:** the mock path, the desk (quotes, all 3 leverage presets, the oversize refusal), the price check and the settlement page. The globe ran in both sizes.
- **A bug this caught:** a moved function broke "Get quotes". It is fixed.

## What I could not verify
- **Real AI answers.** No key was copied, so the prompt change has not been run.
- **Forecast blending in "Odds today".** Only the no-forecast path ran, because Open-Meteo was blocked.
- **Any-spot map clicks and town search.** Both would spend quota. The archive request is only covered by a URL test.
- **The `ceraunic.com/demo` path.** The routing code is unchanged, but I only tested at the root.
- **Safari or a real phone.** Only Chrome emulating 375 px.
- **Real era5 tables.** None exist yet.

## Waiting on arm E
1. Arm E starts at 00:01Z on 11-04 and is not started or changed by me. The saved comparison files `era5/cmp_*.npz` still need reading, to see if era5 removes the January 2017 and November 2024 jumps.
2. **Arm E does not produce the pinned tables.** Its main pull uses the default model, and only the 3-city comparison uses era5.
3. So `node tools/pull-era5-tables.mjs --go` is a separate pull of about 5,597 units. With arm E's 9,500-unit budget, the likely earliest day is 11-05.
4. Then:
   - run `node tools/price-check.mjs data/era5-long data/price-check.json --pool 10`
   - set `HISTORY_SETTING = 'era5-long'`
   - run `sh build.sh`
   - run the tests
   - review again

## Deploy and rollback (for the owner, after review)
- **Review locally:**
  - `cd ~/Desktop/weather-insurance/apps/demo-next && sh build.sh && npx wrangler dev --local --port 8799`, then open http://127.0.0.1:8799/
  - Without a `.dev.vars` file it shows template answers. `?mock=1` shows the sample AI answer. I stopped my own Worker.
- **Deploy:** same folder, `node --test engine.test.mjs && sh build.sh && npx wrangler deploy`. This replaces the live `ceraunic-demo` Worker.
- **Rollback:** `npx wrangler rollback d895f92f-a962-4830-a9cd-62415d8bc59d`. Old cached answers under `c:` still work for the old version.
- **After adopting:** `apps/demo-next` becomes the source. Neither folder is in git, so keep `apps/demo` until the owner is happy.

## Copy changed (old, then new)

| Where | Old | New |
|---|---|---|
| Banner and footers, every page | Simulated. No real money, nothing here is live, quotes come from simulated market makers. | Simulated demo, not launched. No real money, and quotes come from simulated market makers. |
| Replay heading | Ten-year replay | The last ten years at today's price |
| Replay note | Price set using these same years, so this is a picture of the idea, not a test of it. | That price was set using these same years, so this chart shows what cover does to a bad year. It does not show whether the price was right. The next section does. |
| Odds heading | Live odds | Odds today |
| Maker C | Burst and rain specialist | Rain specialist |
| Desk vault line | Makers quote customers directly. The small vault only fills gaps at the start and takes over positions that run out of margin. | Same, plus: It starts at full collateral: $1 set aside for every $1 of cover it stands behind. Why $1 per $1. |
| Desk past-window hint | ...given the days seen so far. It is climate, not a forecast. | ...given the days seen so far. Those years can be later ones, so this shows how margin works, not whether a price was right. It is climate, not a forecast. |
| Desk margin hint | ...after a 0.5% fee. | ...after a 0.5% fee. The vault can lose at most the size of the position, which is what it set aside. |
| Settlement, bursts | Burst contracts cannot settle on this data as is. | Burst contracts cannot settle on this data as is, so this demo does not offer them. |
| Insurer template summary | Floods follow short, heavy bursts of rain. | Floods follow very heavy rain. |
| Airline template summary | ...strong wind, heavy bursts of rain or snow. | ...strong wind, very heavy rain or snow. |
| Generic template summary | Heat, heavy rain and sudden bursts of rain... | Heat, heavy rain and strong wind... |

**New text with no old version**
- **Hedge card:**
  - "For each year we priced this cover 30 days before it started, using only weather from before that date. Then we checked what happened."
  - "Simulated. Nobody sold or bought this cover. ... The line itself was picked today, knowing these years, so this checks the price, not the choice of line."
- **Quote row:** "X% of the worst year here, above our limit of half".
- **Left-out note:** "We left out one example because a year of that cover would cost more than a whole bad year here."
- **New page:** all of `public/prices.html` and `prices.js` needs the owner's read-through.

## Decisions for the seat to raise with the owner
1. **Cost rule strictness.**
   - The owner says cover should always be at most 50% of a bad year. The page still warns and allows quotes between 50% and 100%, as the live page does.
   - Lines moved to or offered by the page now stay within 50%.
   - One change nobody asked for: suggested hedges costing 100% or more of a bad year are now left out, with a note. Visitors can still edit above the limit, and it gets flagged on each quote row.
   - Should quotes above 50% be blocked?
2. **Monsoon is still offered**, though it lost at $1.18. Only bursts were in scope, and the card says it lost.
3. **The vault's "fills gaps at the start" wording is old copy with nothing behind it.** No quote flow on the page does this, so keep it or cut it? `YC-W27-DRAFT.md` line 63 also discusses vault leverage, and I did not change it.
4. **The $100,000 simulated vault size** is my pick.
5. **Weak template, unchanged:** Mumbai's "No very wet week" lands on a 1 mm line, which was already there.

**Other notes**
- The line itself is chosen today, so the replay checks the price but not the line choice. The page says so.
- A search of the public files found no model or agent names and no Co-Authored lines. `public/engine.js` has code comments mentioning `tools/` and `.planning/` paths, as the live one already does for `.planning/`.

**Key paths**
- `/Users/ehfuzzz/Desktop/weather-insurance/apps/demo-next/engine.js`
- `/Users/ehfuzzz/Desktop/weather-insurance/apps/demo-next/public/prices.html`
- `/Users/ehfuzzz/Desktop/weather-insurance/apps/demo-next/tools/price-check.mjs`
- `/Users/ehfuzzz/Desktop/weather-insurance/apps/demo-next/tools/pull-era5-tables.mjs`
- Stand-in results: `/private/tmp/claude-501/-Users-ehfuzzz-Desktop/90c9542a-3a15-4d55-89c2-a99c514f77e5/scratchpad/pc_power_long10.json`
- Screenshot: `/private/tmp/claude-501/-Users-ehfuzzz-Desktop/90c9542a-3a15-4d55-89c2-a99c514f77e5/scratchpad/phone-Tokyo.png`