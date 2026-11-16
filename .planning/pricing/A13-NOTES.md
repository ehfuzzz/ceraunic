# A13 build notes (written before any fit and before any outcome value was read)

These notes fix how A13's rules are turned into code where A13 leaves a detail open. They were written on 2026-11-10 after reading two days of forecast rows and the product documentation, and before any outcome, fit or score. Anything that A13 does not allow as written is in A13b-PROPOSED.md, not here.

## What the archive really serves
- `json/cli.py?station=..&year=..&fmt=csv`: one station-year, about 60-66 KB. Not compressed by the server.
- `cgi-bin/request/mos.py?station=..&model=..&sts=..&ets=..&format=csv`: no column filter, no run-hour filter. Not compressed by the server (no Content-Encoding header, with gzip asked for). Excel and JSON formats are larger.
- Runs served: GFS (MAV) 00, 06, 12, 18Z; MEX 00, 12Z; NBE 01, 07, 13, 19Z. A13 uses MAV 00/12Z, MEX 00/12Z, NBE 01/13Z. Other runs are dropped by the parser and counted.

## Guidance columns (from the MDL product cards, read 2026-11-10)
- MAV: N/X = night minimum / day maximum, deg F. Q12 = QPF category for the 12 hours ending at the valid time. Valid 6 to 72 hours ahead.
- MEX: X/N the same, Q12 and Q24 = QPF category for the 12 or 24 hours ending at the valid time. Valid 24 to 192 hours ahead.
- MAV and MEX QPF categories (Q06, Q12, Q24 all use the same table):

| category | inches | midpoint used (inches) |
|---|---|---|
| 0 | none | 0.00 |
| 1 | 0.01 to 0.09 | 0.05 |
| 2 | 0.10 to 0.24 | 0.17 |
| 3 | 0.25 to 0.49 | 0.37 |
| 4 | 0.50 to 0.99 | 0.745 |
| 5 | 1.00 to 1.99 | 1.495 |
| 6 | 2.00 or more | 2.50 (open class, no true midpoint; my choice, flagged in A13b-PROPOSED.md) |

- NBE: TXN = maximum (valid 00Z) or minimum (valid 12Z), deg F. XND = standard deviation of that maximum or minimum, deg F. Q12 and Q24 are amounts in hundredths of an inch, not categories. So NBE rain uses the amount itself (Q12 / 100 inches); there are no categories to take midpoints of.
- Only Q12 is used for rain. Q24 is documented above and not used: Q12 exists wherever Q24 does, and two 12-hour periods make the day.

## Which forecast row belongs to which local day D
- High of day D: the N/X (TXN) value valid at 00Z on D+1.
- Low of day D: the N/X (TXN) value valid at 12Z on D.
- Rain of day D: Q12 valid at 00Z on D+1 plus Q12 valid at 12Z on D+1 (so 12Z on D to 12Z on D+1). A day counts as covered for rain only when both 12-hour values are there. The CLI day is local midnight to midnight, so this is off by 4 to 7 hours. One rule for all stations.
- NBE spread for day D: XND on the same row as the high (heat) or the low (cold).
- Units: forecast deg F to deg C, rounded to 0.1. Rain inches x 25.4, rounded to 0.1 mm.

## Outcomes and the climate table
- CLI high, low in deg F to deg C: round((F - 32) x 5 / 9, 1). Precipitation inches to mm: round(in x 25.4, 1). "T" = 0. "M" = missing.
- One table per station from 1990-01-01. CLI where the CLI archive has the station; GHCN-Daily (same station, ids checked by name in ghcnd-stations.txt) only for days before the station's first CLI day.
- "Clean match" rule for GHCN (fixed now): on the first two CLI years, where both have a value, at least 95% of days agree within 0.6 C on the high, 0.6 C on the low and 0.3 mm on rain. A station that fails gets no GHCN days; its early labels then have fewer history years or drop out, and are counted.
- Window values and missing days follow core.agg_array (the demo's `evaluate`: more than 20% missing = void; sums scaled by days / days present).

## Contracts
- Day index 0 = 2000-01-01. 1-day windows start every day. 3-day windows start when the day index is a multiple of 3. 7-day windows start when it is a multiple of 7.
- Label Y = year of the window's first day. Month = month of the first day.
- History for the line and E0: labels Y-10..Y-1 (or as many as the table has), the same month and day in each year (29 February becomes 1 March in a non-leap year, as JavaScript's Date.UTC does in the engine), shifted -7..+7 days. E3 uses -21..+21.
- Lines on the hazard's slider grid from hazards.json (heat -10..55 C, cold -50..30 C, rain 1..500 mm, step 1). Targets: 15% within 5%-60% (primary, core.TARGETS[0]); 5% and 40% within 2%-80% (ladder, core.TARGETS[2] and [5]).
- Price: core.quote(chance, n, lead, 1000, hazard). n = valid history windows for E0. NO side: core.quote(..., side="no"), which is 1 - bid.

## Runs used
- Sale time = 18Z on (window first day - L).
- Maker, staleness s in 0, 12, 24, 48 hours: the latest archived run (of the allowed run hours) with run time + 6 h + s <= sale time. So at s = 0 MAV and MEX makers use the 12Z run of the sale day; an NBE maker would use 01Z.
- Buyer: the latest archived run with run time <= sale time. For MAV and MEX that is the same 12Z run as the maker's at s = 0, so B2 at staleness 0 equals B1. For NBE it is the 13Z run.
- If the wanted run is missing from the archive, the latest earlier run is used. If it covers no window day the chance is E0.

## Model F
- One model per guidance (MAV, MEX, NBE), hazard and window length. Rows: every contract (all three targets) x lead in that guidance's grid (MAV: leads 1-3, windows 1 and 3; MEX and NBE: all leads, all windows), non-held-out stations, run covers at least one window day, outcome not void.
- Fitted on the run role it is first used for: MAV and MEX on the maker's s = 0 run; NBE on the buyer's run (NBE is only ever a buyer, B3). The same fitted model is then applied to the stale runs.
- Features, in this order: statistic minus line; share of window days covered; logit(E0) (E0 clipped to 0.001-0.999); lead in days; NBE only: mean XND over the covered days (missing XND = the fitting mean). Standardised on the fitting rows. A feature that is constant on the fitting rows is dropped for that fit.
- Plain logistic regression by Newton steps, no penalty. Where the best fit is not unique the least-norm one is taken (see the next line).
- Found on fake data, before any real fit: on a fresh maker run the share of window days covered is an exact straight line in lead for some pairs (MEX heat 7-day and rain 7-day), so the two weights cannot be told apart. The least-norm fit splits the weight evenly. A stale run pushed through the model with the sale lead sits off that line, and on the no-edge fake data (forecasts that know nothing) that made 24- and 48-hour-old quotes look beaten. That is a wrong answer on a known-answer test. So, fixed now, before any real fit:
  - `M2@12h/24h/48h` (the verdict rows): the stale maker's chance is model F on the old run with lead + staleness in days. That is the chance the maker had when that run was fresh, which is what "a quote left open" means. It passes the no-edge test.
  - `M2L@12h/24h/48h` (sensitivity rows): the old run with the sale lead, the literal reading of A13's feature list. Shown beside the verdict, never used for P3.
- For label year Y: rows with label < Y **and** window last day before (1 January of Y minus 14 days), which is the earliest sale day of label Y. The second condition is stricter than A13's words and is there so no fitted number can use an outcome that was not known at a sale (flagged in A13b-PROPOSED.md). A fitting year = a label year with at least one fitting row. Fewer than 3 fitting years = no model, and that label is not in the block.
- Maker's chance = model F clipped to 0.01-0.99. Buyers use model F as it comes.

## Blocks
- S: MAV maker. Windows 1 and 3, leads 1-3. Labels with a MAV model.
- X: MEX maker. Windows 1, 3, 7, all leads. Labels with a MEX model.
- B3 rows exist in a block only for labels with an NBE model.
- Pass marks are read on all stations together; the non-held-out and held-out rows are shown beside them.

## Picked-off points and the control
- Picked-off points = hit rate on the contracts the buyer takes minus hit rate on the matched sample (A10's definition). Hit minus chance priced is shown for both beside it.
- Shuffled control as in dm_run.py: the buyer's chance shuffled inside label, month, hazard and window length (and lead, since cells are per lead), 5 shuffles, each must fire on 2,000 or more; the mean of the 5 must be within 1 point of zero. Cells: block x maker x buyer x lead, all stations, primary target, YES side.

## 2026-11-11 00:59Z, coordinating seat: first real part 1 run stopped at the look-ahead check (A13e.md)
- `CHECK-FAIL delete-the-future: feature sets differ KSFO 9356`. Cause: the check rebuilt forecast features for windows with no offered contract (dry-season rain, San Francisco and Las Vegas); the book keeps features only for offered windows. Not a leak. Nothing was fitted or scored.
- Fix in a13_check.py step 3 only: rebuilt features cut to the rebuilt offered windows, and the contract and feature sets compared in both directions. Planted forecast and climate leaks still fail the fixed check. Part 1 restarted from the parser.
- Clock correction: A13e.md says it was written "about 01:10Z". By the machine clock it was written and hashed at about 00:59Z, two minutes after the stop and before the restart at 00:59:17Z. The hashed file is left as it is.

## 2026-11-11 05:25Z, coordinating seat: first part 2 run stopped in the parser (A13f.md)
- `KeyError: 'q12'` at 05:24:01Z on the second station. Cause: the year-2000 short-range (MAV) files for 19 stations have no rain-amount column. Nothing was built, fitted or scored.
- Fix in a13_parse.py only: a file with no rain-amount column gives missing rain (as a missing spread column already did), and the count is kept per station. Tested in memory on Atlanta and Los Angeles, forecast columns only. Part 2 restarted from the parser.
- A13f.md was hashed twice before the restart: the first copy (42f96808...) gave the short-range file count as 594; the count is 539 (20 stations x 27 years, less New York 2000). Only that number changed. The hash in PREREG.sha256 is the corrected copy.
- 05:32Z: the restart stopped again at 05:25:58Z (a bare date where a date and time was expected), and a scratch dry run of the parser on all 20 stations found one cut-off download (National Blend, Boston 2021). A13f.md was rewritten to cover all three faults and hashed again before the next restart (fcff1647... was the two-line version; the hash in PREREG.sha256 is the final copy). The cut-off file is kept in the session scratch folder and was fetched once more through the gated puller. No book, fit or score existed at any of these points.

## 2026-11-11 05:51Z, coordinating seat: part 2 scorer stopped by the memory guard (A13g.md)
- All checks passed on the 05:32Z run. The scorer passed 1,400 MB at the pooled block S frame and was stopped; nothing written. Scorer changed for memory only (fewer columns read, names shared, memory released); proved byte-identical on part 1's inputs. Part 2 resumed from the scorer on the checked files; nothing before the scorer was rebuilt.
