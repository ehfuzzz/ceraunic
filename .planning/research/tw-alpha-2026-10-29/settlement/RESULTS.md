# RESULTS: Kalshi settled value vs NWS CLI, before and after the TWC source change

Run 2026-10-29 ~21:05-21:18Z. Rules: PREREG.md in this folder (frozen 21:05:27Z; 4 deviations logged there).
Scripts: fetch.py, fetch_candles.py, common.py, compare.py, rerun.py (all `uv run python`). Outputs:
compare_out/{stationdays.csv, gaps.csv, compare.json}, rerun_out/{rerun.json, citydays_post.csv.gz}, raw/ (fetched
JSON + AFOS text + candles, 4.4 MB). Nothing under reports/ or data/ was written.

## Verdict
- R1 fires: 1 post-change station-day out of 356 falls in a different bracket (KXHIGHMIA 2026-08-29).
- R3 does not fire. Liquid pool, rule A, 24 h, post-change days: HE_cover 0.931 vs 0.923 (gap 0.008), HE_ladder
  0.442 vs 0.443 (gap 0.001), both under 0.02. Bracket-mismatch rate post 0.28 % (1/356) vs pre 0 % (0/222),
  Fisher one-sided p = 0.62; under the 1 % floor.
- So: Kalshi's settled value differs from the NWS CLI on one day since the change. The station-leg basis numbers
  do not move at the pre-registered threshold. Phase-2 numbers stand.

## Settlement source (Kalshi public API, pulled 2026-10-29 ~21:06Z)
- Series record, all five series (`/series/{ticker}`, `last_updated_ts` 2026-10-22T23:34Z):
  `"settlement_sources": [{"name": "The Weather Company", "url": "https://weather.com/kalshi"}]`;
  contract terms URL `.../contract_terms/GLOBALTEMPERATURE.pdf` (not fetched; outside the allowed endpoints).
- Change date from `rules_primary`: last NWS-rule event 2026-08-13, first TWC-rule event 2026-08-14 (NY, CHI,
  MIA). EWR and TTN are TWC from their first listing (2026-08-26). No event has mixed rule text. This is 3 days
  earlier than the 08-17 date in HANDOFF.
  - KXHIGHNY-26AUG13: "If the highest temperature recorded in Central Park, New York for August 13, 2026 as
    reported by the National Weather Service's Climatological Report (Daily), is between 85-86°, then the market
    resolves to Yes."
  - KXHIGHNY-26AUG14: "If the maximum temperature recorded at New York City for Aug 14, 2026, is between 85-86°
    fahrenheit according to The Weather Company, then the market resolves to Yes."
  - KXHIGHNY-26OCT28: "If the maximum temperature recorded at New York City (CLINYC) for Oct 28, 2026, is greater
    than 67° fahrenheit according to The Weather Company, then the market resolves to Yes." (the rule names the
    NWS CLI product code next to TWC)
  - `rules_secondary` (all fetched events): "...the official and final value used to determine this market is
    the maximum/minimum temperature as reported by the Weather Company. ... Preliminary Weather Company data may
    be subject to rounding and conversion differences from the final reported value. ... If it is determined in
    the sole discretion of the Exchange that there is a material error in the initial non-preliminary
    publication, Expiration may be held until the publication of a non-materially-erroneous data revision or
    until the Expiration Date, whichever comes first. ... a status of "Final" on weather.com/kalshi is provided
    for convenience only..."

## Per-series table (window 2026-06-01 → 2026-10-28; CLI = latest final CLI issued by D+1 12:00Z)
| series | source | dates | days | bracket ≠ | value ≠ | days with 2+ final CLIs by 12Z |
|---|---|---|---|---|---|---|
| KXHIGHNY | NWS | 06-01 → 08-13 | 74 | 0 | 0 | 0 |
| KXHIGHNY | TWC | 08-14 → 10-28 | 76 | 0 | 0 | 0 |
| KXHIGHCHI | NWS | 06-01 → 08-13 | 74 | 0 | 0 | 0 |
| KXHIGHCHI | TWC | 08-14 → 10-28 | 76 | 0 | 0 | 0 |
| KXHIGHMIA | NWS | 06-01 → 08-13 | 74 | 0 | 0 | 1 |
| KXHIGHMIA | TWC | 08-14 → 10-28 | 76 | 1 | 1 | 2 |
| KXHIGHTEWR | TWC | 08-26 → 10-28 | 64 | 0 | 0 | 0 |
| KXHIGHTTTN | TWC | 08-26 → 10-28 | 64 | 0 | 0 | 1 |
| pre (NWS) | | | 222 | 0 | 0 | |
| post (TWC) | | | 356 | 1 | 1 | |

Every compared day has a numeric `expiration_value`. The IEM json CLI table agrees with the AFOS parse on every
day it covers (through 09-29). Cached and fetched market rows agree on every overlapping settled market.

### The one mismatch
| event | Kalshi YES bracket | Kalshi value | CLI finals by D+1 12Z | CLI used | nearby ASOS highs |
|---|---|---|---|---|---|
| KXHIGHMIA-26AUG29 | 90-91 | 90 | 90 (issued 08-30 08:24Z), then 85 (09:10Z) | 85 → bracket ≤ 87 | MIA 85, FLL 85, OPF 84, HWO 84 |

NWS first sent a final CLI with 90 °F at 3:25 PM, then reissued 46 minutes later with 85 °F at 5:11 AM (the
4 PM preliminary also said 85). Kalshi settled at 12:00Z on 90, the first final value, and did not follow the
reissue. Against the first final CLI, Kalshi matches on all 356 post-change days (post-hoc, deviation 3). So this
looks like a vintage issue (which CLI issuance), not a TWC-vs-NWS gap in the measured value. I cannot see the
TWC page itself, so whether TWC copied the first CLI or measured 90 on its own is unverified.

## Rerun of the Phase-2 metric code on post-change days only (rule A, NY+CHI+MIA, 08-14 → 10-28)
E = H(T_S; K) uses Kalshi's settled value (Phase-2 definition); E_CLI = H(T_CLI; K). All 228 liquid days
executable. Only one day has E ≠ E_CLI (MIA 08-29: E 2.0, E_CLI 0.0, ladder payout 2.5).

| pool | h | HE_cover E | HE_cover E_CLI | HE_ladder E | HE_ladder E_CLI |
|---|---|---|---|---|---|
| liquid | 24 | 0.931 [0.91, 0.95] | 0.923 [0.90, 0.94] | 0.442 [0.32, 0.56] | 0.443 [0.32, 0.56] |
| liquid | 12 | 0.931 | 0.923 | 0.078 | 0.062 |
| liquid | 2 | 0.931 | 0.923 | -0.011 | -0.026 |
| MIA (descriptive) | 24 | 0.935 | 0.911 | 0.609 | 0.604 |
| NY | 24 | 0.918 | 0.918 | 0.423 | 0.423 |
| CHI | 24 | 0.938 | 0.938 | 0.310 | 0.310 |
| thin EWR+TTN | 24 | 0.939 | 0.939 | -6.74 | -6.74 |

Old vs new (liquid, rule A, 24 h). Differences across rows mix season and sample with source; only the E vs
E_CLI gap on the same days reads as the source effect.
| sample | days | HE_cover E | HE_cover E_CLI | HE_ladder E |
|---|---|---|---|---|
| Phase 2, all years | 4,462 | 0.953 | 0.957 | -0.32 |
| Phase 2, 2025+ (post-hoc) | 1,907 | 0.956 | 0.955 | 0.37 |
| Phase 2, TWC days (08-14 → 09-28) | 138 | 0.944 | 0.930 | 0.49 |
| This run, TWC days (08-14 → 10-28) | 228 | 0.931 | 0.923 | 0.44 |

MIA alone has a 0.024 HE_cover gap from that one day; it is a single-city, descriptive number, not the
pre-registered pool. HE_cover and HE_ladder here describe how well the ladder tracks the cover; nothing here
says a hedge beats no hedge.

## Gaps and caveats
- Window ends 2026-10-28; 10-29 and 10-30 events were not settled at fetch time (10 events).
- Candles for events from 09-29 on were fetched keyless (870 markets, 0 errors). On 1,717 overlapping candle rows,
  8 asks differ, all at 09-30 10:00Z, the last (partial) hour in the old cache. No effect on the 24 h quotes.
- Post-change sample is 76 days per liquid city; CIs are wide (HE_cover ±0.02-0.05).
- The settlement rule's error clause ("material error in the initial non-preliminary publication") means
  Kalshi may hold or keep values that a later CLI reissue changes. A product paying on the latest NWS CLI would
  carry this basis on reissue days; here 1 of 356 days, and only at MIA.
- Not checked: weather.com/kalshi values directly, the GLOBALTEMPERATURE contract-terms PDF, and days before
  2026-06-01 under TWC (none exist).
