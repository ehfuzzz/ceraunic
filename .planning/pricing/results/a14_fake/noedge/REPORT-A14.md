# REPORT A14: a quote priced from the newest National Blend run, against the best-informed buyer in this data (draft, written by a14_table.py)

**Simulation only.** No real maker, buyer, fill or trade. Every number is simulated on past public weather data (20 US stations). Nothing here is a price that works.

**Not tested:** any buyer with forecasts not in this data: the European model (ECMWF), member-level ensembles (any model), paid forecast services, and the 07Z and 19Z National Blend runs. A buyer with those could do better than B4.

## The answer first

- **M3 (fresh Blend quote)** works for all three marks (K1 not picked off, K2 taker gets 85 cents or more back, K3 maker keeps a margin) at leads: **[14]** (simulated).
  - Fails at: lead 1: K2; lead 2: K2; lead 3: K2; lead 5: K2; lead 7: K1, K2; lead 10: K2.
  - K4 quote life (every hazard and window must hold): lead 1: 48 h, lead 2: 48 h, lead 3: 48 h, lead 5: 0 h, lead 7: 48 h, lead 10: 0 h, lead 14: 48 h.
- **M3e (Blend quote with a disagreement margin)** works for all three marks (K1 not picked off, K2 taker gets 85 cents or more back, K3 maker keeps a margin) at leads: **[14]** (simulated).
  - Fails at: lead 1: K2; lead 2: K2; lead 3: K2; lead 5: K2; lead 7: K1, K2; lead 10: K2.
  - K4 quote life (every hazard and window must hold): lead 1: 48 h, lead 2: 48 h, lead 3: 48 h, lead 5: 48 h, lead 7: 48 h, lead 10: 0 h, lead 14: 48 h.

## What the margin costs takers (simulated)

- Mean YES ask per $1 of payout, all leads, same contracts: M0 0.179, M2@0h 0.190, M3@0h 0.193, M3e@0h 0.206.
- Loss ratio for a taker who buys every contract (BE), pooled: lead 1: M3 80%, M3e 74%, lead 2: M3 80%, M3e 74%, lead 3: M3 80%, M3e 74%, lead 5: M3 80%, M3e 74%, lead 7: M3 79%, M3e 74%, lead 10: M3 79%, M3e 75%, lead 14: M3 85%, M3e 85%.

## How sure

- Intervals resample four label years (2023 to 2026, the last partial). They are weak. A mark that holds means "can't tell or better", not proof of a margin.
- Rows sold after the NBE archive ends (2026-05-05): kept, as A14 is written; 0 pooled rows left out.

## Checks that ran (outputs as logged)

- `[noedge] a14_check.py pre rc 0 | a13_check pre: ACCOUNTING-OK on 3 stations |   a13_check pre: CLOCK-OK forecast rows checked 5921640 |   a13_check pre: DELETE-THE-FUTURE-OK rows compared 2196 cases 18 |   a13_check pre: KEYS-OK stations 8 |   a13_check pre: PARITY-OK rows 2160 |   a13_check pre: A13-CHECK-PRE-OK | KEYS-OK A14 feature tables 8 stations; nb equals part 2 NBE_b on 904176 rows; xb run equals MEX m0 run on 904176 rows | CLOCK-OK A14 run columns checked 11752344 (NBE maker run + 2 h + staleness, 6-hour sensitivity, B4 runs at or before the sale, MEX piece run + 6 h + staleness) | DELETE-THE-FUTURE-OK A14 feature rows compared 549 sale days 18 station-years [('FKG', 2020), ('FKG', 2021), ('FKG', 2018)] | A14-CHECK-PRE-OK`
- `[noedge] a14_check.py post rc 0 | FIT-AUDIT-OK F4 heat 7 [2015, 2016] models 63 | PARITY-OK M3 fresh equals part 2's B3 chance on 1901592 scored rows (largest gap under 2e-6) | DELETE-THE-FUTURE-CHANCE-OK scored rows compared 1647 (each: M3 at 6 runs, the 6-hour row, MEX piece at 4 staleness, M3e both sides at 4 staleness, B4) | ACCOUNTING-OK station x maker cases 6 | CONTROL-OK cells with 2,000+ fires: 28 of 28 largest absolute mean, points: 0.72 | A14-CHECK-POST-OK`
- `PEAK-RSS-MB 1032 limit 1400 rc 1`

Scorer runs on real data: 0. Peak memory of any step: 1032 MB (limit 1,400).

## Not done

- The M3 6-hour-rule row is shown in the tables as sensitivity only.
- NO-side rows and the 5% and 40% lines are in score.json, secondary, not read for any mark.
- The PRICING-WALKFORWARD.md section is for the seat to write.
