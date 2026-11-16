# Should the pool quote cover as a reference-price market maker?

Design memo, 2026-10-29. No code, no new runs. Every number is quoted from a named file: `docs/SPEC.md`, `reports/pitch/14-TOKEN-POOL-MEMO.md`, `reports/orfe-t5/COST-STACK.md`, `../calibration/RESULTS.md`, `../tails/RESULTS.md`, `../venues/VENUE-CENSUS-ADDENDUM.md`, `.planning/research/EXPERIMENTS.md`. Twitter Alpha items 3, 6, 9, 10, 13 and 14 are the background.

**Verdict: test first.** The idea is shaped right, but it fixes the smaller part of the problem. Two pieces cost little and should be adopted now: quote timing and order-state rules. Rung-edge cover terms and a risk load sized to season capital are bigger levers than the reference itself.

## 1. How pricing works today

- **Parts.** Premium = station leg + residual leg + tail charge + risk margin + notional fee (SPEC §6.6):
  - station leg = rung contracts × **ask**, plus Kalshi fee and slip buffer;
  - residual leg = the house tick;
  - tail charge = the payout beyond the top rung;
  - risk margin = flat `riskLoadBps` 200 (§17);
  - notional fee = 10 bps.
- **Every unit is priced as if hedged at the ask.** Rung amounts follow the ins1 rule (§7.1). The house hedges only up to the depth cap C6 (§8.4), walking the book to ask + 3c (§7.2). The pool keeps the rest, including convexity at strike and cap (§6.2 item 3).
- **The residual tick** comes from the trailing 60 finalised basis days plus a half-spread. The inventory term `k` is 0 (§6.6, §17).
- **Timing (§4).** Sales run from D−1 14:00Z to D 02:15Z. The hedge goes on at `close_time − 24h`, which is D 05:00Z ET and 06:00Z CT.
- **Margin is thin.** The modelled book takes $2.69M of premium a season, with about $41k (1.5 %) of station margin. The 2026 observed season paid out more than it took in: $4,245k against $4,008k (`tails/RESULTS.md`).

## 2. The proposed design

**Reference.** Start from the ladder's normalised mids. Apply the measured corrections by lead (calibration A):
- **Shrink the spread** by √0.66 ≈ 0.81 at 36–18 h only (VR 0.66 [0.61, 0.71]). At 12 h VR is 1.10, and the biases fade.
- **Move mass out of the cheap rungs** into the favourite. Rungs under 0.10 come true 0.022 against 0.035 priced; the favourite comes true 0.497 against 0.444 (2025+).
- **Shift station means.** MIA prices about 0.43 °F cold; NYC about 0.23 °F warm.
- **Filter the prices, don't use raw mids.** Part of the longshot tilt is the 1–2c tick floor, and candles are forward-filled. Weight the tight-spread rungs (0xevolve 01/02).
- **EWR and TTN** use the NYC ladder plus basis. Their own ladders lag and run warm (calibration B; item 9).
- **Make the reference a replaceable function,** scored against the frozen eval set. The eval set is the asset (item 6).

**Quote** = reference value of the payoff + risk load + inventory skew + fee.
- **Risk load.** It replaces the flat 200 bps. Size it to each policy's share of season capital: the 1-in-20 heat need is $613k, against C_30 of $412k.
- **Skew.** Skew by net unhedged units per (station, day) against C3–C5 headroom. Add a season-to-date term, because the heat tail is set by whole seasons, not 7-day blocks (`tails/RESULTS.md`).
- **Hedged slice.** Charge the real ask plus fee, as today.

**Re-quote triggers.**
- Ladder moves cluster at 03Z and 21Z. NAM MOS is the only release label that passes, at a ratio of 1.40 (calibration C). No quote `expiry` (§6.1) may span 02:45–04:00Z or 20:45–22:00Z.
- Re-quote when the filtered mean or spread moves past a threshold, and when an inventory headroom bucket is crossed.
- Use expiries of minutes. A stale quote is a free option (HFT-for-Dummies).
- **Timing gap.** Sales close at 02:15Z, before the 00Z guidance moves the ladder (about 03Z). The hedge goes on at 05/06Z, inside the 04–10Z placement rule. So the pool carries one release's move between sale and hedge. Moving `saleCutoff` is a separate SPEC question.

**Hedge small (item 10).**
- Depth is about 5 units a city-day against a median of about 1,100 held (`tails/RESULTS.md`). One snapshot showed 33–55 units near the best price (pitch memo §1).
- Size the hedge from recorder depth at T within ask + 3c. Never use a target ratio.
- A full ladder hedge at today's cost loses money in all 26 modelled seasons (tails what-if). End rungs cost 2.96× burn on the demo covers (COST-STACK).
- No claim that any learned or sized hedge beats no hedge (E-P5).

**Order state on the hedge leg (item 13; paper today, Kalshi read-only per AGENTS.md).**
- Use an explicit state machine with our own client order ids.
- A timeout means "unknown", never "failed". Never resend on unknown.
- Count inventory from deduped fill reports only.
- Reconcile positions and open orders before each hedge order, and before signing any quote that uses hedge headroom.
- If the state is dirty, stop selling cover, not only hedging. The skew reads that inventory.

## 3. What it can and cannot fix

**Can fix:**
- Quote quality inside the third of the 3.4× that is overround, spread and fee (asks/mids 1.28, mids/paid 1.16; calibration A).
- The MIA mean error.
- Stale quotes around releases.
- A risk margin that is not tied to risk. Today's real load is Kalshi's ask on units the pool never buys, so it is sized by Kalshi's spread.

**Cannot fix depth.** Every large heat loss is tag (b), hedge too thin. The junior layer is lost by season end in 5 of 26 seasons. Repricing adds no contracts. That is a capital and write-cap question.

**Cannot fix the superhedge mismatch.** It is 2.27×, 67 % of the log. It comes from rung edges that don't match the cover payoff, and from the open end rung bought at full cap. The SPEC's ins1 rule avoids paying it, but leaves it as convexity in the pool.

**Can make the tail worse.** The cheap-rung correction cuts price on exactly the outcomes that sink seasons. Item 14: the rare 7 %, not the 93 %, decide. Calibration is measured day by day, and says nothing about clustered seasons like 2009. Until T2 passes, use the corrections to value the hedged slice only; don't pass them to buyers as a price cut.

**Lowers the premium.** A mid-based reference cuts the premium on a 1.5 % margin. The real decision is the size of the load.

**Rung-edge cover terms are the bigger lever on cost.**
- **How.** Set strike and cap on that day's rung edges, with a payoff that is flat inside each rung. Then exact replication exists (COST-STACK "exact" column), and the structural over-hedge goes to zero on the hedged slice. The reference becomes a plain sum over rungs, and the overlay (§6.5) gets simpler.
- **Limits.** Rungs re-centre with the forecast (COST-STACK reference-cover caveat), so the business's strike rounds to the nearest edge each day: ±1 °F of basis. The end rung still pays a lump. Depth is unchanged.
- **Ranking.** On hedge cost, rung edges beat the reference: two-thirds against one-third. On pool survival, the load and the season write cap matter more than either.

**Needs a listed ladder.** Ladders list only 37–39 h ahead. Cover priced before listing roughly doubles the tail (1-in-20 $1.04M). So this covers day-ahead floating strips only (§6.5). Kalshi's new weekend rain series (3K–30K contracts) and single-date rain series (no volume yet) may give rain a reference later; untested (venues addendum).

## 4. Measure before building

Pre-register each test. Fit only on data already used (2023–2026), and score once on held-out sets (`EXPERIMENTS.md`): H1 = summer 2027, H3 = Houston Hobby 2024–25, H2 = cold season 2026–27 (timing and depth reads).

| test | what | pass / output |
|---|---|---|
| T1 Reference skill | corrected reference vs raw normalised mids, at 36/30/24/18 h | log-loss gain with CI lower bound > 0 on H1 and H3; rungs under 0.10 reliable within the CI |
| T2 Tail direction | premium change on flagged large-loss days vs all days; in-sample on the tails book (labelled not blind), then H1 | fail if the correction cuts premium more on loss days |
| T3 Season P&L | same book under SPEC §6.6 vs reference + load, on H1 | full P&L distribution, not hit rates. One season cannot test 1-in-20. H4 has no ladders, so it tests only the load |
| T4 Timing | repeat calibration C on recorder books (H2, H1); markout of quotes signed just before vs just after 21Z | measurement |
| T5 Depth | executable units within ask + 3c at T, per rung (recorder live since 2026-09-30) | sets C6; replaces the 5-unit assumption |
| T6 Rung-edge covers | cost stack re-run on rung-step demo covers: exact cost / burn, plus the business's basis from rounding | score on H3 |
| T7 Order state | end-to-end fixture replay with timeouts, duplicate fills and a reconnect | assert reconciled inventory = fill log |

## 5. Verdict: test first; don't build the quoting engine yet

1. **It targets the smaller cost.** Overround, spread and fee are a third of the 3.4×. The two-thirds that is mismatch needs rung-edge terms (T6).
2. **It doesn't touch the main risk.** Depth and season clustering cause every large loss, and the biggest correction cuts price on the tail (T2).
3. **The real lever is the load.** On a 1.5 % margin, a risk load sized to season capital matters most. It fits in today's `riskMarginE6` without any market-maker machinery.

**Adopt now, as SPEC proposals for the owner to rule on:**
- quote expiries that never span 03Z or 21Z;
- fills-only, reconcile-first order state for the hedge leg;
- C6 set from recorder depth.

Build the reference layer only if T1 and T2 pass on H1.
