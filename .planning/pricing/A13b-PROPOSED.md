# A13b PROPOSED (not frozen, not hashed; for the coordinator to accept, change or reject)

Written 2026-11-10 by the A13 build worker, before any real outcome was scored. A13.md is unchanged. Part 1 lists what A13 does not allow as written; those parts are STOPPED. Part 2 lists readings taken where A13 is silent; the code runs with them and each can be overturned by one line here.

## Part 1. Rules that cannot be met as written (these parts are stopped)

### 1.1 The 200 MB pull limit cannot hold the frozen grid
- What A13 says: "compressed transfer, total under 200 MB transferred".
- What is true: the archive does not compress its answers. A request with gzip asked for comes back with no Content-Encoding header, for CSV, JSON and Excel alike. There is no column filter and no run-hour filter. So every byte crosses the wire.
- Measured on KNYC (one station-year per request):

| product | MB per station-year | years found or expected | 20 stations, MB |
|---|---|---|---|
| CLI outcomes (fmt=csv) | 0.06 | 2009-2026 pulled; older years not yet asked | about 22 pulled, about 12 more |
| MEX | 0.94 to 1.10 (0.42 for 2020) | first run 2020-07-11; 2018 and 2019 empty | about 122 |
| NBE | 5.5 | one year pulled (2024); start not yet found | about 770 if it starts in 2020 |
| GFS (MAV) | about 3.2 (4 runs a day come back; only 2 are used) | one year pulled (2024); start not yet found | about 1,470 if it starts in 2004 |

- The whole grid is about 2.4 GB. The limit allows CLI plus MEX and nothing else.
- What runs now, inside the limit: CLI 2009-2026 and MEX for all 20 stations (about 160 MB). That is block X with makers M0 and M2 and buyers B0, B1, B2, exactly as A13 writes them. The pull then stops by itself with a PULL-STOPPED marker.
- STOPPED: block S (needs MAV) and buyer B3 (needs NBE). P1 and P2 name "B1 or B3", so the marks from this run come from B1 alone. The report says so in its first lines.
- Proposed wording, choose one:
  - (a) "A13b: because the archive does not compress, the transfer limit is 2.6 GB for this pull only. Same pacing: one request at a time, 16 seconds apart, about 1,150 more requests, about 5.5 hours. Every answer is gzipped on disk (about 350 MB on disk)." This breaks the owner's standing rule of no laptop downloads over about 200 MB, so it needs the owner's OK. One command then finishes the grid: `A13_BUDGET_MB=2600 /opt/anaconda3/bin/python3 a13_launch.py pull`, then `/opt/anaconda3/bin/python3 a13_launch.py driver`.
  - (b) "A13b: the same pull, run from a small AWS box, with only the compact per-station tables (about 30 MB) copied to the laptop." Keeps the laptop rule. Needs a box, a tag and a ledger row; this worker was told not to use AWS.
  - (c) "A13b: A13 is narrowed to block X with MEX only. Block S and buyer B3 are dropped and the report says the pass marks are from B1 alone."

### 1.2 NBE has no spread column for rain
- What A13 says: model F uses "for NBE the spread column for the same days".
- What is true: NBE's spread column (XND) is the spread of the maximum or minimum temperature. NBE has no spread for rain amount.
- STOPPED: the NBE rain model (so B3 on rain). a13_fit.py skips it unless the switch below is set. Heat and cold use XND as written.
- Proposed wording: "For rain, the NBE model has no spread feature." If accepted, set `A13B_NBE_RAIN_NO_SPREAD=1` for the fit. The fake-data test sets it, so that code path is already tested.

## Part 2. Readings taken where A13 is silent (the code runs with these; details in A13-NOTES.md)

1. **Fit rows are cut a little tighter than A13's words.** A13: "fitted for label year Y on label years before Y only". A 7-day window that starts on 31 December of Y-1 ends on 6 January of Y, after the first sales of label Y (18 December of Y-1). So the fit for Y also drops every row whose window ends on or after 18 December of Y-1. This removes rows and adds none. Without it the fit-audit check (scramble later outcomes, refit, same numbers) would fail.
2. **Top rain category.** MAV and MEX category 6 is "2.00 inches or greater" and has no midpoint. 2.50 inches is used.
3. **Rain day.** Forecast rain for local day D = Q12 valid 00Z on D+1 plus Q12 valid 12Z on D+1 (12Z to 12Z). Q24 is not used. NBE Q12 is an amount in hundredths of an inch, not a category, so it is used as it is.
4. **Which rows fit model F.** One model per guidance, hazard and window length, on all three targets, on rows where the run covers at least one window day. MAV and MEX are fitted on the maker's run; NBE on the buyer's run (13Z), because NBE is only ever a buyer. The same model is applied to stale runs with the same lead number.
5. **A fitting year** is a label year with at least one fitting row, so a part year counts. MEX starts 2020-07-11, so fitting years are 2020, 2021, 2022 and the first scored label is 2023. Block X then has 4 label years (2023 to 2026, the last one partial). A year-block interval from 4 years is weak. That is a limit of the data, not a choice; it is stated in the report.
6. **Shuffled control** follows dm_run.py: 5 shuffles, each must fire on 2,000 or more, and the mean of the 5 must be within 1 point. A13's words could also be read as one shuffle.
7. **Pass marks** are read on all stations together. P3 is read two ways and both are shown: every hazard and window must hold (the verdict), and hazards and windows pooled.
8. **Staleness** moves the maker's cut-off back: the stale maker reads the latest archived run with run time + 6 h + staleness <= sale time. If a run is missing from the archive the latest earlier run is used.
8b. **Stale rows and the lead feature (needs the coordinator's eye).** A13 lists "the share of window days the run covers" and "the lead in days" as two features. On a fresh MEX run the first is an exact straight line in the second for heat 7-day and rain 7-day windows, so the fit cannot split them; the code takes the least-norm fit (no penalty, just the unique smallest solution). A stale run pushed through the model with the sale lead (the literal reading) sits off that line. On the no-edge fake data this made 24- and 48-hour-old quotes look beaten by a "newer run" that knew nothing: a false alarm on a known-answer test. So the verdict rows (`M2@12h/24h/48h`) score the stale run with lead + staleness in days, the lead it had when it was fresh; the literal reading is kept as labelled sensitivity rows (`M2L@...`) and a column beside P3. Proposed wording to freeze: "For stale-quote rows the lead feature is the sale lead plus the staleness in days; the quote's own lead term stays at the true lead." If the coordinator prefers the literal reading as the verdict, it is one line in a13_score.py (`asks`).
9. **B2 at staleness 0** is the same run as B1 for MAV and MEX (both read the 12Z run of the sale day), so that row is the M2 x B1 row.
10. **Yearly files overlap by one run.** The archive's end time is inclusive, so the 00Z run on 1 January is in two files. Identical rows are dropped and counted; rows that disagree would fail the keys check.
11. **CLI format.** The same `json/cli.py` service with `fmt=csv` (smaller). One station-year (KNYC 2019) was fetched as JSON in the first probe and is kept in that form.
12. **GHCN early history** would come from the NCEI data service for the same station, with a clean-match rule (95% of days in the first two CLI years agree within 0.6 C, 0.6 C, 0.3 mm). It is only needed for block S, which is stopped, so it has not been pulled or tested on real data.
13. **Rounding.** Table values use numpy rounding to 0.1, as core.py does. The engine's JavaScript rounds exact halves up. They can differ only on exact ties such as 0.75 inch = 19.05 mm.
14. **Buyers use model F as it comes; only the maker's chance is clipped to 0.01-0.99.** A13 puts the floor and ceiling in the maker's rule, not in model F. Seen on fake data: a buyer on the maker's own run then still fires when the ask sits at the engine's 0.99 cap and its own chance is above 0.9999. It pays 0.99 for a near-certain $1, the loss ratio is about 101%, and with 100 or more such contracts M2 FAILS P2 by A13's words. The report shows the mean ask on taken contracts so these cells can be told apart. If the coordinator wants buyers clipped too, that is one line and a new addendum.
