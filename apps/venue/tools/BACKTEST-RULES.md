# Walk-forward backtest of the house's own prices: frozen rules

Simulation only. No real trade, buyer, maker or money. These rules were written before any outcome was read. The
sha256 of this file and the time are in the first line of `data/backtest/summary.json`. `tools/backtest.mjs` refuses
to run when the file's hash is not the one recorded there. A rule that turns out not to work gets a dated addendum
at the end of this file, with the reason, and a new recorded hash, before any code changes. No rule changes because
of a result.

What I knew when I wrote this: the venue's code and API notes, the shape of the data tables (start, length, how many
values are missing), and the earlier study `.planning/PRICING-WALKFORWARD.md` (first 60 lines and the two forecast
pick-off sections). I had not computed any price, hit rate or loss ratio for this job.

## 1. Scope

- **Daily data, all 34 places:** the 10 level readings (HEAT, COLD, RAIN, DRY, SNOW, WIND, CALM, MONSOON, DROUGHT,
  SWING) and the 7 daily velocity readings (RAIN-1DMAX, SNOW-1DMAX, HEAT-JUMP, COLD-DROP, WIND-JUMP, RAIN-RUN,
  DRY-RUN). Tables: the venue's own (`data/power/<id>.json`, else `../demo-cleared/data/power/<id>.json`).
- **Hourly data, the 20 places with an hourly station table:** the 4 hourly velocity readings (RAIN-1H, TEMP-3H,
  WIND-1H, PRESSURE-3H), and HEAT, COLD, RAIN, WIND on hour windows.
- **Methods:** H (daily past weather) and HH (hourly past weather) only. The forecast method is off: no forecast is
  passed, so every price is a past-weather price. Makers, matching, bundles and strips play no part.
- All prices come from the venue's own functions, called without the server: `Catalogue.suggestedLines`,
  `Catalogue.sample`, `Catalogue.tierOf`, `Catalogue.refusal`, `Catalogue.lastDataDay`, `chanceOf`, `housePrice`,
  with the same arguments `Venue.housePricing` passes. Nothing in `src/` is changed.

## 2. Sale dates

- Daily: 2012-01-01 and every 7th day after it, up to 2026-09-30.
- Hourly: 2021-01-01 and every 7th day after it, up to 2026-09-30.
- The sale date is the venue's simulated date. A price uses only weather before the sale date (daily rows dated
  before it; hours before 00:00 UTC of it). This is the venue's own cut.

## 3. Windows per sale date

| kind | data | window |
|---|---|---|
| a | daily readings; hourly velocity readings | 7 days starting 21 days after the sale date |
| b | daily readings | 30 days starting 30 days after the sale date |
| c | daily readings | 7 days starting 3 days after the sale date (close-in; expected weak; kept to measure it) |
| d | hourly velocity readings; HEAT, COLD, RAIN, WIND on the station table | 6 hours from 12:00 UTC two days after the sale date |
| e | the same eight | 24 hours from 00:00 UTC two days after the sale date |

- Windows are built with the venue's `windowOf` and `hourWindow`, so a window that equals a preset is that preset.
- A window is skipped when the venue refuses it (`refusal`), when it ends after the last data day the venue allows
  (`lastDataDay`), when the venue gives no suggested line, or when the venue has too little history to give a chance
  for a line on the sale date. Skips are counted.

## 4. Lines

The venue's own suggested lines for that place, reading and window on the sale date (`suggestedLines`: up to three,
near a 5%, 15% and 40% chance, picked by the venue from weather before 1 January of the year before the window
starts). Each line is one contract. A contract is place + reading + window + line.

## 5. Price

- For each contract, the house quote for YES and for NO, each asked on its own at $100 of payout (10,000 cents).
- Vault: fresh, 250,000 (the venue's seed). So the size is measured against a per-contract limit of 2% x 250,000 =
  5,000, there is no inventory (lean 0), and the vault has room.
- Tier: what `Catalogue.tierOf` gives that contract on the sale date. Hourly contracts: tier B (as the venue does).
- Lead days: window start date minus sale date. Sample margin: as `Venue.housePricing` (method H: window days,
  21 days of shift; method HH: max(3, hours / 24) days, 15 days of shift).
- A side is **offered** only when `housePrice` says `quotable` (the venue sends no house quote otherwise).
- Fee: 1% of the price, paid by the buyer on top. It is not counted as collected and is not house income here.
- Collected = price x $100. Paid = $100 when the buyer's side wins.

## 6. Outcome

The venue's settlement statistic on the full table (`windowStat` on the daily table; `hourlyStat` on the hourly
table for hourly contracts), and `meetsLine`. YES wins when the value meets the line, NO wins otherwise. A window
the venue would void (more than 10% of its values missing) is dropped: not offered, not taken, counted as void.

## 7. Buyers

- **Everyone:** takes every offered contract on that side.
- **Picker:** takes an offered side only when the picker's chance for that side is above price x 1.01 (price plus
  fee), strictly. For NO the picker's chance is 1 minus its YES chance.
- **The picker's YES chance** is a second past-weather estimate with a wider pool. It uses the same table cut at the
  sale date and the same statistic, and:
  - every earlier calendar year in the table in which the same calendar window had fully ended before the sale
    date (the house uses only the latest 10 such years);
  - in each such year the window start slid from 30 days earlier to 30 days later in whole days (the house: 21 days
    each way on daily data, 15 on hourly data); a slid window that runs past the cut or is void is left out;
  - chance = share of those windows that meet the line, through the venue's `chanceOf` (so 4 decimals, and no
    chance under 30 windows or 5 years; the picker then takes nothing).
- The picker has no forecast and reads nothing dated on or after the sale date. On the hourly tables (which start in
  2015) "all earlier years" is at most about one year more than the house's 10, so there the picker differs from the
  house mainly by the wider slide.

## 8. Cells and numbers

- **Base cell:** market x window kind x side x buyer.
- **Pooled cell:** market x (windows a and b together) x side x buyer. For the four hourly velocity readings this is
  window a alone (they have no window b).
- **Family cells:** reading family (heat, cold, rain, snow, wind, dry, pressure) x side x buyer, pooled over windows
  a and b; and the same for each window kind alone.
- Per cell: contracts offered, taken, collected, paid out, loss ratio = paid / collected.
- **Interval:** 95%, by resampling whole calendar years of the window start. The cell's years are the calendar years
  in which it has at least one offered contract. Each draw picks that many years with replacement and takes
  paid / collected over the picked years. 2,000 draws. Random numbers: mulberry32, seeded with
  20261111 XOR FNV-1a-32 of the cell's key, so a cell's interval does not depend on run order. Draws with nothing
  collected are dropped; with fewer than 1,000 usable draws the cell has no interval. Interval ends = the sorted
  draws at positions floor(0.025 n) and min(n - 1, floor(0.975 n)).
- **Words:** "house lost" when the interval's lower end is above 100%. "house kept a margin" when its upper end is
  below 100%. Otherwise "cannot tell" (also when there is no interval). A cell with fewer than 100 contracts taken
  says "too few" and gets no word.
- **Second read, not the verdict:** each pooled cell is also given without windows that start in 2026, because the
  earlier study found the NASA POWER rain values jump from January 2026 and that October 2026 is off in every
  field. The words and rule 10 below use all years, as the job's rules say. The report says where the two reads
  differ.

## 9. Checks before any loss ratio is read

Fail closed: if a gate fails, the tool stops, writes no results and reports. The run computes prices, picker chances
and outcomes place by place into a row list, but adds up no loss ratio until all gates have passed.

**(i) No look-ahead.** 200 contracts drawn at random (mulberry32, seed 20261111) from all priced contracts in the
row list. For each: copy the place's table, blank every value dated on or after the sale date (daily: null; hourly:
missing), and recompute with a fresh catalogue. The suggested lines, the house chance, the pool years, the tier, the
YES and NO prices, whether each side is offered, and the picker's chance must all be exactly the same, and equal to
what the run stored. One difference fails the gate.

**(ii) The look-ahead check can fail.** Departure from the job's wording, decided before any run: the job says to
copy the outcome into the day before the sale date and see the price change. That cannot work on this venue. The
house (and the picker, which follows the same rule) never reads the months just before the sale date: a year is
pooled only if the same calendar window had fully ended, and this year's window never has, so the newest window read
ends about ten months before the sale date. A value planted on the day before the sale date is not read at all. So:
  - **Gate (ii-a), planted leak in the code:** a leaky copy of the pricing path cuts the table at the day after the
    window ends instead of at the sale date (lead days and tier unchanged). Run on the same 200 contracts, on the
    real table and on the blanked table. Check (i)'s comparison must flag a difference (lines, house chance, years,
    a price, an offer, or the picker's chance) on at least 100 of the 200. Fewer fails the gate.
  - **Reported, not a gate, (ii-b), the job's literal plant:** copy the window's own days (its outcome) into the
    days ending the day before the sale date and recompute with the normal path. The count of contracts whose price
    or picker chance changed is reported. I expect 0, for the reason above.

**(iii) Shuffled control.** Outcomes (the window's settlement value) are shuffled among the windows of the same
reading, place, window kind and calendar month of the window start (window kind is added to the job's "reading,
place and calendar month" because a 6-hour value and a 30-day value are not the same quantity). Fisher-Yates,
mulberry32, 5 shuffles with seeds 20261111 + 1 to 5, pooled. Prices and the picker's choices are not recomputed
(they do not read outcomes; that is what (i) shows). For each base cell of the Picker:
  - hit rate on what it takes = share of taken contracts whose side wins under the shuffled value;
  - matched sample = for each taken contract, the same line and side scored against every window of its shuffle
    group (the share of the group's values that make the side win), averaged over the taken contracts;
  - the difference, in percentage points, must be within 1.00 of zero in each of the 20 base Picker cells with the
    most contracts taken. One cell outside fails the gate.
  What this control can and cannot show: it keeps each place's and month's weather mix and removes the link to the
  one window sold, so a picker that reads only past weather must score the same as the matched sample. It catches a
  scoring join that lines choices up with outcomes, or a buyer that reads the outcome. It does not test whether the
  picker's estimate of the weather mix is good. The same difference on the real, unshuffled outcomes is reported for
  information (not a gate): it is the picker's edge from knowing which year it is.
  The test file also plants a buyer that reads the outcome and shows this control fails on it.

**(iv) Money.** During the run each contract's collected and paid cents are added to its cells as it is made. After
the run the same totals are recomputed from the stored row list by separate code. Offered, taken, collected and paid
must be equal for every cell and every year, to the cent.

**(v) Parity with the venue (my addition).** For 40 contracts drawn at random (seed 20261111 + 77) a real `Venue` is
built on the sale date with no forecast, and asked for a quote on YES and on NO at $100 through `rfq`. The house
quote's price (or its absence) and the suggested lines from `marketDetail` must equal the run's. One difference
fails the gate.

## 10. Reading the result; nothing is tuned

Tiers, margins and limits stay as they are. The report says what the numbers would imply for each market's tier,
as a suggestion for the owner:

- A market **holds** when, pooled over windows a and b, all four cells (YES and NO, against Everyone and against the
  Picker) are "house kept a margin", or "cannot tell" with a loss ratio under 100%.
- It **does not hold** when any of the four is "house lost", or "cannot tell" with a loss ratio of 100% or more.
- It is **not judged** when none of the four fails but at least one is "too few" (the rule gives a thin cell no
  word; a picker who takes almost nothing has not shown the price to be wrong or right). The report names the
  thin cells.
- Window c, and the hour windows d and e, are reported in their own tables and do not enter this verdict.

## 11. Output and counting

- `data/backtest/summary.json`: first line = rules file, hash, time. Then run facts, check results, every cell.
- `data/backtest/REPORT.md`: written by the tool from the cells. Every number is labelled simulated.
- Trial count = contract sides offered (each line x side with a house quote). Also reported: windows priced,
  contracts, void windows, skipped windows, and the picker's decisions.
- The tool handles one place at a time (a place's table is loaded, used and dropped) and calls the laptop gate
  `lapgov.sh` before the heavy run, waiting while it fails.
- Any small trial run on a slice made while building the tool happens after this file is frozen and is declared in
  the final message.

---

# Addendum 1, 2026-11-11: pricing fix H-2.0 / HH-2.0 beside H-1.0, and Picker B

Written before any H-2.0 price, Picker B chance or new outcome was computed. What I knew: the first run's report
(`data/backtest/REPORT.md`), the job text (`ROUND3.md`, Job P), the code, and the shape of the tables (daily tables
start 1981-01-01, hourly tables start in 2015). Reason for the addendum: the first run showed a selective buyer leaves
no clear margin in most markets, and the owner asked for a pricing fix tested side by side. Everything in rules 1 to
11 stays as it is except where this addendum says otherwise. The new hash and time are in the first line of
`data/backtest/summary-v2.json`; `data/backtest/summary.json` and `REPORT.md` (the first run) are kept unchanged, and
the tool now reads the frozen hash from `summary-v2.json`. The first hash is listed there under `earlier`.

## A1. Method H-2.0 (daily tables) and HH-2.0 (hourly tables), as fixed in the job text

1. **Pool.** Daily: the latest 20 earlier calendar years in which the same calendar window had fully ended before
   the cut (H-1.0: 10). Hourly: every such earlier year. The window slides as in H-1.0 (daily 21 days each way, in
   7-day steps for windows over 100 days; hourly 15 days each way). Each sample has weight
   `0.5 ^ ((target year - sample year) / 7)`. Chance = weighted share of samples that meet the line, 4 decimals.
   No chance under 30 samples or 5 years, as now.
2. **Trend shift, HEAT and COLD only** (on day windows and on hour windows; no other reading). Each sample value
   becomes `value + s x (target year - sample year)`, 6 decimals. `s` = 0.75 x the Theil-Sen slope of the yearly
   means of the reading's field (daily `tmax` for HEAT, `tmin` for COLD; hourly `temp` for both), capped at plus or
   minus 0.08 C a year; with fewer than 15 yearly means, `s = 0`.
3. **Other readings:** year weights only, no value shift.
4. **Envelope.** A broad estimate: every earlier year in which the window had fully ended before the cut, the window
   slid 30 days each way, unweighted, unshifted, through the H-1.0 `chanceOf`. YES is priced from the higher of the
   H-2.0 chance and the broad chance, NO from the lower. The gap is a margin part named `selection`. The `chance`
   shown stays the H-2.0 chance.
5. **Unchanged:** sample margin, base, lead, size, inventory, tier surcharge, fee, price band, tiers, limits.
6. The forecast method keeps the H-1.0 chance as its model input. `H-1.0` stays callable.

Interpretations, fixed now (the job text does not settle them):

- (a) "Target year" is the calendar year of the window start. "Sample year" is the pool year the unslid window sits
  in, also for its slid copies (a copy slid across 1 January keeps its pool year).
- (b) A year counts toward the pool when it gives at least one usable sample (as H-1.0 counts years).
- (c) Yearly mean for the trend: for pool-style year `y`, the mean of the values present from the first day of the
  month before the window-start month to the last day of the month after it (three whole calendar months, centred
  on year `y`'s copy of the window-start month, so a January window uses December of `y - 1` to February of `y`).
  A year is used only when that block starts inside the table, had fully ended before the cut, and has at least
  90% of its values present. The latest 30 such years are used. Theil-Sen slope = median of
  `(mean_j - mean_i) / (year_j - year_i)` over all pairs; an even count takes the mean of the two middle slopes.
- (d) The hourly tables have about 11 years, so under the 15-year rule `s = 0` on every hourly contract today. The
  rule is still coded for hourly tables.
- (e) The sample-margin formula is unchanged and is fed the H-2.0 chance and the H-2.0 pool's year count (up to 20
  on daily tables), the same way the venue feeds it `sample.years` today. The weights make the pool worth fewer
  equal-weight years than its count (about 15 for 20 years); the formula is not corrected for that.
- (f) Broad estimate under 30 samples or 5 years: there is no broad chance, the envelope is the H-2.0 chance alone
  and `selection` is 0. The broad slide uses 7-day steps for windows over 100 days, as H-1.0 does.
- (g) `selection` when the taker opens: YES `high - chance`, NO `chance - low`, added. On a closing (buy-back) bid
  the house prices from the other end: YES `-(chance - low)`, NO `-(high - chance)`.
- (h) The price is the sum of the parts (now with `selection`), clamped to 0.01 to 0.99. A side is quotable when the
  clamped price is above the envelope's fair for that side (the fair part plus `selection`); below it on a closing.
- (i) Suggested lines are still picked from the H-1.0 sample (rule 4), for both methods.

## A2. What changes in the backtest

Same sale dates, windows, lines rule, size, vault, tier, lead, outcome rule, interval rule and words. Two changes:

- **(a) Both methods.** Every contract is priced by H-1.0 (HH-1.0 on hourly tables) and by H-2.0 (HH-2.0), on the
  same lines (the H-1.0 suggested lines). A window is skipped on the same conditions as before, judged on H-1.0
  (the H-2.0 pool contains the H-1.0 pool, so it has a chance whenever H-1.0 has one). Each method has its own
  offered sides, prices and cells.
- **(b) Picker B**, a second selective buyer: the latest 5 earlier years in which the window had fully ended before
  the cut (years that give at least one sample), the window slid 15 days each way in whole days, unweighted, no
  shift, chance through `chanceOf` (so nothing under 30 samples or 5 years; Picker B then takes nothing). It takes a
  side by the same rule as the Picker (chance above price x 1.01, strictly). Picker B is not inside the house's
  envelope, so it is the fair test. The first Picker, now **Picker A**, is the house's own broad estimate under
  H-2.0, so against H-2.0 it is reported for comparison only.

Cells: every cell of rule 8 now exists per method (H-1.0, H-2.0) and per buyer (Everyone, Picker A, Picker B).
Interval seeds: the H-1.0 cells of Everyone and Picker A keep their old keys (so they must reproduce the first run;
the report says whether they do). New cells add `|H2` and/or the buyer name `pickerB` to the key.

Checks (rule 9), all still fail-closed and all before any loss ratio is added up:

- (i) and (ii): the comparison now also covers the H-2.0 chance, the H-2.0 YES and NO prices and offers, and Picker
  B's chance. The leaky copy cuts every sample (H-1.0, H-2.0, broad, both pickers) after the window ends.
- (iii): run for each of the four pairs (Picker A or B) x (H-1.0 or H-2.0). In each pair the 20 base cells with the
  most contracts taken must each be within 1.00 point. One cell outside in any pair fails the gate.
- (iv): every cell of every method and buyer, to the cent.
- (v): the H-1.0 prices and the lines against a real `Venue`, as before; the venue prices by H-1.0 while this run is
  made. H-2.0 has no venue path until it is adopted, so (v) does not cover it: its prices in the run come straight
  from the exported functions (`src/chance-v2.js`, `housePrice`).

## A3. Reading the result

- **Holds, per method (replaces the four cells of rule 10):** judged on the pooled a+b cells YES and NO against
  Everyone and against Picker B, by the wording of rule 10. The same verdict with Picker A in place of Picker B is
  also listed for H-1.0 (it is the first run's verdict) and for H-2.0 (comparison only).
- **Adoption rule, fixed in the job text.** H-2.0 becomes the default only if, over the pooled a+b market cells
  (21 markets x 2 sides): (1) against Everyone no H-2.0 cell says "house lost", and at least as many H-2.0 cells
  say "house kept a margin" as H-1.0 cells do; and (2) against Picker B fewer H-2.0 cells say "house lost" than
  H-1.0 cells do (strictly fewer). Otherwise H-1.0 stays the default and the report says where H-2.0 failed.
- No variant of the method is tried after a number is seen. A different idea needs a new dated addendum first.

## A4. Output and counting

- `data/backtest/summary-v2.json` (first line = rules file, new hash, time, earlier hashes) and
  `data/backtest/REPORT-v2.md`, written by the tool. The first run's two files are not overwritten.
- Trial count = contract sides offered, counted per method and in total. The backtest is run once on the full
  data. Slices run while building and by the test file happen after this addendum is hashed and are declared.

## Addendum 1a, 2026-11-11: check (iii) for a pair with nothing taken

Written after the first slice (two places, every 26th sale date, run by the test file at 20:44Z) and before the full
run. What I had seen: the checks' own counts on that slice, no loss ratio. The slice showed Picker A takes no
contract at all against H-2.0. That is by construction, not chance: Picker A's chance is one end of the house's
envelope and every H-2.0 price sits above that end by the base margin or more, so Picker A's chance can never be
above price x 1.01. Check (iii) as coded for the first run fails a control that has no cell, so the pair
Picker A x H-2.0 could never pass. Ruling: a pair in which no contract is taken has no cell to test and does not
fail the gate; the report says so. The other three pairs must each have cells and pass as written in A2. Every
Picker A cell under H-2.0 will read "too few"; nothing else changes.
