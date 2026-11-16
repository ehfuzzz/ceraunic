# A14 build notes (written before any fit and before any score of A14)

Written 2026-11-12 by the A14 build worker, after reading A14.md (hash checked against PREREG.sha256: f3fcdcb8...), A13, A13b to A13g, A13-NOTES and the A13 code, and before F4 was fitted or any M3, M3e or B4 chance was computed. These notes fix how A14's open details become code. Anything A14 does not allow as written is in A14b-PROPOSED.md, not here.

Inputs, read-only: A13 part 2's work folder `data/cache/wxprice/a13/part2` (`tab/`, `book/`, `feat/`, `fit/models.json`, `chance/`). Part 2's model F is loaded, never refitted. New work goes to `data/cache/wxprice/a14`, results to `results/a14/`. Code: `a14_lib.py`, `a14_feat.py`, `a14_check.py`, `a14_fit.py`, `a14_score.py`, `a14_table.py`, `a14_fake.py`, `a14_driver.sh`, `a14_launch.py`.

## What part 2 already has, and what is built here
- Part 2's feature tables hold MEX at the maker roles m0, m12, m24, m48 (run + 6 h + staleness at or before the sale) and NBE at the buyer role only (`NBE_b`, run at or before the sale). They have no NBE maker role. So `a14_feat.py` builds new feature tables, one per station, from part 2's parsed tables (`part2/tab/{st}_NBE.npz`, `{st}_MEX.npz`) with A13's own window and day rules (a copy of `a13_lib.features` whose only change is the cut-off: "latest archived run at or before sale minus B hours").
- Rows: every window of part 2's book (offered contracts only, as part 2) x the 7 leads, kept where the NBE buyer run or the MEX buyer run exists.
- Sale = 18Z on (first window day - lead), as A13.

| role (column prefix) | product | cut-off: run time at or before | 18Z sale reads | used for |
|---|---|---|---|---|
| `n0` | NBE | sale - 2 h | 13Z of the sale day | M3 fresh, M3e piece (a), (d) |
| `n12` | NBE | sale - 2 h - 12 h | 01Z of the sale day | M3 at 12 h, M3e piece (b), M3e at 12 h pieces (a), (d) |
| `n24` | NBE | sale - 26 h | 13Z, day before | M3 at 24 h, M3e at 12 h piece (b), M3e at 24 h (a), (d) |
| `n36` | NBE | sale - 38 h | 01Z, day before | M3e at 24 h piece (b) |
| `n48` | NBE | sale - 50 h | 13Z, two days before | M3 at 48 h, M3e at 48 h (a), (d) |
| `n60` | NBE | sale - 62 h | 01Z, two days before | M3e at 48 h piece (b) |
| `n6` | NBE | sale - 6 h | 01Z of the sale day | sensitivity row M3 (A13's 6-hour rule) |
| `nb` | NBE | sale | 13Z of the sale day | buyer B4 |
| `xb` | MEX | sale | 12Z of the sale day | buyer B4 |

- A missing run falls back to the latest earlier archived run (A13). Only the 01Z and 13Z NBE runs and the 00Z and 12Z MEX runs exist in the parsed tables.
- `n12` and `n6` read the same run for an 18Z sale. They differ in the lead the model is given (below).
- `xb` reads the same run as part 2's MEX m0 (no MEX run lies between 12Z and 18Z). `nb` reads the same run as part 2's NBE_b. Both are checked row by row (keys check), not assumed.

## The makers
- **M3 at staleness s (0, 12, 24, 48 h):** part 2's fitted model F for NBE (`models.json` key `NBE_{hazard}_{w}`, model of the contract's label year) on role `n{s}`. Features exactly as part 2's fit built them: statistic minus line, share covered, logit E0, lead, mean spread (missing spread = that model's stored `fill`; rain has no spread, so its column is the stored fill 0 and carries zero weight). Lead feature = sale lead + s/24 (A13b section 3: the lead the run had when it was fresh). If the run covers no window day, the chance is E0. Floor and ceiling 0.01 to 0.99. Price = `core.quote` at the true lead, YES ask and NO price (1 - bid), as A13.
- **M3 sensitivity, A13's 6-hour rule (`M3s6`):** the same model on role `n6`, with the sale lead (A13's M2 at 0 h used the sale lead on its 6-hour-old run). Shown beside M3, never a verdict.
- **M3e at staleness s.** Pieces, each left out if its run covers no window day:
  - (a) M3 at s (role `n{s}`, lead + s/24);
  - (b) M3 at s + 12 (role `n{s+12}`, lead + (s+12)/24), the "run 12 hours older" read the same way as A14's stale rows;
  - (c) M2's chance at staleness s, taken from part 2's saved MEX chance files: `F_m0` at s = 0, `F_m{s}q` at s = 12, 24, 48 (the A13b section 3 reading, which is how part 2 scored M2's stale rows), present where part 2's `cov_m{s}` > 0;
  - (d) heat and cold only: model F on role `n{s}` (lead + s/24) with the statistic moved by that run's mean XND over the covered days (the same number as the spread feature, deg C; XND was converted F to C by x 5/9 in part 2's parser). YES side: heat statistic + XND, cold statistic - XND (toward the line as A14 writes it). NO side: heat statistic - XND, cold statistic + XND. The spread feature itself is not moved. Left out where the mean XND is missing.
  - YES chance = highest of the pieces present, NO chance = lowest; no piece = E0; then floor and ceiling 0.01 to 0.99. YES ask = `core.quote(yes chance, side="yes")`, NO price = `core.quote(no chance, side="no")`. The "chance priced" column for the NO side is 1 - NO chance.
  - At staleness s the whole envelope moves back by s, as A14 says.
- The cap rule (A13b section 4) uses each maker's own YES ask, as A13's scorer does: a contract with YES ask at 0.99 is left out of the marks on both sides and shown as sensitivity.
- M0 and M2 rows are A13's. They are copied from `results/a13_part2/score_X.json` (block X, buyers B3) into the tables, not scored again. For the taker-cost table only, M0 and M2's asks are recomputed with `core.quote` on the same contracts (no buyer, no loss-ratio interval; only mean ask and "paid back per dollar if every contract were bought").

## Buyers
- **BE** takes every offered contract (YES ask finite, below the cap). No matched sample (it is not selective).
- **B0** = E3 (A13). **B3** = part 2's saved `F_b` (NBE, 13Z run). **B2** = the same `F_b` (newest NBE run at or before the sale), against M3 and M3e at 12, 24, 48 h. B2 at 0 h is the B3 row.
- **B4 = model F4.** One logistic model per hazard and window length per label year Y.
  - Fitting rows: every contract (all three line targets) x lead, non-held-out stations, outcome not void, label < Y, window last day before the first sale day of label Y (`a13_lib.first_sale_day`), and **at least one of the two runs covers at least one window day** (A13's "rows where the run covers at least one window day", applied to two runs). At least 3 fitting years, else no model for Y.
  - Features in this order: NBE statistic minus line; NBE share covered; MEX statistic minus line; MEX share covered; logit E0 (clipped 0.001-0.999 as A13); lead in days; heat and cold only: NBE mean spread.
  - Missing guidance (A14: "fitting mean for that guidance's statistic and 0 for its share"): where a run covers no window day its **statistic** is replaced by the mean of that statistic over the fitting rows where that run does cover a day; the feature is then that mean minus the row's line; the share is 0. Missing spread (no XND, or NBE covers nothing) = mean spread over the fitting rows that have one. Fill values are fixed per model and stored with it, and the same values fill the scored rows of label Y.
  - `a13_lib.fit_logit` (Newton, no penalty, least-norm step, constant features dropped, standardised on the fitting rows). Nothing else tried.
  - Scored chance: F4 where at least one run covers a window day; E0 where neither does (A13's model F rule). Not clipped (buyers are not clipped).
- Selective buyers take YES if chance > ask x 1.01 and NO if 1 - chance > NO price x 1.01 (A13).

## Scored rows
- The scored universe is exactly part 2's NBE chance rows (labels 2023 to 2026 with an NBE model, NBE buyer run present), all three line targets, all leads, all 20 stations. Pass marks read the 15% line, YES side, all stations together. Non-held-out and held-out sets are shown as A13.
- Lead 14: neither NBE nor MEX reaches it, so M3 and M3e quote E0 there and B4 is E0. Reported as such.
- A14b-PROPOSED.md raises the rows sold after the NBE archive ends (2026-05-05). The scorer has one switch for it (`A14B_NBE_LIVE=1`), off unless the seat accepts the proposal.

## Measures and the marks (code: `a14_score.py`, `a14_table.py`)
- Loss ratio, year-block interval (`lib.lr_boot`, 2,000 draws, seed as A13), second interval stations and years together, words from `lib.word`, share taken, picked-off points against A13's matched sample (5 seeds), cap sensitivity: all A13's `cell_stats`, called with each maker's own chance per side.
- **K1** at lead L, per maker (M3@0h, M3e@0h): fails if any hazard x window cell (15% line, YES, all stations, cap left out) has B3 or B4 taking 100 or more with a lower bound above 100%. The pooled reading is shown and cannot change it. A buyer with 1-99 takes is listed as "barely fires".
- **K2**: BE against the maker, hazards and windows pooled, loss ratio point estimate 85% or more.
- **K3**: same row, upper bound below 100%.
- **K4**: per lead, A13's P3 code: walk s = 12, 24, 48; the quote life is the last s before the first s where any hazard x window cell has B2 taking (1 or more) with a lower bound above 100%; 0 h if 12 h already fails. The pooled reading is shown beside it.
- "Works for all three" at L = K1 and K2 and K3 hold.
- Mean ask per $1 of payout: 15% line, YES side, rows where all four of M0, M2@0h, M3@0h, M3e@0h have a finite ask, capped asks included and counted; per lead and all leads.

## Fail-closed checks (before any scored number)
- Pre (after features, before F4): A13's `a13_check.py pre` re-run on part 2's book and tables (read-only; results folder pointed at `results/a14/`); keys on the new feature tables (no duplicate station, hazard, window, start, lead), `nb` equals part 2's NBE_b row for row, `xb` run equals part 2's MEX m0 run; extended clock on every new run column (run at or before sale - B for its role, run hour in the frozen list) and on part 2's MEX m-roles used by piece (c); units where touched: the XND shift, 30 random raw NBE rows, XND in F x 5/9 equals the table's spread; delete-the-future on A13's three seeded station-years (18 sale days): every new feature rebuilt from tables cut at the sale is unchanged, both directions.
- Post (after F4, before the scorer): F4 fit audit (years before Y only, at least 3; outcomes after the cut and held-out outcomes scrambled give the same weights; stored = refit); parity (M3 fresh, unclipped, equals part 2's `F_b` on every scored row, tolerance 2e-6, any difference stops); delete-the-future on the chances (M3 at 0/12/24/48 and the 6-hour row, every M3e piece and envelope, MEX piece recomputed from cut tables with part 2's models, F4) for the same 18 sale days; accounting (mt_check known-answer cases, then the simulator against the scorer's sums on M3 and M3e asks); shuffled control (B4's chance shuffled inside label, month, hazard, window and lead, 5 shuffles, cells M3@0h and M3e@0h x lead, pooled frame, 15% line, YES; every cell where all 5 shuffles fire 2,000+ must have a mean within 1 point), run on both the as-written rows and the A14b rows.
- Any failure prints `CHECK-FAIL` and exits; the driver then scores nothing.
- The three station-years for A14's delete-the-future are drawn with A13's seed and method, but from the station-labels A14 scores (labels 2023 to 2026), not from all of part 2's labels (most of which are before the Blend archive, so they would compare nothing).

## Added after the first fake-data rehearsal (before any real fit or score)
- The no-edge rehearsal failed one pooled cell (B4 against M3e at lead 7, driven by 7-day rain). The cause and the choices are in A14b-PROPOSED.md section 2. The code has one switch for it, `A14_F4_FILL` (`stat` = the reading above, the default; `feature` = the alternative). Nothing is chosen here.

## Fake-data rehearsal (`a14_fake.py`)
- A copy of `a13_fake.make` writing to `data/cache/wxprice/a14/fake/` (never to A13's fake folder). A13's book and fit run there (part-2 settings), then the whole A14 pipeline.
- No-edge case must show: on the pooled rows, no B4 cell against M3@0h or M3e@0h and no B2 cell against M3 or M3e at 12/24/48 h with 100+ taken and lower bound above 100%, and B4 picked-off points under 5. Per-cell counts are recorded.
- Edge case and a planted clock leak (the `n0` role allowed to read a run 12 h after the sale) are run to show the checks bite: the leak must stop the clock check.

## Trial count
- One line appended to `results/TRIALS.tsv`: scored row groups. Old lines, including the old total line, are not edited.
