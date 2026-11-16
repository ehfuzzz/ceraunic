# REPORT A14: a quote priced from the newest National Blend run, against the best-informed buyer in this data (draft, written by a14_table.py)

**Simulation only.** No real maker, buyer, fill or trade. Every number is simulated on past public weather data (20 US stations). Nothing here is a price that works.

**Not tested:** any buyer with forecasts not in this data: the European model (ECMWF), member-level ensembles (any model), paid forecast services, and the 07Z and 19Z National Blend runs. A buyer with those could do better than B4.

## The answer first

- **M3 (fresh Blend quote)** works for all three marks (K1 not picked off, K2 taker gets 85 cents or more back, K3 maker keeps a margin) at leads: **none** (simulated).
  - Fails at: lead 1: K1, K2; lead 2: K1, K2; lead 3: K1, K2; lead 5: K1, K2; lead 7: K1, K2; lead 10: K1; lead 14: K2.
  - K4 quote life (every hazard and window must hold): lead 1: 0 h, lead 2: 0 h, lead 3: 0 h, lead 5: 0 h, lead 7: 0 h, lead 10: 0 h, lead 14: 48 h.
- **M3e (Blend quote with a disagreement margin)** works for all three marks (K1 not picked off, K2 taker gets 85 cents or more back, K3 maker keeps a margin) at leads: **none** (simulated).
  - Fails at: lead 1: K1, K2; lead 2: K1, K2; lead 3: K1, K2; lead 5: K1, K2; lead 7: K2; lead 10: K2; lead 14: K2.
  - K4 quote life (every hazard and window must hold): lead 1: 0 h, lead 2: 0 h, lead 3: 0 h, lead 5: 0 h, lead 7: 0 h, lead 10: 0 h, lead 14: 48 h.

## What the margin costs takers (simulated)

- Mean YES ask per $1 of payout, all leads, same contracts: M0 0.176, M2@0h 0.181, M3@0h 0.179, M3e@0h 0.239.
- Loss ratio for a taker who buys every contract (BE), pooled: lead 1: M3 83%, M3e 60%, lead 2: M3 82%, M3e 59%, lead 3: M3 81%, M3e 58%, lead 5: M3 81%, M3e 56%, lead 7: M3 83%, M3e 55%, lead 10: M3 89%, M3e 62%, lead 14: M3 84%, M3e 84%.

## How sure

- Intervals resample four label years (2023 to 2026, the last partial). They are weak. A mark that holds means "can't tell or better", not proof of a margin.
- Rows sold after the NBE archive ends (2026-05-05): left out (A14b); 107,575 pooled rows left out.

## Checks that ran (outputs as logged)

- `PEAK-RSS-MB 176 limit 1400 rc 0`
- `2026-11-13T01:16:48Z END feat rc=0 PEAK-RSS-MB 176 limit 1400 rc 0`
- `a13_check pre: ACCOUNTING-OK on 3 stations`
- `a13_check pre: CLOCK-OK forecast rows checked 16064061`
- `a13_check pre: DELETE-THE-FUTURE-OK rows compared 2190 cases 18`
- `a13_check pre: UNITS-OK station-days 30`
- `a13_check pre: KEYS-OK stations 20`
- `a13_check pre: PARITY-OK rows 2160`
- `a13_check pre: A13-CHECK-PRE-OK`
- `KEYS-OK A14 feature tables 20 stations; nb equals part 2 NBE_b on 1381867 rows; xb run equals MEX m0 run on 1381867 rows`
- `CLOCK-OK A14 run columns checked 18102888 (NBE maker run + 2 h + staleness, 6-hour sensitivity, B4 runs at or before the sale, MEX piece run + 6 h + staleness)`
- `UNITS-OK raw XND rows checked against the table spread 30`
- `DELETE-THE-FUTURE-OK A14 feature rows compared 561 sale days 18 station-years [('KSEA', 2023), ('KSEA', 2024), ('KPHX', 2024)]`
- `A14-CHECK-PRE-OK`
- `PEAK-RSS-MB 349 limit 1400 rc 0`
- `2026-11-13T01:17:03Z END check-pre rc=0 PEAK-RSS-MB 349 limit 1400 rc 0`
- `PEAK-RSS-MB 642 limit 1400 rc 0`
- `2026-11-13T01:17:29Z END fit rc=0 PEAK-RSS-MB 642 limit 1400 rc 0`
- `FIT-AUDIT-OK F4 heat 7 [2023, 2024] models 36`
- `PARITY-OK M3 fresh equals part 2's B3 chance on 2569189 scored rows (largest gap under 2e-6)`
- `DELETE-THE-FUTURE-CHANCE-OK scored rows compared 1675 (each: M3 at 6 runs, the 6-hour row, MEX piece at 4 staleness, M3e both sides at 4 staleness, B4)`
- `ACCOUNTING-OK station x maker cases 6`
- `CONTROL-OK cells with 2,000+ fires: 28 of 28 largest absolute mean, points: 0.17`
- `A14-CHECK-POST-OK`
- `PEAK-RSS-MB 753 limit 1400 rc 0`
- `2026-11-13T01:18:07Z END check-post rc=0 PEAK-RSS-MB 753 limit 1400 rc 0`
- `PEAK-RSS-MB 596 limit 1400 rc 0`
- `2026-11-13T01:27:06Z END score rc=0 PEAK-RSS-MB 596 limit 1400 rc 0`

Scorer runs on real data: 1. Peak memory of any step: 753 MB (limit 1,400).

## Not done

- The M3 6-hour-rule row is shown in the tables as sensitivity only.
- NO-side rows and the 5% and 40% lines are in score.json, secondary, not read for any mark.
- The PRICING-WALKFORWARD.md section is for the seat to write.
