# A15 build notes (written before any fit and before any score of A15)

Written 2026-11-12 by the A15 build worker, after reading A15.md (hash checked against PREREG.sha256: c0b6ffe1...), A14, A14b, A14c, A14-NOTES and the A13/A14 code, and before any M4 price, stale M4 chance, B6 chance or loss ratio of A15 existed. Nothing here was run on real data. These notes fix how A15's open details become code. Nothing in A15 needed a change, so there is no `A15b-PROPOSED.md`.

Code: `a15_lib.py` (shared rules), `a15_fit.py`, `a15_check.py`, `a15_score.py`, `a15_table.py`, `a15_fake.py`, `a15_driver.sh`. No `a13_*` or `a14_*` file, result or cache file is written. Work folder `data/cache/wxprice/a15` (`chance/`, `fit/models15.json`), results `results/a15/`, log `results/a15.log`.

## Inputs (read-only)
- A13 part 2 work folder `data/cache/wxprice/a13/part2`: `tab/` (run lists for the clock check), `book/`, `feat/{st}.parquet` (MEX roles `MEX_m0/m12/m24/m48`, MAV role `MAV_m0`), `chance/MEX_{h}_{w}.parquet`, `chance/MAV_{h}_{w}.parquet` (6 groups: w 1 and 3, leads 1 to 3).
- A14 work folder `data/cache/wxprice/a14`: `feat/{st}.parquet` (NBE roles `n0, n12, n24, n48, nb`, MEX role `xb`), `fit/models14.json` (F4 per hazard x window x label year with its stored `fills`), `chance/{h}_{w}.parquet` (A14's scored rows).
- **Fill rule.** A14 was fitted with `A14_F4_FILL=feature` (A14b rule 2). `a15_lib.py` sets that variable before any a14 module is imported and stops if it is set to anything else. `a15_check.py pre` stops if any stored F4 model's `fills.mode` is not `feature`. Every A15 use of an F4-type model (fresh M4, stale M4, B2, B6) uses `a14_lib.f4_X` with the model's own stored fills.

## Rows
- The scored rows are exactly A14's scored rows (`a14/chance/{h}_{w}.parquet`, one row per station x window start x line target x lead), all three line targets, all leads, all 20 stations. `a15_fit.py` copies the A14 columns the A15 scorer and checks use (keys, book columns, `F_b`, `cov_b`, `F4`, `P0`, `EY0`, `F_m0`, `cov_m0`, `sale_h`, `n{0,12,24,48}_cov/_run`); A14's other piece columns (P12..P60, EN, Du, Dd, ok) are not copied. The row count must equal A14's file (checked).
- **A14b rule 1 always on:** the scorer leaves out every row whose sale time is after the station's last archived Blend run (`a14_lib.nbe_last_run`) and counts them per group and pooled. There is no switch to turn this off.
- Pass marks read: set "all" stations, line target 0 (15%), YES side, capped contracts left out (A13b section 4), hazards x windows for K1 and K4 cells, hazards and windows pooled for K2, K3 and the pooled readings.

## Which column feeds which maker and buyer

| name | chance column (A15 chance file) | built from | run it reads, 18Z sale | lead feature |
|---|---|---|---|---|
| M4@0h | `F4` (A14's saved chance), clipped 0.01 to 0.99 | F4 on A14 roles `nb` + `xb` | NBE 13Z, MEX 12Z | sale lead |
| M4 recomputed (parity only) | `M4r` | stored F4 model + fills on A14 `n0` and part 2 `MEX_m0` | NBE 13Z (run + 2 h), MEX 12Z (run + 6 h) | sale lead |
| M4@12h/24h/48h | `M4s12`, `M4s24`, `M4s48`, clipped | stored F4 model + fills on A14 `n{s}` and part 2 `MEX_m{s}` | NBE run + 2 h + s, MEX run + 6 h + s at or before the sale | sale lead + s/24 |
| M4h@s | same chance as M4@s | YES ask = p + (M4 YES ask - p)/2; NO price = (1 - p) + (M4 NO price - (1 - p))/2 | as M4@s | as M4@s |
| BE | none (takes every offered contract) | | | |
| B0 | `E3` | A13 | | |
| B3 | `F_b` | part 2's model F on NBE (A14's B3) | NBE 13Z | sale lead |
| B4 (code check, M4@0h only) | `F4` | F4 | NBE 13Z, MEX 12Z | sale lead |
| B5 | `B5` = part 2 MEX `F_m0` where `cov_m0` > 0, else NaN | part 2's saved chance | MEX 12Z (see below) | sale lead |
| B6 | `B6` | per-lead refit (below) on A14 `nb` + `xb` | NBE 13Z, MEX 12Z | none |
| B7 | `B7` = part 2 MAV `F_m0` where the MAV file has the row and its `cov_m0` > 0, else NaN | part 2's saved chance | MAV 12Z (see below) | sale lead |
| B2 | `F4` (fresh, unclipped) | F4 on the newest runs | NBE 13Z, MEX 12Z | sale lead |

- Rows where no chance exists (NaN) are not offered to that buyer: the buyer does not fire there. That is how "B7 only where a saved chance exists and covers a window day" and "B6 does not fire where no model exists" become code.
- M4 at staleness 0 uses A14's saved `F4` (A15: "the chance must equal A14's saved F4"). The recomputed `M4r` exists only for the parity check.
- Fresh M4's runs: the Blend run with run + 2 h at or before the sale (role `n0`) and the MEX run with run + 6 h at or before the sale (part 2 role `MEX_m0`). Only the 01Z and 13Z Blend runs and the 00Z and 12Z MEX runs exist in the tables, so for an 18Z sale these are the same runs as B4's `nb` and `xb` (A14's keys check already showed `xb` = `MEX_m0` run row for row). Parity: `M4r` from `n0` and `MEX_m0` with the stored F4 model and fills must equal A14's saved `F4` on every scored row within 2e-6; checked in `a15_fit.py` (stops before writing) and again in `a15_check.py post`.
- Stale M4: the stored F4 model of the contract's label year and its stored fills, on NBE role `n{s}` (statistic, share, spread) and part 2 MEX role `MEX_m{s}` (statistic, share), lead feature = sale lead + s/24 (A13b section 3). Where neither stale run covers a window day the chance is E0 (F4's own rule). The price is `core.quote` at the true sale lead.
- **M4h.** p = the clipped M4 chance at that staleness. YES ask = p + 0.5 x (M4 YES ask - p). NO price = (1 - p) + 0.5 x (M4 NO price - (1 - p)), M4's NO price being `core.quote(p, side="no")` = 1 - bid, so the NO side gets half of M4's markup on its own side. Not rounded again. Where M4's ask is NaN (fewer than 5 years of history), M4h's is NaN too. **Cap:** M4h's cap flag is M4's (a contract whose M4 YES ask is at 0.99 is left out of M4h's marks on both sides and shown as sensitivity, exactly as A13's `cell_stats` does with its `cap` argument). For stale M4h@s the cap flag is M4@s's.

## B5 and B7: which run the saved chance read
- Part 2's saved chances `F_m0` were computed under the **maker clock** (run + 6 h at or before the sale, role `m0`), not the buyer clock "run at or before the sale" that A15's B5 wording names. MEX and MAV runs in this data are 00Z and 12Z only, so for the 18Z sale the maker clock picks the 12Z run, which is also the newest run at or before the sale: the two clocks read the same run. This is checked, not assumed: `a15_check.py pre` compares part 2's `MEX_m0_run` and `MAV_m0_run` with the newest run at or before the sale in the station's table, on every row, and stops on any difference. The A15 chance file keeps `mx0_run` and `mav_run` and the post clock check re-reads them.
- B5 is the column A14 already joined (`F_m0`, `cov_m0`, joined on station, start, line target, lead within the hazard x window file). B7 is joined the same way from `MAV_{h}_{w}.parquet` (columns `F_m0`, `cov_m0` renamed `B7raw`, `mav_cov`). MAV files exist for w 1 and 3 and leads 1 to 3 only, so B7 can fire only there.
- **Join check** (`a15_check.py pre`): within each hazard x window file, the key station, start, line target (`ti`), lead is unique in A14's scored rows, in the saved MEX file and in the saved MAV file, so each saved chance joins to at most one scored row. Counts printed per group: scored rows, saved rows, joined rows, joined rows with cover > 0.

## B6: the per-lead refit
- Fitting universe = F4's (`a14_fit.load_f4_rows`: every contract x lead with an NBE or MEX buyer run, B4's feature columns `nb_*`, `xb_*`).
- One model per hazard x window x lead x label year Y: `a14_fit.fit_f4` called on that lead's rows only. That is F4's fitting rules exactly: label years before Y only and at least 3, non-held-out stations, outcome present, window last day before the first sale day of label Y, at least one guidance covering a window day; the A14b rule 2 fill (feature mean over the fitting rows where that guidance covers, share 0; missing spread = mean spread) computed on that lead's fitting rows; `a13_lib.fit_logit`.
- **"Without the lead term":** inside one lead the lead column is constant, and `fit_logit` drops any constant feature (weight exactly 0; standard deviation stored as 1). The fitted model is therefore the same as one fitted without the column, and applying it ignores the lead. The same rule drops any other column that is constant at that lead (for example the Blend share at a lead where it is always 1); that is F4's own rule.
- Scored chance: the model's chance where at least one guidance covers a window day; E0 where neither covers; NaN where the label year has no model at that lead (does not fire). Not clipped (buyers are not clipped). Lead 14: no guidance reaches it in practice, so there are no fitting rows, no model, and B6 does not fire.
- Stored in `a15/fit/models15.json` as `{hazard_w: {lead: {label: model}}}`.

## K1 to K4 in code (`a15_table.py`, from `score.json`)
Per maker m in {M4@0h, M4h@0h} and lead L, cells = set "all", line target 0, YES side:
- **K1** holds if no hazard x window cell has a buyer in {B3, B5, B6, B7} with `fires` (taken, cap left out) >= 100 and `lo` > 100%. Every failing cell is listed with buyer, hazard, window, taken, loss ratio and interval. Cells with 1 to 99 taken are listed as "barely fires". The pooled reading (hazards and windows together) is shown beside it and cannot change K1.
- **K2** holds if BE's pooled loss ratio (point estimate) >= 85%.
- **K3** holds if BE's pooled upper bound < 100%.
- **K4** (A14's code, read both ways): walking s = 12, 24, 48, the quote life is the last s before the first s where any hazard x window cell has B2 taking 1 or more with `lo` > 100% against M4@s (for M4h: M4h@s); 0 h if 12 h already fails. The pooled reading is the same walk on the pooled cell.
- "Works for all three" at L = K1 and K2 and K3. The report lists the leads where each maker works and, for the others, which marks failed.
- Cost: mean YES ask per $1 of payout on the same contracts (15% line, rows where M0, M3@0h, M3e@0h, M4 and M4h all have a finite ask; capped asks included and counted). M0 = `core.quote(E0)`, M3@0h = `core.quote(clip(P0))`, M3e@0h = `core.quote(EY0)` (A14's chance columns), M4 = `core.quote(clip(F4))`, M4h as above. M3 and M3e rows from A14 are also copied into the tables from `results/a14/summary.json`, not scored again.
- Scorer: `a13_score.cell_stats` exactly as `a14_score.py` calls it (same sets, sides, line targets, seed 1401 for the matched sample, year-block interval and second interval). B4 is scored only against M4@0h, as A15's code check. The B0 rows are in the tables and not part of K1.

## Fail-closed checks (`a15_check.py`; any failure prints `CHECK-FAIL ...` and exits 4)
- **pre** (before the A15 fit): (1) clock on every run a stale M4 or B6 reads and on the fresh roles, against the rule as A15 writes it (not the code's role table, so a planted leak fails): A14 `n0` <= sale - 2 h, `n{s}` <= sale - 2 h - s, `nb` and `xb` <= sale; part 2 `MEX_m{s}` <= sale - 6 h - s; `MAV_m0` <= sale - 6 h; run hours in the frozen list; `MEX_m0` and `MAV_m0` equal the newest run at or before the sale. (2) Join check for B5 and B7 (above). (3) Every stored F4 model uses the `feature` fill.
- **post** (after the A15 fit, before any score): (4) row count and keys equal A14's; parity `M4r` vs `F4` within 2e-6, no scored row without F4. (5) Clock re-read on the chance file's run columns. (6) B6 fit audit as F4's: every model's years before Y and at least 3, `feature` fill; for heat 7 at the first two leads with models, outcomes after the cut and on held-out stations scrambled give the same weights and fills, and the stored model equals a refit. (7) Delete-the-future on A14's three seeded station-years (`a14_check.future_cases`, 18 sale days): features rebuilt from tables cut at 18Z on the sale day (`a14_check.rebuilt`, which also rebuilds part 2's MEX roles) give the stored fresh M4, every stale M4 chance and every B6 chance within 2e-6. (8) Accounting as A14 (mt_check known-answer cases, then the simulator against the scorer's sums on M4 and M4h asks, 3 stations, lead 7, E3 buyer). (9) Shuffled control: each K1 buyer's chance (B3, B5, B6, B7) shuffled inside label, month, hazard, window and lead, 5 shuffles, against M4@0h and M4h@0h at each lead, pooled A14b rows, 15% line, YES; every cell where all 5 shuffles take 2,000+ must have a mean within 1 point of zero.
- Stale M4 and B6 runs are re-checked on the chance file in post (5), so a planted leak is caught in both places; the rehearsal plant is read at pre.

## Rehearsal (`a15_fake.py`)
- Own folders: tables and work under `data/cache/wxprice/a15/fake/{case}` (A13 tables, book and fit there; A14 work in `.../{case}/a14`; A15 work in `.../{case}/a15`), results under `results/a15_fake/{case}`. The made-up weather is a copy of `a14_fake.make` (same seeds and rules; its COVER, NOISE and ar1 are imported), writing only under A15's fake folder.
- Steps per case: A13 book and fit (part 2 settings), A14 feat and fit with `A14_F4_FILL=feature`, then `a15_check pre`, `a15_fit`, `a15_check post`, `a15_score`.
- Marks, read as A14c, pooled cells (hazards pooled, 15% line, YES, all stations): no-edge = no cell with 100+ taken and lower bound above 100%, and no cell with 1,000+ taken and picked-off points above 5, for B3, B5, B6, B7 against M4@0h and M4h@0h, and for B2 against M4 and M4h at 12, 24, 48 h; B4 never fires on M4@0h on the YES side (any set, target, cell). The NO side is recorded, not marked: where F4 is below 0.0001 the maker's 0.01 floor makes its NO price 0.99, and a buyer with F4 can then take NO legitimately (1 - F4 > 0.99 x 1.01). Edge = recorded. Plant = two runs: the stale role `n12` allowed to read a run 12 h after the sale (`A15_PLANT=stale`), and B6's `nb` role allowed the same (`A15_PLANT=b6`); `a15_check pre` must stop each with `CHECK-FAIL clock`. A failed mark prints the failing cells (maker, buyer, lead, taken, loss ratio, bounds, points) and exits non-zero.
- On a full pass it writes `results/a15_fake/NOEDGE-OK` and `PLANT-OK`. The driver will not start the real scorer without both.

## Driver (`a15_driver.sh`)
Same gate call and `rsswatch.py 1400` guard as A14, one step at a time, log `results/a15.log`, marker `results/a15/A15-FINISHED`. Steps: `a15_check pre`, `a15_fit`, `a15_check post`; then only if `A15_SCORE=1` and the rehearsal markers exist: `a15_score`, `a15_table`. Any failure writes the "stopped" report and exits 1. The scorer is refused a second real run unless `A15_RESCORE=1`, and once it has run the driver will not start again at all (a new run would delete its outputs) without that switch (A15: "the scorer runs once"); the count is kept in `results/a15/SCORER-RUNS` and printed in the report.

## Trial count
One line appended to `results/TRIALS.tsv` (scored row groups); old lines and the old total line are not edited. `A15_TRIALS=none` disables it.
