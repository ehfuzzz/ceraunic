# tw-alpha tails: results

Run 2026-10-29 21:10Z by `uv run python .planning/research/tw-alpha-2026-10-29/tails/tails.py` (about 55 s, seed 20260930), then `render.py` for the tables. Rules frozen in `PREREG.md` at 21:06:29Z, before any number. Every number here is in `tails.json`; the full tables follow below. No data pulled, no network, no existing file changed (the rain book was re-run in memory with its writes pointed at a temp folder, and stopped before it writes reports).

Reproduction checks: heat C_30 re-computed $412,109 (handoff $412,109); 2009 weather-only loss $731,394 (memo $731k); rain J0 $834,942 (rain_book.json). Junior returns per modelled season match the junior add-on (worst −332 %, 2009).

## The short answer

- **The pool's current sizing does not survive the bad seasons it was fitted on.** Heat C_30 is $412k. The capital a heat season needs (deepest point below the start, after treasury and the senior coupon) is $685k in the worst modelled season (2009), $613k for 1-in-20 and $651k for 1-in-50. That is 1.5 to 1.7 times C_30. The worst Kalshi-era season (2026, observed) needed $138k.
- **The season write-cap basis already covers it.** The 14-03 season rule sizes capital to the worst modelled summer weather loss, $731k. The worst modelled season's capital need is $685k, under that line. C_30 alone is not enough; the season basis is.
- **"Junior wiped about 1 season in 20" is too kind.** The junior layer ($206k) is lost by season end in 5 of 26 historical seasons (19 %), 11 % of 7-day-block bootstrap seasons (the junior add-on's own `boot_share_below_minus100` is 0.106) and 13 % with 30-day blocks. It touches zero at some point in the season in 7 of 26 (27 %). The junior add-on's 1-in-20 number was a p5 junior return of −144 %, which already meant the junior is gone in more than 1 season in 20.
- **Every large heat loss is tag (b).** The hedge would have covered it, but it was too thin: the Kalshi ladder settles on the same station high, and the house could hedge 5 units a city-day against a median of about 1,100 units it holds (up to 4,900). Residual (basis) loss is at most 18 % of the losing parts in any flagged heat period. The (a) share that does show up (3-45 %) is EWR and TTN station loss, which Phase 4 left unhedged because those ladders cost 2.4-2.7 times payout.
- **Pricing before the ladder lists roughly doubles the tail.** If the cover is priced at climatology (written before the 37 h listing), the heat capital need is $1.04M for 1-in-20, $1.14M for 1-in-50 and $1.24M in the worst season (2.5-3 times C_30). In 10 of the 32 flagged periods of that sensitivity, the extra loss from pricing early is more than half of the hedgeable loss (tag b-late).
- **Rain is the pool's own risk, and it is large.** Rain May-Sep needs $1.59M (1-in-20), $1.96M (1-in-50), $2.28M (worst, 2018), against C_30 $1.08M (two-leg) or $1.47M (station leg, long). Over a calendar year it needs $3.30M / $3.96M / $4.37M. Every flagged rain period is tag (b): the daily rain market settles on the same gauge but is about 300 times too thin. The rain residual has only 2 years of history, so its tail is not in these numbers.
- **Combined heat + rain (May-Sep)** needs $2.11M for 1-in-20, $2.14M for 1-in-50, $2.15M worst (2000), against $1.49M if the two books' C_30 are simply added.
- **A deep ladder hedge at today's cost does not beat doing nothing.** What-if, not a result: if every NYC/MDW/MIA heat unit were hedged at the observed cost per unit ($0.39 per $1/°F unit-day, ask vs mid plus fee), the pool loses money in every one of the 26 modelled seasons (median −$222k) and the 1-in-20 capital need falls only from $613k to $477k. This depth does not exist on Kalshi today anyway.

## Capital answer

| book | current sizing | worst observed (Kalshi era) | worst modelled season | 1-in-20 | 1-in-50 | ratio 1-in-20 / current |
|---|---|---|---|---|---|---|
| heat, priced daily at the cutoff | C_30 $412k (J0 $206k + S0 $206k); season basis $731k | $138k (2026) | $685k (2009) | $613k | $651k | 1.49 (vs C_30), 0.84 (vs $731k) |
| heat, priced before listing (sensitivity) | same | n/a | $1,245k (2009) | $1,036k | $1,142k | 2.51 |
| rain, May-Sep | C_30 $1.08M two-leg / $1.47M station long | $344k (2026) | $2,276k (2018) | $1,587k | $1,958k | 1.47 / 1.08 |
| rain, calendar year | same | n/a | $4,367k | $3,301k | $3,955k | 3.05 / 2.25 |
| heat + rain, May-Sep | $1.49M (sum of C_30) | n/a (two short observed seasons, both positive) | $2,152k (2000) | $2,110k | $2,141k | 1.41 |

1-in-20 and 1-in-50 are the largest of three estimates (historical seasons, 7-day block bootstrap, 30-day block bootstrap), as pre-registered; all three are in the "Capital need" table below. For heat the historical seasons bind; the 7-day bootstrap gives only $375k / $449k because short blocks cut the season-long persistence. With 26 to 27 seasons, the 1-in-50 is an interpolation between the two worst seasons, not an observation.

## Distribution, heat (pool P&L after treasury and senior coupon)

Season, historical (26 seasons): p1 −$665k, p5 −$603k, p25 −$148k, p50 +$155k, p75 +$368k, p95 +$539k, p99 +$566k. 30-day, historical windows: p1 −$285k, p5 −$194k, p50 +$27k, p95 +$199k. The bootstrap rows, rain and combined are in the tables below. Modelled premium is $2.69M a season with about $41k of station margin in it (1.5 %), so a season's result is almost all weather.

## Large losses and tags

Threshold: loss ≥ 0.5 × J0 of the book (heat $103k, rain $417k, combined $520k), per season and for the worst 30-day window of each season. 111 periods flagged across the books (most are modelled heat and rain 30-day windows).

| book | flagged | tag (a) | tag b-depth / b-rain-depth | tag b-late |
|---|---|---|---|---|
| heat, observed (2026 season; 30 days from 2026-08-29) | 2 | 0 | 2 | 0 |
| heat, modelled | 26 (7 seasons, 19 windows) | 0 | 26 | 0 |
| heat, priced before listing | 32 | 0 | 22 | 10 |
| rain, observed | 0 | 0 | 0 | 0 |
| rain, modelled | 27 | 0 | 27 | 0 |
| combined, modelled | 24 | 0 | 24 | 0 |

Close calls: heat 2026 observed 30-day window (share (a) 0.50, of which EWR/TTN station loss 0.38 and residual 0.12), modelled 2015 window (0.49), 2014 season (0.48), 2017 season (0.47). Every one of these is close because of EWR/TTN, not the residual. If EWR/TTN (thin, expensive ladders) were counted as (b), no flagged heat period comes near (a). In the observed 2026 season, NYC station leg lost $185k while the NYC residual made $146k: the loss is on the leg Kalshi lists.

What this says about the hedge: the station leg is not a basis problem. The loss is on the exact number the ladder settles on, and the house could not buy enough of it. Rain is the same, more so. The 37 h listing matters only if cover is sold before the ladder exists; then it is more than half of the hedgeable loss in about a third of the flagged periods.

## Deviations from PREREG
- D1 (written into the script after the freeze, before the first run): added the "full ladder hedge" what-if row. Not pre-registered; reported as a what-if, not a result.
- D2: combined observed seasons (2025, 2026) get net and junior only, no drawdown or capital need (the two books' observed days do not line up; rain 2025 is NYC only).
- D3: rain observed seasons count Kalshi-era station days only (2025: 107 NYC days; 2026: NYC 146, MDW 71, MIA 70, EWR 33, TTN 33) plus residual weeks; days without a market are zero, not missing.

## Caveats
- Modelled seasons price the cover off a persistence forecast. Phase 4 M5 says that model is too conservative against Kalshi-priced days (1 VaR99 exceedance in 599 days), so modelled heat tails are more likely too fat than too thin.
- The Kalshi-era observed seasons are four (heat) and two (rain); 2026 rain is mostly two and a half months.
- Observed 2026 heat after about 08-17 settles on Kalshi `result` while KXHIGHNY names The Weather Company as its source. The settlement lane in this folder's sibling (`../settlement/`) is checking that; nothing here depends on it except the 2026 observed rows.
- The rain residual leg's long tail is unknown (two joint-window years). The rain long history is GHCN-D at the settlement gauges, Markov-priced.
- Book sizes come from 2 % participation and LOW-confidence sector priors (Phase 4). Capital scales roughly with participation.
- Hedge P&L in modelled seasons is the 5-unit capped hedge only, so it is tiny by construction.

---

# Tail tables (generated from tails.json, written 2026-10-29T21:10:26Z)

Heat J0 206k, S0 206k, C_30 412k (re-computed 412k); 2009 weather-only loss 731k. Rain J0 835k, C_30 1,082k (two-leg joint), station-leg long C_30 1,469k. Combined J0 1,041k.

All money in $; 'k' = thousands. Net = premium - payouts + residual + hedge (before treasury and senior coupon). Capital need = deepest point of cumulative pool P&L (after treasury and coupon) below the season start.

## Per-season tables

### Heat, observed Kalshi-era seasons (May-Sep, simulated auctions on real quotes)

| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |
|---|---|---|---|---|---|---|---|---|---|---|
| 2023 | 1,363k | 1,197k | 97k | -2k | 261k | 254k (+123%) | 254k / 5k | 21k | 0k | 2k |
| 2024 | 1,999k | 1,997k | 212k | -2k | 212k | 200k (+97%) | 200k / 8k | 39k | 29k | 4k |
| 2025 | 3,161k | 3,030k | 210k | -1k | 339k | 328k (+159%) | 328k / 8k | 43k | 0k | -27k |
| 2026 | 4,008k | 4,245k | 116k | -0k | -122k | -135k (-65%) | -135k / 9k | 145k | 138k | -108k |

### Heat, modelled seasons 2000-2025 (Phase 4 capital scenario, priced daily at the cutoff)

Modelled premium is the same every season (per-month means of 2023-26); payouts carry the weather.

| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |
|---|---|---|---|---|---|---|---|---|---|---|
| 2000 | 2,693k | 3,313k | 28k | -0k | -592k | -604k (-293%) | -193k / -403k WIPED | 712k | 616k | -402k |
| 2001 | 2,693k | 2,707k | 36k | -1k | 22k | 11k (+5%) | 11k / 7k | 253k | 160k | -205k |
| 2002 | 2,693k | 2,382k | -18k | -1k | 292k | 281k (+136%) | 281k / 7k | 193k | 137k | -147k |
| 2003 | 2,693k | 3,374k | 91k | -0k | -591k | -602k (-292%) | -206k / -388k WIPED | 631k | 602k | -285k |
| 2004 | 2,693k | 2,935k | 19k | -1k | -223k | -234k (-114%) | -74k / -152k WIPED | 457k | 366k | -261k |
| 2005 | 2,693k | 2,366k | 71k | -1k | 397k | 386k (+187%) | 433k / -39k WIPED | 257k | 253k | -211k |
| 2006 | 2,693k | 2,986k | 143k | -0k | -150k | -161k (-78%) | -161k / 7k | 258k | 164k | -251k |
| 2007 | 2,693k | 2,567k | 130k | -1k | 256k | 244k (+118%) | 244k / 7k | 114k | 17k | -88k |
| 2008 | 2,693k | 2,703k | 52k | -1k | 42k | 30k (+15%) | 30k / 7k | 117k | 91k | -97k |
| 2009 | 2,693k | 3,452k | 86k | -0k | -673k | -685k (-332%) | -206k / -471k WIPED | 718k | 685k | -290k |
| 2010 | 2,693k | 2,140k | 3k | -1k | 554k | 543k (+263%) | 543k / 7k | 107k | 0k | -37k |
| 2011 | 2,693k | 2,437k | -90k | -1k | 165k | 153k (+74%) | 153k / 7k | 191k | 37k | -151k |
| 2012 | 2,693k | 2,370k | 67k | -1k | 389k | 378k (+183%) | 378k / 7k | 100k | 38k | -39k |
| 2013 | 2,693k | 2,838k | 47k | -0k | -99k | -110k (-53%) | -110k / 7k | 312k | 169k | -312k |
| 2014 | 2,693k | 2,964k | 97k | -0k | -174k | -186k (-90%) | -155k / -23k WIPED | 304k | 237k | -208k |
| 2015 | 2,693k | 2,192k | -26k | -1k | 474k | 463k (+224%) | 463k / 7k | 165k | 13k | -145k |
| 2016 | 2,693k | 2,272k | 165k | -1k | 585k | 574k (+278%) | 574k / 7k | 96k | 96k | 24k |
| 2017 | 2,693k | 3,116k | 159k | -0k | -264k | -275k (-133%) | -1k / -267k WIPED | 506k | 481k | -261k |
| 2018 | 2,693k | 2,706k | 177k | -0k | 164k | 152k (+74%) | 152k / 7k | 156k | 51k | -106k |
| 2019 | 2,693k | 2,741k | 318k | -1k | 270k | 258k (+125%) | 258k / 7k | 163k | 156k | -160k |
| 2020 | 2,693k | 2,570k | 228k | -1k | 350k | 339k (+164%) | 339k / 7k | 187k | 134k | -164k |
| 2021 | 2,693k | 2,683k | 159k | -1k | 169k | 157k (+76%) | 157k / 7k | 146k | 77k | -122k |
| 2022 | 2,693k | 2,412k | 150k | -1k | 430k | 419k (+203%) | 419k / 7k | 102k | 34k | -58k |
| 2023 | 2,693k | 2,806k | 103k | -1k | -12k | -23k (-11%) | -23k / 7k | 176k | 67k | -144k |
| 2024 | 2,693k | 2,340k | 185k | -1k | 537k | 525k (+255%) | 525k / 7k | 87k | 16k | -20k |
| 2025 | 2,693k | 2,661k | 187k | -1k | 218k | 207k (+100%) | 207k / 7k | 209k | 102k | -178k |

### Heat, modelled, cover priced before the ladder lists (climatology-priced sensitivity)

| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |
|---|---|---|---|---|---|---|---|---|---|---|
| 2000 | 2,693k | 3,740k | 28k | 0k | -1,019k | -1,030k (-499%) | -206k / -816k WIPED | 1,093k | 1,030k | -483k |
| 2001 | 2,693k | 2,930k | 36k | -0k | -201k | -212k (-103%) | -73k / -132k WIPED | 438k | 345k | -380k |
| 2002 | 2,693k | 2,225k | -18k | -1k | 450k | 438k (+212%) | 534k / -89k WIPED | 302k | 302k | -145k |
| 2003 | 2,693k | 3,811k | 91k | 1k | -1,027k | -1,038k (-503%) | -206k / -825k WIPED | 1,060k | 1,038k | -568k |
| 2004 | 2,693k | 3,247k | 19k | -0k | -535k | -546k (-265%) | -116k / -422k WIPED | 794k | 636k | -403k |
| 2005 | 2,693k | 2,079k | 71k | -2k | 684k | 672k (+326%) | 783k / -103k WIPED | 317k | 317k | -237k |
| 2006 | 2,693k | 3,164k | 143k | 0k | -328k | -339k (-164%) | -206k / -126k WIPED | 480k | 339k | -347k |
| 2007 | 2,693k | 2,614k | 130k | -1k | 208k | 197k (+95%) | 197k / 7k | 342k | 123k | -315k |
| 2008 | 2,693k | 2,762k | 52k | -1k | -17k | -29k (-14%) | -29k / 7k | 322k | 190k | -145k |
| 2009 | 2,693k | 4,013k | 86k | 0k | -1,234k | -1,245k (-603%) | -206k / -1,031k WIPED | 1,245k | 1,245k | -556k |
| 2010 | 2,693k | 1,580k | 3k | -2k | 1,113k | 1,102k (+534%) | 1,102k / 7k | 171k | 0k | 8k |
| 2011 | 2,693k | 2,091k | -90k | -2k | 510k | 499k (+242%) | 499k / 7k | 226k | 135k | -161k |
| 2012 | 2,693k | 2,384k | 67k | -1k | 374k | 363k (+176%) | 373k / -2k WIPED | 296k | 216k | -164k |
| 2013 | 2,693k | 3,264k | 47k | 1k | -523k | -534k (-259%) | -206k / -321k WIPED | 578k | 534k | -472k |
| 2014 | 2,693k | 3,246k | 97k | 0k | -456k | -467k (-226%) | -155k / -305k WIPED | 557k | 518k | -358k |
| 2015 | 2,693k | 1,741k | -26k | -2k | 925k | 914k (+443%) | 914k / 7k | 293k | 24k | -209k |
| 2016 | 2,693k | 2,000k | 165k | -1k | 857k | 845k (+410%) | 906k / -54k WIPED | 267k | 267k | -99k |
| 2017 | 2,693k | 3,227k | 159k | -1k | -375k | -387k (-187%) | 61k / -440k WIPED | 678k | 654k | -384k |
| 2018 | 2,693k | 2,647k | 177k | -0k | 222k | 211k (+102%) | 211k / 7k | 219k | 64k | -128k |
| 2019 | 2,693k | 2,432k | 318k | -1k | 577k | 566k (+274%) | 580k / -7k WIPED | 320k | 221k | -211k |
| 2020 | 2,693k | 2,471k | 228k | -1k | 449k | 437k (+212%) | 517k / -73k WIPED | 292k | 286k | -228k |
| 2021 | 2,693k | 2,667k | 159k | -1k | 184k | 173k (+84%) | 173k / 7k | 255k | 196k | -205k |
| 2022 | 2,693k | 2,157k | 150k | -1k | 684k | 673k (+326%) | 673k / 7k | 204k | 138k | -104k |
| 2023 | 2,693k | 2,895k | 103k | -1k | -100k | -112k (-54%) | -112k / 7k | 317k | 130k | -259k |
| 2024 | 2,693k | 2,100k | 185k | -2k | 776k | 765k (+371%) | 765k / 7k | 173k | 62k | -95k |
| 2025 | 2,693k | 2,502k | 187k | -1k | 377k | 365k (+177%) | 394k / -22k WIPED | 302k | 235k | -302k |

### Rain, observed May-Sep 2025 (NYC only) and 2026 (NYC all summer; other cities from 07-15 or 08-27)

| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |
|---|---|---|---|---|---|---|---|---|---|---|
| 2025 | 4,872k | 4,580k | 12k | -1k | 303k | 281k (+34%) | 281k / 14k | 337k | 96k | -328k |
| 2026 | 12,779k | 12,428k | 2k | -4k | 350k | 301k (+36%) | 301k / 31k | 374k | 344k | -373k |

### Rain, modelled May-Sep 1999-2025 (station leg from GHCN-D; residual = 2024-25 mean, constant)

| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |
|---|---|---|---|---|---|---|---|---|---|---|
| 1999 | 14,602k | 12,416k | 8k | -8k | 2,186k | 2,149k (+257%) | 2,149k / 23k | 339k | 86k | -19k |
| 2000 | 15,475k | 16,833k | 8k | 2k | -1,349k | -1,387k (-166%) | -669k / -693k WIPED | 1,715k | 1,553k | -1,033k |
| 2001 | 14,816k | 13,287k | 8k | -7k | 1,530k | 1,494k (+179%) | 1,494k / 23k | 737k | 0k | -195k |
| 2002 | 14,702k | 12,439k | 8k | -8k | 2,262k | 2,225k (+266%) | 2,225k / 24k | 416k | 27k | -22k |
| 2003 | 15,560k | 16,853k | 8k | 1k | -1,284k | -1,321k (-158%) | -657k / -640k WIPED | 1,539k | 1,499k | -1,028k |
| 2004 | 15,126k | 14,951k | 8k | -6k | 176k | 139k (+17%) | 139k / 24k | 722k | 690k | -574k |
| 2005 | 14,886k | 13,562k | 8k | -8k | 1,324k | 1,288k (+154%) | 1,288k / 23k | 576k | 269k | -408k |
| 2006 | 15,180k | 15,427k | 8k | -2k | -241k | -278k (-33%) | -278k / 24k | 863k | 278k | -779k |
| 2007 | 14,795k | 13,175k | 8k | -7k | 1,621k | 1,585k (+190%) | 1,585k / 23k | 632k | 81k | -451k |
| 2008 | 15,078k | 14,890k | 8k | -4k | 191k | 154k (+18%) | 154k / 23k | 811k | 570k | -614k |
| 2009 | 15,431k | 16,561k | 8k | -0k | -1,122k | -1,159k (-139%) | -553k / -582k WIPED | 1,620k | 1,440k | -1,260k |
| 2010 | 14,952k | 13,903k | 8k | -5k | 1,051k | 1,015k (+122%) | 1,015k / 23k | 431k | 214k | -74k |
| 2011 | 15,095k | 14,812k | 8k | -2k | 288k | 251k (+30%) | 251k / 24k | 989k | 0k | -675k |
| 2012 | 15,438k | 15,973k | 8k | -3k | -530k | -567k (-68%) | -315k / -229k WIPED | 1,087k | 1,087k | -790k |
| 2013 | 15,228k | 15,557k | 8k | -2k | -324k | -360k (-43%) | -360k / 23k | 1,082k | 722k | -614k |
| 2014 | 15,063k | 14,650k | 8k | -3k | 417k | 382k (+46%) | 382k / 23k | 638k | 445k | -374k |
| 2015 | 14,656k | 13,013k | 8k | -6k | 1,645k | 1,610k (+193%) | 1,610k / 22k | 564k | 0k | -339k |
| 2016 | 15,129k | 15,038k | 8k | -3k | 95k | 59k (+7%) | 59k / 23k | 627k | 329k | -491k |
| 2017 | 15,078k | 14,874k | 8k | -4k | 208k | 171k (+20%) | 171k / 24k | 819k | 489k | -639k |
| 2018 | 15,874k | 18,066k | 8k | 2k | -2,182k | -2,220k (-266%) | -779k / -1,416k WIPED | 2,400k | 2,276k | -1,144k |
| 2019 | 15,454k | 16,326k | 8k | -2k | -867k | -904k (-108%) | -447k / -433k WIPED | 1,335k | 1,291k | -955k |
| 2020 | 15,289k | 15,616k | 8k | -3k | -323k | -360k (-43%) | -360k / 24k | 788k | 588k | -587k |
| 2021 | 15,446k | 16,686k | 8k | -2k | -1,236k | -1,273k (-152%) | -620k / -629k WIPED | 1,981k | 1,488k | -1,129k |
| 2022 | 15,140k | 14,776k | 8k | -5k | 366k | 330k (+40%) | 330k / 23k | 663k | 663k | -537k |
| 2023 | 15,207k | 15,176k | 8k | -6k | 33k | -5k (-1%) | -5k / 24k | 1,289k | 206k | -539k |
| 2024 | 15,229k | 15,593k | 8k | -5k | -361k | -398k (-48%) | -398k / 24k | 1,155k | 830k | -841k |
| 2025 | 15,129k | 15,068k | 8k | -7k | 61k | 25k (+3%) | 277k / -228k WIPED | 1,194k | 1,086k | -593k |

### Combined heat + rain, modelled May-Sep 2000-2025

| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |
|---|---|---|---|---|---|---|---|---|---|---|
| 2000 | 18,168k | 20,146k | 36k | 1k | -1,941k | -1,990k (-191%) | - | 2,386k | 2,152k | -1,404k |
| 2001 | 17,509k | 15,994k | 44k | -7k | 1,552k | 1,504k (+144%) | - | 912k | 129k | -401k |
| 2002 | 17,395k | 14,822k | -10k | -9k | 2,554k | 2,505k (+241%) | - | 460k | 24k | 19k |
| 2003 | 18,253k | 20,227k | 98k | 1k | -1,875k | -1,923k (-185%) | - | 2,046k | 2,046k | -1,245k |
| 2004 | 17,819k | 17,886k | 27k | -7k | -47k | -95k (-9%) | - | 821k | 708k | -736k |
| 2005 | 17,579k | 15,928k | 79k | -9k | 1,721k | 1,674k (+161%) | - | 656k | 455k | -427k |
| 2006 | 17,873k | 18,412k | 151k | -3k | -391k | -439k (-42%) | - | 1,056k | 439k | -877k |
| 2007 | 17,488k | 15,742k | 138k | -8k | 1,876k | 1,829k (+176%) | - | 683k | 98k | -436k |
| 2008 | 17,771k | 17,593k | 60k | -5k | 233k | 185k (+18%) | - | 750k | 536k | -564k |
| 2009 | 18,125k | 20,013k | 93k | -0k | -1,795k | -1,843k (-177%) | - | 2,150k | 1,939k | -1,501k |
| 2010 | 17,645k | 16,043k | 10k | -6k | 1,606k | 1,558k (+150%) | - | 468k | 178k | -46k |
| 2011 | 17,789k | 17,250k | -82k | -3k | 453k | 404k (+39%) | - | 1,082k | 0k | -661k |
| 2012 | 18,131k | 18,343k | 74k | -4k | -141k | -189k (-18%) | - | 1,058k | 1,058k | -758k |
| 2013 | 17,921k | 18,396k | 54k | -2k | -422k | -470k (-45%) | - | 1,209k | 844k | -585k |
| 2014 | 17,756k | 17,614k | 104k | -3k | 243k | 196k (+19%) | - | 678k | 488k | -440k |
| 2015 | 17,350k | 15,205k | -18k | -7k | 2,119k | 2,073k (+199%) | - | 638k | 0k | -381k |
| 2016 | 17,822k | 17,310k | 172k | -4k | 681k | 633k (+61%) | - | 548k | 413k | -381k |
| 2017 | 17,771k | 17,990k | 167k | -4k | -56k | -105k (-10%) | - | 1,190k | 908k | -725k |
| 2018 | 18,568k | 20,771k | 184k | 1k | -2,018k | -2,067k (-199%) | - | 2,298k | 2,131k | -1,123k |
| 2019 | 18,147k | 19,067k | 326k | -3k | -597k | -645k (-62%) | - | 1,411k | 1,381k | -965k |
| 2020 | 17,982k | 18,186k | 235k | -4k | 27k | -22k (-2%) | - | 679k | 659k | -679k |
| 2021 | 18,139k | 19,370k | 167k | -3k | -1,067k | -1,116k (-107%) | - | 1,874k | 1,307k | -1,173k |
| 2022 | 17,834k | 17,188k | 157k | -6k | 797k | 749k (+72%) | - | 615k | 587k | -529k |
| 2023 | 17,900k | 17,982k | 110k | -7k | 21k | -28k (-3%) | - | 1,346k | 217k | -598k |
| 2024 | 17,922k | 17,934k | 193k | -6k | 176k | 127k (+12%) | - | 994k | 417k | -783k |
| 2025 | 17,822k | 17,730k | 194k | -8k | 279k | 232k (+22%) | - | 1,061k | 938k | -643k |

Combined observed (May-Sep): 2025: net 643k, junior 609k; 2026: net 228k, junior 166k

## Distributions (pool P&L after treasury and senior coupon)

### Season and 30-day P&L percentiles

| book | source | p1 | p5 | p25 | p50 | p75 | p95 | p99 |
|---|---|---|---|---|---|---|---|---|
| heat | season hist | -665k | -603k | -148k | 155k | 368k | 539k | 566k |
| heat | season boot7 | -449k | -298k | -71k | 89k | 245k | 467k | 628k |
| heat | season boot30 | -514k | -339k | -80k | 96k | 256k | 489k | 640k |
| heat | d30 hist | -285k | -194k | -51k | 27k | 104k | 199k | 253k |
| heat | d30 boot7 | -220k | -154k | -53k | 19k | 93k | 196k | 267k |
| heat_clim | season hist | -1,193k | -1,036k | -375k | 204k | 549k | 896k | 1,055k |
| heat_clim | season boot7 | -734k | -506k | -154k | 88k | 329k | 669k | 893k |
| heat_clim | season boot30 | -960k | -649k | -217k | 102k | 392k | 788k | 1,069k |
| heat_clim | d30 hist | -459k | -343k | -82k | 51k | 194k | 378k | 477k |
| heat_clim | d30 boot7 | -330k | -227k | -68k | 45k | 158k | 315k | 417k |
| rain_MaySep | season hist | -2,003k | -1,367k | -482k | 59k | 699k | 1,988k | 2,205k |
| rain_MaySep | season boot7 | -1,764k | -1,230k | -449k | 103k | 641k | 1,415k | 1,947k |
| rain_MaySep | season boot30 | -1,918k | -1,282k | -452k | 101k | 662k | 1,453k | 1,965k |
| rain_MaySep | d30 hist | -969k | -603k | -228k | 25k | 297k | 661k | 923k |
| rain_MaySep | d30 boot7 | -834k | -577k | -212k | 35k | 277k | 613k | 841k |
| rain_year | season hist | -3,935k | -3,036k | -841k | 513k | 1,226k | 3,115k | 3,323k |
| rain_year | season boot7 | -2,643k | -1,848k | -619k | 229k | 1,102k | 2,314k | 3,186k |
| rain_year | season boot30 | -2,898k | -1,990k | -652k | 252k | 1,184k | 2,466k | 3,389k |
| rain_year | d30 hist | -925k | -614k | -228k | 24k | 276k | 659k | 929k |
| rain_year | d30 boot7 | -843k | -586k | -226k | 22k | 270k | 627k | 884k |
| combined | season hist | -2,048k | -1,973k | -462k | 53k | 720k | 2,012k | 2,397k |
| combined | season boot7 | -1,998k | -1,358k | -491k | 109k | 712k | 1,574k | 2,156k |
| combined | season boot30 | -2,124k | -1,450k | -522k | 105k | 745k | 1,628k | 2,248k |
| combined | d30 hist | -1,181k | -666k | -261k | 39k | 342k | 731k | 941k |
| combined | d30 boot7 | -930k | -639k | -233k | 42k | 308k | 679k | 927k |
| heat_full_hedge_whatif | season hist | -555k | -477k | -378k | -222k | -157k | -81k | -78k |
| heat_full_hedge_whatif | season boot7 | -451k | -398k | -315k | -256k | -201k | -118k | -60k |
| heat_full_hedge_whatif | season boot30 | -491k | -423k | -323k | -254k | -190k | -104k | -51k |
| heat_full_hedge_whatif | d30 hist | -168k | -125k | -79k | -47k | -18k | 22k | 41k |
| heat_full_hedge_whatif | d30 boot7 | -138k | -113k | -76k | -50k | -23k | 15k | 42k |

## Capital need (survive the season)

| book | worst historical season | 1-in-20 hist / boot7 / boot30 -> primary | 1-in-50 hist / boot7 / boot30 -> primary |
|---|---|---|---|
| heat | 685k | 613k / 375k / 420k -> **613k** | 651k / 449k / 513k -> **651k** |
| heat_clim | 1,245k | 1,036k / 602k / 751k -> **1,036k** | 1,142k / 721k / 894k -> **1,142k** |
| rain_MaySep | 2,276k | 1,536k / 1,474k / 1,587k -> **1,587k** | 1,900k / 1,748k / 1,958k -> **1,958k** |
| rain_year | 4,367k | 3,301k / 2,280k / 2,403k -> **3,301k** | 3,955k / 2,705k / 2,921k -> **3,955k** |
| combined | 2,152k | 2,110k / 1,643k / 1,779k -> **2,110k** | 2,141k / 1,985k / 2,134k -> **2,141k** |
| heat_full_hedge_whatif | 578k | 477k / 403k / 427k -> **477k** | 534k / 436k / 469k -> **534k** |

Worst observed Kalshi-era season need: heat 138k, rain 344k.

## Large-loss seasons and 30-day periods (threshold: loss >= 0.5 x J0 of the book)

| book | kind | period | loss | tag | share (a) | top three losing components |
|---|---|---|---|---|---|---|
| heat | observed | 2026 season | 122k | b-depth | 0.27 | NYC/station -185k (b-depth); MDW/station -30k (b-depth); EWR/station -29k (a-no-hedge(EWR/TTN rule)) |
| heat | observed | 2026 30d from 2026-08-29 | 108k | b-depth | 0.50 | NYC/station -51k (b-depth); EWR/station -30k (a-no-hedge(EWR/TTN rule)); TTN/station -16k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2000 season | 592k | b-depth | 0.45 | NYC/station -423k (b-depth); EWR/station -129k (a-no-hedge(EWR/TTN rule)); TTN/station -123k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2000 30d from 07-22 | 402k | b-depth | 0.42 | NYC/station -228k (b-depth); EWR/station -88k (a-no-hedge(EWR/TTN rule)); TTN/station -64k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2001 30d from 05-05 | 205k | b-depth | 0.29 | NYC/station -107k (b-depth); MDW/station -51k (b-depth); TTN/station -33k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2002 30d from 05-17 | 147k | b-depth | 0.30 | NYC/station -81k (b-depth); EWR/station -35k (a-no-hedge(EWR/TTN rule)); MDW/station -22k (b-depth) |
| heat | modelled | 2003 season | 591k | b-depth | 0.34 | NYC/station -402k (b-depth); TTN/station -117k (a-no-hedge(EWR/TTN rule)); EWR/station -111k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2003 30d from 05-22 | 285k | b-depth | 0.35 | NYC/station -142k (b-depth); EWR/station -58k (a-no-hedge(EWR/TTN rule)); MDW/station -56k (b-depth) |
| heat | modelled | 2004 season | 223k | b-depth | 0.36 | NYC/station -192k (b-depth); EWR/station -77k (a-no-hedge(EWR/TTN rule)); MDW/station -28k (b-depth) |
| heat | modelled | 2004 30d from 07-23 | 261k | b-depth | 0.29 | NYC/station -127k (b-depth); MDW/station -71k (b-depth); EWR/station -45k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2005 30d from 05-05 | 211k | b-depth | 0.35 | NYC/station -106k (b-depth); MDW/station -45k (b-depth); EWR/station -45k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2006 season | 150k | b-depth | 0.14 | NYC/station -186k (b-depth); MDW/station -148k (b-depth); EWR/residual -31k (a-basis) |
| heat | modelled | 2006 30d from 08-24 | 251k | b-depth | 0.29 | NYC/station -150k (b-depth); MDW/station -53k (b-depth); EWR/station -48k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2009 season | 673k | b-depth | 0.28 | NYC/station -457k (b-depth); MDW/station -231k (b-depth); EWR/station -115k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2009 30d from 06-27 | 290k | b-depth | 0.31 | NYC/station -166k (b-depth); MDW/station -92k (b-depth); EWR/station -54k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2011 30d from 08-22 | 151k | b-depth | 0.35 | NYC/station -81k (b-depth); MDW/station -37k (b-depth); EWR/station -20k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2013 30d from 07-21 | 312k | b-depth | 0.41 | NYC/station -131k (b-depth); EWR/station -82k (a-no-hedge(EWR/TTN rule)); MDW/station -56k (b-depth) |
| heat | modelled | 2014 season | 174k | b-depth | 0.48 | EWR/station -112k (a-no-hedge(EWR/TTN rule)); NYC/station -68k (b-depth); MDW/station -59k (b-depth) |
| heat | modelled | 2014 30d from 07-09 | 208k | b-depth | 0.37 | NYC/station -100k (b-depth); EWR/station -61k (a-no-hedge(EWR/TTN rule)); MDW/station -51k (b-depth) |
| heat | modelled | 2015 30d from 06-24 | 145k | b-depth | 0.49 | EWR/station -48k (a-no-hedge(EWR/TTN rule)); NYC/station -47k (b-depth); MDW/station -39k (b-depth) |
| heat | modelled | 2017 season | 264k | b-depth | 0.47 | NYC/station -153k (b-depth); EWR/station -114k (a-no-hedge(EWR/TTN rule)); MDW/station -99k (b-depth) |
| heat | modelled | 2017 30d from 08-11 | 261k | b-depth | 0.32 | NYC/station -139k (b-depth); MDW/station -69k (b-depth); EWR/station -54k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2018 30d from 06-06 | 106k | b-depth | 0.39 | NYC/station -89k (b-depth); EWR/station -49k (a-no-hedge(EWR/TTN rule)); TTN/station -28k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2019 30d from 05-23 | 160k | b-depth | 0.34 | NYC/station -81k (b-depth); MDW/station -58k (b-depth); EWR/station -41k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2020 30d from 05-04 | 164k | b-depth | 0.46 | NYC/station -91k (b-depth); EWR/station -51k (a-no-hedge(EWR/TTN rule)); TTN/station -40k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2021 30d from 07-08 | 122k | b-depth | 0.33 | NYC/station -91k (b-depth); EWR/station -32k (a-no-hedge(EWR/TTN rule)); TTN/station -23k (a-no-hedge(EWR/TTN rule)) |
| heat | modelled | 2023 30d from 07-30 | 144k | b-depth | 0.42 | NYC/station -82k (b-depth); TTN/station -31k (a-no-hedge(EWR/TTN rule)); MDW/station -27k (b-depth) |
| heat | modelled | 2025 30d from 08-19 | 178k | b-depth | 0.38 | NYC/station -90k (b-depth); EWR/station -38k (a-no-hedge(EWR/TTN rule)); MDW/station -37k (b-depth) |
| heat clim-priced | modelled | 2000 season | 1,019k | b-depth | 0.43 | NYC/station -423k (b-depth); NYC/station_listing_extra -254k (b-late); EWR/station -230k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2000 30d from 06-06 | 483k | b-depth | 0.40 | NYC/station -218k (b-depth); EWR/station -105k (a-no-hedge(EWR/TTN rule)); TTN/station -88k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2001 season | 201k | b-late | 0.42 | NYC/station_listing_extra -96k (b-late); EWR/station -52k (a-no-hedge(EWR/TTN rule)); TTN/station -49k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2001 30d from 05-12 | 380k | b-depth | 0.33 | NYC/station_listing_extra -105k (b-late); NYC/station -97k (b-depth); MDW/station -68k (b-depth) |
| heat clim-priced | modelled | 2002 30d from 05-19 | 145k | b-depth | 0.20 | NYC/station -74k (b-depth); MDW/station_listing_extra -22k (b-late); EWR/station -21k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2003 season | 1,027k | b-depth | 0.30 | NYC/station -402k (b-depth); NYC/station_listing_extra -216k (b-late); EWR/station -189k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2003 30d from 05-23 | 568k | b-late | 0.32 | NYC/station -145k (b-depth); NYC/station_listing_extra -122k (b-late); EWR/station -113k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2004 season | 535k | b-late | 0.23 | NYC/station -192k (b-depth); NYC/station_listing_extra -141k (b-late); MDW/station_listing_extra -138k (b-late) |
| heat clim-priced | modelled | 2004 30d from 07-23 | 403k | b-depth | 0.28 | NYC/station -127k (b-depth); MDW/station -71k (b-depth); EWR/station -68k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2005 30d from 05-01 | 237k | b-depth | 0.33 | NYC/station -87k (b-depth); EWR/station -52k (a-no-hedge(EWR/TTN rule)); NYC/station_listing_extra -47k (b-late) |
| heat clim-priced | modelled | 2006 season | 328k | b-depth | 0.15 | NYC/station -186k (b-depth); MDW/station -148k (b-depth); NYC/station_listing_extra -68k (b-late) |
| heat clim-priced | modelled | 2006 30d from 08-25 | 347k | b-depth | 0.29 | NYC/station -129k (b-depth); EWR/station -65k (a-no-hedge(EWR/TTN rule)); NYC/station_listing_extra -53k (b-late) |
| heat clim-priced | modelled | 2007 30d from 06-29 | 315k | b-late | 0.29 | NYC/station_listing_extra -123k (b-late); EWR/station -71k (a-no-hedge(EWR/TTN rule)); MDW/station -60k (b-depth) |
| heat clim-priced | modelled | 2008 30d from 07-02 | 145k | b-late | 0.34 | NYC/station_listing_extra -62k (b-late); EWR/station -46k (a-no-hedge(EWR/TTN rule)); MDW/station -36k (b-depth) |
| heat clim-priced | modelled | 2009 season | 1,234k | b-depth | 0.29 | NYC/station -457k (b-depth); NYC/station_listing_extra -300k (b-late); MDW/station -231k (b-depth) |
| heat clim-priced | modelled | 2009 30d from 06-01 | 556k | b-depth | 0.30 | NYC/station -171k (b-depth); NYC/station_listing_extra -124k (b-late); EWR/station -102k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2011 30d from 08-23 | 161k | b-depth | 0.34 | NYC/station -57k (b-depth); MDW/station -44k (b-depth); MDW/station_listing_extra -26k (b-late) |
| heat clim-priced | modelled | 2012 30d from 05-21 | 164k | b-late | 0.35 | NYC/station_listing_extra -104k (b-late); EWR/station -48k (a-no-hedge(EWR/TTN rule)); NYC/station -27k (b-depth) |
| heat clim-priced | modelled | 2013 season | 523k | b-late | 0.37 | NYC/station_listing_extra -247k (b-late); EWR/station -131k (a-no-hedge(EWR/TTN rule)); TTN/station -101k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2013 30d from 07-24 | 472k | b-depth | 0.37 | NYC/station -124k (b-depth); EWR/station -103k (a-no-hedge(EWR/TTN rule)); NYC/station_listing_extra -96k (b-late) |
| heat clim-priced | modelled | 2014 season | 456k | b-depth | 0.47 | EWR/station -189k (a-no-hedge(EWR/TTN rule)); NYC/station_listing_extra -147k (b-late); TTN/station -81k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2014 30d from 07-10 | 358k | b-depth | 0.35 | NYC/station -101k (b-depth); EWR/station -83k (a-no-hedge(EWR/TTN rule)); NYC/station_listing_extra -62k (b-late) |
| heat clim-priced | modelled | 2015 30d from 06-26 | 209k | b-late | 0.49 | EWR/station -60k (a-no-hedge(EWR/TTN rule)); MDW/station_listing_extra -38k (b-late); TTN/station -33k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2017 season | 375k | b-depth | 0.44 | EWR/station -160k (a-no-hedge(EWR/TTN rule)); NYC/station -153k (b-depth); TTN/station -105k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2017 30d from 07-05 | 384k | b-depth | 0.34 | NYC/station -141k (b-depth); EWR/station -94k (a-no-hedge(EWR/TTN rule)); NYC/station_listing_extra -70k (b-late) |
| heat clim-priced | modelled | 2018 30d from 05-15 | 128k | b-late | 0.30 | EWR/station -32k (a-no-hedge(EWR/TTN rule)); NYC/station -26k (b-depth); NYC/station_listing_extra -21k (b-late) |
| heat clim-priced | modelled | 2019 30d from 05-24 | 211k | b-depth | 0.35 | NYC/station -75k (b-depth); EWR/station -59k (a-no-hedge(EWR/TTN rule)); MDW/station -48k (b-depth) |
| heat clim-priced | modelled | 2020 30d from 05-04 | 228k | b-depth | 0.37 | NYC/station -91k (b-depth); EWR/station -54k (a-no-hedge(EWR/TTN rule)); TTN/station -41k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2021 30d from 07-08 | 205k | b-depth | 0.25 | NYC/station -91k (b-depth); NYC/station_listing_extra -43k (b-late); TTN/station -39k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2022 30d from 05-30 | 104k | b-late | 0.36 | NYC/station_listing_extra -82k (b-late); TTN/station -50k (a-no-hedge(EWR/TTN rule)); NYC/station -17k (b-depth) |
| heat clim-priced | modelled | 2023 30d from 06-03 | 259k | b-depth | 0.38 | NYC/station_listing_extra -100k (b-late); NYC/station -88k (b-depth); EWR/station -65k (a-no-hedge(EWR/TTN rule)) |
| heat clim-priced | modelled | 2025 30d from 05-19 | 302k | b-depth | 0.32 | NYC/station -110k (b-depth); NYC/station_listing_extra -67k (b-late); TTN/station -63k (a-no-hedge(EWR/TTN rule)) |
| rain | modelled | 2000 season | 1,349k | b-rain-depth | 0.00 | NYC/station -610k (b-rain-depth); EWR/station -338k (b-rain-depth); TTN/station -264k (b-rain-depth) |
| rain | modelled | 2000 30d from 07-19 | 1,033k | b-rain-depth | 0.00 | NYC/station -683k (b-rain-depth); EWR/station -237k (b-rain-depth); TTN/station -126k (b-rain-depth) |
| rain | modelled | 2003 season | 1,284k | b-rain-depth | 0.00 | NYC/station -685k (b-rain-depth); TTN/station -287k (b-rain-depth); EWR/station -217k (b-rain-depth) |
| rain | modelled | 2003 30d from 07-14 | 1,028k | b-rain-depth | 0.00 | NYC/station -641k (b-rain-depth); EWR/station -222k (b-rain-depth); TTN/station -132k (b-rain-depth) |
| rain | modelled | 2004 30d from 05-07 | 574k | b-rain-depth | 0.00 | NYC/station -464k (b-rain-depth); MDW/station -126k (b-rain-depth); EWR/station -118k (b-rain-depth) |
| rain | modelled | 2006 30d from 06-24 | 779k | b-rain-depth | 0.00 | NYC/station -445k (b-rain-depth); MIA/station -139k (b-rain-depth); EWR/station -115k (b-rain-depth) |
| rain | modelled | 2007 30d from 07-25 | 451k | b-rain-depth | 0.00 | MDW/station -185k (b-rain-depth); EWR/station -135k (b-rain-depth); TTN/station -62k (b-rain-depth) |
| rain | modelled | 2008 30d from 05-31 | 614k | b-rain-depth | 0.00 | NYC/station -361k (b-rain-depth); EWR/station -95k (b-rain-depth); MDW/station -89k (b-rain-depth) |
| rain | modelled | 2009 season | 1,122k | b-rain-depth | 0.00 | NYC/station -730k (b-rain-depth); TTN/station -196k (b-rain-depth); EWR/station -171k (b-rain-depth) |
| rain | modelled | 2009 30d from 05-26 | 1,260k | b-rain-depth | 0.00 | NYC/station -784k (b-rain-depth); EWR/station -148k (b-rain-depth); MDW/station -146k (b-rain-depth) |
| rain | modelled | 2011 30d from 07-23 | 675k | b-rain-depth | 0.00 | NYC/station -362k (b-rain-depth); EWR/station -127k (b-rain-depth); MIA/station -77k (b-rain-depth) |
| rain | modelled | 2012 season | 530k | b-rain-depth | 0.00 | NYC/station -661k (b-rain-depth); TTN/station -180k (b-rain-depth); EWR/station -117k (b-rain-depth) |
| rain | modelled | 2012 30d from 05-07 | 790k | b-rain-depth | 0.00 | NYC/station -625k (b-rain-depth); TTN/station -120k (b-rain-depth); EWR/station -118k (b-rain-depth) |
| rain | modelled | 2013 30d from 06-24 | 614k | b-rain-depth | 0.00 | NYC/station -296k (b-rain-depth); MIA/station -156k (b-rain-depth); MDW/station -76k (b-rain-depth) |
| rain | modelled | 2016 30d from 07-28 | 491k | b-rain-depth | 0.00 | NYC/station -371k (b-rain-depth); MDW/station -93k (b-rain-depth); TTN/station -27k (b-rain-depth) |
| rain | modelled | 2017 30d from 05-22 | 639k | b-rain-depth | 0.00 | NYC/station -452k (b-rain-depth); MIA/station -101k (b-rain-depth); EWR/station -51k (b-rain-depth) |
| rain | modelled | 2018 season | 2,182k | b-rain-depth | 0.00 | NYC/station -1,490k (b-rain-depth); EWR/station -332k (b-rain-depth); MIA/station -243k (b-rain-depth) |
| rain | modelled | 2018 30d from 07-21 | 1,144k | b-rain-depth | 0.00 | NYC/station -744k (b-rain-depth); EWR/station -201k (b-rain-depth); MIA/station -128k (b-rain-depth) |
| rain | modelled | 2019 season | 867k | b-rain-depth | 0.00 | NYC/station -700k (b-rain-depth); MDW/station -422k (b-rain-depth); EWR/station -43k (b-rain-depth) |
| rain | modelled | 2019 30d from 05-02 | 955k | b-rain-depth | 0.00 | NYC/station -637k (b-rain-depth); MDW/station -175k (b-rain-depth); EWR/station -91k (b-rain-depth) |
| rain | modelled | 2020 30d from 05-08 | 587k | b-rain-depth | 0.00 | NYC/station -288k (b-rain-depth); MIA/station -138k (b-rain-depth); MDW/station -96k (b-rain-depth) |
| rain | modelled | 2021 season | 1,236k | b-rain-depth | 0.00 | NYC/station -1,227k (b-rain-depth); EWR/station -276k (b-rain-depth); MIA/station -34k (b-rain-depth) |
| rain | modelled | 2021 30d from 06-30 | 1,129k | b-rain-depth | 0.00 | NYC/station -854k (b-rain-depth); EWR/station -216k (b-rain-depth); MIA/station -65k (b-rain-depth) |
| rain | modelled | 2022 30d from 05-13 | 537k | b-rain-depth | 0.00 | NYC/station -284k (b-rain-depth); MDW/station -109k (b-rain-depth); MIA/station -94k (b-rain-depth) |
| rain | modelled | 2023 30d from 06-22 | 539k | b-rain-depth | 0.00 | NYC/station -451k (b-rain-depth); EWR/station -55k (b-rain-depth); MDW/station -37k (b-rain-depth) |
| rain | modelled | 2024 30d from 06-24 | 841k | b-rain-depth | 0.00 | NYC/station -646k (b-rain-depth); EWR/station -140k (b-rain-depth); MDW/station -76k (b-rain-depth) |
| rain | modelled | 2025 30d from 05-02 | 593k | b-rain-depth | 0.00 | NYC/station -552k (b-rain-depth); EWR/station -97k (b-rain-depth); TTN/station -92k (b-rain-depth) |
| combined | modelled | 2000 season | 1,941k | b-rain-depth | 0.15 | rain:NYC/station -610k (b-rain-depth); heat:NYC/station -423k (b-depth); rain:EWR/station -338k (b-rain-depth) |
| combined | modelled | 2000 30d from 07-19 | 1,404k | b-rain-depth | 0.12 | rain:NYC/station -683k (b-rain-depth); rain:EWR/station -237k (b-rain-depth); heat:NYC/station -218k (b-depth) |
| combined | modelled | 2003 season | 1,875k | b-rain-depth | 0.12 | rain:NYC/station -685k (b-rain-depth); heat:NYC/station -402k (b-depth); rain:TTN/station -287k (b-rain-depth) |
| combined | modelled | 2003 30d from 07-14 | 1,245k | b-rain-depth | 0.07 | rain:NYC/station -641k (b-rain-depth); rain:EWR/station -222k (b-rain-depth); heat:NYC/station -138k (b-depth) |
| combined | modelled | 2004 30d from 07-23 | 736k | b-rain-depth | 0.11 | rain:NYC/station -295k (b-rain-depth); heat:NYC/station -127k (b-depth); rain:EWR/station -84k (b-rain-depth) |
| combined | modelled | 2006 30d from 06-24 | 877k | b-rain-depth | 0.03 | rain:NYC/station -445k (b-rain-depth); rain:MIA/station -139k (b-rain-depth); rain:EWR/station -115k (b-rain-depth) |
| combined | modelled | 2008 30d from 05-31 | 564k | b-rain-depth | 0.01 | rain:NYC/station -361k (b-rain-depth); rain:EWR/station -95k (b-rain-depth); rain:MDW/station -89k (b-rain-depth) |
| combined | modelled | 2009 season | 1,795k | b-rain-depth | 0.12 | rain:NYC/station -730k (b-rain-depth); heat:NYC/station -457k (b-depth); heat:MDW/station -231k (b-depth) |
| combined | modelled | 2009 30d from 05-26 | 1,501k | b-rain-depth | 0.07 | rain:NYC/station -784k (b-rain-depth); heat:NYC/station -173k (b-depth); rain:EWR/station -148k (b-rain-depth) |
| combined | modelled | 2011 30d from 07-23 | 661k | b-rain-depth | 0.09 | rain:NYC/station -362k (b-rain-depth); rain:EWR/station -127k (b-rain-depth); rain:MIA/station -77k (b-rain-depth) |
| combined | modelled | 2012 30d from 05-07 | 758k | b-rain-depth | 0.01 | rain:NYC/station -625k (b-rain-depth); rain:TTN/station -120k (b-rain-depth); rain:EWR/station -118k (b-rain-depth) |
| combined | modelled | 2013 30d from 06-04 | 585k | b-rain-depth | 0.04 | rain:NYC/station -269k (b-rain-depth); rain:MDW/station -138k (b-rain-depth); rain:EWR/station -96k (b-rain-depth) |
| combined | modelled | 2017 30d from 05-22 | 725k | b-rain-depth | 0.09 | rain:NYC/station -452k (b-rain-depth); rain:MIA/station -101k (b-rain-depth); heat:NYC/station -80k (b-depth) |
| combined | modelled | 2018 season | 2,018k | b-rain-depth | 0.02 | rain:NYC/station -1,490k (b-rain-depth); rain:EWR/station -332k (b-rain-depth); rain:MIA/station -243k (b-rain-depth) |
| combined | modelled | 2018 30d from 07-21 | 1,123k | b-rain-depth | 0.01 | rain:NYC/station -744k (b-rain-depth); rain:EWR/station -201k (b-rain-depth); rain:MIA/station -128k (b-rain-depth) |
| combined | modelled | 2019 season | 597k | b-rain-depth | 0.04 | rain:NYC/station -700k (b-rain-depth); rain:MDW/station -422k (b-rain-depth); heat:MDW/station -70k (b-depth) |
| combined | modelled | 2019 30d from 05-02 | 965k | b-rain-depth | 0.01 | rain:NYC/station -637k (b-rain-depth); rain:MDW/station -175k (b-rain-depth); rain:EWR/station -91k (b-rain-depth) |
| combined | modelled | 2020 30d from 05-08 | 679k | b-rain-depth | 0.08 | rain:NYC/station -288k (b-rain-depth); rain:MIA/station -138k (b-rain-depth); rain:MDW/station -96k (b-rain-depth) |
| combined | modelled | 2021 season | 1,067k | b-rain-depth | 0.04 | rain:NYC/station -1,227k (b-rain-depth); rain:EWR/station -276k (b-rain-depth); heat:TTN/station -40k (a-no-hedge(EWR/TTN rule)) |
| combined | modelled | 2021 30d from 06-30 | 1,173k | b-rain-depth | 0.03 | rain:NYC/station -854k (b-rain-depth); rain:EWR/station -216k (b-rain-depth); rain:MIA/station -65k (b-rain-depth) |
| combined | modelled | 2022 30d from 05-14 | 529k | b-rain-depth | 0.04 | rain:NYC/station -257k (b-rain-depth); rain:MIA/station -121k (b-rain-depth); rain:MDW/station -104k (b-rain-depth) |
| combined | modelled | 2023 30d from 07-27 | 598k | b-rain-depth | 0.08 | rain:NYC/station -426k (b-rain-depth); rain:MIA/station -93k (b-rain-depth); rain:TTN/station -90k (b-rain-depth) |
| combined | modelled | 2024 30d from 06-24 | 783k | b-rain-depth | 0.01 | rain:NYC/station -646k (b-rain-depth); rain:EWR/station -140k (b-rain-depth); rain:MDW/station -76k (b-rain-depth) |
| combined | modelled | 2025 30d from 05-02 | 643k | b-rain-depth | 0.03 | rain:NYC/station -552k (b-rain-depth); rain:EWR/station -97k (b-rain-depth); rain:TTN/station -92k (b-rain-depth) |

