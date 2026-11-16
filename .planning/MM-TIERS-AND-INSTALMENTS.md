# Market-maker tiers and customer instalments: simulation results

All of this is simulation on simulated prices. Nothing is live, no real money or real maker is involved, and the makers are made up. Scripts and raw results are in `apps/demo/analysis/`. To rerun: `build-instances.mjs`, then `mm-sim.mjs` (also with `extra` and `extra2`), `instalments.mjs`, `rfq-score.mjs` and `make-tables.mjs`.

## The answers

**Idea 1: does 50% quote time → 2x hold up? No, not as stated.**

- **Quote time doesn't measure anything here.** Direct-quote markets have no resting quotes. A maker answering every request 15 cents wide would count as 100% "quoting" and score 6% on a measure that fits.
- **What makes 2x safe is the mix of the book, not how often the maker quotes.** On the climate path, a 5-city book of about 40 contracts at 2x had no wipe in 2,700 test periods. One city and one hazard at 2x was wiped 15.1% of the time within 90 days (interval 12.1% to 18.6%). The vault lost $2.33 per $100 of worst-case exposure on average, $21.12 at the 95th percentile and $68.60 at worst.
- **What the numbers support:** 1x for anyone, 1.5x at a 50% score, 2x at a 70% score, both with concentration caps. 3x passes the test on a mixed 5-city book, but I would hold it until there is real forecast data. 5x fails.
- **The ramp works but takes back most of the leverage.** Ramping to 100% 7 days before the window took the vault's shortfall to about zero on the books the caps allow, and cut it by 88% or more on the worst book. But 2x then only frees margin like 1.27x, and a 2x maker with no spare cash got a margin call in 72% to 91% of 90-day periods.

**Idea 2: last payment at least 15 days before the window, 40% deposit, add $0.50 per $100 of payout.**

- **A missed payment should end the cover that day.** Any grace period counts toward the 15 days.
- **Maker loss on that plan:** $0.10 to $0.42 per $100 of payout across the stress cases, against a typical premium of $26.80.
- **A last payment 7 days out is too late.** At a 25% deposit it just passes the moderate bar at 4.5% of premium, against a 5% limit, but it's 5.9% on 7-day contracts and 8.9% ($2.38 per $100 of payout) in the severe stress.
- **priceAt alone shows a loss of exactly $0 before the window, because its price does not move there.** That is a blind spot in the price, not a safe result. Every number above zero comes from a forecast stress I assumed.

**The main limit, plainly:** the price path here comes from climate plus realised days, not real forecasts. Before a window starts the price does not move at all, so moves before a window are understated. The stress cases are labelled guesses, not measurements. Real forecast history is what would settle both ideas.

## Proposed tiers (starting numbers)

"Score" and "hard score" are defined in the section on gaming. Vault risk is the worst result across the books each tier allows, on both the climate path and the moderate stress with bad flow, with no ramp. Shortfall is per $100 of worst-case exposure.

| Tier | Requirement over 14 days | Leverage | Book rules | Wiped in 14 / 90 days | Vault shortfall over 90 days: mean / 95th / worst | Verdict |
|---|---|---|---|---|---|---|
| 0 | None, open to anyone | 1x | None | 0.00% / 0.56% | $0.022 / $0.00 / $9.30 | Pass. The small loss is only on one-hazard books, because the sale check counted paper profit as margin |
| 1 | Score 50%+, hard score 25%+, 200+ requests | 1.5x | No more than 10% of worst-case in one city + hazard | 0.00% / 0.22% | $0.013 / $0.00 / $11.00 | Pass |
| 2 | Score 70%+, hard score 35%+, 200+ requests | 2x | Tier 1 cap, and 40+ open contracts | 0.00% / 1.11% | $0.095 / $0.00 / $23.70 | Pass, close to the $0.10 bar |
| 3, not at launch | Score 90%+, hard score 45%+, 200+ requests | 3x | Tier 2 rules, 5+ cities, 25% max per city, 40% max per hazard family | 0.00% / 1.19% | $0.042 / $0.00 / $17.70 | Passes on mixed books. Hold for real forecast data |
| None | Any | 5x | 5 cities | 0.33% / 10.1% | $0.466 / $3.17 / $21.10 | Fail |
| Founder's version | 50% quote time | 2x | No caps | 1.07% / 15.1% | $2.45 / $22.49 / $68.60 | Fail |

How these rows were built:

- **The bar was fixed before any number was produced:** 14-day wipe under 1%, 90-day wipe under 5%, mean shortfall under $0.10 and 95th percentile under $0.50, on a 5-city book. See `apps/demo/analysis/PREREG.txt`.
- **The founder's row** takes the worst figure for each number across the two runs, so its columns can come from different runs.
- **The cap numbers are partly untested.** Books holding about 8% in one city + hazard passed and a book holding 100% failed, so 10% is my judgment, not a found limit. I only tested 13 and 40 contracts: 13 narrowly failed at 2x ($0.116) and 40 passed. The 40% hazard-family cap was not run itself: 100% rain types failed at 3x ($0.163 on the climate path) and a mixed book passed.
- **Score cut-offs don't come from the risk numbers.** Nothing here links score to solvency. The cut-offs are a policy choice that decides who earns a reward, and the caps are what protect the vault.
- **Ramp decision for the founder:** I would use N=7 until forecast history exists, because the no-ramp passes lean on stress cases I made up. The cost is that 2x then acts like about 1.27x on this book. Dropping the ramp gives a true 2x and relies on the caps alone.

## Idea 1: how it was simulated

- **Maker:** sells YES to customers at the best quote from the engine's made-up makers ($10k size, mean half-spread 4.1 cents). The fee goes to the venue. Equal $1 payouts, about 40 contracts open, sold 7, 14, 30 or 60 days before the window.
- **Contracts:** all 12 hazards on a weekly grid across 16 cities, 2015 to 2025: 93,185 contracts, mean price 20.98%, mean hit rate 21.53%.
- **Keeping test years apart:** each line was set using only years of the opposite parity (even vs odd). Prices come from priceAt, which leaves out the window's own year.
- **Collateral:** worst-case net loss at the start of the period divided by leverage. No top-ups without a ramp. The maker keeps selling only if its equity still covers margin. A wipe means equity reaches zero, counting the mark on open contracts.
- **After a wipe:** the book runs to settlement, and the shortfall is whatever remains below zero.
- **Sample:** 2,700 period starts (10 sampled makers × 270 start dates, 14 days apart) per row. Intervals are 95%, from resampling whole years (11 years).
- **Zeros are not proof of no risk.** The periods overlap and the real sample is about 43 separate 90-day stretches of weather. On that count a 0.00% could hide a true rate of up to about 7% per 90 days.

### Results on the climate path, no ramp

Shortfall is dollars per $100 of worst-case exposure. The 95th percentile is often $0 because fewer than 5% of periods have any wipe.

| Book | Leverage | Wiped in 14 days | Wiped in 90 days | 14-day shortfall: mean / 95th / worst | 90-day shortfall: mean (interval) / 95th / worst |
|---|---|---|---|---|---|
| One city, mixed hazards | 1x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| One city, mixed hazards | 1.25x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| One city, mixed hazards | 1.5x | 0.00% (0.00 to 0.00) | 0.04% (0.00 to 0.12) | $0.000 / $0.00 / $0.0 | $0.002 (0.000 to 0.006) / $0.00 / $4.8 |
| One city, mixed hazards | 2x | 0.00% (0.00 to 0.00) | 0.26% (0.00 to 0.81) | $0.000 / $0.00 / $0.0 | $0.023 (0.000 to 0.074) / $0.00 / $21.5 |
| One city, mixed hazards | 3x | 0.04% (0.00 to 0.11) | 1.52% (0.43 to 3.25) | $0.004 / $0.00 / $11.1 | $0.102 (0.007 to 0.300) / $0.00 / $27.1 |
| One city, mixed hazards | 5x | 0.96% (0.63 to 1.40) | 8.11% (5.74 to 12.4) | $0.071 / $0.00 / $33.2 | $0.480 (0.186 to 0.981) / $1.26 / $39.8 |
| 5 cities | 1x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities | 1.25x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities | 1.5x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities | 2x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities | 3x | 0.00% (0.00 to 0.00) | 0.26% (0.04 to 0.69) | $0.000 / $0.00 / $0.0 | $0.012 (0.000 to 0.038) / $0.00 / $9.0 |
| 5 cities | 5x | 0.04% (0.00 to 0.11) | 3.70% (1.76 to 6.82) | $0.001 / $0.00 / $2.1 | $0.176 (0.041 to 0.411) / $0.00 / $26.2 |
| All 16 cities | 1x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| All 16 cities | 1.25x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| All 16 cities | 1.5x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| All 16 cities | 2x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| All 16 cities | 3x | 0.00% (0.00 to 0.00) | 0.04% (0.00 to 0.12) | $0.000 / $0.00 / $0.0 | $0.001 (0.000 to 0.004) / $0.00 / $2.2 |
| All 16 cities | 5x | 0.00% (0.00 to 0.00) | 1.74% (0.40 to 4.04) | $0.000 / $0.00 / $0.0 | $0.041 (0.003 to 0.095) / $0.00 / $11.2 |
| One city, one hazard | 1x | 0.00% (0.00 to 0.00) | 0.15% (0.03 to 0.26) | $0.000 / $0.00 / $0.0 | $0.006 (0.000 to 0.013) / $0.00 / $7.4 |
| One city, one hazard | 1.25x | 0.00% (0.00 to 0.00) | 3.15% (1.93 to 4.40) | $0.000 / $0.00 / $0.0 | $0.277 (0.132 to 0.419) / $0.00 / $31.0 |
| One city, one hazard | 1.5x | 0.15% (0.00 to 0.36) | 7.56% (5.88 to 9.22) | $0.024 / $0.00 / $33.3 | $0.879 (0.600 to 1.169) / $3.72 / $44.3 |
| One city, one hazard | 2x | 1.04% (0.67 to 1.46) | 15.1% (12.1 to 18.6) | $0.239 / $0.00 / $50.0 | $2.334 (1.661 to 2.887) / $21.12 / $68.6 |
| One city, one hazard | 3x | 7.07% (5.85 to 8.04) | 28.4% (23.8 to 33.1) | $1.478 / $0.00 / $66.7 | $4.863 (3.898 to 5.859) / $37.64 / $87.5 |
| One city, one hazard | 5x | 14.6% (13.4 to 15.9) | 41.5% (35.2 to 46.6) | $3.372 / $30.47 / $92.9 | $7.949 (6.459 to 9.350) / $51.16 / $105.8 |
| 5 cities, 13 contracts | 1x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities, 13 contracts | 1.25x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities, 13 contracts | 1.5x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 5 cities, 13 contracts | 2x | 0.04% (0.00 to 0.12) | 0.33% (0.08 to 0.70) | $0.002 / $0.00 / $5.5 | $0.019 (0.003 to 0.047) / $0.00 / $19.1 |
| 5 cities, 13 contracts | 3x | 0.11% (0.00 to 0.22) | 3.63% (2.34 to 5.38) | $0.013 / $0.00 / $22.2 | $0.221 (0.116 to 0.397) / $0.00 / $31.8 |
| 5 cities, 13 contracts | 5x | 1.52% (0.97 to 2.24) | 16.3% (12.2 to 22.0) | $0.151 / $0.00 / $35.5 | $1.105 (0.750 to 1.631) / $9.34 / $39.0 |
| 3 cities, rain types only | 1x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 3 cities, rain types only | 1.25x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 3 cities, rain types only | 1.5x | 0.00% (0.00 to 0.00) | 0.00% (0.00 to 0.00) | $0.000 / $0.00 / $0.0 | $0.000 (0.000 to 0.000) / $0.00 / $0.0 |
| 3 cities, rain types only | 2x | 0.00% (0.00 to 0.00) | 1.11% (0.32 to 2.11) | $0.000 / $0.00 / $0.0 | $0.046 (0.008 to 0.095) / $0.00 / $17.2 |
| 3 cities, rain types only | 3x | 0.26% (0.07 to 0.52) | 6.19% (3.72 to 9.34) | $0.027 / $0.00 / $25.6 | $0.533 (0.211 to 0.870) / $0.00 / $33.9 |
| 3 cities, rain types only | 5x | 1.85% (1.11 to 3.00) | 17.1% (11.4 to 24.8) | $0.226 / $0.00 / $47.2 | $1.855 (0.960 to 2.730) / $14.84 / $47.2 |

The first three books are the ones asked for. I added the other three to find where the caps should sit.

### Same-event and season correlation

Shuffling weather between years, with the same contracts at the same time of year, shows how much shared weather matters.

| Book | Leverage | Real weather: 90-day wipe, mean shortfall | Same contracts, weather shuffled between years | Priced from 2015-2019, tested 2020-2025 | Spread of 1 cent |
|---|---|---|---|---|---|
| One city, mixed hazards | 3x | 1.52%, $0.102 | 0.26%, $0.001 | 1.36%, $0.064 | 2.52%, $0.103 |
| One city, mixed hazards | 5x | 8.11%, $0.480 | 3.30%, $0.130 | 6.71%, $0.415 | 15.7%, $0.790 |
| 5 cities | 3x | 0.26%, $0.012 | 0.00%, $0.000 | 0.14%, $0.004 | 0.48%, $0.008 |
| 5 cities | 5x | 3.70%, $0.176 | 1.63%, $0.035 | 2.43%, $0.110 | 9.04%, $0.271 |
| All 16 cities | 3x | 0.04%, $0.001 | 0.04%, $0.002 | 0.21%, $0.002 | 0.19%, $0.000 |
| All 16 cities | 5x | 1.74%, $0.041 | 1.89%, $0.066 | 4.79%, $0.213 | 5.63%, $0.159 |

- **Shared weather matters most in one city.** At 5x, one-city wipes go from 3.30% (shuffled) to 8.11% (real), and mean shortfall from $0.130 to $0.480.
- **It fades with spread.** On all 16 cities real and shuffled are about equal, 1.74% and 1.89%, within noise.
- **Old prices hurt.** With prices from 2015-2019 tested on 2020-2025 (1,400 periods), hit rate was 22.3% against a price of 19.8%. Heat was 26.1% against 17.4% and 1-hour bursts 24.1% against 15.0%. Heat's 8.7-cent gap is larger than its 4.7-cent half-spread, so stale climate prices can lose money on their own. Drought and dry spells went the other way.
- **Spread is the maker's cushion.** The typical maker earned about $13 per $100 of exposure over 90 days, and that is what absorbs losses. At a 1-cent spread, 5x on 5 cities is wiped 9.04% of the time rather than 3.70%. 2x stays at zero.

### Forecast stress (labelled proxy, not measured)

The first stress added step jumps in price 15 and 7 days before the window. The jumps follow the real outcome, so they are fair on average, with 70% of the noise shared within one city and week. How much the forecast explains is assumed: 15% at 15 days out and 40% at 7 days out (moderate), 30% and 70% (severe), scaled down for windows over 14 days.

That stress alone *lowered* wipes, because the maker repriced contracts sold late. So I added a harsher stress after that first look: for contracts sold within 15 days, the customer picks the one the forecast likes most out of 3, and the maker's price moves only half way to the forecast. Both the skill levels and this flow are invented.

| Book | Leverage | Climate path: 90-day wipe, mean shortfall | Forecast stress + bad flow, moderate: 14-day wipe, 90-day wipe, mean / 95th / worst | Same, severe: 90-day wipe, mean |
|---|---|---|---|---|
| One city, mixed hazards | 1.5x | 0.04%, $0.002 | 0.00%, 0.07%, $0.004 / $0.00 / $7.0 | 0.00%, $0.000 |
| One city, mixed hazards | 2x | 0.26%, $0.023 | 0.00%, 0.37%, $0.025 / $0.00 / $23.7 | 0.22%, $0.012 |
| One city, mixed hazards | 3x | 1.52%, $0.102 | 0.04%, 4.67%, $0.305 / $0.00 / $37.5 | 4.41%, $0.217 |
| One city, mixed hazards | 5x | 8.11%, $0.480 | 1.85%, 21.3%, $1.584 / $12.09 / $50.8 | 20.3%, $1.290 |
| 5 cities | 1.5x | 0.00%, $0.000 | 0.00%, 0.00%, $0.000 / $0.00 / $0.0 | 0.00%, $0.000 |
| 5 cities | 2x | 0.00%, $0.000 | 0.00%, 0.04%, $0.000 / $0.00 / $0.0 | 0.00%, $0.000 |
| 5 cities | 3x | 0.26%, $0.012 | 0.00%, 1.19%, $0.042 / $0.00 / $17.7 | 0.56%, $0.019 |
| 5 cities | 5x | 3.70%, $0.176 | 0.33%, 10.1%, $0.466 / $3.17 / $21.1 | 8.96%, $0.385 |
| All 16 cities | 1.5x | 0.00%, $0.000 | 0.00%, 0.00%, $0.000 / $0.00 / $0.0 | 0.00%, $0.000 |
| All 16 cities | 2x | 0.00%, $0.000 | 0.00%, 0.00%, $0.000 / $0.00 / $0.0 | 0.00%, $0.000 |
| All 16 cities | 3x | 0.04%, $0.001 | 0.00%, 0.33%, $0.013 / $0.00 / $8.6 | 0.37%, $0.008 |
| All 16 cities | 5x | 1.74%, $0.041 | 0.11%, 8.15%, $0.289 / $0.97 / $15.9 | 8.33%, $0.350 |
| One city, one hazard | 1.5x | 7.56%, $0.879 | 0.07%, 6.52%, $1.016 / $3.76 / $40.6 | 4.52%, $0.561 |
| One city, one hazard | 2x | 15.1%, $2.334 | 1.07%, 12.3%, $2.445 / $22.49 / $64.7 | 9.81%, $1.532 |
| One city, one hazard | 3x | 28.4%, $4.863 | 5.56%, 23.0%, $4.703 / $37.99 / $101.1 | 18.9%, $3.148 |
| One city, one hazard | 5x | 41.5%, $7.949 | 13.0%, 34.5%, $7.488 / $53.12 / $116.4 | 30.9%, $5.368 |
| 5 cities, 13 contracts | 1.5x | 0.00%, $0.000 | 0.00%, 0.15%, $0.008 / $0.00 / $11.0 | 0.07%, $0.002 |
| 5 cities, 13 contracts | 2x | 0.33%, $0.019 | 0.07%, 1.89%, $0.116 / $0.00 / $23.0 | 1.11%, $0.050 |
| 5 cities, 13 contracts | 3x | 3.63%, $0.221 | 0.48%, 9.93%, $0.777 / $5.93 / $39.6 | 9.74%, $0.600 |
| 5 cities, 13 contracts | 5x | 16.3%, $1.105 | 4.70%, 30.1%, $2.613 / $18.53 / $59.7 | 29.1%, $2.231 |
| 3 cities, rain types only | 1.5x | 0.00%, $0.000 | 0.00%, 0.22%, $0.013 / $0.00 / $8.9 | 0.00%, $0.000 |
| 3 cities, rain types only | 2x | 1.11%, $0.046 | 0.00%, 0.89%, $0.095 / $0.00 / $23.1 | 0.96%, $0.057 |
| 3 cities, rain types only | 3x | 6.19%, $0.533 | 0.04%, 5.22%, $0.588 / $0.00 / $43.0 | 4.48%, $0.376 |
| 3 cities, rain types only | 5x | 17.1%, $1.855 | 1.52%, 16.6%, $1.772 / $14.26 / $57.4 | 14.1%, $1.388 |
| 5 cities, rain types only | 1.5x | 0.00%, $0.000 | 0.00%, 0.00%, $0.000 / $0.00 / $0.0 | not run |
| 5 cities, rain types only | 2x | 0.04%, $0.001 | 0.00%, 0.00%, $0.000 / $0.00 / $0.0 | not run |
| 5 cities, rain types only | 3x | 2.74%, $0.163 | 0.00%, 2.37%, $0.150 / $0.00 / $14.0 | not run |
| 5 cities, rain types only | 5x | 12.3%, $0.972 | 0.52%, 12.3%, $0.964 / $8.57 / $29.2 | not run |

### What ramping does

Each cell is the mean shortfall per $100, as 14-day / 90-day, under moderate stress with bad flow, when the maker cannot meet the margin call and the vault holds the book to settlement. "N=7" means 100% margin 7 days before the window, reached over the prior 7 days.

| Book | Leverage | No ramp | Ramp N=0 | N=2 | N=7 | N=14 | Engine marginRamp as is |
|---|---|---|---|---|---|---|---|
| One city, mixed hazards | 2x | $0.000 / $0.025 | $0.003 / $0.003 | $0.002 / $0.002 | $0.000 / $0.000 | $0.000 / $0.000 | $0.008 / $0.008 |
| One city, mixed hazards | 3x | $0.006 / $0.305 | $0.011 / $0.011 | $0.011 / $0.011 | $0.002 / $0.002 | $0.000 / $0.000 | $0.021 / $0.021 |
| One city, mixed hazards | 5x | $0.201 / $1.584 | $0.017 / $0.017 | $0.015 / $0.015 | $0.008 / $0.008 | $0.001 / $0.001 | $0.064 / $0.067 |
| 5 cities | 2x | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 |
| 5 cities | 3x | $0.000 / $0.042 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 |
| 5 cities | 5x | $0.019 / $0.466 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.005 / $0.005 |
| One city, one hazard | 2x | $0.232 / $2.445 | $0.474 / $0.508 | $0.428 / $0.459 | $0.267 / $0.284 | $0.144 / $0.158 | $0.948 / $1.213 |
| One city, one hazard | 3x | $1.513 / $4.703 | $0.898 / $0.943 | $0.792 / $0.829 | $0.478 / $0.509 | $0.247 / $0.269 | $1.678 / $2.095 |
| One city, one hazard | 5x | $3.458 / $7.488 | $1.450 / $1.528 | $1.241 / $1.302 | $0.709 / $0.734 | $0.356 / $0.391 | $2.482 / $3.031 |
| 5 cities, 13 contracts | 2x | $0.009 / $0.116 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 |
| 5 cities, 13 contracts | 3x | $0.078 / $0.777 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.050 / $0.053 |
| 5 cities, 13 contracts | 5x | $0.504 / $2.613 | $0.010 / $0.010 | $0.006 / $0.006 | $0.000 / $0.000 | $0.000 / $0.000 | $0.227 / $0.245 |
| 3 cities, rain types only | 2x | $0.000 / $0.095 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.014 / $0.017 |
| 3 cities, rain types only | 3x | $0.008 / $0.588 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.050 / $0.058 |
| 3 cities, rain types only | 5x | $0.235 / $1.772 | $0.002 / $0.002 | $0.000 / $0.000 | $0.000 / $0.000 | $0.000 / $0.000 | $0.143 / $0.152 |

- **Example of the cut.** One city, one hazard at 2x over 90 days: no ramp $2.45, N=0 $0.51 (79% less), N=2 $0.46 (81%), N=7 $0.28 (88%), N=14 $0.16 (94%). On the climate path it is $2.33, then $0.32, $0.29, $0.13, $0.07.
- **If the maker pays its calls,** shortfall is $0 by construction on the climate path, because the price only moves once a contract is fully margined. Under stress the only gaps were at 5x on one city and one hazard: $0.030 at N=0 and $0.008 at N=2, zero at N=7 and N=14. That is why I would pick N=7.
- **If the vault can resell a failed maker's book** at the mark plus 3 cents, shortfall is about $0 too. That assumes another maker is there to buy on a bad day, and this run can't check that.
- **The ramp only helps if the maker has the cash.** At 2x and above, a maker holding no spare cash got a call within 14 days in 42% to 93% of periods, and within 90 days in 65% to 97%. Plan on spare cash, or expect the ramp to act as an early default trigger.

The ramp's cost, as margin needed against worst-case exposure on the 5-city book. Most of the book sits close to its window because sales are at most 60 days ahead, so longer-dated sales would keep more of the leverage.

| Headline leverage | No ramp | N=0 | N=2 | N=7 | N=14 | Engine marginRamp |
|---|---|---|---|---|---|---|
| 1.25x | 80% = 1.25x | 89% = 1.13x | 89% = 1.12x | 92% = 1.09x | 94% = 1.06x | 85% = 1.18x |
| 1.5x | 67% = 1.50x | 81% = 1.23x | 82% = 1.22x | 86% = 1.16x | 90% = 1.11x | 75% = 1.33x |
| 2x | 50% = 2.00x | 71% = 1.40x | 73% = 1.37x | 79% = 1.26x | 85% = 1.18x | 63% = 1.60x |
| 3x | 33% = 3.00x | 62% = 1.61x | 64% = 1.56x | 72% = 1.38x | 80% = 1.25x | 50% = 1.99x |
| 5x | 20% = 5.00x | 54% = 1.84x | 57% = 1.76x | 67% = 1.50x | 76% = 1.32x | 40% = 2.49x |

## How the program can be gamed, and a measure that fits

**Proposed measure.** Over 14 rolling days, the share of requests the maker answered:

- within **2 seconds**,
- within **3 cents** of the best price on that side,
- at **$10k or the requested size, whichever is smaller**,
- with a firm quote. A rejected fill counts as a miss.

**Rules around it:**

- **200+ counted requests.** At 200, a 50% score is known to about ±7 points.
- **Score only the cities and hazards the maker signed up for,** so specialists aren't punished.
- **Exclude the maker's own and affiliated requests,** and make at least 20% of requests hidden venue test requests.
- **Hard score:** the same measure on requests where the venue's forecast at least doubled the price and it's above 20%. It must reach half the tier's score.
- **Venue outages don't count against a maker.**

I ran it on 20,000 simulated requests (8,907 inside forecast reach, 964 hard). Five gaming makers were added to the engine's four.

| Maker | Answered at all | Proposed score (2 s, 3 cents, $10k) | On hard requests | Tier reached |
|---|---|---|---|---|
| Maker A | 100% | 74% | 82% | 2 |
| Maker B | 100% | 100% | 100% | 3 |
| Maker C | 100% | 43% | 54% | 0 |
| Maker D | 75% | 10% | 12% | 0 |
| Wide, always answers | 100% | 6% | 5% | 0 |
| Tight but $100 size | 100% | 0% | 0% | 0 |
| Only safe requests | 28% | 28% | 0% | 0 |
| Quits when weather turns | 95% | 95% | 0% | 0 |
| Slow on purpose (30 s) | 100% | 0% | 0% | 0 |

- **The hard score is what catches the maker that quits when weather turns.** That maker scores 95% overall and 0% on hard requests. The other four gamers fail on the main score.
- **Specialists work if scored in their lane.** Maker C scores 43% overall and 100% on 7,247 requests in its rain lane.
- **Settings matter.** Maker A gets 62%, 74% and 97% at 2, 3 and 5 cents. Slow Maker D gets 10% at 2 seconds and 72% at 5 seconds. Across all quotes, the gap to best is 1.3 cents at the median and 2.9 cents at the 75th percentile, which is why I started at 3 cents.
- **These makers follow fixed rules in the engine,** so this only shows the measure can separate these behaviours. It doesn't show where real makers would land. Three cents is also loose on contracts priced under 15 cents, and I didn't test a tighter rule there.

Gaming I did not simulate: fake request pairs between two "unrelated" makers, working hard for 14 days then coasting, and quoting well but refusing to fill. Also, a maker that drops a tier gets a margin call just as weather turns, which could make a bad day worse. The stable API connection can't be tested on this data. It looks like a cheap perk, not a safety measure.

## Idea 2: value of the walk-away option

**Setup.** A contract sold 90 days before its window, deposit, then equal monthly payments, every third contract from the grid (31,062 contracts over 11 years). Mean premium is $26.80 per $100 of payout. Intervals resample whole years.

**The customer's rule.** Walk if the remaining payments cost more than rebuying the cover today (value plus today's spread). The customer only looks at today's choice, so these figures are a floor. The "ceiling" case, where the customer knows the outcome at the last payment, is the top of the range.

**The number shown** is what the maker loses to walks: the unpaid premium, minus the payout it no longer owes on the real outcome.

**Forecast reach:** about 15 days. Before that, priceAt and the forecast stress are both flat, unless a small seasonal skill is added (2% of variance, assumed).

### 25% deposit, by date of last payment

| Last payment | Case | Maker loss per $100 payout (interval) | Share of premium | Contracts that walk | Unpaid premium, per $100 payout | Worst year |
|---|---|---|---|---|---|---|
| 30 days before | priceAt only | $0.00 (0.00 to 0.00) | 0.0% | 0% | $0.00 | $0.00 |
| 30 days before | Moderate forecast stress | $0.00 (0.00 to 0.00) | 0.0% | 0% | $0.00 | $0.00 |
| 30 days before | Severe forecast stress | $0.00 (0.00 to 0.00) | 0.0% | 0% | $0.00 | $0.00 |
| 30 days before | Moderate + small seasonal skill | $1.08 (0.93 to 1.24) | 4.0% | 17% | $2.76 | $1.68 |
| 30 days before | Ceiling: customer knows the outcome at the last payment | $7.09 (6.92 to 7.22) | 26.4% | 70% | $7.09 | $7.43 |
| 15 days before | priceAt only | $0.00 (0.00 to 0.00) | 0.0% | 0% | $0.00 | $0.00 |
| 15 days before | Moderate forecast stress | $0.24 (0.19 to 0.27) | 0.9% | 5% | $0.28 | $0.32 |
| 15 days before | Severe forecast stress | $0.77 (0.71 to 0.84) | 2.9% | 14% | $0.92 | $0.98 |
| 15 days before | Moderate + small seasonal skill | $0.96 (0.81 to 1.12) | 3.6% | 14% | $2.34 | $1.51 |
| 15 days before | Ceiling: customer knows the outcome at the last payment | $4.32 (4.20 to 4.41) | 16.1% | 59% | $4.32 | $4.54 |
| 7 days before | priceAt only | $0.00 (0.00 to 0.00) | 0.0% | 0% | $0.00 | $0.00 |
| 7 days before | Moderate forecast stress | $1.19 (1.12 to 1.27) | 4.5% | 21% | $1.43 | $1.48 |
| 7 days before | Severe forecast stress | $2.38 (2.29 to 2.46) | 8.9% | 36% | $2.52 | $2.64 |
| 7 days before | Moderate + small seasonal skill | $1.96 (1.81 to 2.11) | 7.3% | 29% | $3.48 | $2.58 |
| 7 days before | Ceiling: customer knows the outcome at the last payment | $4.40 (4.28 to 4.50) | 16.4% | 61% | $4.40 | $4.65 |
| Halfway through the window | priceAt only | $0.33 (0.29 to 0.38) | 1.2% | 7% | $0.49 | $0.45 |
| Halfway through the window | Moderate forecast stress | $0.35 (0.29 to 0.41) | 1.3% | 8% | $0.54 | $0.50 |
| Halfway through the window | Severe forecast stress | $0.41 (0.36 to 0.47) | 1.5% | 9% | $0.67 | $0.57 |
| Halfway through the window | Moderate + small seasonal skill | $1.33 (1.14 to 1.51) | 4.9% | 23% | $3.15 | $1.91 |
| Halfway through the window | Ceiling: customer knows the outcome at the last payment | $0.33 (0.27 to 0.37) | 1.2% | 7% | $0.49 | $0.45 |

- **30 and 15 days have a lower option than 7 days once forecasts matter.** At 15 days the moderate loss is 0.9% of premium and severe 2.9%. At 7 days it's 4.5% and 8.9%.
- **The 30-day plan's ceiling is higher** only because it has 2 payments rather than 3, so its last payment is bigger. Smaller last payments shrink the option.
- **Halfway through the window** is the only row where priceAt itself moves, so it's the only one measured without a proxy. On 30-day windows it costs $1.49 (5.3% of premium). Never let a payment fall inside the window.
- **7-day contracts carry most of the risk,** since a forecast can see the whole window.
- **A longer plan shrinks the last payment.** A 180-day plan with moderate stress costs $0.01 at 15 days and $0.26 at 7 days.

| Contract group | Last payment | priceAt only | Moderate | Severe | Contracts |
|---|---|---|---|---|---|
| 7-day window | 15 days before | $0.00 (0.00 to 0.00) | $0.31 (0.26 to 0.37) | $1.01 (0.92 to 1.09) | 23161 |
| 7-day window | 7 days before | $0.00 (0.00 to 0.00) | $1.56 (1.45 to 1.68) | $3.05 (2.87 to 3.21) | 23161 |
| 7-day window | Halfway through the window | $0.17 (0.12 to 0.21) | $0.17 (0.12 to 0.21) | $0.17 (0.12 to 0.21) | 23161 |
| 30-day window | 15 days before | $0.00 (0.00 to 0.00) | $0.02 (0.01 to 0.03) | $0.22 (0.17 to 0.26) | 2650 |
| 30-day window | 7 days before | $0.00 (0.00 to 0.00) | $0.32 (0.19 to 0.44) | $0.96 (0.73 to 1.14) | 2650 |
| 30-day window | Halfway through the window | $1.49 (1.30 to 1.66) | $1.67 (1.46 to 1.91) | $2.20 (1.93 to 2.46) | 2650 |
| 90-day window | 15 days before | $0.00 (0.00 to 0.00) | $0.00 (0.00 to 0.00) | $0.01 (0.01 to 0.01) | 5251 |
| 90-day window | 7 days before | $0.00 (0.00 to 0.00) | $0.03 (0.02 to 0.04) | $0.12 (0.05 to 0.18) | 5251 |
| 90-day window | Halfway through the window | $0.47 (0.24 to 0.68) | $0.50 (0.27 to 0.75) | $0.58 (0.31 to 0.79) | 5251 |
| p under 15% | 15 days before | $0.00 (0.00 to 0.00) | $0.14 (0.08 to 0.18) | $0.40 (0.34 to 0.45) | 12048 |
| p under 15% | 7 days before | $0.00 (0.00 to 0.00) | $0.64 (0.59 to 0.69) | $1.09 (1.05 to 1.12) | 12048 |
| p under 15% | Halfway through the window | $0.04 (-0.03 to 0.10) | $0.11 (0.04 to 0.18) | $0.20 (0.11 to 0.27) | 12048 |
| p 15% or more | 15 days before | $0.00 (0.00 to 0.00) | $0.30 (0.25 to 0.33) | $1.01 (0.94 to 1.09) | 19014 |
| p 15% or more | 7 days before | $0.00 (0.00 to 0.00) | $1.54 (1.45 to 1.65) | $3.19 (3.07 to 3.30) | 19014 |
| p 15% or more | Halfway through the window | $0.52 (0.44 to 0.60) | $0.51 (0.43 to 0.62) | $0.55 (0.43 to 0.66) | 19014 |

### Deposit that covers it

Maker loss per $100 of payout, with share of premium in brackets.

| Last payment | Case | 10% | 25% | 40% | 50% | 60% | 75% |
|---|---|---|---|---|---|---|---|
| 30 days before | Moderate forecast stress | $-0.04 (-0.2%) | $0.00 (0.0%) | $0.00 (0.0%) | $0.00 (0.0%) | $0.00 (0.0%) | $0.00 (0.0%) |
| 30 days before | Severe forecast stress | $-0.04 (-0.2%) | $0.00 (0.0%) | $0.00 (0.0%) | $0.00 (0.0%) | $0.00 (0.0%) | $0.00 (0.0%) |
| 30 days before | Moderate + small seasonal skill | $3.17 (11.8%) | $1.08 (4.0%) | $0.21 (0.8%) | $0.04 (0.1%) | $0.00 (0.0%) | $0.00 (0.0%) |
| 15 days before | Moderate forecast stress | $0.42 (1.6%) | $0.24 (0.9%) | $0.10 (0.4%) | $0.04 (0.1%) | $0.01 (0.0%) | $0.00 (0.0%) |
| 15 days before | Severe forecast stress | $1.18 (4.4%) | $0.77 (2.9%) | $0.42 (1.6%) | $0.24 (0.9%) | $0.11 (0.4%) | $0.01 (0.0%) |
| 15 days before | Moderate + small seasonal skill | $3.00 (11.2%) | $0.96 (3.6%) | $0.22 (0.8%) | $0.06 (0.2%) | $0.01 (0.0%) | $0.00 (0.0%) |
| 7 days before | Moderate forecast stress | $1.77 (6.6%) | $1.19 (4.5%) | $0.76 (2.8%) | $0.46 (1.7%) | $0.24 (0.9%) | $0.04 (0.1%) |
| 7 days before | Severe forecast stress | $3.19 (11.9%) | $2.38 (8.9%) | $1.61 (6.0%) | $1.14 (4.2%) | $0.68 (2.5%) | $0.18 (0.7%) |
| 7 days before | Moderate + small seasonal skill | $3.43 (12.8%) | $1.96 (7.3%) | $0.91 (3.4%) | $0.49 (1.8%) | $0.24 (0.9%) | $0.04 (0.1%) |

At 15 days, 40% brings every stress case to 1.6% of premium or less. To reach about the same level at 7 days, a moderate stress needs about 50% and a severe one about 60%.

### Add-on instead of a bigger deposit (25% deposit)

An add-on raises the remaining payments, so it causes a few more walks. The add-on that pays for itself, per $100 of payout:

| Last payment | Moderate | Severe | Moderate + seasonal |
|---|---|---|---|
| 30 days before | $0 | $0 | about $1.50 |
| 15 days before | about $0.25 | about $0.80 | about $1.50 |
| 7 days before | about $1.40 | about $3.00 | about $2.75 |

Above about $3, customers start to walk at the first payment even with no forecast at all: on the 30-day plan with no forecast effect, the loss is $0.17 at a $3 add-on, $1.05 at $5 and $4.82 at $10. A bigger deposit works better than a bigger price. The proposed $0.50 add-on is set to cover the $0.42 severe loss below. I did not run the add-on and the 40% deposit together.

### The default loss the maker carries, on the proposed plan (40% deposit, last payment 15 days before)

| Case | Mean loss per $100 payout (interval) | Worst year | Contracts that walk |
|---|---|---|---|
| Moderate | $0.10 (0.08 to 0.11) | $0.13 | 2% |
| Moderate + seasonal | $0.22 (0.16 to 0.26) | $0.33 | 3% |
| Severe | $0.42 (0.37 to 0.45) | $0.51 | 8% |
| Ceiling: knows the outcome at the last payment | $3.13 (3.01 to 3.20) | $3.35 | 50% |

- **Unpaid premium at sale:** $16.08 per $100 of payout (60% of $26.80). That money isn't there until paid, so it shouldn't count toward the maker's margin until it arrives.
- **No extra margin is needed for the promise itself,** as long as non-payment ends the cover and the last payment comes before the window. The maker can't owe a payout on a contract that isn't fully paid.
- **A customer who just fails at random isn't the problem.** On the 25% plan the maker loses $13.41 of unpaid premium on average but also drops a liability worth about $20.98, so it comes out about $7.53 ahead on expected value. The real cost is customers who choose when to leave.
- **A customer who only compares value** would walk at the first payment on 47% of contracts on the 25% plan, before any forecast exists, because the remaining payments exceed the fair value of the cover. The maker's result is about zero (-$0.37, interval -1.22 to 0.20), since it keeps the deposit and drops the risk. But it shows the plan is unattractive to such a customer, which also supports a larger deposit.
- **If the maker is hedged,** unwinding at about 2 cents adds a little: on the 25% plan, $0.30 moderate and $1.00 severe at 15 days.

## What these results can't tell us

- **Real moves before a window.** There are no real forecast prices here. Every stress skill level and the bad-flow rule are my assumptions. This is the largest gap, and historical forecasts lined up with the same contracts would close it.
- **Real customers and makers.** The makers follow fixed rules, and customers only buy YES in equal sizes. Real makers may hold offsetting positions or hedge, and real customers may pick their moment more sharply than the bad-flow rule does.
- **The vault's total risk.** Shortfall is per maker. Several makers in the same city on the same bad day would hit the vault together, and I didn't add those up. A worldwide shock across cities wasn't stressed either.
- **Rare events.** Eleven years is short for weather tails, the 16 cities were hand-picked, and the data is model data. Rain bursts on this data can't settle contracts as is (see `SETTLEMENT-BACKTEST.md`).
- **Pricing bias.** Leaving out a window's own year makes the price a little low in years with a hit, so results lean slightly against the maker. Climate drift pushes the other way in places, as shown above.
- **Time value.** Interest on deposits, margin and late premium is left out.

## Changes after the first numbers

- **Added after seeing that forecast stress alone lowered wipes:** the bad-flow stress, the 1-cent spread run and the rain-only books. The pass bar did not change. The 10% cap, 40-contract and family-cap proposals were set after seeing results, so they need their own test on fresh data.
- **Fixed in the instalment script before reporting:** rebuying now costs today's spread rather than the spread at sale, and seasonal skill became its own case. Both raised the loss figures or made them clearer.
- **`engine.js` and `public/engine.js` changed at 22:03 during this work, and not by me.** I didn't edit them. I rebuilt all 93,185 contracts on the new file and reran the request score test. Lines, prices, paths, spreads and scores were all identical, so these results stand on either version.
