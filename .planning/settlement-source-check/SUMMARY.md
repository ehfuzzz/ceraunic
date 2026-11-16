# Settlement-source check: summary, 2026-11-16

**Answer: the change to The Weather Company does not move the station-leg numbers on this sample.** For Central Park,
Kalshi's settled daily high equals the NWS climate report's high on every one of 88 days from 2026-08-17 to
2026-11-13, and on all 16 days before.

Rules frozen before any value was pulled: `PREREG.md` (sha256 in `PREREG.sha256`), with one dated deviation. The
first endpoint covered only dates from 2026-09-06, so a second Kalshi endpoint was added for older dates. Script:
`scripts/settlement_source_check.py`. Output: `results.json`, `RESULTS.md`. The first, partial pull is kept as
`results-first-pull.json`.

| Series (CLI station) | Role | Before 08-17: days, differ | From 08-17: days, differ |
|---|---|---|---|
| KXHIGHNY (KNYC, Central Park) | primary | 16, 0 | 88, 0 |
| KXHIGHCHI (KMDW, Midway) | secondary | 16, 0 | 89, 0 |
| KXHIGHMIA (KMIA, Miami) | secondary | 16, 0 | 89, 1 (1.1%) |

- **The one Miami day:** 2026-08-29, Kalshi settled at 90°F, and the climate report says 85°F at 5:11 AM. A high at
  5 AM in late August suggests a gap in that day's report; Kalshi's value may come from a corrected or other source.
  Under 5%, so by the rules it is small, and it is listed, not acted on.
- **Coverage:** Central Park has 104 of the 105 calendar days in range. One event had no settled market on either
  endpoint.
- **What this does not show:** which source is right, or what happens to the paper's numbers before 2026-08-01. The
  Phase 3 evaluation ended 2026-08-31, so 15 of its days fall after the change, and on those days all three series match.
