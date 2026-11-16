# Pre-registration: does Kalshi's daily high now settle on a different value than the NWS climate report?

Frozen 2026-11-16, before any settled value or climate-report value was pulled. The sha256 of this file is in
`PREREG.sha256`, written right after it. What I had seen when writing it: the KXHIGHNY series record (it names The
Weather Company, weather.com/kalshi, as the settlement source) and the field names of one settled market. I have
seen no `expiration_value` and no climate-report number.

## Question

Phases 1-2 of the paper measured the station leg against the NWS daily climate report (CLI). Kalshi's series record
now names The Weather Company. If the settled high differs from the CLI high on some days, the station-leg numbers
for those days rest on the wrong value.

## Sample

- **Primary:** KXHIGHNY (Central Park, CLI station KNYC). Every event dated 2026-08-01 to 2026-11-13 whose markets
  are settled.
- **Secondary:** KXHIGHCHI (Midway, KMDW) and KXHIGHMIA (Miami, KMIA), the same dates. Reported the same way, and
  labelled secondary.
- Kalshi: the keyless public API, `GET /trade-api/v2/markets?series_ticker=<S>&status=settled`, every page. Per
  event, the settled high = the markets' `expiration_value`. If the markets of one event disagree on it, the event
  is flagged and left out of the counts.
- CLI: the IEM CLI archive, `https://mesonet.agron.iastate.edu/json/cli.py?station=<ID>&year=2026`, field `high`
  for the event's date (local climate day, as both define it). A missing or non-numeric high leaves the day out,
  and the day is listed.

## Measure

- A day **matches** when the settled high equals the CLI high, as whole degrees F.
- Counted per series, in two periods: **before** 2026-08-17 (dates 08-01 to 08-16) and **from** 2026-08-17 on. That
  is the date the venue census put the change at. The split is fixed here and not moved after seeing the data.
- Reported: days compared, days that differ, the share, and the list of differing days with both values.

## Reading, fixed now

- Primary series, from 2026-08-17: **0 days differ** → the settlement change does not move the station-leg
  numbers on this sample. Say so.
- **1 or more days differ** → the station-leg numbers for those days rest on the wrong value. Report how many days,
  by how much, and whether any difference would change a bracket's result. If differing days are 5% or more of the
  period's days, call it material and log a deviation for the paper. Under 5%, call it small and list it.
- The secondary series are read the same way and do not change the primary reading.
- This check can't say which source is right. It says only whether they differ.

## Deviations

Any change to these rules after the pull goes below with its time and reason. None yet.

### Deviation 1, 2026-11-16T07:19:06Z: a second Kalshi endpoint for older dates

The first pull (07:18Z) showed that `/markets?status=settled` returns events dated 2026-09-06 on only, so the
pre-registered range from 2026-08-01 was not covered. That pull found 0 differing days on the 68 to 69 days it had.
The fix: also read `/trade-api/v2/historical/markets?series_ticker=<S>` (every page), the same fields. An event
seen in both must have one `expiration_value` across both, or it is flagged as the rules already say. The measure,
the split and the reading are unchanged. Both pulls' results are kept: the first as `results-first-pull.json`.
