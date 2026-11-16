# Twitter Alpha → Ceraunic takeaways (2026-10-29)

Source: `~/Desktop/Twitter Alpha/` (index E01–E61, the Ceraunic project file items 1–14, sources 02/09/12/16/18/19/21, the four blog digests). This is background material, not a ruling. The ids are the folder's entry ids.

## What matters for Ceraunic, most useful first

1. **Check the settlement rule before quoting any hedge number** [E16; algos.org "Alpha in reading the contract specs"].
   - In the Polymarket test, a rule change (last-second price → 60 s average) wiped out a 1.5 s head start completely. The rule decided where the edge was.
   - For us: KXHIGHNY now names The Weather Company as its source, apparently since about 08-17. Our station-leg basis numbers were measured against the NWS climate report.
   - Until someone compares Kalshi's settled values with NWS for the same days, every post-August hedge number is unverified.
   - The check is free: the Kalshi and IEM CLI data are already on disk.

2. **Score the ladder by calibration, not only hedge effectiveness** [E41; Robot James "betting for profit 2b"].
   - Recht's course and the handicapping post both say to judge a forecast by Brier / log-loss and a reliability curve.
   - For us: score the ladder-implied TMAX distribution against what actually happened, by lead time (37 h down to close).
   - That tells us whether the 3.4× cost is overround on a well-calibrated price or a biased price. Those have different fixes.

3. **Check the ladder against itself** [E40].
   - Adjacent strikes, and nearby stations on the same day, should form one coherent distribution. Where they don't (bucket prices summing over 100 by more than the fee, or inverted tails), either the ladder is mispriced or our implied distribution is.
   - This is cheap to run on the recorder and settled data. It's a sanity check before the ladder is used as the pool's reference price.

4. **The tails decide whether the book survives** [E56; Robot James "carrywhoring" ×2].
   - Steady premium income is payment for tail risk. A book that wins 93% of weeks can still lose overall.
   - We already state that the junior tranche is wiped in about 1 season in 20. The missing piece is the full payout and P&L distribution per season, with each large loss tagged:
     - (a) the hedge never covered the risk (basis or model), or
     - (b) it covered it but was too thin or too late (ladder depth, the 37 h listing).
   - The pool's capital should be sized to that table, not to the average.

5. **Keep the hedge simple** [Robot James "kwant fomo"; E28].
   - Estimation error can make a fitted hedge noisier than the edge it chases. This matches our honest result that no learned temperature residual clears +0.10.
   - The station ladders are thin and contested by a few sharp traders (Kalshi "gives up the least edge"), and capacity buys little extra edge.
   - So size the hedge leg small: a plain station-leg ratio, plus held capital and reinsurance for the tails.

6. **Treat forecast-release times as the moments price jumps** [E06, E33].
   - Fair value jumps at each weather-model run and NWS update. With 56–90% of TMAX variance already resolved when the ladders list, most of the hedge's value is set by when it is placed.
   - Label each moment by the latest forecast run first. Use the label for timing and sizing the hedge before using it as a signal.

7. **Fuzz the contracts against stated invariants** [E14].
   - The 41 forge tests check examples. Add Foundry invariant tests for:
     - total payouts ≤ pool + hedge proceeds;
     - junior is wiped before senior;
     - no withdraw outside the 3-day claim window;
     - no claim after lapse or cancel.
   - Required before any testnet deploy is shown to anyone.

8. **Check the Kalshi taker rebate** [E53].
   - Kalshi has told the CFTC it will pay taker rebates by tier, with conditions per series.
   - If the weather series qualify, that lowers the cost of crossing the spread when hedging. It is one line in the cost stack, and the cost stack is our biggest negative.
   - This only needs the Regulatory Notices page to be read.

9. **Make each research redo a logged experiment** [E04; E27, E58].
   - The MOS-vs-settles and CME premium redos were both inconclusive.
   - Next time, give each one a fixed threshold, season-cluster splits fixed before fitting, held-out seasons nobody looks at until the end, and a named failure mode. That way a third redo can't refit the same data.
   - The PREREG files already do most of this; the missing pieces are the held-out seasons and a single experiment log.

10. **Order-state discipline for the hedge leg** [E57]: count inventory only from fills, treat timeouts as "unknown", and reconcile before each new hedge. Only matters once a live hedge exists, which needs your OK.

## Record only (no action unless you ask)
- **Pool as a market maker** quoting cover around the ladder-implied distribution [E23]. It is the right design shape, but it depends on items 2–3 first.
- **New venues** [E02, E15]: HIP-4 event markets and other short-duration event markets. Add them to the venue census only if a weather hedge leg could live there. None lists weather today, as far as the notes show.
- **Deck line** [E03]: the paper, the evaluation set and the basis-risk tables are the owned standard; the pricing engine can be swapped.

## Nothing in the folder changes these verdicts
- The station leg works near the station.
- Ladder replication costs 3.4× burn; the tails cost 4–7×.
- No temperature residual clears +0.10. The rain residual scores +0.229.
- The CME premium test is inconclusive.
- Phase 17 waits on you.
