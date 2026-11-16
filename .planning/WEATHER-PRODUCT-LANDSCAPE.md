# Weather product landscape (for a founder, updated 2026-11-03)

Updated in place on 2026-11-03 with web search and page reads. The first draft (2026-11-02) had no web access.

## Read this first

**Biggest change.** Kalshi already does most of what Ceraunic plans. See section 1 and section 8. The two draft sentences for the YC form need to change.

**How facts are tagged.**
- **[F]** = I opened the page this session and read the text.
- **[S]** = I only saw it in a web-search summary. The page itself was not opened, or would not open. Treat as a lead with a source, not as read.
- Every row has a URL and the date checked (2026-11-03 unless stated).

**What would not load (so I say so, and did not try to get past it).**
- Every `cmegroup.com` page timed out on fetch (about 10 tries). CME facts below come from CME text quoted in search summaries, a CME-sponsored Washington Post page [F], and a news site that reprinted CME's August 2026 release [F].
- `kalshi.com` pages returned HTTP 429. `help.kalshi.com` and `news.kalshi.com` loaded.
- `investor.cmegroup.com` 403. Weather Risk Management Association site: domain not found. `tryblanket.app` connection reset. Two Arbol news pages 401/403.
- Search was US-only and "standard" mode throughout.

**Rule for web text.** Everything on web pages was treated as data. Nothing was signed up for, submitted, bought or emailed.

---

## 0. The old "NOT VERIFIED" list, one by one

| Item from the first draft | Result | Evidence |
|---|---|---|
| CME lists weather options on degree-day futures | **Verified.** HDD and CDD futures and options, monthly and seasonal strips | CME overview page text in search summary [S], https://www.cmegroup.com/education/lessons/overview-of-weather-markets |
| CME city list (Wikipedia said 24 US, 11 Europe, 6 Canada, 3 Australia, 3 Japan, plus snow, rain, hurricane) | **Wrong / out of date.** Now 13 US cities for HDD/CDD, 4 European (Essen, London, Amsterdam, Paris), Tokyo on a different index (CAT). Snowfall, rainfall, frost and hurricane contracts were delisted in 2014 with no open interest, per CME notice text | https://www.cmegroup.com/education/lessons/overview-of-weather-markets [S]; https://www.cmegroup.com/articles/2023/cme-group-weather-suite-expanded.html [S] (search summary quotes the 2014 delisting notice) |
| CME liquidity thin outside a few cities | **Partly verified.** Hard numbers in section 5. Average daily volume about 1,000 contracts in H1 2026. Trades are mostly block trades by funds and insurers | https://www.marketsmedia.com/cme-enters-wind-market/ [F]; Washington Post CME-sponsored page below [F] |
| Kalshi ran monthly rain / snow / hurricane-count markets | **Half verified.** Monthly NYC rain is in a CFTC filing title. I found no hurricane-count market. Kalshi also lists "number of billion-dollar disasters" style markets | https://www.cftc.gov/filings/ptc/ptc122121kexdcm036.pdf [S]; https://www.actionnetwork.com/news/inside-the-boom-weather-prediction-markets [F] |
| Polymarket US weather | **Not confirmed.** The US app opened waitlist-only in Dec 2025, sports first. polymarket.com says "Trading is blocked in the United States" | https://www.polymarket.com/predictions/weather [F]; https://decrypt.co/337951/polymarket-green-light-prediction-markets-us-cftc [S] |
| ICE weather product list | **Not found.** ICE once offered weather derivatives on its online system (undated). In 2021 it added weather forecast data to a desktop product. I found no current ICE weather future. Absence of evidence only | https://www.risk.net/exchanges/1502728/ice-enters-weather-risk-market [S]; https://www.businesswire.com/news/home/20210908005365/en/ [S] |
| Other venues (weather perps etc.) | **None live found.** StormMarkt was an ETHOnline 2024 hackathon project, "still in development". WeatherBook announced by one person, undated, nothing else found | https://ethglobal.com/showcase/stormmarkt-qxw7v [F]; WeatherBook: search result only [S] |
| WRMA market size (my recollection: tens of billions at the 2005-06 peak, much lower later, mostly energy) | **Mostly right, with numbers now.** $45.2B (2005-06), about $15B (2008-09), $11.8B (2010-11). Nothing newer found. Buyers were not only energy: construction was 23% of enquiries in 2010-11 | Section 5 |
| Raincoat | **Fetched.** Sells infrastructure to insurers and distributors, not direct. Site names no triggers, prices or legal form | https://www.raincoat.com/ [F] |
| Adaptive Insurance | **Fetched.** US parametric products for commercial and residential; $5M seed Feb 2025 | https://www.adaptiveinsurance.com/ [F]; https://pulse2.com/adaptive-insurance-5-million-raised-for-climate-resiliency-platform [F] |
| Sensible Weather's insurer side | **Partly.** A July 2026 release names TCP Insurance Agency (Great American Insurance Group member) for film crews. Home page names no insurer | https://www.rutlandherald.com/news/business/sensible-weather-collaborates-with-tcp-insurance-agency-to-offer-first-of-its-kind-parametric-weather/article_c81841ab-7816-57d6-b8b3-5f9854d0a2e2.html [S] |
| Wind-ramp / rain-rate products | **Still none found.** New: CME plans wind-power futures in Q4 2026 (settled on modelled output, not ramps) | https://www.marketsmedia.com/cme-enters-wind-market/ [F] |
| Weather volatility index | **None found.** | search only |
| On-chain weather perps | **None live found** (see StormMarkt) | above |
| Failure reasons (Enron, accounting, thin liquidity) | **Partly.** Thin liquidity has a source (CME delistings 2014; WeatherBook founder quote). Enron and accounting points still rest on Wikipedia and memory | section 7 |

---

## 1. Exchanges and venues

| Venue | What it lists now | Form | Settlement | Source (date checked 2026-11-03) |
|---|---|---|---|---|
| **Kalshi** | Daily high/low temperature and rain/snow for named cities; hourly temperature; monthly rain. **New: "Kalshi Weather Index for Houston"**, a minute-resolution temperature index published by Kalshi itself. Contract terms let Kalshi list any period from a single minute up to a year. Filing says it will be listed "on a custom basis" and "corresponding to the risk management needs of Members" | Event contract, $1 notional, price $0.01 to $0.99, position accountability $25,000 per strike per member (Houston index) | Daily: NWS Climate Report. Hourly: The Weather Company. Houston index: Kalshi is the "Source Agency"; a data agreement with Synoptic is listed in the filing | Filing dated 2026-10-01 [F]: https://www.cftc.gov/filings/ptc/ptc10012630795.pdf . Help page [F]: https://help.kalshi.com/markets/popular-markets/weather-markets |
| **Kalshi, business push** | "Kalshi for Small Business" page; Hispanic chamber partnership (5M businesses reached via chambers); Blanket tool; Cantor block trades; The Weather Company deal. Brenden Theaters asked Kalshi to list a market for it and Kalshi did | Same | See above | Sep 2026 partnership [F]: https://news.kalshi.com/p/how-hispanic-owned-small-businesses-can-use-prediction-markets-to-hedge-risk . CBS 2026-09-24 [F]: https://cbsnews.com/news/kalshi-small-business-hedge-financial-risk |
| **Kalshi volume** | Weather and climate: $564M through July 2026 (WSJ, as reported) and "on pace" for $1.1B in 2026 per Kalshi. Up about 500% on last year | | | https://www.webull.ca/news-detail/15475678967514112 [F] (Benzinga, 2026-08-27); https://artemis.bm/news/prediction-market-kalshi-partners-with-the-weather-company-for-weather-hedge-settlements [F] (2026-08-28) |
| **Polymarket (international)** | Daily "highest temperature in <city>" markets worldwide. Page text now says 609 active weather markets and "over $483K in trading volume" (the draft said 554 and $12.7M; the windows differ; do not quote either without opening the page again) | Daily binary | Per-market rules. April 2026: Paris airport sensor jumps, Météo-France complaint to police, Polymarket moved its Paris source to Le Bourget | https://www.polymarket.com/predictions/weather [F]; https://decrypt.co/365276/french-weather-agency-alerts-police-to-sensor-interference-after-35k-polymarket-payouts [S] |
| **ForecastEx (Interactive Brokers)** | Climate events. Hurricane wind-gust ladders at 163 coastal locations (70 mph up in 10 mph steps), live pilot in a storm. Site says "no market makers" | Binary, $0.01 to $0.99 | Reask forecasts to list and settles | https://www.forecastex.com/ [F]; https://www.interactivebrokers.com/campus/traders-insight/ibkr-climate-energy/live-hurricane-wind-gust-prediction-markets-at-forecastex/ [S] |
| **CME Group** | HDD and CDD futures and options on 13 US cities and 4 European cities; CAT (cumulative average temperature) for the 4 European cities and Tokyo. Monthly and seasonal strips. $20 per index point. Cities added 2023: Paris, Essen, Burbank, Houston, Philadelphia, Boston. Planned: five wind-power futures (Germany x2, UK, Victoria AU, Texas), Q4 2026, "pending regulatory review" | Futures and options on futures | Degree-day indexes from station data | https://www.cmegroup.com/education/lessons/overview-of-weather-markets [S]; https://www.washingtonpost.com/creativegroup/cme-group/weather-derivatives-grow-as-risks-intensify [F, CME-sponsored]; https://www.marketsmedia.com/cme-enters-wind-market/ [F] |
| **ICE** | No current weather future found | n/a | n/a | see section 0 |
| **China / India** | Zhengzhou Commodity Exchange temperature index launched 2024-11-18. Guangzhou Futures Exchange and Chinese met bodies published Greater Bay Area and Yangtze Delta temperature indexes on 2026-05-27 to support future derivatives. No China weather future confirmed. India's NCDEX is working with the met department after weather derivatives were added to securities law in 2024 | | | https://english.henan.gov.cn/2024/11-19/3088352.html [S]; https://www.fow.com/insights/gfex-to-develop-temperature-index-futures-and-options [S]; https://www.business-standard.com/india-news/forecast-meets-futures-with-ncdex-to-tap-real-time-imd-weather-data-125070301052_1.html [S] |

Readings that matter:
- No venue I could read lists a rate, burst or velocity contract. Kalshi's Houston index is minute-by-minute, so a "peak in a window" contract is possible there (my inference). The filing's "in" contract pays if any one minute crosses a level.
- A research piece on 1,265 settled Kalshi markets found weather contracts are held to the end more often than sports (hold ratio above 0.5 vs 0.012 and 0.033). The author says this is only a hint of hedging, not proof. https://www.kucoin.com/news/flash/prediction-markets-show-signs-of-real-hedging-demand-in-weather-contracts [F] (2026-08-17).

---

## 2. Companies selling weather cover (insurance side)

| Company | What they sell | Buyer | Live? | Funding (public) | Source |
|---|---|---|---|---|---|
| **Arbol** | Parametric cover; energy derivatives line. Site stats, exact wording: "$2+ Billion" labelled "Notional Risk Transferred"; "15+ Countries" "Utilizing Arbol Products"; "50% of Clients" "Wouldn't Have Access to Climate Risk Products"; "#1 Writer" "Global Non-CAT Parametric Climate Risk". No date and no definition of "notional" on the page. Launched wildfire cover up to $10M backed by Somers Syndicate at Lloyd's, Sep 2025 | Farmers to large corporates, via agents and brokers | Yes | Series B $60M, 2024-04-30 (CB Insights lists it [F]; several outlets repeat it [S]). Total $69.19M per CB Insights. Series A $7M, Jan 2021 [S] | https://www.arbol.io/ [F]; https://www.cbinsights.com/company/arbol-1/financials [F]; https://www.artemis.bm/news/arbol-raises-60m-to-scale-parametrics-make-climate-risk-an-investable-asset-class/ [S] |
| **Descartes Underwriting** | Parametric: excess rain, hail, extreme temperature, frost, wind, tornado, cyclone, flood. Up to $80M capacity per contract. $250M+ gross written premium in 2025, 600+ clients, 35+ products, 60+ countries (company claims) | Large corporates and public bodies, through brokers | Yes | Seed $2.5M 2019, Series A $18.5M 2020, Series B $120M Jan 2022 [S]. CB Insights lists another round 2025-06-17, amount not seen [S]. A $500M valuation is a third-party estimate [S] | https://www.descartesunderwriting.com/ [F]; https://coverager.com/descartes-underwriting-raises-120-million/ [S] |
| **FloodFlash** | Flood cover with own depth sensor; customer picks the depth that pays | Businesses, some public bodies; UK first, US in 15 states (as of an older report) | Yes | Seed GBP 1.9M 2018; Series A $15M Feb 2022 (Buoyant, Munich Re Ventures) [S] | https://www.floodflash.co/ [F]; https://coverager.com/floodflash-raises-15-million/ [S] |
| **Sensible Weather** | "Weather Guarantee" sold at checkout through travel and outdoor partners. Film-crew version with TCP Insurance Agency (July 2026) | End customer pays; partner is the commercial customer | Yes | Seed $4M Dec 2021; Series A $12M May 2022; Amex Ventures strategic Sept 2023; about $22M total [S] | https://sensibleweather.com/ [F]; https://coverager.com/sensible-weather-raises-12-million/ [S] |
| **Raincoat** | Insurance infrastructure for insurers and distributors; policies reach small businesses and farmers in Mexico, Puerto Rico, Jamaica, Colombia, Japan (Bloomberg Linea 2023) | Via governments, banks, insurers | Yes | Seed $4.5M 2022, extended to $6.5M; about $11M total [S] | https://www.raincoat.com/ [F]; https://www.bloomberglinea.com/english/this-puerto-rico-based-insurtech-offers-help-in-an-increasingly-hot-world/ [F]; https://coverager.com/raincoat-raises-6-5-million/ [S] |
| **Adaptive Insurance** | GridProtect (short power outage, parametric); also flood, wind/hail deductible buy-back, equipment breakdown, restaurant recovery | Small and mid US businesses plus homes | Yes, nationwide rollout planned | $5M seed Feb 2025 (Congruent Ventures lead) | https://www.adaptiveinsurance.com/ [F]; https://pulse2.com/adaptive-insurance-5-million-raised-for-climate-resiliency-platform [F] |
| **dClimate** | Data marketplace, not a risk taker | | | n/a | https://dclimate.net/ (draft, fetched 2026-11-02) |

---

## 3. Direct competitors the draft missed (2024 onward)

"Direct" = sells local, per-business weather cover, or runs a weather market that businesses use.

| Who | What | Buyer | Insurance or derivative | Live? | Funding | Source |
|---|---|---|---|---|---|---|
| **Kalshi** (see section 1) | CFTC-regulated exchange. Small businesses buy weather contracts (LA ice cream shop 28 Wishes: sales fall about 20% under 70F, spends about $20 a day, "up to $1,500 a month" of payouts, 43% of rent per Kalshi). Kalshi says more than 200 businesses hedged in August 2026. Market maker Susquehanna quotes some markets | Small businesses, retail, and institutions via Cantor | Event contract on a designated contract market | **Yes, live** | Not looked up | https://news.kalshi.com/p/how-hispanic-owned-small-businesses-can-use-prediction-markets-to-hedge-risk [F]; https://cbsnews.com/news/kalshi-small-business-hedge-financial-risk [F]; https://www.tsnn.com/trade-shows-conferences/nextpredict-bets-12k-on-kalshi-to-protect-3m-conference-from-flight-chaos [F] |
| **Cantor Fitzgerald + Susquehanna Predictions** | Block trades in Kalshi contracts for about 3,000 institutional clients, launched 2026-08-19. Weather is one named category. Susquehanna prices and gives liquidity. Kalshi block trades need at least 25,000 contracts | Funds, family offices, firms | Event contracts via a broker | Live | n/a | https://financemagnates.com/institutional-forex/cantor-fitzgerald-opens-kalshis-event-contracts-to-roughly-3000-institutional-clients [F]; https://www.businessinsurance.com/prediction-markets-gain-role-in-risk-transfer/ [F] |
| **Discrete** (Houston) | Bought Kalshi's first privately negotiated weather block trade: pays $25,000 if Houston hits 103F in August. Building hedging tools for energy retailers and others exposed to heat. Founder: insurance takes weeks, this took days | Energy retailers, heat-exposed firms | Event contract bought on Kalshi | Early; trade reported (Houston Chronicle via Benzinga, 2026-08-27) | None found | https://www.webull.ca/news-detail/15475678967514112 [F] |
| **Blanket** | AI tool: you describe your business, it suggests Kalshi contracts (weather, tariffs, elections). Public the week of 2026-08-07. Does not take orders or hold money. Owned by Lauris Zminsky; Kalshi calls it "a fully external project" | Small businesses | Recommendation layer, not a seller | Live | None found | https://fortune.com/2026/08/07/exclusive-kalshi-blanket-small-business-hedge-hypergamblification/ [F]; https://cryptobriefing.com/kalshi-blanket-small-business-hedging-tool/ [F] |
| **Vortex Weather Insurance** | Parametric rain (RainSure, Aug 2025), snow, supplemental hurricane, golf and event rain, HailSafe hail (direct sales from March 2026). RainSure: pays on measured rainfall in steps from 0.01 inch; limits $10,000 to $500,000; minimum premium $250. Licensed in all 50 states per its site | Small and mid businesses, event organisers, golf courses, auto dealers (hail) | **Insurance**, written by Mitsui Sumitomo Insurance USA | **Yes, live** | None found | https://www.businessinsurance.com/agency-unveils-parametric-rain-coverage/ [F]; https://vortexinsurance.com/ [F]; https://www.reinsurancene.ws/vortex-launches-direct-access-to-parametric-hail-insurance-product/ [S] |
| **Poncho** (Switzerland) | Weather refund cover added at booking, priced by location, date and activity | Travel and leisure businesses | Not stated | Launched | CHF 550,000 seed, Nov 2024 | https://tech.eu/2024/11/25/swiss-insurtech-poncho-raises-chf-550-000-for-weather-insured-travel/ [F] |
| **BirdsEyeView** (UK) | Weather-event cover for small and mid businesses; satellite data. Seed 2022 (before the 2024 cut-off; listed because it targets the same buyer) | SMEs | Insurance (partner insurer not stated) | Unclear | Undisclosed, SFC Capital, matched by ESA | https://tech.eu/2022/06/16/birdseyeview-gets-esa-backing-to-structure-weather-based-insurance-for-smes/ [F] |
| **Sensible Weather** | Already in the draft. New in 2026: film-crew cover with TCP Insurance Agency | | | | | see section 2 |
| **Adaptive Insurance** | Already above. Small-business power outage cover is weather-adjacent | | | | | see section 2 |
| **WeatherBook** | One founder (Jim W. Huang) says he is launching a prediction market on high-impact weather events. No site, status, or regulator found | Unclear | Unclear | **Unconfirmed** | None | search result only [S] |
| **StormMarkt** | On-chain weather market for farm and energy hedgers | | Smart contracts | **Prototype only** (ETHOnline 2024) | None | https://ethglobal.com/showcase/stormmarkt-qxw7v [F] |
| **CME wind-power futures** | Planned Q4 2026, five contracts. Not local, not small business | Wind owners, traders | Futures | Planned | n/a | https://www.marketsmedia.com/cme-enters-wind-market/ [F] |

**Y Combinator and venture-backed, as far as I could see.**

| Company | Batch / backing | Relevance | Source |
|---|---|---|---|
| WeatherCheck | YC W19 | Hail alerts and reports for insurers. Data, not a risk taker | https://www.ycombinator.com/companies/industry/weather [F] |
| Atmo | YC W20 | AI forecasts for governments and firms | same page [F] |
| Care Weather | YC W21 | Weather data from a radar satellite | same page [F] |
| Plover Underwriting Services | YC W22; $125K reported 2022-03-30 | Parametric broker for weather and cat risks, sold to agents and brokers. Current status not stated | https://www.extruct.ai/hub/plover-insure-funding/ [F] |
| Railbird | YC W22; bought by DraftKings, announced 2025-10-21 | CFTC-licensed event-contract exchange (licence mid-2025). Not weather-specific | https://sbcamericas.com/2025/10/21/draftkins-railbird-prediction-market/ [S] |
| Selfin | YC F2025 | "Institutional liquidity for event-driven exposure across prediction markets". Not weather-specific. Closest to the market-maker side | https://www.ycombinator.com/companies/industry/Finance [F, partial list] |

I found **no YC company** that sells local weather contracts to businesses or runs a business weather exchange. The YC directory pages loaded only part of their lists (52 of 67 for Insurance, 96 on Finance). The search page for "parametric" returned no data. So "none found" is not "none exist".

Venture-backed and not YC: Arbol, Descartes, Sensible Weather, FloodFlash, Raincoat, Adaptive (section 2).

---

## 4. Who buys, and what it costs

### 4a. Ticket sizes and what a small business really pays

| Product | Size | Source |
|---|---|---|
| Kalshi daily weather contract | $1 payout, price $0.01 to $0.99. Position accountability level $25,000 per strike per member (Houston index). Older NYC rain filing: $25,000 per member | https://www.cftc.gov/filings/ptc/ptc10012630795.pdf [F]; https://www.cftc.gov/filings/ptc/ptc122121kexdcm036.pdf [S] |
| Kalshi, small shop | 28 Wishes: about $20 a day; payouts "up to $1,500 a month" | https://news.kalshi.com/p/how-hispanic-owned-small-businesses-can-use-prediction-markets-to-hedge-risk [F] (Kalshi's own figures) |
| Kalshi block trade | Minimum 25,000 contracts (so up to $25,000 at risk on the payout side) | https://www.businessinsurance.com/prediction-markets-gain-role-in-risk-transfer/ [F] |
| Discrete | $25,000 payout if Houston reaches 103F in August. Price paid not published | https://www.webull.ca/news-detail/15475678967514112 [F] |
| NEXTPredict (flights at JFK, not weather) | $12,000 premium for $3M cover (about 0.4%), Susquehanna as market maker | https://www.tsnn.com/trade-shows-conferences/nextpredict-bets-12k-on-kalshi-to-protect-3m-conference-from-flight-chaos [F] |
| Vortex RainSure | Limits $10,000 to $500,000. Minimum premium $250. Snow minimum premium also $250 [S] | https://www.businessinsurance.com/agency-unveils-parametric-rain-coverage/ [F] |
| Sensible Weather | About 8% to 12% of trip cost (founder, quoted by Digital Insurance). Payout is one day's average cost per qualifying day | https://www.dig-in.com/articles/rainy-weather-spoil-a-vacation-get-your-money-back [S]; https://sensibleweather.com/ [F] |
| FloodFlash | UK instant quote up to GBP 5M per location. US minimum premium cut to $25,000 (Jan 2024 release). UK sensor rental GBP 100 + VAT a year (third-party broker page). No typical premium found | https://www.businesswire.com/news/home/20240116575595/en/ [S]; https://www.propertyinsurancecentre.co.uk/faq-items/what-does-the-sensor-fee-cover/ [S] |
| Raincoat | Payouts "usually small", maximum a few thousand dollars; one $75 payout after a hurricane | https://www.bloomberglinea.com/english/this-puerto-rico-based-insurtech-offers-help-in-an-increasingly-hot-world/ [F] |
| Descartes | Up to $80M capacity per contract | https://www.descartesunderwriting.com/solutions/excessive-rain (draft, fetched 2026-11-02) |
| Arbol | No prices on page | https://www.arbol.io/ [F] |
| Adaptive | No prices on page | https://www.adaptiveinsurance.com/ [F] |
| CME degree-day | $20 per index point. Trades are mostly block trades by funds and insurers, with utilities hedging | https://www.washingtonpost.com/creativegroup/cme-group/weather-derivatives-grow-as-risks-intensify [F] |
| "Annual premium for a small business parametric policy" | $60 to $500, Mexico and Caribbean, one report. Weak source, not US | https://www.context.news/?p=91625 [S] |

**Answers.**
- **Small business:** from about $20 a day (Kalshi, one shop) to a $250 minimum premium (Vortex). Cover limits $10,000 to $500,000 (Vortex). I found no source for a "typical" annual weather premium for a US small business. **No source found.**
- **Mid-size business:** **no source found** for a typical premium or limit. The nearest data points are FloodFlash's $25,000 US minimum premium and Kalshi's 25,000-contract block minimum. Both are my loose reading of "mid-size"; labelled as my estimate.
- **Large:** up to $80M per contract (Descartes).

### 4b. Who actually buys (as published)

- Utilities, funds, insurers: CME degree-day block trades. Source: CME-sponsored page [F].
- Construction (23% of enquiries in 2010-11), transport, agriculture: WRMA survey. https://www.artemis.bm/news/weather-derivatives-market-grew-by-20-in-2010-2011-says-wrma/ [F].
- Small operators: ice cream shop, kayak tour operator, online farmers market (examples in Business Insurance, 2026-10-26 [F]). These are examples in articles, not counts.
- A senior Alliant executive questions whether payouts from these markets are reliable. Marsh says underwriters avoid some of these risks. Same article [F].

---

## 5. How big is it?

| Measure | Figure | Year | Source |
|---|---|---|---|
| WRMA survey, total notional | $11.8 billion total; $2.4 billion of that OTC | Apr 2010 to Mar 2011 | https://www.artemis.bm/news/weather-derivatives-market-grew-by-20-in-2010-2011-says-wrma/ [F] |
| WRMA, total notional | $45.2 billion, up from $9.7 billion in April 2005 | Apr 2005 to Mar 2006 | https://canadianunderwriter.ca/news/claims/value-of-weather-risk-management-contracts-soars-june-28-2006/ [F] |
| WRMA, 2008-09 | 601,000 contracts, about $15 billion notional | 2008-09 | trade-press summary [S]: https://www.risk.net/commodities/energy/1517736/weather-derivatives-notional-volumes-fall-by-100-million |
| WRMA, early | $7.5 billion, 4,821 contracts (only 19 of 63 members answered) | Nov 1997 to Mar 2001 | https://www.businessinsurance.com/weather-risk-market-experiences-fast-growth/ [F] |
| WRMA, anything after 2011 | **No source found** | | |
| CME weather | Average daily volume 1,000 contracts a day, up 13%; average open interest 73,000, up 58% (release wording; "per day" for open interest is odd) | First half 2026 | https://www.marketsmedia.com/cme-enters-wind-market/ [F] (reprints CME's 2026-08-26 release) |
| CME weather, older | Volume up over 260% in 2023 vs 2022; 5,000 Essen HDD contracts traded in debut month Aug 2023 | 2023 | Washington Post CME-sponsored page [F] |
| Climate risk transfer derivatives | "well over $25 billion" (said by the founder of Speedwell Climate, in a CME-sponsored page) | 2024 | same [F] |
| Kalshi weather and climate volume | $564M through July; "on pace" for $1.1B; +500% on last year | 2026 | webull/Benzinga [F]; Artemis [F] |
| Parametric insurance, all perils | $18.2B (Next Move Strategy Consulting) or $19.4B (Global Market Insights) | 2025 | https://www.nextmsc.com/report/parametric-insurance-market-bf6108 [F]; https://www.gminsights.com/industry-analysis/parametric-insurance-market [F] |
| "Weather parametric" slice | $5.46B, about 30% of the above (NMSC only; GMI gives no weather figure) | 2025 | NMSC page [F] |
| Arbol premium written | Over $250M gross written premium (Dealroom, via search) | 2023 | [S] |
| Descartes premium written | $250M+ gross written premium (company claim) | 2025 | https://www.descartesunderwriting.com/ [F] |

**Plain answer.** No single current number for "the weather-risk market" has an authoritative source. The best sourced pieces: exchange and over-the-counter notional was $11.8B in 2010-11 (last WRMA figure found); a market-research firm puts weather parametric insurance at $5.46B in 2025. Those are different things and should not be added together. Market-research reports are estimates by firms that sell the reports. My own estimate, labelled as such: weather cover and hedging by premium is likely in the low single-digit billions a year; I have no source for that.

---

## 6. What the competitors say about their legal form (public pages only, no conclusions)

| Company | How it describes itself | Source |
|---|---|---|
| Kalshi | "regulated as a Designated Contract Market (DCM), a financial exchange designated to trade futures, swaps, and/or options on commodities". Weather help page footer: "subject to U.S. regulatory oversight by the CFTC". The Houston index filing says "The type of Contract is an Event Contract" and is filed under CFTC rule 40.2(a) as a self-certification. Kalshi to small businesses: "regulated by the Commodity Futures Trading Commission"; cost limited to what you paid | https://help.kalshi.com/kalshi-101/how-is-kalshi-regulated [F]; https://www.cftc.gov/filings/ptc/ptc10012630795.pdf [F]; https://news.kalshi.com/p/how-hispanic-owned-small-businesses-can-use-prediction-markets-to-hedge-risk [F] |
| Kalshi (disputes) | Several US states say sports event contracts need a gaming licence; courts disagree; CFTC has tried to block states. This is about sports mostly | https://cbsnews.com/news/kalshi-small-business-hedge-financial-risk [F]; https://www.kbtx.com/2026/10/02/small-businesses-use-kalshi-hedge-financial-risks/ [F] |
| ForecastEx | "Forecast Contracts are CFTC-regulated" | https://www.forecastex.com/ [F] |
| CME | Wind futures "will be listed on and subject to the rules of NYMEX", "pending regulatory review". CME weather: futures and options on futures, financial settlement | https://www.marketsmedia.com/cme-enters-wind-market/ [F] |
| Polymarket | Page: trading blocked in the US on polymarket.com; US users go to polymarket.us. Press describes Polymarket US as a CFTC-regulated designated contract market (search summary, one source conflicts) | https://www.polymarket.com/predictions/weather [F]; https://decrypt.co/337951/polymarket-green-light-prediction-markets-us-cftc [S] |
| Arbol | "an InsurTech platform and FinTech company" (2021 post). "parametric insurance products" on the home page. Arbol Underwriters: "a registered insurance agent based in Bermuda" (Bermuda Monetary Authority). Arbol Insurance Services reported as a Lloyd's coverholder; wildfire cover backed by Somers Syndicate 3705 at Lloyd's. Nav also lists "Energy Derivatives". I found no page stating a swap or CFTC status | https://www.arbol.io/post/arbol-launches-arbol-underwriters-enters-the-reinsurance-market-with-bermuda-mgu [F]; https://www.arbol.io/ [F]; theinsurer.com wildfire story [S] |
| Descartes | "Global MGA designing parametric products backed by A+ rated insurers"; separate "Licensed full-stack insurer ... across Europe". Regulator not named on the home page | https://www.descartesunderwriting.com/ [F] |
| FloodFlash | "FloodFlash Limited is authorised and regulated by the Financial Conduct Authority" (ref 784452); Lloyd's coverholder "since launch" | https://www.floodflash.co/ [F] |
| Sensible Weather | Calls it a "Weather Guarantee"; home page never uses the word insurance and names no insurer. Film-crew version is through an insurance agency (TCP, a Great American Insurance Group member) | https://sensibleweather.com/ [F]; Rutland Herald release [S] |
| Vortex | "Insurance is underwritten by Mitsui Sumitomo Insurance USA Inc."; licensed in all 50 states; operates as Vortex Insurance Agency LLC, a "weather risk agency" | https://vortexinsurance.com/ [F]; https://www.reinsurancene.ws/vortex-develops-online-portal-for-parametric-rain-quotes/ [F] |
| Raincoat | Site does not say insurer, MGA or carrier | https://www.raincoat.com/ [F] |
| Adaptive | Calls products "parametric insurance"; carrier and licence type not on the page I read (a "License Numbers" link exists) | https://www.adaptiveinsurance.com/ [F] |
| Blanket | Says it is not a trading app; users go to Kalshi for execution and compliance | https://fortune.com/2026/08/07/exclusive-kalshi-blanket-small-business-hedge-hypergamblification/ [F] |

Note for the later legal question: the split is visible. Insurers say "insurance, carrier-backed". Kalshi and ForecastEx say "CFTC-regulated exchange, event contract". CME says "futures". Arbol uses both words. Nobody I read says "swap" about a retail weather product. I make no legal conclusion.

---

## 7. What failed and why (updated)

- CME delisted 12 snowfall/rainfall/frost and 12 hurricane contract sets in 2014; the notice said there was no open interest. [S] https://www.cmegroup.com/articles/2023/cme-group-weather-suite-expanded.html (search summary quoting the notice).
- Weather derivatives "have struggled with liquidity for 25 years", per WeatherBook's founder on a podcast. Opinion, not data. [S] https://share.transistor.fm/s/2c411ef6
- April 2026: suspected tampering at the Paris airport station after large Polymarket winnings; Météo-France complained to police; Kalshi's partner now checks readings against nearby stations and models. Settlement-source manipulation is a live risk. https://www.insurancejournal.com/news/international/2026/08/28/883211.htm [F]
- Enron as an early dealer, 1997 start, hard to price because underlying is not tradable: still only Wikipedia (secondary). https://en.wikipedia.org/wiki/Weather_derivative (draft, fetched 2026-11-02).
- "Massive Rainfall" play-money site: unchanged.
- Basis risk is the standard complaint: Kalshi-sourced pieces say a business must match station, threshold and time window to its own sales. https://www.kucoin.com/news/flash/prediction-markets-fill-insurance-gaps-with-risk-hedging-tools [F]

---

## 8. What this means for Ceraunic

Ceraunic as described: an exchange where businesses buy contracts that pay on local weather, with market makers taking the other side. Nothing is live. No maker has agreed.

**Plain answer: yes, someone already does this.** Kalshi runs a CFTC-regulated exchange, sells to small businesses, markets weather hedging to them directly, has Susquehanna and Cantor as market makers and block-trade desk, lists custom contracts on request (Brenden Theaters), and filed a custom-listed, minute-resolution Houston weather index on 2026-10-01. It is live and ahead. Vortex already sells local, per-business weather insurance at a $250 minimum premium. Discrete and Blanket are building the "help a business pick the hedge" layer on top of Kalshi.

### The two draft sentences

| Draft sentence | Verdict | What to change |
|---|---|---|
| "Kalshi, Polymarket, and CME already offer weather contracts" | **True.** Kalshi and CME live; Polymarket's international site lists them but blocks US users. Add ForecastEx. | Fine to keep. Add that Kalshi now markets this to small businesses. |
| "while Arbol and Descartes offer businesses weather protection" | **True but incomplete.** Both mostly serve bigger clients through brokers. Miss: Vortex, Sensible, FloodFlash, Adaptive. | Add Vortex ($250 minimum premium rain cover for small businesses). |
| "But many exchange-listed contracts don't match the particular location, conditions, and dates a small operator cares about." | **Weaker than it was, and risky to say.** True of CME (13 US cities, monthly and seasonal degree days) and of Kalshi's daily city markets. Not true as a flat claim: Kalshi filed a custom, any-period, minute-resolution Houston index in October 2026 and lists on request. | Say what Kalshi still does not do, if you can show it. Do not claim a gap Kalshi is closing. |
| "Arbol says it has transferred over $2 billion in weather risk" | **Wording is off.** Page says "$2+ Billion" under "Notional Risk Transferred". No date, no definition. It covers climate and catastrophe parametric cover, not only weather (wildfire is one). Notional is not premium. Arbol's own premium figure is about $250M in 2023 (Dealroom, [S]). | Write: "Arbol's website says '$2+ billion notional risk transferred' (company figure)." |

### Which YC answers this supports or undercuts

I have not seen the form. These are the usual question themes.

| Theme | Supports | Undercuts |
|---|---|---|
| Is there demand? | Kalshi weather volume up 500% to a $1.1B pace; 200+ businesses hedged in one month (Kalshi's number); ice cream shop, kayak operator and Discrete examples; Kalshi's own head of partnerships says small businesses find it easier than insurance or derivatives. Insurers and brokers (Aon, Marsh) say sub-catastrophic weather is hard to insure | Same facts show demand is already being served |
| Who are your competitors? | List: Kalshi, ForecastEx, CME, Vortex, Sensible, Arbol, Descartes, FloodFlash, Adaptive. Mention Blanket and Discrete as the "tooling" layer | "Nobody does this" is not a safe line. Kalshi does the core of it |
| What do you understand that others don't? | Possible edges (my inference, needs work): rate and burst contracts (no one found), any station or sub-city point, short windows, settlement you can audit. Kalshi's Houston index shows minute data is possible, so the edge has to be something Kalshi has not built | Local and custom is no longer a clean edge by itself |
| Why now? | CFTC-regulated event contracts are mainstream in 2026; market makers (Susquehanna, Cantor) are entering; The Weather Company is now Kalshi's data source | Same facts mean the incumbent has a head start and big market makers already |
| Market size | Sourced: Kalshi $1.1B pace; weather parametric $5.46B (one research firm); last WRMA $11.8B (2010-11) | No current authoritative total (section 5) |
| Why will makers show up? | Susquehanna and Cantor quote Kalshi weather already | "No maker has agreed" is a real gap while makers already work on Kalshi |
| Regulation | Peers show two routes: insurance with a carrier, or an exchange listing event contracts | Ceraunic's legal form is unsettled. The table in section 6 does not decide it |
| Is it live? | n/a | Ceraunic: nothing live. Kalshi, Vortex, Sensible, Arbol, Descartes: live |

### Open questions (not blocking; I decided nothing for the owner)

1. Should the YC lead stop claiming a location/date gap and instead claim something Kalshi has not built (rate or burst contracts, more places, price for the smallest operators)? My lean: yes.
2. Which legal route is Ceraunic: its own exchange, a broker or front end on someone else's exchange, or insurance with a carrier? Needs a lawyer; this file only records what others publish.
3. Is a front end for Kalshi (like Blanket) a path or a trap? Blanket's owner is independent and unfunded as far as I could find.
4. Kalshi's own funding and market-maker terms were not looked up. Worth a second pass.
5. CME's pages would not load. If the owner wants exact CME contract lists and current open interest, someone needs a working browser on cmegroup.com's weather product calendar.
6. WeatherBook has one source. Worth one direct look before calling it a competitor.

### Draft statements from the first version that are now settled

- "No venue lists a rate/burst/velocity contract": still true of what I read. Weak evidence (CME unreadable, ForecastEx not read in detail).
- "Distribution through partners and brokers is how buyers reach products": mostly true for insurance (Sensible, Descartes, Vortex agents), and no longer true for Kalshi, which sells direct.
- "Before any claim of 'no competitor'": done. The answer is that there is a competitor.
