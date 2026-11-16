# Stateful fuzz pass on the Ceraunic contracts (tw-alpha, 2026-10-29)

Worker: Opus 5.5 medium. No change to `contracts/src`. No git actions.

## What was added

- `contracts/test/handlers/ProtocolHandler.sol`: one handler that drives the whole protocol. 28 actions: buy cover, strips (open, buy a day, close), house and public auction orders, clear, order claim, position claim, bind (house with residual order, or anyone after bindBy), finalize, void, settle at the current time, a full bind-finalize-settle lifecycle, house fund / return / write-off, junior and senior deposits (4 junior holders, 5 senior holders), withdraw request / claim / cancel / lapse at random times, WI stake / unstake request / unstake claim at random times, day close (haircut), donations, time skips.
- `contracts/test/ProtocolInvariants.t.sol`: six invariant functions, P1 to P6 below.
- `contracts/foundry.toml`: new `[profile.invariant.invariant]` (1000 runs, depth 300, metrics on). The default profile is unchanged.

Every pool money flow (deposits, withdrawals, kept premium, house returns, payouts) is measured from USDC balance deltas. They are not read from the pool's own ledgers. So the ledger checks are real checks, not mirrors.

## Coverage table

| # | Property | Already covered before this pass | New check (ProtocolInvariants) |
|---|---|---|---|
| 1 | Payouts never exceed pool assets + hedge proceeds + premiums; no value created | Partly. `PoolInvariants.invariant_cashIdentity` (pool cash == capital − deployed + donations; USDC in known wallets == minted). `invariant_exposureCapAlwaysHolds` (cash ≥ reserved). `overPaidPolicy` (payout ≤ boundUnits·UNIT). No check tied capital to the cash that actually flowed in and out. | `invariant_P1_poolLedgerMatchesMeasuredFlows`: capital == seed + LP in + kept premium in + house returns − house deployments closed − policy payouts − LP out, all measured. Payouts ≤ all inflows. Pool cash identity. USDC conservation over every wallet. Each bound payout leaves the pool 1:1 to the buyer. Payout == boundUnits × L(final value), with L written from SPEC §2. |
| 2 | Junior takes losses fully before senior loses anything | Yes, per loss step. `PoolInvariants.invariant_juniorFirst` (junior drop == min(loss, junior); senior hit only with junior 0) plus `WaterfallParity`. Senior losses were rare (house funding capped at 5,000). | `invariant_P2_juniorAbsorbsFirst`: same per-step check, plus senior NAV per share never falls in any step where junior covered every loss, and junior NAV per share never falls in a step with no loss. 1 in 4 house fundings go up to 40,000, so write-offs and bad returns do reach senior (178 senior-loss steps in the deep run). |
| 3 | No withdraw outside the 3-day claim window; a lapsed or cancelled request can't be claimed | Unit tests only: `Hardening.test_withdrawClaim_*`, `test_withdrawLapse_*`, `test_withdrawCancel_*`. `PoolHandler` claims only at exactly claimableAt and checks that a cancel or lapse moves no cash. | `invariant_P3_withdrawWindowCancelLapse`: claims tried at random times from 1 day early to 4 days late. Any success outside [request + 12 d, request + 15 d) fails. Claim or lapse of a closed request, lapse inside the window, cancel after maturity, cancel of a closed request: all fail. Refused cancel or lapse when it should work also fails. Cancel or lapse must not change pool cash, tranche assets or share supply. Chain `claimed` flag must match the ghost state for every request. |
| 4 | No payout after lapse or cancel; each policy pays at most once and only after oracle settlement | Partly. `PoolInvariants` `doubleSettled` and `overPaidPolicy` (the handler only settles after it finalizes). `OracleSettlement.test_settlementReadsOnlyTheFinalValue` is a unit test. Policies themselves have no lapse or cancel in v0. The nearest things are strip close and day void. | `invariant_P4_settleOnceAfterOracle`: settle is tried at any time, including before the day is final. A bound policy that settles while its day is neither final nor void fails. An unbound policy closed on a non-void day fails. A second settle (same block) or a bind after settle that succeeds fails. A strip day bought after `closeStrip` fails. An auction position paid before final or void fails. |
| 5 | Unstake cooldown (12 days) enforced; haircut accounting conserves value | Partly. `StakingHaircut.testFuzz_haircutCappedProRataAndConserving` (stateless: one stake set, one haircut). `HaircutParity`. `Hardening.test_windows_*` (cooldown ≥ houseReturnWindow + 2 d). Nothing claimed an unstake. | `invariant_P5_unstakeCooldownAndWiConservation`: unstake claims tried from 3 days early to 2 days late. A success before request + 12 d fails. Claim paid ≤ the shares' value. Haircut ≤ cap. No haircut on a gain day. Staked drop == WI burned. Haircut moves no shares. Staking WI balance == totalStaked. WI supply + burned == initial supply. All WI sits with known holders. Staker + cooldown shares == totalShares. Sum of redeemable values ≤ totalStaked. |
| 6 | Sum of user shares equals pool totals; no rounding path pays more than deposited + earned | Partly. `MoneyEdges.test_withdrawalPaysClaimTimeNavAndRespectsCap` and `test_donationDoesNotMoveSharePrice` (unit tests). No share-sum check. | `invariant_P6_sharesSumToTotalsAndRoundDown`: junior shares held + escrowed == totalJuniorShares. Senior shares held + escrowed == supply. The pool holds exactly the senior shares in open requests. Sum of every holder's redeemable value ≤ tranche assets (junior and senior). Each claim pays ≤ shares × (assets + 1) / (supply + 1e6). Fresh deposit shares are worth ≤ the deposit. Together with P2 (NAV per share never drops without a loss), no rounding path lets an LP take out more than they put in plus their share of gains. |

## Run settings

- Laptop, forge 1.8.3, solc 0.8.37, cancun. `-j 2 --invariant-workers 1` (memory-light).
- Default `forge test`: ProtocolInvariants runs 64 × depth 150 (inline config), 9,600 calls. The other suites are unchanged.
- Deep: `cd contracts && FOUNDRY_PROFILE=invariant forge test --mc Invariants -j 2 --invariant-workers 1`. ProtocolInvariants and AuctionInvariants run 1000 × 300. PoolInvariants runs 1000 × 200, because its inline `default.invariant.depth = 200` also applies under the invariant profile in forge 1.8.3.
- Reach counters (summed over runs through env vars in `afterInvariant`, printed with `-vv`) show the campaign really hits each path.

## Results

| Run | Result | Time |
|---|---|---|
| `forge test` (default), all suites | 42 passed, 0 failed (the 41 old tests + ProtocolInvariants) | 18.6 s wall (was 15.3 s) |
| Deep, PoolInvariants 1000 × 200 | pass, 200,000 calls, 0 reverts | 40.6 s |
| Deep, AuctionInvariants 1000 × 300 | pass, 300,000 calls, 0 reverts | 117.8 s |
| Deep, ProtocolInvariants 1000 × 300 (default seed) | all six pass, 300,000 calls, 0 reverts | 232 s |
| Deep, ProtocolInvariants 1000 × 300, `--fuzz-seed 0x7a1fa` | all six pass, 300,000 calls, 0 reverts (3,118 settles, 732 withdraw claims, 2,012 unstake claims, 187 senior-loss steps) | 230 s |

Reach in the deep default-seed run (1000 runs): 3,119 settles, 1,012 strip-day buys, 679 withdraw claims, 1,188 cancels, 1,941 lapses, 1,932 unstake claims, 336 haircuts, 178 steps where a loss went past junior, 931 runs with house returns. ("runs" prints 1001 because `afterInvariant` counts once more than the campaign's runs.)

Pass or fail per property: P1 pass, P2 pass, P3 pass, P4 pass, P5 pass, P6 pass. No counterexample found.

## Do the new checks bite? (mutation check)

Done on a scratch copy of `contracts/` outside the repo. The repo's `src` was not touched. One mutation at a time, default profile:

| Mutation (scratch copy only) | Caught by |
|---|---|
| `_loss`: junior takes only half the loss while it has capital | P2 (junior drop != min(loss, junior)) |
| `claimWithdraw`: claim window check removed | P3 (claim outside window) |
| `claimWithdraw` senior: rounds up instead of down | P6 (claim above NAV) and P2 (senior NAV/share fell) |
| `claimUnstake`: claimable 1 day early | P5 (unstake before 12 d) |
| `settlePolicy`: status stays Bound after settle | P4 (settled twice) and P1 (capital != measured flows) |
| `creditPremium`: junior gets 1 extra micro-USDC | P1 (capital != measured flows) |

All six were caught within the 64-run default campaign.

## Notes and limits

- Policies have no lapse or cancel in the v0 contracts. Property 4's "after lapse or cancel" is tested where the contracts do have it: strip close (no new day after close), void day (refund only, through the void path), and withdraw cancel / lapse (P3).
- "Hedge proceeds" here are house returns (`returnFromHouse`), the pool's only on-chain hedge flow. Kalshi legs are off-chain.
- P1 checks inflows against payouts in total. It does not split each payout to the tranche that funded it. That split is P2's job.
- To keep days selling cover, the big time jumps (claim, unstake, lapse) happen on only part of the calls. 60 market days are created in setUp.
- Default-profile wall time grew by about 3 s. The deep run is opt-in.
