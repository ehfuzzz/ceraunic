# Ceraunic RFQ system: spec, draft 5 (2026-11-11)

Status: a design for review. Nothing here is built, deployed or live. No real money. Section 15 lists what I think is still missing or risky; section 16 records the owner's four choices of 2026-11-11, which draft 2 writes into the design.

Labels used: **[measured]** = from a source's own page or our own files today. **[simulated]** = from this repo's backtests, no real trades. **[proposal]** = my design choice, open to change. **[not checked]** = from my general knowledge, not verified today.

---

## 1. What this is

A request-for-quote (RFQ) system for weather risk. A business or a partner app asks for a price on a weather contract. The house and other approved makers answer with firm prices. The asker accepts one. When the weather window ends, an official reading decides who is paid.

Owner's direction this spec follows:

- "our goal is to be an rfq liq house first then an exchange with clobs and deposits" (2026-11-10).
- "lets quote for everything but just like options we quote at a fair price that makes us money" (2026-11-11). So there is no cut-off: every lead time gets a quote.
- "like the cme but for weather": rain, snow, lack of rain or snow, hail, thunder, wind, storms, natural disasters, heat, cold, humidity, sunlight, cloud cover, "and then the velocity of it" (2026-11-11).
- First version carries **everything at once**, on four time frames: **hours, days to 2 weeks, weeks to seasons, yearly** (2026-11-11). Multi-year cover was not picked and is out of this version.
- "list the assets, price them as best we can, then let others come and price things" (2026-11-11). So the house quotes every listed reading from its best available method, and outside makers are invited in early to quote against it.

- "an early version of Hyperliquid and HLP, but for Ceraunic and CLP ... instead of a central limit order book exchange, it would be RFQ at first and have hundreds of markets regarding weather and time frame. And then we have a basic CLP to bootstrap liquidity" (2026-11-11). Sections 17 to 21 add what that needs and drafts 1 and 2 lacked.
- "we dont wanna take deposits but we might have to for clp but i dont wanna for rfq risk too high" (2026-11-11). So RFQ users never hold a balance at the venue (section 19).

Gates that stay in force: counsel's answer before anything faces a real customer; legal advice before real money; no deploy or publish without the owner.

## 2. What already exists and is reused

From `docs/SPEC.md` (the v0 protocol) and `contracts/`:

| Piece | Where | Reused as |
|---|---|---|
| Firm signed quote, bought on-chain | SPEC §6.1, `PolicyManager.sol` | The accept step |
| RFQ flow: request, house answers first, approved makers, best price wins, no last look | SPEC §10 | The core flow, extended below |
| Positions and settlement, refund on a void day | SPEC §10.2 to §10.3 | Unchanged |
| Vault with shares and a payout order | SPEC §8, `PoolVault.sol` | Unchanged |
| Exposure limits per index, station and metro | SPEC §8.4 | Extended to more groupings (section 9) |
| Signed weather reports with a dispute window | SPEC §9, `OracleAdapter.sol` | Extended to more sources (section 10) |
| Fees: 10 basis points of payout size plus 10% of the risk margin | SPEC §11 | Kept; partner share added (section 11) |
| Ten weather types and a simulated four-maker quote screen | `apps/demo-next/engine.js` | The product list starts from these |

What v0 cannot do, and this spec adds:

- v0 markets are one day at one station. This spec needs windows from one hour to one year, at any location.
- v0 prices from past data. This spec prices from the latest forecast when the window is close.
- v0 has no partner (builder) codes, no early exit, no multi-part requests.

## 3. A contract in five fields

Every market is one choice from each row. Hundreds of markets come from combining them.

| Field | Choices |
|---|---|
| Weather reading | Section 4 |
| How it is summarised over the window | highest, lowest, total, average, count of hours or days past a line, fastest change, first time it happens |
| Place | One named source: a station, or one cell of a named grid |
| Window | Start and end time. One hour to one year (section 6) |
| Payout | **Fixed sum**: pays a set amount if the summary crosses the line. **Per unit**: pays an amount for each unit past the line, up to a cap |

Rules:

- A contract names exactly **one** data source and one place. Our settlement check found a grid and a station disagree on 49% to 67% of pay days for heat, and 63% to 66% for a wet day **[simulated]**. A contract that could settle on either would be disputed.
- Both sides exist for every contract: "pays if it happens" and "pays if it does not". A business that gains from the weather takes the other side.
- No proof of loss, ever. The payout depends only on the reading.

## 4. Weather readings (assets)

The owner chose all of these for the first version. The last column says how much evidence stands behind each price today, because that decides how wide the price and how small the size must be (section 8.4).

| Reading | Example contract | Settlement source | Evidence today |
|---|---|---|---|
| Heat | High reaches 35 C on any day of the week | Station daily report or daily grid | **[simulated]** maker paid out 90 cents per $1 |
| Cold | Low falls to 0 C | Same | **[simulated]** 67 cents |
| Rain total | 50 mm or more over the week | Same | **[simulated]** 92 cents |
| Dry spell | 10 mm or less over 30 days | Same | **[simulated]** 85 cents |
| Snow | 10 cm or more over the week | Station daily report | **[simulated]** 75 cents |
| Wind gust | Peak gust reaches 70 km/h | Station | **[simulated]** 79 cents |
| Calm | Average top wind stays under 15 km/h | Station | **[simulated]** 84 cents |
| Drought | 100 mm or less over 90 days | Station or grid | **[simulated]** 86 cents |
| Long-season rain | 500 mm or more over 90 days | Station or grid | **[simulated]** maker **lost**: 103 cents. Needs the trend fix first |
| Temperature swing | Day-to-day change in the high reaches 12 C | Station | In the demo, no backtest |
| Degree days | Sum of degrees above or below 18 C over a month | Station | No backtest. The standard exchange-traded weather unit **[not checked]** |
| Humidity, heat index | Heat index reaches 40 C | Station hourly reports | No backtest |
| Sunshine, cloud cover | Daily sun energy under a line; cloud cover over 80% | Satellite-based grid or station sky reports | No backtest; source not yet chosen |
| Hail | Hail of 2.5 cm or more within the cell | Radar grid | No backtest. No station measures hail (section 10.3) |
| Lightning, thunder | A flash within 10 km during the event | Lightning satellite | No backtest (section 10.3) |
| Named storms, flood, other disasters | Sustained wind of hurricane strength at the place; river gauge over flood stage | Station wind; river gauge | No backtest. Everyone loses together, so the vault cannot hold much of it (section 9.3) |

### Velocity (how fast)

Three different products:

| Kind | Example | Summary used |
|---|---|---|
| Intensity | Most rain in any one hour reaches 25 mm; snow falls at 3 cm an hour | Highest hourly (or shorter) amount in the window |
| Rate of change | Temperature drops 10 C within 3 hours; pressure falls 8 hPa in 3 hours | Largest change over a fixed span |
| Onset | First frost before 15 October; first 5 cm snow day before 1 December | First time the line is crossed |

Data for velocity **[measured]** today on the sources' own pages:

- One-minute airport station data: temperature, wind, 5-second gust, one-minute rain; years selectable from 2000. It is published **monthly**, not live. So it suits backtests and slow settlement, not same-day settlement.
- A federal radar system: 1 km grid, updated every 2 minutes, with rain-rate and hail products.
- A weather satellite's lightning mapper: 8 km resolution below the satellite, 14 km at the edge; reports detecting 70% to 90% of flashes; covers up to 52 degrees north.

Everything we have backtested uses **daily** readings. No velocity product and no hourly window has been tested.

## 5. Who takes part

| Role | What they do |
|---|---|
| Taker | Asks for a quote and accepts one. A business, or a trader |
| Partner app (builder) | Sends requests on behalf of its own users and earns a share of the fee (section 11) |
| House | Always answers first. Backed by the vault. Also matches opposite requests against each other |
| Outside maker | Approved firms that answer with their own prices and their own collateral. Approved makers may lock part of the payout instead of all of it (section 9.1) |
| Reporter | Signs the official reading after the window |
| Owner | Lists readings and sources, sets limits, can pause new risk |

## 6. Time frames and how each is priced

The price method changes with how far away the window is. This is the main design consequence of the forecast test.

| Time to window | Windows offered | Price comes from | Quote stays open | Status |
|---|---|---|---|---|
| Under 24 hours | 1 to 24 hours | Very latest forecast plus radar and current readings | About 2 minutes **[proposal]** | Untested |
| 1 to 14 days | 1 day to 1 week | The best public forecast available, several products together; past weather only as a starting point | About 10 minutes, and never past the next forecast run **[proposal]** | **[simulated]** parts 1 and 2 done; no maker price has yet held against the best-informed buyer |
| 2 weeks to 6 months | 1 week to 1 season | Past weather plus a trend correction | About 1 hour **[proposal]** | **[simulated]** held up |
| 1 year | A run of four seasons, one price | Past weather plus trend, each season priced on its own | About 1 hour **[proposal]** | Season prices **[simulated]**; the yearly bundle is untested |

Evidence behind the table **[simulated]**, 20 US stations. Part 1 covers 2023 to 2026. Part 2 (finished 2026-11-11 06:03Z, all checks passed) adds 24 years of short-range forecasts (2003 to 2026) and a better-informed buyer.

- **History-only price, forecast-reading buyer.** Sold 1 to 7 days ahead it paid out 187% to 268% of what it collected (part 1). Over 24 years on the short-range forecast it paid out 271%, 251% and 236% at 1, 2 and 3 days (part 2). The loss is not a quirk of recent years.
- **History-only price, buyer reading the national blended forecast.** 296% at 1 day, 219% at 7 days and still 175% at 10 days (part 2). So 10 days ahead is inside forecast range. 14 days is untested: no forecast in the test reaches it.
- **Forecast price left open.** 12 hours old it paid out 123% to 131% in part 1, and 135% to 149% at 1 and 2 days on the short-range forecast in part 2.
- **Forecast price, better-informed buyer.** A house pricing from the older station forecast paid out 137% to 154% at 1 to 7 days, and 175% at 10 days, to a buyer reading the national blended forecast. The two forecasts differ little in accuracy (error score 0.0755 against 0.0737 at 1 day), yet the buyer still won, because the buyer picks only the contracts where the two disagree. This rests on four years of data, so its range is wide (for 1 day: 103% to 162%).
- **Forecast price, buyer with no forecast.** 37% to 90% (part 1); 44%, 54% and 90% at 1, 2 and 3 days over 24 years (part 2). The house keeps a wide margin against uninformed buyers.
- **Beyond forecast range.** History-based prices paid out 67 to 92 cents per $1 for eight of nine readings.

What is **not** shown: no house price in these tests held against the best-informed buyer inside 10 days. A house that reads the same blended forecast as the buyer was not tested against a buyer with something better still (paid forecasts). That is the next test.

### Where version 1 quotes (owner: worldwide, with a paid forecast service)

| Place | Readings | Forecast source for close-in prices |
|---|---|---|
| United States | All readings, all four time frames | Free public US forecasts, including the national blend |
| Rest of the world | Daily readings on the daily grid | A paid worldwide forecast service |
| Rest of the world, hours and velocity | Not in version 1 | No fast settlement source named yet |

About the paid service, read on its own pages today **[measured]**:

- Commercial use needs a paid plan; the free tier is non-commercial.
- Forecasts reach up to 16 days and draw on 30 or more weather models.
- Data licence is CC BY 4.0 with a credit link wherever the data is shown. The pages state no limit on storing data and say nothing either way about financial products.
- Past (archived) forecasts and multi-model ensembles need the **Professional** plan or higher, not the entry plan. A backtest of forecast pricing abroad needs archived forecasts, so the Professional plan is the one that fits.
- The pages show **no price**. My earlier figure of about $29 a month is unverified and was for the entry plan. The owner would get the real price at sign-up; I do not create accounts or pay.
- No forecast pricing abroad has been backtested. Until it is, close-in cover outside the US is tier B.

Rules that follow:

- **R1.** Inside forecast range, the price must be rebuilt at every new forecast run. A quote dies at the earlier of its own life and a guard time before the next run is published.
- **R2.** For a short time around each forecast release the house widens or pauses, because that is when a faster reader has the edge.
- **R3.** Sales close before the window starts: 30 minutes before for hour windows, the evening before for day windows **[proposal]**.
- **R4.** History-based prices carry a trend correction and use recent years. With history two years stale, heat paid out $1.04 and long-season rain $1.18 per $1 **[simulated]**.
- **R5.** Multi-year cover is not sold as one fixed price in this version.
- **R6.** The house prices from the best public forecast it can get, and from several forecast products at once. Where they disagree, the price widens. Being one product behind cost 37% to 75% of premium in the test.
- **R7.** Forecast-based pricing applies to at least 10 days ahead, not 7.

## 7. The RFQ flow

1. **Request.** The taker (or a partner app) sends: contract (section 3), side, size in dollars of maximum payout, optional partner code, how long they will wait.
2. **Checks.** Is the reading listed and its source live? Is the window still open for sale? Is the taker within its own limits?
3. **Internal match.** If an opposite request for the same contract is waiting, the house crosses the two at a mid price and only the leftover goes to the vault. In simulation 40% of units matched this way when businesses differed, 2% when they moved together **[simulated]**.
4. **Quotes.** The house answers first, then approved makers. Each quote is firm and signed: contract, price, largest size, expiry time, a one-use number.
5. **Accept.** The taker accepts one quote, in full or in part, before it expires. Best price wins; a tie goes to the earlier answer. There is **no last look**: a maker cannot back out of a live quote.
6. **Position.** The taker pays the price. The maker's collateral covers the rest of the payout. Both are locked until settlement.
7. **Settle.** After the window, the reporter signs the reading. After the dispute window, anyone can trigger payment. If no reading arrives, the day is void and everyone gets back what they paid.

Additions to the v0 flow:

- **Multi-part requests.** A request may hold several contracts priced as one bundle (a season of weeks, several cities). Bundles cut cherry-picking: a one-city quarter bundle at 1 cent over fair returned about 90 cents per $1 and pickers mostly stopped **[simulated]**.
- **Runs (strips).** A yearly contract is four season contracts bought at once at one price.
- **Early exit (owner: yes).** A holder may ask for a quote to close a position before the window ends. It is priced like any other request, by the method for the time left. The closing trade nets against the open one and frees the locked money at once.
- **Request record.** Every request, quote and acceptance is stored with the exact inputs the price used.

## 8. The pricing engine

### 8.1 One interface, several methods

The quote service calls one function and does not care which method answers:

```
price(contract, side, size, time_now) ->
  chance            the model's chance the contract pays
  fair              fair price per $1 of payout
  margin_parts      list of named add-ons (8.3)
  quote_price       fair plus margins
  max_size          largest size at this price
  valid_until       when this price dies
  method            which method and version produced it
  inputs_hash       fingerprint of the exact data used
```

### 8.2 Methods

| Method | Used when | Built? |
|---|---|---|
| H: past weather plus trend | Window more than about 2 weeks away | Yes, in simulation |
| F: forecast guidance turned into a chance | 1 to 14 days away | Test model exists on two public products. The production version must read the national blended forecast as well, and widen where products disagree (R6) |
| N: nowcast (radar and latest readings) | Under 24 hours | Not built |
| B: blend of F and H | Between about 8 and 14 days | Not built, untested |
| Large learned model across many places | Later replacement for H, F and B | Planned (public-science version on the cluster; business version on AWS) |

### 8.3 Margin parts

Each quote shows its parts, so a replay can tell which one was wrong:

- **Base.** The house's own spread.
- **Sample.** Wider when few past years apply.
- **Forecast doubt.** Wider when forecasts disagree or the lead is long.
- **Size.** Wider for a large request.
- **Inventory lean.** Price leans against the side the vault already holds too much of.
- **Untested surcharge.** Section 8.4.
- **Fee.** Shown apart from the price.

### 8.4 House price first, then open to makers

Owner's choice: every reading is listed, the house prices each one as well as it can, and outside makers are invited to price against it. This fits the forecast test: a player with a better forecast beat the house as a **buyer**. As a **maker** the same player risks its own money and the house earns a fee instead of losing to it.

Each reading still carries an evidence tier, because the tier sets how much **vault** money stands behind the house's own price. It does not limit what an outside maker may quote with its own collateral.

| Tier | Meaning | House quote | Outside makers |
|---|---|---|---|
| A | Passed a walk-forward backtest on this time frame | Normal margin and size | May quote any size their collateral covers |
| B | Data exists, no backtest yet | Best-effort price, extra margin, small vault limit | Same |
| C | No settlement source yet (hail today) | Best-effort indicative price; no fill until a source is named | May not fill either: there is nothing to settle on |

- A reading moves up a tier only by passing a written, time-stamped test.
- The house's limit per tier B reading is a number the owner sets with the vault size **[open]**.
- Where an outside maker's price is better, the taker gets it. The house does not have to win.

### 8.5 Defences against being picked off

- Quotes expire fast (R1) and pause around forecast releases (R2).
- A limit on size per taker per contract per forecast run.
- The same contract asked for again and again without accepting is slowed down.
- Bundles are priced better than singles.
- A daily replay compares what was paid with what was collected, per reading, lead and method. A method that loses beyond a set statistical bar is widened or switched off automatically.

## 9. Risk and capital

### 9.1 Collateral

- **Takers and unapproved sellers:** fully collateralised. Every dollar of possible payout is locked when the position opens.
- **Approved makers (owner: partial):** lock a share of the possible payout. The share comes from the maker's whole book: worst modelled loss over a set horizon, with correlated positions counted together, plus a floor per contract **[proposal: the larger of 20% of payout and the modelled one-in-a-hundred loss]**.
- A margin call tops the share up when the book or the forecast moves. A maker that does not top up in time stops quoting and its positions are closed by RFQ.
- Because a maker could still fail, a default fund paid in by approved makers stands before the vault **[proposal]**. The order of who bears an unpaid payout is written down before any maker is approved.
- Approval looks at capital, identity and track record. The criteria are not written yet and are partly a legal question (section 15).

### 9.2 Limits

Each quote checks limits before it is signed. v0 has limits per index, station and metro per day. Added here:

- per reading type (all hail, all wind);
- per region and per weather event (a heat wave covers many cities at once);
- per time bucket (this week, this season);
- per method tier (all tier B together);
- per taker.

### 9.3 When everyone loses together

- The vault cannot hold much disaster risk. Simulated: a first-loss layer lost 190% in the one-in-twenty case over three seasons; one city and one reading at 2x was wiped out 15.1% of the time within 90 days.
- So storm, flood and other disaster readings get hard caps per event and region.
- Larger size needs outside capital that the event does not hurt. The house would then be a broker for that part. No such provider has been approached.

### 9.4 Hedging

Where a liquid outside market exists for a reading (today: a few cities' daily temperature), the house may hedge there. Everything else is held by the vault inside the limits. v0 hedging is on paper only.

## 10. Settlement

### 10.1 Rules

- One named source per contract (section 3).
- The reading used is the first official value available at a fixed time after the window. Later corrections by the source are ignored, except to fix a copying error.
- A dispute window follows each report.
- Missing data: if too many readings in the window are missing, the contract is void and both sides are refunded. The allowed share is written into each contract type **[proposal: 10% of the window]**.
- Day and hour boundaries are written in the contract. Official daily reports use local standard time; hourly products use UTC.

### 10.2 Sources by time step

| Time step | Source | Speed | Note |
|---|---|---|---|
| Daily, at a station | Official daily climate report | Next day | Used in all our backtests |
| Daily, any place worldwide | Satellite-based daily grid (about 50 km cells) | A few days | Used in the cleared demo; too coarse for a single shop |
| Daily, fine grid | 4 km grid | About a week | Used in the working paper; licence is academic for some uses, to be checked per product |
| Hourly, at a station | Routine hourly airport reports | Within hours **[not checked]** | Needed for fast settlement of hour windows |
| One minute, at a station | One-minute archive | **Monthly [measured]** | Best detail, slow. Fits contracts that can wait a month to settle |
| Radar grid, 1 km, 2 minutes | Federal radar system | Live **[measured]**; archive access not checked | Rain rate and hail |
| Lightning | Satellite mapper | Live **[measured]** | Misses 10% to 30% of flashes |

### 10.3 Hard cases

- **Hail.** No instrument at a station measures it. Radar gives an estimate, not a measurement. Human storm reports can be gamed. Hail stays tier C until a source and an error study exist.
- **Lightning.** With 70% to 90% detection, "no flash recorded" does not prove no flash. Contracts should pay on a recorded flash, and the price must reflect misses.
- **One instrument.** An hourly contract on one station fails if that sensor is down. Each contract names a fallback or is void.
- **Tampering.** Official airport stations are hard to tamper with. Sparse or private sensors are not used.

## 11. Fees and partner codes

- Fee today: 10 basis points of payout size plus 10% of the risk margin, paid to the treasury (SPEC §11).
- **Partner (builder) code [proposal]:** a request may carry a partner's code. A set share of the fee on that trade goes to the partner. The share is a parameter. The partner never touches customer money and cannot change a price.
- Fees are shown apart from the price on every quote.

## 12. Data rights

Only sources cleared for commercial use may feed anything a customer sees. From the dataset report:

- The demo's old free weather service is non-commercial; the cleared demo replaced it.
- Kalshi's data agreement limits use to a member's own trading; pricing or settling on it needs written permission.
- Princeton-licensed data and the university cluster are for public academic work only. Business pricing runs on AWS.
- Each new source in sections 4 and 10 needs its licence read and recorded before it is listed above tier C.

## 13. Records and controls

- Every request, quote, acceptance and settlement is logged with the data fingerprint.
- Separate keys for signing quotes and signing readings. Agents never hold keys.
- A pause switch stops new risk at once. It can never block a payout.
- Each night: replay, limits report, and a list of methods widened or switched off.
- Every new method or reading passes a written, time-stamped backtest with planted-leak checks before it moves up a tier.

## 14. Build plan

Each phase ends on a mark that can be checked. All of it runs on test money.

| Phase | Builds | Done when |
|---|---|---|
| 1. Contract catalogue | The five-field contract, the list of readings and sources, tiers | Every reading in section 4 can be written as a contract and stored; invalid ones are rejected by tests |
| 2. Quote service | Request, checks, internal match, signed house quote, expiry, accept, record | A scripted taker can request, accept and see a position; expired and reused quotes are refused |
| 3. Maker interface | Outside-maker quotes, approval list, full collateral first, then book-based partial collateral, margin calls and the default fund | A second scripted maker can win a request; an under-margined maker is stopped and closed out in a test |
| 4. Pricing methods | H wired in; F from the forecast test; the release-time rules R1 to R3 | Replays of 2023 to 2026 reproduce the test's loss ratios within its intervals |
| 5. Limits | All groupings in section 9.2 | A scripted flood of requests cannot push any limit past its line |
| 6. Settlement | Window readings from daily and hourly sources, void rules, dispute window | A month of past contracts settles to the same result as an offline recompute |
| 7. Chain link | Window markets and partner code in the contracts; parity with the engine | Contract tests match the engine to the cent on fixtures |
| 8. Partners, early exit, world | Partner fee share; closing quotes; worldwide daily readings on the paid forecast feed | A partner code receives its share; a position can be closed by quote and the money is freed; a non-US contract prices from the feed |
| 9. Velocity and hours | Hourly windows, intensity and rate-of-change summaries, nowcast method | Each passes its own backtest and moves from tier C or B |

Phases 1, 2, 3, 5 and 6 do not depend on any open test. Phase 4 needs the next forecast test (a house on the national blend against a better forecast). The maker interface moved up to phase 3 because the owner wants others pricing early.

## 15. What may be missing or risky (my own review of this draft)

1. **Capital is spread thin.** Every reading on four time frames, fully collateralised, splits a small vault into many small limits. Without a budget per family, the first popular contract uses it all.
2. **Most of the menu has no test behind it.** Of the readings in section 4, eight have a passing simulation, and only on daily windows sold beyond forecast range. Hours, velocity, hail, lightning, humidity, sunshine and cloud have none.
3. **Same-day settlement needs a fast source.** The detailed one-minute data arrives monthly. Hour-window products need the hourly reports, whose coverage and licence I have not checked.
4. **Hail and lightning settle on estimates.** A customer can be hit and not paid, or the reverse.
5. **Forecast feed in production.** The test used an archive. A live service needs its own always-on forecast intake with release-time tracking. It is not built.
6. **Forecasts longer than 8 days are untested.** The 8 to 14 day band has no evidence either way.
7. **Demand is unmeasured.** No real business has been quoted. Published studies of similar products are mixed.
8. **Who may trade.** Open access, identity checks and who counts as an eligible party are legal questions with no answer yet.
9. **Outside makers do not exist yet.** The design now leans on them. At launch the house is the only one answering, so "best price wins" has one entrant. Nobody has been approached.
16. **Partial collateral adds default risk.** A maker that cannot pay leaves a hole. The default fund and margin rules in 9.1 are proposals with no test behind them.
17. **The paid forecast service's price is unknown** and its past-forecast data needs the higher plan.
10. **Customer leverage.** A buyer already pays only the price for a larger payout. An ordinary seller of cover locks the full payout, which is safe and capital-hungry; only approved makers lock less.
11. **Place outside the United States.** Fast and detailed sources in this draft are US ones. Worldwide cover today means the coarse daily grid only.
12. **Trend.** Long-season rain lost in simulation and heat is drifting. The yearly product inherits both.
13. **One reporter.** One key signs readings in v0. A real venue needs more than one and a way to settle a dispute.
14. **Privacy.** A request shows a business's location and exposure to every maker that sees it.
15. **No close-in price has yet beaten the best-informed buyer.** Part 2 showed a small forecast advantage is enough to win against the house. Until a house price holds against the best public forecast and a margin for paid ones, close-in cover (under about 10 days) should run with small size limits.

## 16. The owner's choices (2026-11-11)

| Choice | Owner's answer | Where it is in this spec |
|---|---|---|
| Readings with no backtest | "list the assets, price them as best we can, then let others come and price things" | 8.4, build phase 3 |
| Where version 1 quotes | Worldwide, with a paid forecast service | Section 6 |
| Selling a position back early | Yes, by a new quote | Section 7 |
| Collateral for sellers | Partial for approved makers; full for everyone else | 9.1 |
| Who funds the CLP first | Company and investors first; no public deposits yet | 19, 20 |
| Screens | A demo of both looks: a terminal in Ceraunic's style and a Hyperliquid-like dark terminal | 21 |

Still open, to be set with the vault size: the house's limit per untested reading; the maker approval criteria; the default fund size.

---

Sections 17 to 21 were added in draft 3 after the owner's "early Hyperliquid and HLP for Ceraunic" brief. They cover what drafts 1 and 2 left out.

## 17. The venue in one picture

| Hyperliquid | Ceraunic, this version |
|---|---|
| Order book exchange | RFQ: ask, get firm quotes, accept |
| Perpetual markets on coins | Hundreds of weather markets: reading x place x window x line |
| HLP, the community vault that quotes | CLP, the community vault behind the house's quotes |
| Builder codes | Partner codes (section 11) |
| Deposit to trade | **No deposit to trade** (section 19) |
| Own chain | Off-chain test ledger first, then the existing testnet contracts (build phase 7) |

## 18. Listed markets: one per weather type, timing in the ticket (rewritten in draft 5)

Owner, 2026-11-11: "we shouldnt add a new listing per place ... things like strike and size and granular location and other liquidity scattering things are why we have rfqs", then: timing should also be chosen in the RFQ ticket, with standard windows kept as presets, and "there should also be velocities for pretty much all weather types".

- **A market is a weather type.** Nothing else. Each weather type also has its velocity versions as their own markets.
- **Everything else is in the ticket:** place, line (strike), dates, side and size.
- **Dates.** One click on a preset (each of the next 14 days, the next 6 weeks, 6 months, 4 seasons), or any custom dates from 1 to 366 days. A year is a bundle of four seasons.
- **Presets are the liquid points.** Requests can rest and match only on preset windows, because two people match only when place, line and dates are all the same. Custom dates always go to the house and makers for a quote. Presets are also where a later order book would sit.
- **A contract** is market + place + line + window. It exists once somebody asks for it.
- **Count.** About 17 tradable weather markets (10 level, 7 velocity on daily data) and about 11 listed with no data yet. "Hundreds of markets regarding weather and time frame" is weather type x preset window: 17 x 30 is 510, shown as tabs inside each weather page, not as separate listings.
- **Market page.** Pick a place and dates. The page shows suggested lines near a 5%, 15% and 40% chance with indicative prices, the past record, where interest is resting, and the ticket.
- **Adding a place or a date range adds no listing.**

### Velocity for each weather type

| Weather | On daily data now | Needs hourly data (listed, cannot fill yet) |
|---|---|---|
| Heat | Biggest day-to-day rise in the high; temperature swing | Biggest change within 3 hours |
| Cold | Biggest day-to-day fall in the low | Biggest change within 3 hours |
| Rain | Wettest single day; longest run of wet days | Most rain in one hour |
| Snow | Biggest one-day snowfall | Snowfall in one hour |
| Wind | Biggest day-to-day rise in the top gust | Rise within an hour |
| Dry | Longest run of dry days | None |
| Pressure, lightning, hail, humidity, sunshine, cloud | None: no data source in the prototype | Pressure fall in 3 hours; flashes per hour |

- "First day past a line by a date" (first frost by 15 October) is the level market with dates ending on that day. It needs no market of its own.
- No velocity reading has a backtest. All are tier B: small limits and an extra margin.

## 19. Custody: who holds money, and when

Owner's rule: no deposits for RFQ.

- **Takers.** No account balance at the venue. On accept, the price moves from the taker's own wallet straight into that one contract's escrow. At settlement the payout goes straight back to the wallet. Nothing sits with the venue between trades.
- **Outside makers.** They lock collateral per position (in full, or the approved-maker share of 9.1). That is trade collateral, not a general deposit, and it is released at settlement or early exit.
- **CLP.** A vault is a deposit by nature. This is the one place deposits exist. Owner's choice (2026-11-11): the company and investors fund it first; no public deposits until it has a track record and the legal answer is in.
- **The company.** Never holds customer money in its own account. Escrow and the vault are separate ledgers. In the prototype they are test-dollar ledgers; on chain they are contracts.
- **Prototype.** Test dollars from a faucet. No real money anywhere.

## 20. CLP, the basic vault

Purpose (owner): bootstrap liquidity until professional makers arrive.

- **What it does.** It is the money behind every house quote. When the house sells a contract the vault receives the price and locks the payout. When the contract settles the vault pays or keeps.
- **One vault, one share class [proposal].** The v0 design has a senior and a junior layer. The basic CLP starts as one pool with one share, like HLP. Layers can return later.
- **Share price.** Vault value divided by shares. Vault value = cash + premiums held - the modelled value of what it owes on open contracts. It is updated at every trade, forecast run and settlement.
- **Deposits and withdrawals.** A deposit buys shares at the current price. A withdrawal is requested, waits a lock-up **[proposal: 4 days]**, then pays at the price on the day it pays. It can never take money that is locked behind open contracts.
- **Who may deposit (owner: company and investors first).** Deposits come only from an approved list. Public deposits are a switch that stays off.
- **Cap.** A ceiling on vault size at the start **[open]**.
- **Limits.** Section 9.2, each as a share of vault value. The vault page shows every limit and how full it is.
- **What depositors see.** Vault value over time, return, worst fall, open risk by reading, place and time, every contract held, every settlement. Nothing hidden.
- **What it earns.** The margin in each price, less payouts. Fees go to the treasury, with a share to the vault **[proposal: half]**.
- **What can go wrong.** Many contracts paying at once (9.3), a house price that is wrong (section 6), a settlement dispute. Simulated: one city and one reading at 2x was wiped out 15.1% of the time within 90 days; season bundles at 1 cent over fair returned about 10% a year to the vault with a worst year of -10%.

## 21. Screens

| Screen | Shows | Actions |
|---|---|---|
| Markets | One row per weather type, grouped by family, velocity versions marked: tier, open interest, trades, resting interest | Open a market |
| Market | Place picker, date picker (presets as chips, or custom dates), suggested lines with indicative prices, past record, resting interest by preset, and the ticket (place, line, dates, side, size) | Ask for a quote; accept; or, on a preset, leave interest resting at a limit price |
| Bundle | Build several legs, or a strip (the same contract on consecutive windows) | Ask for one all-or-nothing quote |
| Portfolio | Open positions with current value, settled history, total paid and received | Ask for a closing quote |
| CLP | Section 20's depositor view | Deposit, request withdrawal (test dollars) |
| Maker desk | Incoming requests, own quotes, collateral locked | Answer a request, set auto-quote width |
| Activity | Every request, quote, trade and settlement, newest first | Filter |
| Stats | Markets listed, requests, fill rate, premium, payouts, vault return, by tier | None |
| Clock (prototype only) | The simulated date | Move time forward to settle windows on past weather |

- Two looks from one build, switchable: a terminal in Ceraunic's own style and a Hyperliquid-like dark terminal (owner, 2026-11-11).
- Every screen says "prototype, test money, simulated" in plain words.
- No screen calls the product insurance (SPEC section 16).

## 22. Prototype build (what is being built now)

- New folder `apps/venue`. It reuses the cleared demo's pricing engine and its 16 city tables (commercially cleared daily data). Nothing in `apps/demo`, `apps/demo-next` or `apps/demo-cleared` changes.
- An off-chain test-dollar ledger first. The chain link is build phase 7.
- Time is a simulated clock over past weather, so a window can open, run and settle in a demo.
- Limits of the prototype: daily data only, so hour-window and velocity markets are listed as tier C (no fill), apart from day-to-day temperature swing; prices come from past weather because the cleared data has no forecast feed yet, so close-in markets carry small limits; one house maker plus scripted outside makers.
- Not deployed, not published, no real money.

## 23. Round 2 (owner's picks, 2026-11-11)

Built after the market model change. Details and exact rules are in `apps/venue/API.md` version 2.

- **Bundles.** One request, several legs, one all-or-nothing quote. A strip (four or more consecutive windows, same place, weather type, line and side) gets a lower margin, because the buyer cannot pick the best legs. Simulated basis: season bundles at 1 cent over fair returned about 90 cents per $1 and selective buyers mostly stopped.
- **Matching.** A request can rest at a limit price. An opposite request on the same contract is offered that price. The two then hold positions against each other, fully funded, with no vault and no maker in between.
- **Part-collateral for approved makers.** Required collateral = the larger of 20% of net payout sold, and expected payout plus the whole payout of the maker's largest place-and-weather group **[proposal]**. Margin call, one day to top up, then the maker is stopped and the house takes its positions over. Order of loss: the maker's collateral, a default fund paid in by approved makers, then the vault.
- **Forecast pricing, US.** Close-in US contracts on heat, cold and rain are priced from public US forecast guidance instead of past weather, reading two products and widening where they disagree (rule R6). They stay tier B: no forecast price has yet held against the best-informed buyer. Outside the US, close-in contracts keep past-weather prices and small limits; the paid worldwide feed waits (owner: "Later, US first").
- **Working rule (owner).** The seat specs; hard jobs go to Fable 5.2 at low effort; easy jobs to Sonnet 5.5 at high effort.

