# Ceraunic venue: five-minute demo

Prototype. Test dollars. Simulated clock over past weather. Nothing here is real trading.

Start it (from `apps/venue`): `node server.js --port 8790`, then open `http://localhost:8790`. Press **Reset** first so every demo starts the same way. The look switch is top right (Ceraunic look, dark look).

Say one sentence at each step. Every price on screen is simulated.

| # | Do this | Say this |
|---|---|---|
| 1 | **Markets.** Scroll the list. | "One market per kind of weather. The ones marked velocity are about how fast it changes. There is no listing per city or per date." |
| 2 | Open **Rain**. Pick **Miami**. Click a week chip. | "Place, line, dates and size are chosen here, in the request. The chips are standard date ranges; any custom dates work too." |
| 3 | Click the middle suggested line. Go to **Portfolio**, press **Get 10,000 test dollars**, come back. Press **Get quotes**. | "Firm prices arrive from the vault and from outside makers, with a countdown. Best price is first." |
| 4 | Press **Accept** on the first card. Open **Portfolio**. | "The price left the wallet and sits with this one contract. Nobody holds a balance at the venue." |
| 5 | Open **Cold**. Pick **Chicago**. Choose custom dates starting two days after the simulated date, 3 days long. | "Close in, at US places, the price comes from the latest public forecast, not from past weather. The note under the price says so." |
| 6 | Open **Temperature change in 3 hours**. Pick **Chicago**. Click a 6-hour block. Press **Get quotes**. | "Hour windows and hourly velocity, priced from past hourly station data." |
| 7 | Back in **Rain**, Miami, a week chip. Press **Leave it resting at my price**, type 80, pick "pays if it does not". Switch the account to **bob**, get the faucet, ask for the other side on the same contract. | "Bob is offered Alice's resting price. If he takes it they hold opposite sides, fully funded, with no vault in between." |
| 8 | **Bundle.** Strip, Heat, Madrid, months, 4 in a row. **Get one quote for all.** | "One all-or-nothing price for a run of months, with a lower margin because the buyer cannot pick the best ones. A year is four seasons." |
| 9 | **Vault.** | "The community vault stands behind the house's quotes. One pool, one share price, every limit shown. The company and investors fund it first; public deposits are off." |
| 10 | Top bar: **Move time forward**, 1 month. Read the summary. Open **Portfolio**. | "The clock runs over real past weather. Windows settle on the reading and pay out." |
| 11 | **Stats.** Point at the ledger table. | "Every test dollar is accounted for: total equals expected." |

If asked what is not real yet: no real money, no real customer has been quoted, the forecast and hourly data sources are not cleared for commercial use, and a buyer with a better forecast than ours still wins in simulation, which is why untested markets carry small limits and better-informed players are invited in as makers.

## Public demo build (no server)

`node tools/build-static.mjs` writes `dist-demo/`, a folder any static host can serve. The venue engine runs in the visitor's browser, so each visitor has a private sandbox that starts from the seed and is gone on reload. Only the past-daily-weather tables are in it: no forecast prices, no hour windows, the four hourly velocity markets show "Needs hourly data, not in this demo". A guide panel lists the five steps (Markets, place and dates, quotes and accept, vault, move time forward) on the first visit. Try it locally with any static file server pointed at `dist-demo/`. It is deployed from `wrangler.demo.jsonc` at https://ceraunic-venue-demo.ehfaz-zoha.workers.dev (owner's go 2026-11-11, updated 2026-11-12).
