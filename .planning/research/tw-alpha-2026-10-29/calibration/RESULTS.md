# Results: Kalshi TMAX ladder calibration, consistency, release timing

Run 2026-10-29 (rules frozen 21:07:02Z in PREREG.md, before any number). Local data only. Scripts in this folder, run in order: `build.py` (77 s), `a_calibration.py` (136 s), `a2_supplement.py`, `b_consistency.py`, `c_timing.py`, `c2_robustness.py`, all via `uv run python`. Intermediates in `out/` (git-ignored, 20 MB).

Sample: 4,530 settled ladders that form a full partition with one `yes` rung (NYC 1,612, MDW 1,615, MIA 1,235, EWR 34, TTN 34; 2022 four-rung ladders included, 2021 threshold-only events excluded). 113k hourly snapshots with every rung quoted. CLI TMAX found for about half the ladder days (the IEM CLI archive has ~990 days per station over 2021-2026); TMAX bucket and Kalshi `yes` rung disagree on 0.06 % of days.

## Verdicts

| Job | Pre-registered verdict | One line |
|---|---|---|
| A | **A-biased** (pooled, all years and 2025+) | Mean is close (pooled -0.12 F all years, -0.02 F 2025+). The prices are too wide: the cheap end rungs are overpriced and the favourite is underpriced. MIA is ~0.4 F too cold. |
| A split | **Mostly overround** in every rung group and lead | After normalising, the bias is 4-16 % of price. The ask premium over normalised price is 14-71 %. |
| B | **Not clean**: 35 snapshots "look tradeable" | 30 are in 2022 (old 4-rung ladders). 5 are one NYC day, 2025-12-12 07-11Z. Size is unknown, so none is proven. 2023-2026 shows no persistent buy-all-yes arb. |
| C | **NAM MOS label passes, the others fail** | Ladder moves cluster at 03Z and 21Z UTC (15Z is mostly opening). The local NWS forecast package and my GFS-MOS +4 h label do not line up with the moves. |

## A. Calibration

Lead buckets that the data supports: 36, 30, 24, 18, 12, 6, 2 h before close. Ladders list 38-40 h before close, so 36 h is the first full bucket. Leads of 12 h or less are nowcasts, because the covered day is already under way.

Pooled, normalised mid (`a_summary.csv`):

| lead | n ladders | Brier | Brier clim | log-loss | sum mid | sum ask | sum bid | mean bias F | VR |
|---|---|---|---|---|---|---|---|---|---|
| 36 | 4205 | 0.704 | 1.062 | 1.39 | 1.17 | 1.48 | 0.85 | -0.17 | 0.67 |
| 24 | 3269 | 0.649 | 1.059 | 1.24 | 1.16 | 1.41 | 0.91 | -0.09 | 0.64 |
| 12 | 3823 | 0.562 | 1.062 | 1.03 | 1.15 | 1.47 | 0.83 | +0.01 | 1.10 |
| 2 | 1905 | 0.023 | 1.065 | 0.07 | 1.03 | 1.08 | 0.98 | (fit invalid) | (fit invalid) |
| 24, 2025+ | 1868 | 0.626 | 1.046 | 1.19 | 1.08 | 1.20 | 0.95 | -0.01 | 0.66 |

- The price beats climatology by a wide margin at every lead: Brier 0.65 vs 1.06 at 24 h.
- Rule (i) reliability fails. At 36-18 h, normalised probabilities of 0.4-0.7 come true 5-7 points more often than priced (2025+: 0.44 → 0.50, 0.54 → 0.60, 0.64 → 0.71). Rungs priced under 0.10 come true 0.022 vs 0.035 priced (2025+), so they are about 60 % overpriced in relative terms. This is a favourite-longshot tilt. By station: NYC passes at the 0.05 limit, MDW passes on all years but fails on 2025+, and MIA fails (`a_reliability_by_station.json`).
- Rule (ii) mean passes pooled. By station (36-18 h, 2025+): NYC +0.23 F too warm [0.06, 0.40]; MDW -0.03 F; MIA -0.43 F too cold [-0.59, -0.28]. The fit-free PIT agrees: MIA PIT mean 0.55 [0.53, 0.57], meaning outcomes land above the price (`a_pit.csv`).
- Rule (iii) dispersion fails. VR = 0.66 [0.61, 0.71]: realised errors are smaller than the price's spread implies, so the price is underconfident. PIT variance x12 = 0.87-0.89 points the same way. This is the same longshot tilt seen from the distribution side: the open-end rungs carry too much mass.
- Calibration-in-the-large by rung (`a_citl_split.csv`, 24 h, 2025+): end rungs p 0.075 vs obs 0.071; tail rungs 0.153 vs 0.160; centre 0.272 vs 0.269; favourite 0.444 vs 0.497.

**Overround vs bias (rule).** F_total = ask/obs, F_over = ask/p, F_bias = p/obs:

| 24 h | all years: F_over | F_bias | 2025+: F_over | F_bias |
|---|---|---|---|---|
| end rungs | 1.66 | 1.12 | 1.34 | 1.06 |
| tail rungs | 1.46 | 0.98 | 1.22 | 0.96 |
| centre | 1.29 | 0.97 | 1.15 | 1.01 |

Every group is "mostly overround".

**The 3.4x itself** (`a_coststack_decomp.csv`, from COST-STACK.json, demo TMAX covers pooled). Superhedge / burn 3.43 factors exactly into four parts:

| factor | value | share of log |
|---|---|---|
| asks vs mids, i.e. spread + fee | 1.28 | 20 % |
| mid price vs what the same portfolio paid | 1.16 | 12 % |
| what the superhedge paid vs what the cover paid (structural over-hedge) | 2.27 | 67 % |
| realised cover payout vs climatological burn (luck) | 1.02 | 2 % |

The 1.16 matches the mid overround on these ladders (sum of mids 1.08-1.16), which leaves almost no room for price bias.

**Answer.** The 3.4x is not mainly a biased price. About two thirds of it is the structural over-hedge: rung boundaries do not match the cover payoff, and the open-ended end rung must be bought at full cap. About one third is overround plus spread plus fee. The normalised price is close to calibrated on the mean. It leans toward longshots: the end rungs are 6-16 % rich and the favourite is ~10 % cheap. MIA prices run ~0.4 F cold at 36-18 h. This holds at every forecast lead. The biases fade by 12 h.

## B. Ladder consistency

Source files: `b_summary.json`, `b_sum_table.csv`, `b_violations.csv`, `b_legacy_monotonicity.csv`, `b_nearby.csv`.

- **Sums.** Median sum of asks is 1.13 and median sum of bids is 0.94 over all 113k snapshots. NYC/MDW/MIA at 21-26 h: asks 1.14-1.16, bids 0.93-0.96. The thin EWR/TTN ladders are much wider: asks 1.8-3.3, bids 0.4-0.7 at leads of 15 h or more. Median taker fee per full set at 24 h is about 5c.
- **Before fees.** Sum of asks < 1 in 701 snapshots; sum of bids > 1 in 4,078.
- **After fees (centicent).** 67 buy-all-yes and 255 buy-all-no violations.
- **Persistent for 2 hours.** 4 buy-all-yes and 84 buy-all-no.
- **Persistent, at least 1c after whole-cent 1-lot fees, every leg quoted.** 0 buy-all-yes and 35 buy-all-no. Of these, 30 fall on 9 event-days in Apr-Jun 2022 (old 4-rung ladders, wide asks) and 5 on KXHIGHNY-25DEC12 07-11Z. On that day the rung bids summed to 1.09-1.19 with 1c spreads and real volume, for an edge of 1-11c per set after fees.
- **Since 2023,** no buy-all-yes arb survives fees and persistence. In 2026, 12 buy-all-no snapshots persisted for 2 hours, but none cleared 1c after whole-cent fees.
- **Is any of it tradeable?** Candles carry no size, so not proven. The 2025-12-12 case is the only recent one worth checking against recorded order books, but the recorder starts 2026-09-30, after that date.
- **Monotonicity.** For partition ladders the mid-implied CDF is monotone by construction. On the 2021-22 threshold events (308 events, 8.4k snapshots) there was 1 violation: HIGHCHI-21NOV16, 4c before rounding, a single hour, so likely a stale print.
- **Nearby stations** (NYC/EWR/TTN, 28-31 shared days, 2026-08-26 to 09-01; no LGA/JFK ladders in the cache).
  - At 24 h, the implied NYC-EWR gap is -3.3 F vs -2.9 F realised (miss SD 2.0 F). At 12 h it is -5.0 F vs -2.9 F.
  - The thin ladders' implied means run 0.7-1.0 F warm and lag the NYC ladder.
  - None of this is arbitrage, since the underlyings differ. Use the NYC ladder as the price reference.

## C. Forecast-release timing

Assumed availability times (UTC), no fetching:

| source | cycles | available |
|---|---|---|
| GFS MOS | 00/06/12/18Z | 04/10/16/22Z |
| NAM MOS | 00/12Z | 03/15Z |
| ECMWF | 00/12Z | 07/19Z |
| NWS package | 04:00 and 16:00 local | follows local clock |

Labels per hourly snapshot are in `out/c_labels.csv.gz` (latest GFS-MOS cycle, hours since it, a post-release flag per source).

The test window is the forecast window (lead of 18 h or more), comparing hours with a release against all other hours (`c_release_effects.csv`):

| source | \|dμ\| ratio | 90 % CI | moves ladder |
|---|---|---|---|
| NAM MOS | 1.40 | [1.35, 1.44] | yes (all three stations; 2025+ 1.38; 1.29 with the first 3 h after listing dropped) |
| GFS MOS | 0.90 | | no |
| ECMWF | 0.92 | | no |
| NWS package | 0.91 | | no (0.78 on 2025+) |

Variance (|d ln sd|) passes for no source; NAM MOS comes closest at 1.19.

**Post hoc, not a pre-registered pass** (`c_hour_profile_dst.csv`). The mean |dμ| per hour peaks in the 03Z window (0.20-0.23 F) and the 21Z window (0.22-0.28 F). It is lowest at 08-09Z (0.07-0.14 F). Both peaks sit at the same UTC hour in daylight and in standard time. That ties them to model cycles (00Z and 18Z guidance arriving about 3-3.5 h after the cycle), not to the local NWS package. My GFS-MOS label at +4 h is probably an hour late. Overround is flat across hours (2025+ median sum of asks 1.09-1.12, `c_overround_by_hour.csv`).

**Placement rule (not a signal).** Place the station hedge at about 04-10Z on the covered day, i.e. 18-24 h before close. By then the 00Z guidance has been priced in, it is the quietest stretch of the day, overround is no higher than at other hours, and the day's own observations start moving prices only from about 12Z. Avoid the 03Z and 21Z windows and the first 2-3 hours after listing. If the hedge must go on the day before, place it after 22Z.

## Granularity limits (how they bend the results)

- **Hourly top-of-book closes, not book snapshots.** There is no depth, so "tradeable" is never proven. Quotes are hour-end and their exact time is unknown. Rungs with no new candle are forward-filled for up to 3 h, so some snapshots mix quote times. This inflates both the apparent arbs and the |dμ| noise.
- **Mid-based probabilities.** Wide spreads on cheap rungs (bid 0 / ask 1-2c) put a floor of ~0.5-1c on the mid. That is part of why the end rungs look rich and VR < 1, so part of the "longshot bias" is a tick-size effect, not trader belief.
- **Hour of day is nearly collinear with lead.** Close is ~04Z, so release effects and time-to-close cannot be fully separated. The DST split is the only partial check.
- **Normal fit at 6 and 2 h is meaningless.** The high is mostly known and outcomes in the open-end rungs are censored. Bias and VR there are reported but not interpreted; the PIT is ~0.50 at those leads.
- **Small samples.** CLI TMAX covers only about half the days, so mean/VR use n ≈ 6.8k ladder-leads. EWR/TTN cover only 34 days.

## Deviations from PREREG

1. `a2_supplement.py` added a fit-free PIT check and per-station reliability. The station rows in `a_verdict.json` reused pooled bins by mistake; `a_reliability_by_station.json` supersedes them. Verdicts are unchanged (all stations A-biased).
2. C robustness was added after the first results: the first 3 h after listing were dropped, and the profile was split by DST. These are labelled post hoc above.
3. `c_overround_by_hour.csv` was added for the placement rule.
4. The 2022 four-rung ladders count as "all years". End = first and last rung; there is no tail group for them.
