# PREREG: Kalshi settled value vs NWS CLI daily max, before and after the TWC settlement-source change

Frozen 2026-10-29T21:05:27Z (`date -u`), before any comparison number was computed for this study.
Worker: opus55-medium. Rerun code lives in this folder. Nothing under reports/ is overwritten.

## Prior knowledge (stated honestly)
Phase 2 (reports/eval-01/tables.md, run 2026-09-30) already split CLI vs `expiration_value` by settle_source
through 2026-09-28: NY TWC 0/46, CHI TWC 0/46, MIA TWC 1/46 value mismatches (2.2 %, the CLI outside the
settled bracket), EWR 0/34, TTN 0/34. So I expect at least one post-change mismatch (MIA). The thresholds below
are set with that known.

## Series
The five daily-high ladders used in Phase 2: KXHIGHNY (Central Park, CLINYC), KXHIGHCHI (Midway, CLIMDW),
KXHIGHMIA (Miami Intl, CLIMIA), KXHIGHTEWR (Newark, CLIEWR), KXHIGHTTTN (Trenton, CLITTN).
Liquid pool = NY + CHI + MIA (as in Phase 2). EWR and TTN are thin and reported separately.

## Window
Event dates 2026-06-01 through the latest event that is settled at fetch time (expected about 2026-10-28).

## Data
- Kalshi: data/cache/kalshi/markets.parquet (pulled about 2026-10-01). Events after the cache end are fetched
  from the keyless public API (`/markets?series_ticker=..&status=settled`). Fetched raw JSON goes in this
  folder. Overlap days fetched twice must agree; any disagreement is reported.
- Settlement source per event = `rules_primary` text, classified by Phase 2's `settle_source()`
  ("Weather Company" -> TWC, NWS words -> NWS). Change date per series = first event date labelled TWC.
  Also quote the series record (`/series/{ticker}`) settlement_sources field and rule text.
- NWS CLI: IEM AFOS text archive (data/raw/iem_afos_cli, ends 2026-09-29; the missing tail is fetched from
  IEM afos/retrieve.py into this folder). Parsed with src/wi/oracle/revision.py.
  - Primary CLI value T_CLI = settlement vintage: latest non-preliminary CLI product for day D issued at or
    before D+1 12:00Z (`settlement_vintage`). Secondary: latest non-preliminary product in the archive, and
    the IEM json CLI table (data/cache/weather/official_daily.parquet) where it covers the day.

## Comparison per station-day
1. Bracket test (primary): the bracket that contains round(T_CLI) on that event's ladder vs the bracket Kalshi
   settled YES (`result == "yes"`). "Differs" = different bracket.
2. Value test (secondary): round(T_CLI) vs Kalshi `expiration_value` (numeric). "Differs" = not equal.
3. Edge distance: for each day, distance of T_CLI from the nearer edge of the settled-YES bracket (0 = on an
   edge rung). Reported to show how close CLI values sit to a bucket flip.
- Days with no CLI value, no numeric expiration_value, or not exactly one YES bracket are counted as gaps,
  listed, and not counted as matches or mismatches. Bracket test still runs when expiration_value is empty.
- Every mismatch day is listed with both values, the ladder edges and the CLI product times.

## Split
Pre-change = events labelled NWS inside the window; post-change = events labelled TWC. If a series has no
NWS events in the window (EWR, TTN listed from 2026-08-26), it has post-change only.

## Decision rules (fixed now)
- R1 "Kalshi differs from CLI after the change" if any post-change station-day fails the bracket test.
- R2 rerun trigger: if R1 fires (expected), rerun the Phase-2 metric code (scripts/eval02.py functions,
  imported, unchanged) on post-change days only, rule A, horizons 24/12/2 h, with exposure E = H(T_S; K)
  (Kalshi value, Phase 2 definition) and E_CLI = H(T_CLI; K), same executable days. Candles for days after
  the candle cache end are fetched keyless if needed; if not fetched, HE_ladder on those days is a gap and
  HE_cover is reported on all settled days (`he_cover_all_days`).
- R3 "station-leg basis numbers move" if EITHER:
  (a) liquid pool, rule A, 24 h, post-change days: |HE_cover(E_CLI) − HE_cover(E_TS)| ≥ 0.02, or the same
      gap for HE_ladder ≥ 0.02; OR
  (b) post-change bracket-mismatch rate ≥ 1.0 % AND higher than the pre-change rate in the same window
      (2026-06-01 → change) with one-sided Fisher exact p < 0.05.
  Otherwise verdict = "differences exist but the basis numbers do not move at the pre-registered threshold".
- Old vs new: Phase-2 values (reports/eval-01/results.json, all-years and 2025+) are shown next to the
  post-change values. A difference there mixes season/sample with source; only the same-day E_CLI vs E_TS
  gap is read as the source effect.
- No claim that any hedge beats no hedge is made from this study.

## Deviations
1. 2026-10-29T21:08Z — fetch: `/markets?status=settled` returns only status "settled", not "finalized" (most
   rows), so the fetch drops the status filter and keeps settled/finalized rows. Not a rule change.
2. 2026-10-29T21:13Z — IEM AFOS `edate` is exclusive; the 10-28 final CLI (issued 10-29) was missed and fetched
   with a second small request. Not a rule change.
3. 2026-10-29T21:14Z — post-hoc, descriptive only: after seeing the one mismatch (MIA 08-29, where NWS issued
   two different final CLIs before 12Z), a column for the FIRST non-preliminary CLI by D+1 12Z was added. The
   verdict still uses the pre-registered vintage (latest by D+1 12Z).
4. 2026-10-29T21:18Z — edge distance (comparison 3) turned out uninformative: 2 °F brackets put every integer value on a bracket
   edge (distance 0 on 97 % of days). Reported but not read.
