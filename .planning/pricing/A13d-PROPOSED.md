# A13d PROPOSED (not frozen, not hashed; for the coordinator)

Written 2026-11-10 by the A13 build worker after the part-2 parser, book and first checks ran on one real station (KNYC). No fit, no score. Forecast rows only were looked at.

## 1. The archive repeats some forecast rows, so part 2 will STOP at the keys check as written
- A13: "Keys: no duplicate station, run, valid-time rows". A13b only allows the one-run overlap between yearly files.
- Found on KNYC: MAV has 2,394 repeated station, run, valid-time rows inside the yearly files, in 2008-2019 (112 runs; 1,302 of the rows are in January to June 2018). NBE has 54 (4 runs, 2021-2025). MEX has none.
- Every repeat among the rows this test reads (the 00Z and 12Z runs for MAV, 01Z and 13Z for NBE, valid 00Z or 12Z) carries the same maximum or minimum and the same rain value as its twin: 0 disagree. Almost all repeats are identical in every column. They look like a run stored twice.
- As the code stands, the part-2 driver stops with `CHECK-FAIL keys` and scores nothing. Part 1 (MEX) is not touched.
- Proposed wording: "Rows repeated inside an archive file are dropped and counted when the repeats agree on the values the test reads (maximum or minimum, 12-hour rain, spread). A repeat that disagrees on any of those fails the keys check." If frozen, start part 2 with `A13D_DROP_IDENTICAL_REPEATS=1 /opt/anaconda3/bin/python3 a13_launch.py driver2` (kill the waiting one first: `kill $(cat results/a13_part2.pid)`). The parser already counts both kinds per station; the report shows the counts.

## 2. Real start and end dates found on KNYC (for the record)
- MAV first run 2003-12-16 12Z (2001, 2002 empty). NBE first run 2020-08-28 01Z (2018, 2019 empty). MEX first run 2020-07-11 12Z.
- NBE's last run for KNYC is 2026-05-05 01Z: the archive has no NBE after that date. So B3 rows end in May 2026. Not a rule problem; it is stated in the report's data table.
- CLI first day 2002-01-28. GHCN early history passed the clean-match rule (99.9%, 100%, 99.2%) and is used for 1990 to 2002-01-27.
