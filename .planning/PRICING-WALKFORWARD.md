# Would Ceraunic's simulated weather prices have held up?

Report only. Nothing live, no real money, no accounts or keys, no paid data. No market maker exists: "maker" here means the demo's made-up makers. Every number is a simulation on free weather data.

## The answer

**Correction, station data.** My station pull read a stale cloud bucket. It stopped in early 2025 for 7 US cities, and I never checked end dates by station. I re-pulled the same stations from NCEI. Station numbers below now use that copy. The answer didn't change: 89.9% became 89.7% on 2015-2026. See "Station data correction". Most non-US stations stop in August 2025 on NCEI too, so the stations arm still says little about the last 14 months outside about 16 cities.

**Against an ordinary hedger, on a wide book, yes on average. Against anyone who picks their spots, no, and that buyer needs nothing but free data.**

- **Ordinary hedger, wide book:** the demo's formula paid out **84 cents per $1 collected** on 64 cities over 1991-2026 (84.2%, interval 83.3-85.2) and 89 cents on real stations (88.8%, 87.9-89.7, corrected NCEI copy). The maker made a margin.
- **The demo's own tables are worse, and that's the number closest to the page:** on its 16 cities, 2020-2025, it paid **100 cents per $1** (99.8%, 95.5-107.1). Can't tell if it made money. Only 6 test years, and those tables have jumps in them (below).
- **On the demo's real source over more years, it can't be shown to have made money.** Arm E (Open-Meteo, 33 of the 64 cities) paid 98 cents per $1 in 2015-2026 (98.0%, 93.7-102.9, can't tell). Over all its test years, 2010-2026, it paid 94 cents (94.4%, 90.2-99.1, maker made a margin), and most of that margin comes from before 2017.
- **Much of the extra loss on that source tracks a data-model change, not weather.** On the same contracts, arm E matches POWER through 2016 (difference -0.9 points, -3.5 to +1.3). Then it runs 7.1 points worse in 2017-2024 (3.5 to 11.0).
- **This demo's formula lost money on these contracts:**
  - monsoon in 2015-2026: 113% (105-122) on POWER
  - 1-hour bursts: 134% (117-152) on the demo's tables
  - 3-hour bursts: 126% (117-136) on the demo's tables
  - monsoon: 131% (122-137) on the demo's tables
  - arm E, 2015-2026: heat 133% (122-145), monsoon 132% (118-145), 1-hour bursts 128% (113-142), 3-hour bursts 113% (107-120). The patch does not fix any of these on this source.
- **Heat is right at the edge:** 99% (90-108) on POWER in 2015-2026, 103% (96-111) on stations, 122% (100-145) on the demo's tables. Can't tell on all three, but no margin is left.
- **A selective buyer beats the formula.** A buyer who only takes contracts a better estimate says are cheap pushed the loss ratio to **126%** (123-128), losing in 25 of 25 test years on the all-cities book. Even a buyer who just averages a wider part of the season got 113% (112-115). No forecast involved. Real forecasts can only make this worse, and I couldn't test them.
- **The page's replay overstates quality, by about 8 to 14 points of loss ratio.** Same contracts, same years: 75.8% priced with the test year in the history against 84.2% walk-forward (gap 8.4 points, 8.0-8.7). Stations: 12.3 points. Demo tables: 13.8 points.
- **Better prices are available.** Pooling 3 weeks either side instead of 1 and fixing how the spread counts history gave a cheaper price and a better loss ratio on every data set (table below). It does not stop a selective buyer and doesn't fix bursts.
- **Per-day cover is badly overpriced.** Template per-day hedges paid out only 43.5 cents per $1 on years held out (41-46). The buyer pays one window's spread on every day. The patch brings that to 78% and nearly halves the price.
- **The 50% rule mostly warns.** On the demo's template hedges it warned on 59.5% and moved the line on 10.7%. Only about half the moves went to a rarer line. Those kept 56% of the business's losses covered for 57% of the premium, and paid nothing in 40% of the bad years.

## What was frozen first

`.planning/pricing/PREREG.md`, sha256 `ef43e90223c225589fb1855da2b47c1e45da3f790a0f61397b18c0caea3a5281`, written before any price or hit rate. Addenda A1 to A6 are in the same folder, with hashes in `PREREG.sha256`, and each says what was known when it was written. I was not blind on one thing: MM-TIERS already said heat and bursts run under-priced.

**Trials: 879** (`results/TRIALS.tsv`): 18 estimators, 321 + 160 + 168 spread rows on dev, 14 held-out rows, 35 maker-buyer pairs, 5 per-day settings, 154 capital cells and 4 reruns.

**Changes from the plan:**

- **Primary data moved to NASA POWER.** Open-Meteo's free daily limit was already used up on this address when I started (it resets 2026-11-04 00:00Z). POWER is the demo's own fallback and has 45 years per point. I did not use another IP to get around the limit.
- **Some design came after seeing held-out results, and is labelled.** That covers the S4 spread family and rule (d). The clean reads for them are stations, the demo tables and Book H per-day 2015-2025.
- **My judgement, not the rule's output:** the patch's lambda = 0.25. See "What the patch does".

## Data

| Arm | Source | Cities | Test years | Hazards | Read it as |
|---|---|---|---|---|---|
| P | NASA POWER, 0.5 degree cells, 1981-2026 | 64 | 1991-2026 | 10 of 12: no bursts, "wind" is top sustained wind | Main test, walk-forward with a true 10-year window |
| S | GHCN stations, 1951-2026, within 100 km | 58 | 1961-2026 | 7: no wind | Same formula on instruments, more year blocks |
| D | The demo's own tables, 2015-2025 | 16 | 2020-2025 | 12 | Closest to the page. Only 5-10 years of history |
| Dp | POWER cut to arm D's cities, years and history | 16 | 2020-2025 | 10 | Splits source from period |
| E | Open-Meteo, same request as the demo, 2000-2026 | 34 planned | 2010-2026 | 12 | **Not in this report.** Pull starts at the reset |

**Problems found in the data before any price (check F7, addendum A1):**

- **The demo's tables have level jumps.** Wind jumps about +3 km/h in January 2017 and drops about 5 km/h from November 2024 against POWER. Gusts jump about +3 km/h and 1-hour rain about +25% in 2017. The post-reset test supports Open-Meteo's default model changing under the same request (see "Arm E: the demo's real source"). So earlier "1-hour bursts ran hot" results may partly be this jump, not weather.
- **POWER breaks too.** Rain jumps +1.3 to +2.3 mm/day on average from January 2026 and October 2026 is off in every field. Rain-family contracts from 2026 on and everything from October 2026 are out of all verdicts.
- **The fallback mixes sources.** When the archive is busy, the demo's Worker swaps in POWER. Across the two, daily rain correlates 0.73 and wind 0.75, and the two agree on 60% of heavy-rain days.

## Question 1: walk-forward test

Main cell: buyer takes YES at the best ask, line closest to a 15% chance (`betterLine` rule), 30 days ahead, $10k size. History is the 10 labelled years before the test year, +/- 7 days, as `contractClimate` does it. Venue fee excluded. Equal weight per contract. First interval resamples whole years, second also resamples cities.

| Cell | Contracts | Hit rate | Chance priced | Mean ask | Paid per $1 collected | Verdict |
|---|---|---|---|---|---|---|
| P, 1991-2026 | 483,564 | 17.1% | 15.7% | 20.3c | **84.2%** (83.3-85.2; 83-86) | maker made a margin |
| P, 2015-2026 | 155,519 | 17.1% | 15.8% | 20.3c | 84.4% (83.1-85.7; 82-87) | maker made a margin |
| P, fresh block: real table frozen 2025-10-31, windows after it, temperature and wind mostly | 7,412 | 16.1% | 15.9% | 20.7c | 77.5% (71-83, by month) | maker made a margin |
| S on NCEI copy (SN), 1961-2026 | 289,217 | 18.1% | 15.9% | 20.4c | 88.8% (87.9-89.7; 87-90) | maker made a margin |
| S on NCEI copy (SN), 2015-2026 | 46,766 | 18.4% | 16.0% | 20.5c | 89.7% (87.8-91.6; 86-94) | maker made a margin |
| D, 2020-2025 | 24,184 | 19.7% | 15.4% | 19.8c | **99.8%** (95.5-107.1; 92-110) | can't tell |
| Dp, 2020-2025 | 19,864 | 17.7% | 16.0% | 20.6c | 85.9% (83.0-88.9; 80-91) | maker made a margin |

D against Dp is the warning. Same cities, same years, same formula: 100% on the demo's source against 86% on POWER. So POWER's 84% may flatter the real page. Arm E shows the gap comes from the source, not the short history, and that it opens in 2017. See "Arm E: the demo's real source".

### By hazard (loss ratio, whole-year interval)

| Hazard | P all years | P 2015-2026 | S 2015-2026 (NCEI copy) | D 2020-2025 |
|---|---|---|---|---|
| Heat | 90.4% (85-96) | 98.8% (90-108) | 102.6% (96-111) | 122% (100-145) |
| Cold | 67.4% (64-71) | 60.6% (55-66) | 62.6% (57-68) | 90% (71-107) |
| Rain | 92.0% (90-95) | 94.3% (92-97) | 86.3% (81-92) | 103% (96-110) |
| Dry spell | 84.6% (82-87) | 81.8% (78-86) | 93.0% (89-97) | 79% (69-89) |
| Monsoon | 102.6% (97-109) | **113.2% (105-122) lost** | 99.3% (88-111) | **131% (122-137) lost** |
| Drought | 85.6% (81-90) | 80.7% (75-88) | 94.7% (88-102) | 64% (54-77) |
| Snow | 75.2% (72-79) | 72.0% (67-78) | 75.7% (58-92) | 84% (57-106) |
| Wind | 78.6% (77-80) | 79.0% (77-81) | none | 85% (73-103), table jumps |
| Calm | 83.9% (82-86) | 82.4% (79-86) | none | 89% (42-172), table jumps |
| Swing | 79.9% (78-82) | 79.6% (77-82) | none | 90% (81-100) |
| 1-hour burst | none | none | none | **134% (117-152) lost**, smoothed data, table jump |
| 3-hour burst | none | none | none | **126% (117-136) lost**, smoothed data, table jump |

### By line rarity (arm P, all years)

The grid can't always reach rare targets, because slider steps are coarse. A "3%" line actually priced at 7.3% on average.

| Target | Chance priced | Hit rate | Mean ask | Loss ratio |
|---|---|---|---|---|
| 3% | 7.3% | 8.4% | 12.1c | 69.2% |
| 5% | 8.0% | 9.3% | 12.8c | 72.6% |
| 10% | 11.2% | 12.6% | 15.9c | 79.4% |
| 15% (main) | 15.7% | 17.1% | 20.3c | 84.2% |
| 25% | 24.2% | 25.3% | 28.5c | 88.9% |
| 40% | 38.5% | 38.7% | 42.2c | 91.7% |
| No side, pays 15% | 17.6% | 19.3% | 22.1c | 87.6% |

When priced at 3% or less the true rate was 5.4%. Rare lines are about twice as likely as priced. The spread still covers that, because 4-5 cents is huge on a rare line: those buyers pay the most per expected dollar.

### By region, climate, lead, size (arm P)

- **Region:** 82.2% (south Asia) to 86.8% (Latin America). No region stands apart. Same in 2015-2026.
- **Climate:** 82.8% (arid) to 86.7% (highland).
- **Lead:** 7 days 87.1%, 14 days 86.2%, 30 days 84.2%, 60 and 90 days 82.6%. These differ only by the spread's lead term. Climate price doesn't change with lead, so this table can't show being picked off near the date.
- **Size:** $1k 87.5%, $10k 84.2%, $100k 79.9%.

### Does using all 10 years overstate quality?

Yes.

| | Priced with the test year in | Walk-forward | Gap in loss ratio |
|---|---|---|---|
| P | 75.8%, price ran 0.4 points over hits | 84.2%, hits ran 1.3 points over price | 8.4 points (8.0-8.7) |
| S | 76.2% | 88.6% | 12.3 points (11.9-12.8) |
| D | 86.0% | 99.7% | 13.8 points (11.4-16.9) |

The literal page replay, table ending 2025-10-31 and last 10 rows, gives 75.5% on POWER cities and 76.8% on the demo's tables. The real walk-forward on those sources is 84.1% (2016-2025) and 99.8% (2020-2025). The years differ on the second pair.

The fake-data check says why the gap exists even without climate change. On made-up weather with no trend at all, picking the line from the same 10 years still makes hits beat price by 1.4 points (F1). Real arm P shows 1.4. **So across the mixed book, the gap is the selection effect, not warming.** Warming shows up inside single hazards.

### Trend

Hit rate minus chance priced, arm P.

| Hazard | 1991-2004 | 2005-2014 | 2015-2026 | Slope per decade |
|---|---|---|---|---|
| Heat | +2.7 | +1.2 | **+4.6** | +0.8 (-0.3 to 1.8) |
| Cold | -1.7 | -0.4 | **-3.4** | -0.7 (-1.4 to 0.0) |
| Monsoon | +2.7 | +2.8 | **+5.5** | +1.1 (0.2 to 2.0) |
| Rain | +1.4 | +1.8 | +2.1 | +0.3 (-0.1 to 0.6) |
| Drought | +3.0 | +1.4 | +0.8 | -0.9 (-1.8 to -0.1) |

- **Warming makes old years too cold, as you suspected.** Heat is under-priced and cold over-priced, more so lately and at every latitude band. Stations show it too: heat +5.6, cold -2.9 in 2015-2026.
- **Stale tables make it worse.** The real table doesn't refresh. With history two years stale, 2015-2026 heat goes to 104% and monsoon to 118%.
- **POWER's rain has risen about 15% since 2020 against its earlier level.** Part of the monsoon loss may be this rather than weather. Stations say monsoon is about 101%, which still leaves no margin.

### A selective buyer

The buyer only uses data available at the sale, and buys YES only when their estimate beats the ask plus fee. Labels 2001-2026.

| Buyer's estimate | Share of contracts taken | Loss ratio on those |
|---|---|---|
| Wider season, 10y +/-21 days | 26% | 113% (112-115) |
| Half-trend on 30y | 24% | 122% (120-125) |
| Long history mix | 29% | 114% (111-118) |
| Logistic stack (M1) | 30% | 121% (119-124) |
| LightGBM with a 30-day weather check (M2) | 29% | **126% (123-128)** |

- **Just looking out the window works.** Heat sold 30 days out after a hot 30 days: hit 27.7% against 15.8% priced, loss ratio 134%. Sold 7 days out after a hot week: hit 30.1%, loss ratio 145%. No forecast.
- **How much of that flow the formula can take:** on 2015-2026, margin is +3.2c on ordinary flow and -5.4c on M2's flow, so the formula breaks even at **37% of contracts being that buyer** (43-44% for the simple buyers). This assumes those buyers can repeat every contract.

## Question 2: what price is needed

### Chance estimators

Chosen on dev labels 2001-2014, then one pass on held-out 2015-2026. Mean log loss over all ladder rows, lower is better. Held-out minus demo interval is by year.

| Estimator | Dev | Held-out | Held-out vs demo | Note |
|---|---|---|---|---|
| M2 LightGBM, small | 0.41832 | **0.42464** | -0.0177 (-0.0195 to -0.0161) | Chosen by the frozen rule. Beats best simple on dev by -0.0034 (-0.0039 to -0.0028). Held-out places 0.42554 |
| M3 small MLP | 0.41936 | 0.42514 | -0.0172 | |
| M1 logistic stack | 0.42024 | 0.42840 | -0.0139 | |
| E5h half-trend, 30y | 0.42332 | 0.43180 | -0.0105 | Best simple on held-out |
| E5 full trend, 30y | 0.42912 | 0.43234 | -0.0100 | Heat bias +2.6 against the demo's +4.1 |
| **E3 10y, +/-21 days** | 0.42592 | **0.43337** | -0.0089 | Needs no new data. Basis of the patch |
| E9a 10y + long mix | 0.42229 | 0.43347 | -0.0088 | |
| E9b 10y + long mix | **0.42168** | 0.43554 | -0.0068 | Best simple on dev, slipped on held-out |
| E7 tail fit, GPD | 0.42403 | 0.43710 | -0.0052 | Same as E4b. Tail fit added nothing |
| E8 neighbours | 0.43119 | 0.43948 | -0.0028 | Nearby places helped little |
| E2 30y | 0.42546 | 0.43910 | -0.0032 | |
| C1 isotonic of E0 | 0.43253 | 0.43974 | -0.0026 | |
| E4 all years +/-21 | 0.42395 | 0.44148 | -0.0008 | |
| **E0 the demo** | 0.43441 | 0.44231 | 0 | Worst on dev |
| E1 all years +/-7 | 0.42541 | 0.44319 | +0.0009 | Worse than the demo on held-out |

- **More history alone is not the answer.** Long history looked best on dev and slipped in recent years, because old years are too cold: heat bias +6.9 on E1, cold -10.5.
- **Tail fit and neighbours did not earn their place** on this mix.
- **The small model wins by a clear margin, in places it never saw** (a third of cities held out).
- **E0 is bad for a specific reason:** it picks the line and the price from the same 150 overlapping windows.

### Spread

| Book | Break-even half-spread | Capital at demo spread, 1% a year, per $ of peak open cover | Half-spread needed to also pay 20% a year on that capital |
|---|---|---|---|
| Mixed, all 64 cities | 1.4c | $0.00 in this sample | 1.4c |
| 5 cities, 5 regions | 1.4c | $0.07 | 1.6c |
| Small vault, 5 cities, 15 lines | 1.4c | $0.24 | 2.2c |
| One city, all hazards | 1.4c | $0.30 | 2.5c |
| One city, one hazard | 1.4c | $1.44, more than full collateral | 5.6c |

- **Break-even varies by hazard** in 2015-2026: heat 4.6c, monsoon 5.5c, rain 2.1c, cold none. The formula's mean half-spread is 4.5c, or 3.2c on monsoon and rain, because Maker C's lane is thin there. That thin lane is why monsoon loses. On fake data with no trend monsoon already runs 95%.
- **The spread needed to keep a selective buyer out is much larger.** Using a simple estimator, a half-spread near 11c (ask 26c on a 15c chance, a 70% markup) passed on dev. On held-out it did not: M2's flow stayed at 133% with just 1.7% of contracts taken. So no spread I tried fully stops it, though at 11c the damage is small because that buyer rarely trades. A 70% markup is also the top of the 14-71% ask premium in the Kalshi ladders. That's a suggestive match, not evidence.
- **A better estimator does more than a wider spread.** Maker on M2 with a 2c half-spread (ask 17.2c): loss ratio 88.6% on ordinary flow, and buyers using E5h and M1 lost at 90% and 84% on held-out. **That's a different weighting from the Kalshi finding that markup dominates bias, in a different market.** With no market price to lean on, estimate error looks like the bigger cost here. M2 can't go in engine.js, and it hasn't faced a buyer with real forecasts.

### What the patch does

`.planning/pricing-proposal.patch` changes `apps/demo/engine.js` only. Checked with `git apply --check`: it applies. Nothing in apps/demo was edited.

1. `DEFAULT_SHIFT` from 7 to 21. Line and price then share a 3-week pool each side.
2. Spread's `sample` term now counts independent years: `0.25 x sqrt(p(1-p) / independent years)`. The old one treated 150 overlapping windows as 150 draws. A 90-day window now gets almost no credit for the shift, which is the monsoon problem. The `rarity` term goes.
3. Per-day quotes get a real per-day spread: the window spread shrinks by `1 / sqrt(days / 5)`, sample weight 0.5, chosen on Book H 2006-2014.
4. New export `replayCoverForward`: the replay priced each year only from earlier years, so the page can stop saying "not a test". Small mutation test passed: wild data in later years doesn't change earlier prices.

Lambda 0.25 is my call. The cheapest row by the frozen rule (lambda 0, half the base spread) had thin margins and failed monsoon by more. I chose 0.25 for room to pay for capital.

**One demo test needs changing:** `engine.test.mjs` test 22 expects spread to widen with rarity, which the patch removes. The other 37 pass on a copy.

**Before and after** (lead 30, $10k, YES unless stated):

| Measure | Demo | Patch | Clean read? |
|---|---|---|---|
| Stations 2015-2026 (NCEI copy), loss ratio | 89.7% (87.8-91.6) | **84.4%** (82.2-86.4) | Yes |
| Stations 2015-2026 (NCEI copy), mean ask | 20.5c | 19.3c | Yes |
| Stations 2015-2026 (NCEI copy), heat / monsoon / cold | 103% / 99% / 63% | 92% / 94% / 54% | Yes |
| Demo's tables 2020-2025, loss ratio | 99.8% (95.5-107.1) | **94.7%** (89.9-102.7), can't tell | Yes |
| Demo's tables, mean ask | 19.8c | 18.6c | Yes |
| Demo's tables, heat / monsoon | 122% / 131% | 111% / 120% | Yes |
| Demo's tables, 1-hour / 3-hour burst | 134% / 126% | 135% / 114%, **still lost** | Yes |
| POWER 2015-2026, loss ratio | 84.4% (83.1-85.7) | 79.8% (78.8-81.2) | Design saw this |
| POWER 2015-2026, hit rate vs chance | 17.1% vs 15.8% | 15.2% vs 15.3%: selection gap gone | Design saw this |
| POWER 2015-2026, mean ask | 20.3c | 19.1c | Design saw this |
| POWER 2015-2026, heat / monsoon / cold | 99% / 113% / 61% | 87% / 104% / 48% | Design saw this |
| M2 buyer's loss ratio, share of contracts | 127%, 28% | 121%, 17% | Design saw this |
| Selective flow the maker can carry | 37% | 49% | Design saw this |
| Per-day YES hedges 2015-2025, loss ratio | 43.5% (41-46) | **78.1%** (74-83) | Yes |
| Per-day YES hedges, mean price per day | 12.5c | 6.8c | Yes |
| Per-day NO hedges 2015-2025, loss ratio | 85.3% | 94.7% | Yes |
| Single-window NO hedges 2015-2025, loss ratio | 99.9% | 96.5% | Yes |
| Template hedges warned by the 50% rule, 2006-2025 | 59.5% | 36.3% | Partly: per-day setting chosen on 2006-2014 |

**What the patch makes worse or leaves alone:**

- Cold gets more over-priced. Cold buyers pay most of the difference: 48% loss ratio on POWER.
- On no-trend fake data, wider pooling runs heat 1.7 points and cold 2.5 points over true hits because seasons bend. That offsets warming on heat and adds to it on cold.
- Monsoon, heat and bursts still fail on the demo's tables.
- A selective buyer still wins.
- Line moves for cost happen more often, 21.4% against 10.7%, because more hedges come near the limit.

**Second code path:** real engine.js in Node on 3 cities, 7,210 contracts, matched Python on every line and hit: loss ratio 0.88438 on both. The patched engine on 7,277 contracts also matched exactly: 0.85074 on both.

## Question 3: capital for a small vault

Year-level block resampling: one draw picks a year for all cities together. Premium is counted when each contract settles. Dollars per $1 of peak open cover, median across random books. Full collateral would be about $0.80 (one minus the ask). "Margin gone" sets the book's average profit to zero.

| Book (arm P, demo spread) | 1% ruin in 1 yr | 5% in 1 yr | 5% in 5 yrs | Margin gone, 1% in 1 yr | Selective buyer, 1% in 1 yr | Stations, 1% in 1 yr |
|---|---|---|---|---|---|---|
| One city, one hazard | **$1.44** | $1.10 | $1.95 | $1.62 | $1.80 | $1.72 |
| One city, all hazards | $0.30 | $0.23 | $0.27 | $0.45 | $1.12 | $0.69 |
| Small vault: 5 cities, 15 lines | **$0.24** | $0.17 | $0.20 | **$0.40** | **$0.97** | **$0.46** |
| 5 cities, one region | $0.09 | $0.06 | $0.06 | $0.23 | $0.69 | $0.33 |
| 5 cities, 5 regions | $0.07 | $0.04 | $0.05 | $0.21 | $0.66 | $0.25 |
| 20 cities | $0.01 | $0.01 | $0.01 | $0.12 | $0.50 | $0.06 |
| Heat only, 20 cities | $0.71 | $0.49 | $0.78 | $0.87 | $1.69 | $0.69 |
| Cold only, 20 cities | $0.16 | $0.10 | $0.10 | $0.53 | $1.18 | $0.33 |
| Rain only, 20 cities | $0.29 | $0.20 | $0.31 | $0.39 | $1.11 | $0.50 |
| Monsoon only, 20 cities | $0.34 | $0.27 | $0.64 | $0.31 | $0.68 | $0.41 |
| All 64 cities | $0.00 | $0.00 | $0.00 | $0.07 | $0.43 | $0.02 |

**Plainly:**

- **A small vault should plan on nearly full collateral.** $0.24 is the best case. Take away the margin and it's $0.40. On stations it's $0.46. Against selective buyers it's $0.97, above full collateral. I would not run this vault below $0.50 per $1 open, and I'd start at full collateral. That $0.50 is my judgement, not a measured limit.
- **Treating cities as independent understates capital for a single hazard.** Real capital over independent capital at 1%: heat 1.9x, cold 1.75x (stations 1.5x and 1.5x). At the 5% level the 20-city mixed book is 1.7x, and across most mixed books the 1% figure is close to 1x because the book's margin hides it. The correlated risk is hazard families, not cities in general: a hot year hits all heat lines at once. Average correlation of city book results across years is only 0.01.
- **All-city capital of zero is not safety.** It's 35 year blocks of a book nobody would have, with a margin that assumes an ordinary hedger. Its worst year still earned 1.9c per $ sold.
- **1% can't be measured here.** With 35 years (arm P), 65 (stations), 6 (demo tables), "1%" is about the worst year on record. Tail fits to annual results hugged the worst year and were unusable, so I'm not quoting a 1-in-100 number.

**With the patch** (arm P): small vault $0.20 instead of $0.24; one city all hazards $0.28; heat only $0.52; the 5-region book $0.05. At the thin alternative, small vault $0.28, heat only $0.62.

## Question 4: what the 50% rule does

Book H: the real `fallbackHedges` templates, 16 business types, real engine.js, the `app.js` line logic ported exactly. Sale 30 days before the season. No LLM calls. Arm P 2006-2025 has 39,680 hedges (no burst hedges, since POWER has none). Arm D 2021-2025 has 2,826.

| Result (share of hedges) | Arm P | Arm D |
|---|---|---|
| Rule silent, no warning, no cost move | 29.9% | 32.0% |
| Line moved for cost | 10.7% | 11.1% |
| Warned, no line fits | 59.5% | 56.9% |
| Also moved earlier for being too rare or common | 51.2% | 51.4% |

| Type (arm P) | Hedges | Moved for cost | Warned |
|---|---|---|---|
| Per-day YES | 17,920 | 2.5% | **94.9%** |
| Per-day NO | 3,840 | 1.9% | **97.9%** |
| Single YES | 12,800 | 21.6% | 10.0% |
| Single NO | 5,120 | 18.3% | 30.1% |

**After the move, how much loss is still covered?** Business loss is `lossPerEvent` per event at the line before the cost move. Severity version scales loss with how far past the line it went.

| Moves, arm P | Hedges | Losses covered | Severity-weighted | Premium vs before | Bad years paying zero |
|---|---|---|---|---|---|
| All moves | 4,232 | 63.9% (61.4-66.4) | 73.5% | 82% | 30% |
| **To a rarer line** | 2,163 (51%) | **56.1%** (53.5-58.8) | 66.9% | 57% | **40%** |
| To a more common line | 2,069 (49%) | 100% | 100% | **172%** | 0% |

On arm D all moves cover 55.7% (43-71), rarer moves 43.7% (31-60) with 56% of bad years paying zero.

**What this shows:**

- **The rule doesn't do what its note says half the time.** Your rule says the line moves to a rarer one. `fitCostLine` takes the nearest line in either direction that fits and has at least one paying year. So 49% of moves went to a more common line at 72% more premium, because the old line never paid in the last 10 years.
- **For one window, the rule is almost only "did a year pay?".** Cost share equals price x 1.01, so it trips above 50% only on lines near 50%. At a 15% line it trips 11.5% of the time, nearly all no paying year. At a 3% line, 54%.
- **Per-day warnings are mostly the bad per-day price.** Price x days is compared with the worst year's count of days, and the spread alone doubles the price. With the patch, warnings on per-day YES drop from 94.9% to 50.4% and overall to 36.3%. Moved hedges then double to 21.4%, with 55.5% of losses covered.
- **Moving to a rarer line is about a fair trade, not a better deal.** Rarer moves cut cover about as much as cost: 57% of the premium for 56% of the losses. The move gets a hedge under the rule, but on average it's just a smaller version of the same contract, and it pays nothing in more of the bad years.

## Station data correction (A7)

**What was wrong.** `pull_ghcn.py` read the `noaa-ghcn-pds` bucket, which is stale for some stations. I trusted it. Arm SN re-reads the same 58 cities and the same stations from NCEI's by_station files, under the same frozen rules. Old cache, old books and old results are untouched. A7 was hashed before any score on the new data.

**The problem was narrower than first reported, and NCEI fixes less than hoped.**

- Only 7 of 58 cities changed. The other 51 are identical, and their books match the old ones file for file.
- The old 2025-2026 rows were not close to empty: 3,915 contracts in 53 cities. The new copy has 5,171 in 54. All 1,256 added rows come from the 7 cities.
- **NCEI is not current to 2026-10 for most stations.** Of 58 temperature stations, 27 last report in August 2025 and 8 others stop before 2026. Only 17 reach 2026-10. Rain is similar: 30 stop in August 2025, 13 reach 2026-10. I did not find out why August 2025.
- Only 16 cities have 250+ temperature days in 2026: almaty, amsterdam, bangkok, berlin, chicago, houston, losangeles, madrid, melbourne, miami, newyork, perth, phoenix, seattle, sydney, vancouver.

**Station-days gained after 2025-02** (0 for the other 51 cities; per-city table in `pricing/results/ghcn_gain.tsv`):

| City | Temp station | Rain station | Max temp old > new | Min temp gain | Rain old > new | Snow gain |
|---|---|---|---|---|---|---|
| denver | USW00023012 | USW00023062 | 0 > 461 | 459 | 0 > 550 | 550 |
| houston | USW00012918 | USC00414325 | 0 > 609 | 609 | 573 > 573 | 0 |
| losangeles | USW00093134 | USW00093134 | 0 > 609 | 609 | 0 > 609 | 0 |
| miami | USC00083909 | USW00092811 | 551 > 551 | 0 | 0 > 157 | 0 |
| newyork | USW00094728 | USW00094728 | 0 > 609 | 609 | 0 > 609 | 609 |
| phoenix | USW00023183 | USW00023183 | 0 > 609 | 609 | 0 > 608 | 609 |
| seattle | USW00024234 | USW00024234 | 0 > 586 | 586 | 0 > 586 | 0 |
| **All 58** | | | **10,922 > 14,405** (+3,483) | +3,481 | **10,329 > 13,448** (+3,119) | +1,768 |

**Old vs new, demo prices** (lead 30, $10k. Year-block interval; cities + years after the semicolon):

| Period | Old contracts | Old loss ratio | New contracts | New loss ratio | Word, both |
|---|---|---|---|---|---|
| 1961-2026 | 287,925 | 88.9% (87.9-89.8; 87-91) | 289,217 | 88.8% (87.9-89.7; 87-90) | maker made a margin |
| 2015-2026 | 45,474 | 89.9% (88.0-91.9; 86-94) | 46,766 | 89.7% (87.8-91.6; 86-94) | maker made a margin |
| 2015-2024 | 41,559 | 89.8% (87.8-92.0; 86-94) | 41,595 | 89.9% (87.8-92.1; 86-94) | maker made a margin |

**Old vs new, 2015-2026 by hazard, and the patch:**

| Hazard | Demo old | Demo new | Patch old | Patch new |
|---|---|---|---|---|
| All | 89.9% (88-92) | 89.7% (88-92) | 84.6% (82-87) | 84.4% (82-86) |
| Heat | 102.7% (96-111) | 102.6% (96-111) | 91.6% (84-100) | 91.6% (84-100) |
| Cold | 62.2% (57-67) | 62.6% (57-68) | 54.3% (50-59) | 54.4% (50-59) |
| Rain | 86.3% (81-92) | 86.3% (81-92) | 83.8% (78-90) | 84.0% (78-90) |
| Dry spell | 93.7% (89-98) | 93.0% (89-97) | 90.1% (85-96) | 89.3% (85-94) |
| Monsoon | 100.9% (91-113) | 99.3% (88-111) | 95.0% (84-107) | 93.5% (82-106) |
| Drought | 94.1% (87-101) | 94.7% (88-102) | 90.4% (83-98) | 91.1% (84-98) |
| Snow | 74.2% (55-92) | 75.7% (58-92) | 78.8% (54-103) | 79.3% (57-102) |

No verdict word changed on any row in this table. The patch's whole-book word on 1961-2026 is also unchanged (82.7% both).

**Other station reads, old > new:** in-sample gap 12.3 points (11.9-12.8) > 12.3 (11.8-12.8). Heat bias since 2015 +5.6 > +5.6 points, cold -2.9 > -2.8. Capital at 1% in 1 year per $ of peak open: one city + one hazard 1.72 > 1.71, rain only 0.50 > 0.49, and every other book unchanged to two decimals (small vault 0.46, 20 cities 0.06, all 58 cities 0.02). Capital keeps its frozen 1961-2025 range, so it can't see 2026.

**2025-2026 alone** (labels 2025 and 2026). Two label years can't carry the year-block rule, so **no verdict word**. Intervals are descriptive, cities crossed with quarter blocks, and they run narrow because contracts overlap.

| Hazard | Old contracts | Demo old | New contracts | Demo new | Patch new |
|---|---|---|---|---|---|
| All | 3,915 | 91.0% (78-103) | 5,171 | **88.5%** (80-98) | **83.3%** (72-95) |
| Heat | 724 | 107.2% (85-138) | 940 | 105.8% (85-132) | 95.3% (74-120) |
| Cold | 739 | 59.8% (38-82) | 954 | 63.0% (45-82) | 57.6% (38-79) |
| Rain | 703 | 85.8% (57-118) | 910 | 85.7% (62-108) | 85.2% (61-107) |
| Dry spell | 634 | 106.4% (72-144) | 837 | 96.7% (70-127) | 93.9% (65-129) |
| Monsoon | 537 | 85.1% (42-129) | 721 | 74.2% (37-115) | 70.2% (32-115) |
| Drought | 547 | 105.9% (67-150) | 740 | 105.9% (72-149) | 96.7% (63-139) |
| Snow | 31 | 51.1% (0-101) | 69 | 75.2% (20-120) | 78.5% (0-154) |

- **By label, new copy:** 2025 is 88.7% on 3,401 contracts in 53 cities. 2026 is 88.2% on 1,770 contracts in 22 cities. Old copy: 92.6% on 2,713, and 87.3% on 1,202 in 17 cities.
- **Just the 1,256 added rows:** 81.4% (62-104), hit 16.8% vs chance 16.3%, 7 US cities.
- **The mix is not the same as the full book.** North America is 2,116 of the 5,171 contracts, at 83.0%. It was 860 of 3,915 on the old copy. East Asia is 119.5% on 178 contracts, and Middle East/Africa is 119.8% on 221: too few to read, and I won't call them losses.
- **Both recent years look like the full record.** Nothing here suggests the last 20 months broke the formula, and nothing here proves it held outside the US after August 2025.
- **POWER for comparison** (its own 64-city grid, not the same contracts): 2025 is 84.7% on 13,089 contracts, 2026 is 76.4% on 5,645.

**Checks:**

- Labels up to 2023: 279,960 contracts in both, 0 differ on chance or hit. No old 2025-2026 row is missing from the new book.
- The overlap before 2025-03 had 2 temperature values and 1 rain value changed, none lost, and 175 temperature and 206 rain days added.
- Rebuilt old arm S on the box matches the laptop's `q1_S.json` to 3e-16 across 1,479 values. The bytes differ only in rounding.
- POWER minus station by year shows no level break where the feed changes: temperature -1.40 to -1.88 C over 2021-2026, with 2025 -1.63 and 2026 -1.69. City counts fall to 34 and 20.
- **One oddity left in under the frozen rules:** Denver's temperature station has nothing between 1966 and early 2025 in either copy. So 19 Denver heat and cold rows in 2025-2026 are priced from pre-1967 history. That is 0.4% of the period, and it needed flagging rather than a rule change.

**What this changes:** the numbers above, and one claim. "Stations 2015-2026" should be read as mostly 2015 to August 2025 outside about 16 cities. Arms P, D, Dp and E don't use station data and aren't re-scored.

## Arm E: the demo's real source (A8)

**Coverage: 33 of 64 cities, no partial files.** The pull stopped on its own unit budget at 9,441 of 9,500, because the next city wouldn't have fit.

- **Have:** the 16 demo cities (pulled 2000-2014 and 2025-11 on, joined to the demo's table for 2015 to 2025-10), plus 17 others pulled whole: berlin, istanbul, karachi, dhaka, bangkok, jakarta, manila, shanghai, melbourne, chicago, houston, denver, cairo, nairobi, johannesburg, buenosaires, bogota.
- **Missing (31):** losangeles, phoenix, seattle, vancouver, montreal, monterrey, lima, santiago, manaus, rome, athens, stockholm, warsaw, moscow, amsterdam, lisbon, casablanca, capetown, accra, addisababa, riyadh, tehran, chennai, hochiminh, hongkong, beijing, almaty, ulaanbaatar, perth, auckland, brisbane.
- **The 33 are list order, not a random draw.** POWER on those cities looks like POWER on all 64 (83.5-85.7% against 84.4% for 2015-2026), so the mix doesn't appear to drive the result.
- Every pulled file has all its days and every temperature and rain value present. No test contract was void.

**Frozen result** (same code, same words, nothing re-chosen; year-block interval, then cities + years):

| Period | Contracts | Hit | Chance | Ask | Loss ratio | Word |
|---|---|---|---|---|---|---|
| All test years, 2010-2026 | 143,398 | 18.6% | 15.4% | 19.6c | 94.4% (90.2-99.1; 89-100) | maker made a margin |
| 2010-2014 (the "2005-2014" row in `q1_E.txt`) | 42,529 | 17.1% | 15.5% | 19.8c | 86.1% (82.6-89.5; 81-92) | maker made a margin |
| 2015-2026 | 100,869 | 19.2% | 15.3% | 19.6c | **98.0%** (93.7-102.9; 92-104) | can't tell |

| Hazard, 2015-2026 | Demo | Word | Patch | Word |
|---|---|---|---|---|
| Heat | 133.3% (122-145) | **maker lost** | 127.4% (114-140) | **maker lost** |
| Monsoon | 131.6% (118-145) | **maker lost** | 123.4% (110-136) | **maker lost** |
| 1-hour burst | 128.0% (113-142) | **maker lost** | 129.2% (114-144) | **maker lost** |
| 3-hour burst | 113.1% (107-120) | **maker lost** | 109.9% (102-119) | **maker lost** |
| Rain | 100.6% (97-105) | can't tell | 97.1% (93-101) | can't tell |
| Day-to-day swing | 95.8% (90-101) | can't tell | 98.0% (92-104) | can't tell |
| Wind | 92.0% (79-105) | can't tell | 94.5% (81-109) | can't tell |
| Calm | 85.4% (40-143) | can't tell | 88.1% (40-149) | can't tell |
| Cold | 77.9% (66-90) | maker made a margin | 68.7% (57-80) | maker made a margin |
| Dry spell | 71.1% (67-75) | maker made a margin | 67.2% (63-71) | maker made a margin |
| Drought | 66.8% (59-74) | maker made a margin | 60.9% (54-68) | maker made a margin |
| Snow | 65.9% (52-80) | maker made a margin | 75.0% (59-91) | maker made a margin |
| **All** | **98.0%** (94-103) | can't tell | **95.0%** (90.5-99.9; 89-101) | maker made a margin, year-block only |

- **The patch helps less on this source.** It takes 98.0% to 95.0% and the ask from 19.6c to 18.5c, a clean read because it was frozen before arm E existed. Its upper bound is 99.9%, and the cities + years interval still crosses 100%, so treat that word as thin.
- **Other reads:** in-sample flattery is 10.8 points (10.0-11.5). With history two years stale the loss ratio is 98.3% (93.2-103.2), all test years. Heat bias grows +10.0 points per decade (6.9-13.1), reaching +11.8 since 2015.

**Where the gap comes from: source, not short history.** Shared contracts, 16 demo cities, labels 2020-2025 (19,398 contracts, no bursts, 6 years, so intervals run narrow):

| | Short history | Long history |
|---|---|---|
| Demo's table | D 93.4% (87-104) | E 94.6% (88-104) |
| POWER | Dp 86.2% (83-89) | P 86.0% (83-88) |

**When it opens: 2017.** Same contracts, E against POWER, 33 cities:

| Labels | Contracts | E | POWER | E minus POWER |
|---|---|---|---|---|
| 2010-2016 | 48,512 | 84.9% (82-88) | 85.9% (83-90) | -0.9 (-3.5 to +1.3) |
| 2017-2024 | 55,708 | 91.0% (88-94) | 84.0% (83-85) | **+7.1** (3.5 to 11.0) |
| 2025-2026, no verdict word | 9,557 | 122.7% | 83.0% | +39.7 |
| All | 113,777 | 91.1% (87-96) | 84.7% (83-86) | +6.4 (1.9 to 12.0) |

Stations side with POWER, not with E. On 29-30 cities' shared contracts, E against stations is -1.0 in 2010-2016 (-5.0 to +3.1) and **+12.7** in 2017-2024 (6.1 to 18.7). In 2017-2024, heat is 139% on E against 100% on stations on the same contracts (difference 39, 25 to 53).

**The jumps themselves:**

- **Default model against era5, 3 cities (London, New York, Tokyo), same dates.** Wind gap 0.01 km/h before 2017-01-01, then +4.94 after. Then +4.34 before 2024-11-01 and -3.75 after, a -8.09 shift. Gust and 1-hour rain move the same way at both dates. Temperature moves less: maximum +0.25 C and minimum -0.48 C in 2017, then -0.55 C and +0.94 C in 2024-11.
- **Against POWER, all 33 cities, median by year.** Wind goes from about -3.4 km/h in 2010-2016 to about -1.0 in 2017-2024, then -5.6 in 2025 (demo cities). The other 17 go -3.7, -2.3, -6.0. Daily temperature range goes from about -0.9 C before 2017 to about +0.2 C after in demo cities, and a similar step in the others. So this is in the pulled cities too, not only the demo's table.
- **In prices.** Calm paid 22-77% in every year from 2017 to 2024, then **306% in 2025** and 293% in 2026. That is wind stepping down, not weather. Heat paid 72-108% in 2011-2016 and 142% in 2017.

**How far I'd push this:** the timing and the size of the wind effect are well supported. Heat is less clear, because real warming and the model change both push it the same way, and only 3 cities have an era5 twin, for two one-year spans. I have not re-priced anything with a pinned model. If contracts priced on this feed also settled on it, these losses would be real for that design. Against stations the heat loss mostly goes away, and that gap would be basis risk, which isn't measured here.

**Bug review:**

- **`daily()` rebuilds the demo's table.** Pulled best_match against the table on the comparison dates matches at 100% on all 8 fields for all 6 city-spans, except New York snow in 2024 at 99.7%.
- **`load_era5` equals the table** on 2015 to 2025-10 for every demo city and field checked, with no differences.
- **The joins add no step.** Across 2014/2015 and 2025-10/2025-11, change against POWER has a median of about 0.1 C in temperature, under 0.05 km/h in wind and about 0.1 mm/day in rain, though single cities vary by up to 1.4 C. The join in 2025-11 sits inside the post-jump period, so it can't explain 2025.
- **Mislabelled row:** `q1_E.txt`'s "2005-2014" holds only labels 2010-2014. Corrected in the table above. `main_lo` in `q1.py` is set and never used, so it has no effect.
- **POWER data problem found:** Singapore's POWER rain averages 99 mm/day after 2025-11 (9 days over 300 mm) and 17.7 mm/day in the 300 days before. A1 already removes rain-family contracts from 2026 on. The 17.7 falls before that cut and I haven't checked it. It affects at most one city's POWER rain rows in 2025.
- **E has no break filter.** A1 removes POWER's source break, but the frozen rules have no such filter for E, so its 2025-2026 rows carry the 2024-11 jump. Reported as they are. E's two-year intervals for 2025-2026 are left out because they mean nothing.

**Not checked on arm E:** the other 31 cities, Book H (real templates), capital, the selective buyer, the 50% rule, and any pinned-model re-pricing. A8 and 192 further reads came after I saw the arm E headline numbers. They are diagnostics, not new verdicts.

## Forecast pick-off, part 1 (A13, A13b, A13e)

Simulated. No real maker, buyer or fill. Rules frozen and hashed before any result (A13.md, A13b.md, A13c.md, A13d.md, A13e.md). Full tables: `pricing/results/a13_current/REPORT-A13.md`. Part 2 (short-range guidance back to about 2004, and a better-informed buyer) goes in `pricing/results/a13_part2/`.

**What was tested.** 20 US stations, outcomes from the NWS daily climate report, the extended GFS station guidance as issued (first run 2020-07-11), label years 2023-2026, heat, cold and rain, windows of 1, 3 and 7 days, sold 1 to 14 days ahead. A history-only quote (M0, the demo's rule) and a forecast-aware quote (M2) against a buyer who reads the same public guidance.

| sold this many days ahead | history-only quote, paid per $1 collected, forecast buyer (95%) | share of contracts the buyer took | forecast quote left open 12 h, newer-run buyer | left open 24 h |
|---|---|---|---|---|
| 1 | 268% (259-281) | 25% | 127% (122-130) | 135% (131-139) |
| 2 | 254% (243-268) | 26% | 123% (119-127) | 135% (130-140) |
| 3 | 244% (234-258) | 26% | 124% (119-129) | 133% (129-139) |
| 5 | 214% (205-229) | 26% | 131% (128-136) | 145% (142-149) |
| 7 | 187% (176-206) | 20% | 126% (121-133) | 176% (165-190) |
| 10 | buyer took none | 0% | buyer took none | buyer took none |
| 14 | buyer took none | 0% | buyer took none | buyer took none |

- **History-only quote:** lost at every tested lead from 1 to 7 days, for every hazard and window through 5 days and for heat and cold at 7. Verdict word "maker lost" in all of them.
- **Leads 10 and 14 are not a pass.** This guidance stops at about 8 days, so the forecast buyer had nothing to read. A buyer with a longer-range public forecast was not tested.
- **Forecast-aware quote against the same-guidance buyer:** the buyer never takes a contract, by construction (same model, same run). Not a pass. Part 2's better-informed buyer is the test.
- **Quote life:** in this test a forecast-priced quote could not stay open 12 hours at any lead from 1 to 7 days.
- **Against a history-only buyer** the forecast-aware quote paid back 37% at lead 1 and 90% at lead 7. That buyer is a model, not real demand.
- **Checks:** the first run stopped itself at the look-ahead check; the fault was in the check (A13e.md). The re-run passed accounting, clock, look-ahead, units, keys, parity with the main book, fit audit and the shuffled control (largest 0.24 points, limit 1.00) before any score was read. One headline row recomputed without the scorer matched. 14,532 trials added to `pricing/results/TRIALS.tsv`.
- **Limits:** four label years; free public station guidance only; the live page's ensemble rule is not tested; no demand, capital or fills.

## Forecast pick-off, part 2 (A13 with A13c, A13f, A13g)

Simulated. 20 US stations. Short-range block: labels 2003 to 2026 (rain from 2004). National Blend buyer: labels 2023 to 2026. Finished 2026-11-11 06:03Z. All fail-closed checks passed; shuffled control largest 0.34 points (limit 1.00). Full tables and the seat's review: `pricing/results/a13_part2/REPORT-A13-PART2.md`.

| Lead (days) | History-only price, short-range forecast buyer (24 years) | History-only price, Blend buyer (4 years) | Station-forecast price, Blend buyer (4 years) | Forecast price left 12 h (24 years) | Forecast price, no-forecast buyer (24 years) |
|---|---|---|---|---|---|
| 1 | 271% | 296% | 139% | 135% | 44% |
| 2 | 251% | 285% | 137% | 149% | 54% |
| 3 | 236% | 273% | 138% | n/a | 90% |
| 5 | | 248% | 144% | | |
| 7 | | 219% | 154% | | |
| 10 | | 175% | 175% | | |
| 14 | | none taken | none taken | | |

- Part 1's result holds over 24 years of short-range forecasts.
- A maker one forecast product behind the buyer loses at every lead from 1 to 10 days, although the two forecasts differ little in accuracy.
- Lead 10 is inside forecast range. Lead 14 is untested, not safe.
- The run stopped three times before any score existed (two file-reading faults, one cut-off download, then the memory guard). Each is written up in A13f.md and A13g.md. No rule changed.
- Limits: the Blend rows rest on four label years; no maker pricing from the Blend was tested against a better forecast; only heat, cold and rain; daily windows only.

## A14: a quote priced from the newest Blend forecast (2026-11-13, simulated)

**Simulation only**, 20 US stations, sales from 2023 to 2026-05-05, 15% line, YES side, all stations together. Rules: `pricing/A14.md`, with `A14b.md` and `A14c.md` (all three frozen and hashed before any real number). The scorer ran once on real data. Every fail-closed check passed, and the seat's own re-check (`pricing/a14_verify.py`, output in `pricing/results/a14/SEAT-VERIFY.txt`) matches the scorer on all 42 headline cells.

**Answer: no price in this test worked for the maker, the taker and the informed-buyer test at once, at any lead.**

| Lead (days) | Plain Blend price M3: informed buyer B4 gets back per $1 | M3: ordinary taker gets back | With the disagreement margin M3e: informed buyer B4 | M3e: ordinary taker gets back |
|---|---|---|---|---|
| 1 | 129% (127 to 133), takes 11% | 83% | 138% (134 to 141), takes 0.6% | 60% |
| 2 | 124% (120 to 128), takes 11% | 82% | 133% (125 to 139), takes 0.6% | 59% |
| 3 | 120% (116 to 125), takes 10% | 81% | 121% (119 to 123), takes 0.5% | 58% |
| 5 | 118% (113 to 122), takes 9% | 81% | 113% (108 to 126), takes 0.3% | 56% |
| 7 | 107% (100 to 116), takes 7% | 83% | does not fire | 55% |
| 10 | 122% (112 to 139), takes 11% | 89% | 81 contracts only (too few to judge) | 62% |
| 14 | does not fire | 84% | does not fire | 84% |

- **M3, the plain Blend-fed price.** The maker keeps a margin against a buyer who takes everything (upper bound 84% to 94% at every lead). A buyer who reads both public forecasts (B4) still wins at every lead from 1 to 10 days, in every hazard and window at leads 1 to 3. That is far less than before (the history-only price lost 236% to 271%, the older-forecast price 137% to 175%), but it is still a loss. The ordinary taker gets back 81 to 84 cents per dollar at six of seven leads, just under the 85-cent mark.
- **M3e, the same price with a margin set by how much the forecasts disagree.** The informed buyer almost stops: under 1% of contracts, and none for heat and cold in any single cell with 100 or more taken. What is left is rain at leads 1 to 5, which has no spread piece. The cost is the taker: 55 to 62 cents back per dollar at leads 1 to 10. Mean price per $1 of payout rises from 0.179 to 0.239.
- **Quote life: zero.** A quote left open 12 hours loses to the next Blend run at every lead from 1 to 10 days (plain: 120% to 140%; with the margin: 115% to 175% on 1% to 11% of contracts). Quotes have to be re-priced on every forecast run.
- **Held-out stations** show the same picture (B4 against M3: 117% to 128% at leads 1 to 5).
- **Lead 14:** no forecast in this data reaches it, so both makers quote the history-only price there.

**How sure.** The intervals resample four label years, the last a part year. They are weak. K1 as frozen needs every hazard and window to hold, so one cell can fail by chance; here the plain price fails in 9 of 9 cells at leads 1 to 3, which chance does not explain, while M3e's failures are 1 or 2 rain cells per lead with 136 to 389 contracts each.

**What changed on the way (all written before any real number).**
- 107,575 rows (12.7%) sold after our Blend archive ends on 2026-05-05 were left out (`A14b.md`).
- Buyer B4's rule for a missing forecast was fixed after the made-up-data rehearsal showed the first reading gave it a climate-only edge (`A14b.md`). A too-tight noise line in the rehearsal was then loosened (`A14c.md`).
- The run moved from the laptop to one small AWS box because the laptop gate was shut. The parity check (2,569,189 rows equal to A13's saved chances within 2e-6) passed there.

**Not tested.** A buyer with the European model, member ensembles, paid forecasts or the 07Z and 19Z Blend runs. Whether a maker can read a new bulletin within 2 hours (assumed). Real demand. Any place outside these 20 stations. A maker that prices from both forecasts together, which is the obvious next maker, was not allowed by A14 and has no result.

## A15: a quote priced from both public forecasts together (2026-11-13, simulated)

**Simulation only**, same rows as A14 (20 US stations, sales 2023 to 2026-05-05, 15% line, YES side, all stations together). Rules: `pricing/A15.md`, frozen and hashed before any number. The scorer ran once. The no-edge rehearsal, the planted clock leaks and every fail-closed check passed on the first run. The seat's own re-check (`pricing/a15_verify.py`, output in `pricing/results/a15/SEAT-VERIFY.txt`) matches the scorer on all 84 headline cells.

**Answer: reading both forecasts stops buyers who read only one of them, but a buyer who fits a slightly different model on the same two forecasts still wins at leads 1 to 7. No posted price in this test works for maker, taker and the informed-buyer test inside 10 days.**

| Lead (days) | M4: taker who buys everything gets back | M4: buyer with the same forecasts, model refitted per lead (B6) | M4: Blend-only reader (B3) | M4h (half markup): taker gets back | M4h: B6 |
|---|---|---|---|---|---|
| 1 | 82% | 121% (117 to 124), takes 13% | 108% (101 to 115), takes 8% | 90% | 123% (118 to 127), takes 15% |
| 2 | 81% | 116% (111 to 121), takes 12% | 108% (100 to 116), takes 9% | 89% | 118% (113 to 123), takes 14% |
| 3 | 81% | 113% (109 to 117), takes 8% | 109% (104 to 114), takes 11% | 89% | 114% (110 to 118), takes 10% |
| 5 | 84% | 125% (113 to 135), takes 3% | 112% (108 to 117), takes 13% | 92% | 126% (118 to 132), takes 7% |
| 7 | 86% | 132% (124 to 149), takes 11% | 112% (108 to 117), takes 15% | 95% | 117% (110 to 132), takes 30% |
| 10 | 84% | 93% (87 to 102), takes 10% | 89% (82 to 95), takes 8% | 93% | 108% (103 to 126), takes 42% |
| 14 | 84% | does not fire | does not fire | 92% | does not fire |

- **What got better.** Buyers who read only the older extended forecast (B5) or only the short-range forecast (B7) now lose money against M4 (they get back 69% to 83%). In A14 the both-forecast reader took 107% to 129% from the Blend-only price; that route is closed by construction.
- **What is left.** B6 holds no forecast the maker lacks. It only fits one model per lead instead of one for all leads, and it still gets back 113% to 132% at leads 1 to 7, in 5 to 9 of the 9 hazard-and-window cells per lead. The Blend-only reader keeps a small edge (108% to 112%). Held-out stations show the same (B6: 113% to 135% at leads 1 to 7). So the leak is now the maker's model error on the contracts a careful buyer picks, not a missing forecast.
- **Taker value.** M4 at full markup pays an every-contract taker 81 to 86 cents per dollar (under the 85 mark at six of seven leads). At half markup the taker gets 89 to 95 cents and the maker still keeps a margin against that taker at six of seven leads (upper bound 93% to 99%; at lead 7 it is 101%).
- **Lead 14.** M4h passes the three frozen marks there, because no forecast reaches 14 days. But the no-forecast buyer B0, which is not one of K1's buyers, gets back 108% (102 to 115) from M4h at lead 14 and 104% (98 to 119) at lead 10. So lead 14 is not safe either.
- **Quote life: zero again.** A 12-hour-old M4 quote loses 120% to 138% to the newer runs at leads 1 to 10.

**How sure.** Four label years, the last a part year; intervals are weak. K1 fails in many cells at once (60 for M4, 59 for M4h), which chance does not explain.

**Reading (the seat's, not a result).** Three steps of better forecast inputs moved the informed buyer from 236-271% (history-only price) to 137-175% (older forecast) to 107-129% (newest Blend) to 113-132% (both forecasts, against a buyer with a different fit). A thin posted price that anyone may take keeps losing on the contracts a selective buyer picks, while a buyer who takes everything is profitable for the maker even at half markup. That points at who may take a quote and how much (RFQ, limits, last look), not at a better formula. None of that is tested here.

**Not tested.** The European model, member ensembles, paid forecasts, the 07Z and 19Z Blend runs, the 06Z and 18Z short-range runs; real demand; any place outside these 20 stations; any margin for model disagreement on M4; any rule about who may take a quote.

## Fake-data and fidelity checks

| Check | Result | Status |
|---|---|---|
| F1 no-trend weather, same pipeline | Hit 16.1% vs chance 14.7%: gap +1.4 (year s.e. 0.13), trend in the gap about 0. Loss ratio 83.6%. I had no independent figure for the "known" selection size, so this measures it rather than confirms it | Pass, with that note |
| F1b same with shift 21 | Gap +0.4 overall; heat -1.7, cold -2.5, monsoon and drought +2 | Reported |
| F2 planted +0.5 C a decade | Heat bias +3.0 (base +1.1). E5 cuts it to +0.7, E6 to +0.9. Cold moves the other way | Pass |
| F3 no look-ahead by mutation | **Caught a real leak in E6** on the first run. Fixed before any outcome was read. Rerun: 226 contracts, 0 changed | Pass after fix |
| F4 fidelity against real engine.js | 5,760 contracts, max p gap 3e-8, ask and NO price gaps 0. First run found 5 gaps at the series start, fixed | Pass |
| F5 shuffled years | Planted +0.99 C a decade drops to -0.14 after shuffling. Capital on a shared year effect: 13.3 against 1.1 with independent draws | Pass |
| F6 second code path | Real engine on 3 cities: demo 7,210 contracts and patch 7,277, 0 line gaps, 0 ask gaps, 0 hit gaps, same loss ratio | Pass |
| F7 feed fidelity | POWER vs demo: temperature correlation 0.92, rain 0.73, wind 0.75. POWER vs stations: temperature 0.88 (reads 1.5 C cool), rain 0.53 | Found the data breaks above |

## Limits

- **No forecast pick-off was measured.** Ensemble history isn't free. The live page blends forecasts inside 16 days. Selective-buyer results use history and recent weather only. A real forecast buyer is likely worse for the maker, and this test can't say by how much.
- **Bursts have the weakest data:** 6 test years, a table jump and data that smooths bursts (SETTLEMENT-BACKTEST: gauge bursts seen 36% in New York, 11% in Miami). Nothing here says bursts can be priced.
- **Settlement is on the same source as the price.** Earlier work says model and station disagree on 41-66% of paying days. A real contract also carries that basis.
- **POWER is 0.5 degree data and its levels differ from the demo's.** The mixed-book 84% is not the page's number.
- **Equal-weight books.** Real flow, concentration and size are unknown, and there is no demand data.
- **Template hedges stand in for the LLM.** The LLM may pick different lines, and templates lean heavily on per-day.
- **Held-out reads on S4 for arm P aren't clean.** I designed it after seeing them. Clean reads are marked in the table.
- **The selective buyer only buys YES.** NO-side picking wasn't tested.
- **Licences:** Open-Meteo is non-commercial, and POWER and non-US GHCN need checking before any product use.

## What can and can't be claimed (YC)

**Can say, with the wording kept:**

- "In a simulated walk-forward test on free data, our demo's climate price paid out about 84 cents per dollar collected across 64 cities and 35 years, against an uninformed buyer. On the demo's own 16-city data for 2020-2025 it was about 100 cents, too close to call."
- "A selective buyer using only free data pushed it to about 126 cents. We don't yet have a price that stops that."
- "Using the same years to set and test a price flattered it by 8 to 14 points. We now test walk-forward."
- "In this test, a better estimate cut the spread needed more than widening it did." Say it's a simulation on one model-settled data set.

**Can't say:**

- That the demo's formula made money on its real data source in recent years. Arm E is 98% (94-103) in 2015-2026: can't tell.
- That the patch fixes heat, monsoon or bursts on that source. It doesn't.
- That the stations test is current to 2026 worldwide. It runs mostly to August 2025 outside about 16 cities.
- That the prices work, or that a maker would make money. No real maker exists, and nobody has traded.
- That the vault needs only about 24 cents per $1. That's the best case: uninformed flow and a margin that real buyers may remove.
- Anything about forecasts, or that bursts or monsoon are priced well. They lost.
- Any 1-in-100 figure.
- That it contradicts the Kalshi finding. These are different markets. Kalshi's markup-over-bias result stands; this test only suggests that with no market price to lean on, estimates may matter more. YC-W27-DRAFT.md's line "the missing piece is liquidity more than forecasting" should carry that caveat for thin local contracts.

## Questions for the owner

- **Fill the stations gap after August 2025?** Most non-US stations stop then, on NCEI too. Filling it means picking new stations or another free source, which is a new selection and not this frozen test. I'd do it only if a stations claim about 2026 outside the US matters for YC, because POWER and arm E already cover 2026.
I decided everything needed to keep going. These are yours:

1. **Apply the patch?** I recommend yes, with test 22 updated. It's cheaper and better on clean reads, though still fails on bursts, monsoon and a selective buyer.
2. **Hide or flag burst contracts?** I recommend hiding them from suggested hedges on this data, since they lost on the only data that has them and the page already warns they're smoothed.
3. **Rewrite the 50% rule?** I recommend dropping the "at least one paying year" push toward more common lines, or telling the visitor when that's what happened, because it raises the premium 72% under a note saying cost was cut. Separate rule for per-day.
4. **Pin the data model? (Owner: yes, 33 cities first; test armed.)** The jumps are now well supported for wind, gust and 1-hour rain. Using `models=era5` should remove them, but heat still needs a re-priced test. That means a fresh pull: about 22,400 units for 64 cities, so about 3 days at the 9,500 daily limit, if the era5 model costs the same per request. I'd do it before quoting any Open-Meteo-based price, and the patch doesn't include it yet.
- **Pull the other 31 cities?** About 10,850 units on the current request, so about 2 days at the daily limit. I'd skip this and spend the units on the pinned pull, because POWER suggests the 33 are not a skewed mix.
5. **Longer tables?** Trend-adjusted estimators need 30 years of data, which is about 3 times the archive request. Worth it only if the page starts pricing heat seriously.

## Not finished

**Arm E landed on 33 of 64 cities.** Book H and capital were not run on it, and neither was any pinned-model test. See "Arm E: the demo's real source".

**Pinned era5 test is armed, no results yet.** The owner picked this. Addendum A9 was hashed before any pinned pull. The pull starts at 2026-11-05 00:02Z. Log: `pricing/results/arm_ep.log`.

## Files

Everything is under `.planning/pricing/`: `PREREG.md`, `A1.md` to `A6.md`, `PREREG.sha256`, `cities.py`, `core.py`, `run_book.py`, `q1.py`, `q1b.py`, `q1c.py`, `q2_fit.py`, `q2_nn.py`, `q2_dev.py`, `q2_spread.py`, `q2_s4.py`, `q2_s4b.py`, `q3.py`, `q4.py`, `q4w.py`, `q4_grid.py`, `q_clean.py`, `finals.py`, `bookh.mjs`, `fake.py`, `f3.py`, `f1b.py`, `f4_*`, `f6_*`, `f7_feed.py`, `pull_era5.py`, `arm_e_launch.py`, `arm_e_driver.sh`, `rsswatch.py`, `q_cmp.py`, `q_e21.py`, `proposal/engine.tmpl.js`, `proposal/engine.js`, and `results/`. Data is in `data/cache/wxprice/` (ignored by git, 1.4 GB). Progress notes are in `.planning/PRICING-NOTES.md`.
