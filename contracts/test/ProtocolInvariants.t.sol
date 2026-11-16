// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {StdInvariant} from "forge-std/StdInvariant.sol";
import {console2} from "forge-std/console2.sol";
import {ProtocolFixture} from "./ProtocolFixture.sol";
import {ProtocolHandler} from "./handlers/ProtocolHandler.sol";
import {IPoolVault} from "../src/interfaces/IPoolVault.sol";
import {IWIStaking} from "../src/interfaces/IWIStaking.sol";

/// @notice Whole-protocol stateful fuzz (tw-alpha 2026-10-29). Fills the gaps PoolInvariants and
///         AuctionInvariants leave: P1 pool ledger vs measured cash flows (no value created, payouts
///         bounded by capital + premiums + hedge returns), P2 senior NAV never falls unless junior is
///         gone, P3 withdraw claim window / cancel / lapse at random times, P4 settlement only after the
///         oracle is final, at most once, strips closed for good, P5 unstake cooldown + WI conservation,
///         P6 share sums equal pool totals and no rounding path pays out more than the shares are worth.
///         Results: .planning/research/tw-alpha-2026-10-29/fuzz/RESULTS.md
/// Kept light in the default profile; `FOUNDRY_PROFILE=invariant forge test --mc ProtocolInvariants` runs deep.
/// forge-config: default.invariant.runs = 64
/// forge-config: default.invariant.depth = 150
/// forge-config: invariant.invariant.runs = 1000
/// forge-config: invariant.invariant.depth = 300
contract ProtocolInvariants is StdInvariant, ProtocolFixture {
    uint256 constant OFFSET = 1e6;
    ProtocolHandler handler;
    uint256 seeded;

    function setUp() public {
        _deploy();
        _seedPool(10_000 * UNIT, 40_000 * UNIT);
        seeded = 50_000 * UNIT;
        address[] memory jx = new address[](2);
        jx[0] = address(0xE100);
        jx[1] = address(0xE101);
        vm.startPrank(admin);
        pool.setJuniorDepositor(jx[0], true);
        pool.setJuniorDepositor(jx[1], true);
        for (uint32 d = D; d < D + 60; ++d) {
            pm.createMarket(IDX_LGA, d, 880, 940, false);
            pm.createMarket(IDX_LGA, d, 650, 700, false);
            pm.createMarket(IDX_BASIS, d, -50, 50, true);
        }
        vm.stopPrank();
        handler = new ProtocolHandler(
            ProtocolHandler.Addrs(usdc, wi, pool, staking, pm, auction, oracle, admin, treasury),
            HOUSE_PK,
            REPORTER_PK,
            IDX_LGA,
            IDX_BASIS,
            D,
            jx
        );
        targetContract(address(handler));
    }

    // ---------------------------------------------------------------- P1 solvency, no value created

    function invariant_P1_poolLedgerMatchesMeasuredFlows() public view {
        uint256 inflow = handler.seedCapital() + handler.lpIn() + handler.premIn() + handler.houseIn();
        uint256 outflow = handler.houseClosed() + handler.polPaid() + handler.lpOut();
        assertLe(handler.polPaid(), inflow, "policyholders paid more than capital + premiums + hedge returns");
        assertLe(outflow, inflow, "pool paid out more than ever came in");
        assertEq(pool.capital(), inflow - outflow, "capital != measured in - out");
        assertEq(usdc.balanceOf(address(pool)), pool.capital() - pool.deployed() + handler.donated(), "pool cash identity");
        assertEq(handler.knownUsdc(), seeded + handler.minted(), "USDC created or lost");
        assertEq(handler.payoutNotFromPool(), 0, "payout did not come from the pool 1:1");
        assertEq(handler.wrongPayout(), 0, "payout != boundUnits * L(final value)");
    }

    // ---------------------------------------------------------------- P2 loss waterfall

    function invariant_P2_juniorAbsorbsFirst() public view {
        assertEq(handler.juniorHitMismatch(), 0, "junior drop != min(loss, junior)");
        assertEq(handler.seniorHitWhileJuniorLeft(), 0, "senior hit while junior > 0");
        assertEq(handler.seniorPriceDropNoSeniorLoss(), 0, "senior NAV/share fell while junior covered the loss");
        assertEq(handler.juniorPriceDropNoLoss(), 0, "junior NAV/share fell with no loss");
    }

    // ---------------------------------------------------------------- P3 withdraw window, cancel, lapse

    function invariant_P3_withdrawWindowCancelLapse() public view {
        assertEq(handler.claimOutsideWindow(), 0, "claim outside [claimableAt, claimableAt + 3 d)");
        assertEq(handler.claimOfClosed(), 0, "claimed or lapsed a closed request");
        assertEq(handler.earlyLapse(), 0, "lapsed inside the window");
        assertEq(handler.lateCancel(), 0, "cancelled after maturity");
        assertEq(handler.cancelOfClosed(), 0, "cancelled a closed request");
        assertEq(handler.cancelRefused(), 0, "owner could not cancel an open unmatured request");
        assertEq(handler.lapseRefused(), 0, "could not lapse an open request past its window");
        assertEq(handler.closeMovedValue(), 0, "cancel or lapse moved cash, assets or share supply");
        assertEq(handler.claimableAtWrong(), 0, "claimableAt != request time + 12 d");
        // ghost state agrees with chain state for every request
        uint256 n = handler.withdrawCount();
        for (uint256 i; i < n; ++i) {
            uint256 id = handler.withdrawIds(i);
            bool closed = handler.reqState(id) != ProtocolHandler.ReqState.Open;
            assertEq(pool.getWithdrawRequest(id).claimed, closed, "request closed flag != ghost");
        }
    }

    // ---------------------------------------------------------------- P4 policies: once, after final

    function invariant_P4_settleOnceAfterOracle() public view {
        assertEq(handler.settledBeforeFinal(), 0, "bound policy settled before the day was final or void");
        assertEq(handler.boughtSettledNoVoid(), 0, "unbound policy closed on a non-void day");
        assertEq(handler.doublePay(), 0, "policy settled or bound twice");
        assertEq(handler.stripBuyAfterClose(), 0, "strip bought a day after close");
        assertEq(handler.positionClaimBeforeFinal(), 0, "position paid before the day was final or void");
    }

    // ---------------------------------------------------------------- P5 staking

    function invariant_P5_unstakeCooldownAndWiConservation() public view {
        assertEq(handler.unstakeEarly(), 0, "unstake claimed before 12 d");
        assertEq(handler.unstakeAboveValue(), 0, "unstake paid more than the shares' value");
        assertEq(handler.haircutAboveCap(), 0, "haircut above cap");
        assertEq(handler.haircutOnGainDay(), 0, "haircut on a day with no junior loss");
        assertEq(handler.haircutBurnMismatch(), 0, "staked drop != WI burned");
        assertEq(handler.haircutMovedShares(), 0, "haircut changed share counts");
        // WI: the staking contract holds exactly totalStaked; supply + burned == initial supply
        assertEq(wi.balanceOf(address(staking)), staking.totalStaked(), "staking WI balance != totalStaked");
        assertEq(wi.totalSupply() + staking.totalBurned(), handler.wiSupply0(), "WI created or lost");
        uint256 held = wi.balanceOf(address(staking)) + wi.balanceOf(admin);
        uint256 shares;
        for (uint256 i; i < handler.stakerCount(); ++i) {
            address s = handler.stakers(i);
            held += wi.balanceOf(s);
            shares += staking.sharesOf(s);
        }
        assertEq(held, wi.totalSupply(), "WI outside known holders");
        for (uint256 i; i < handler.unstakeCount(); ++i) {
            IWIStaking.UnstakeRequest memory r = staking.getUnstakeRequest(handler.unstakeIds(i));
            if (!r.claimed) shares += r.shares;
        }
        assertEq(shares, staking.totalShares(), "sum of staker + cooldown shares != totalShares");
        // every share, redeemed now, is worth at most totalStaked in sum
        assertLe(_redeem(shares, staking.totalStaked(), staking.totalShares()), staking.totalStaked());
    }

    // ---------------------------------------------------------------- P6 share conservation, rounding

    function invariant_P6_sharesSumToTotalsAndRoundDown() public view {
        uint256 jShares;
        uint256 sShares;
        uint256 jValue;
        uint256 sValue;
        (uint256 jA, uint256 jS) = (pool.juniorAssets(), pool.totalJuniorShares());
        (uint256 sA, uint256 sS) = (pool.seniorAssets(), pool.senior().totalSupply());
        for (uint256 i; i < handler.juniorLpCount(); ++i) {
            uint256 sh = pool.juniorSharesOf(handler.juniorLps(i));
            jShares += sh;
            jValue += _redeem(sh, jA, jS);
        }
        for (uint256 i; i < handler.seniorLpCount(); ++i) {
            uint256 sh = pool.senior().balanceOf(handler.seniorLps(i));
            sShares += sh;
            sValue += _redeem(sh, sA, sS);
        }
        uint256 sEscrow;
        for (uint256 i; i < handler.withdrawCount(); ++i) {
            IPoolVault.WithdrawRequest memory r = pool.getWithdrawRequest(handler.withdrawIds(i));
            if (r.claimed) continue;
            if (r.tranche == IPoolVault.Tranche.Junior) {
                jShares += r.shares;
                jValue += _redeem(r.shares, jA, jS);
            } else {
                sEscrow += r.shares;
                sValue += _redeem(r.shares, sA, sS);
            }
        }
        assertEq(jShares, jS, "sum of junior shares (held + escrowed) != totalJuniorShares");
        assertEq(sShares + sEscrow, sS, "sum of senior shares (held + escrowed) != supply");
        assertEq(pool.senior().balanceOf(address(pool)), sEscrow, "pool holds senior shares not in open requests");
        assertLe(jValue, jA, "junior holders could redeem more than juniorAssets");
        assertLe(sValue, sA, "senior holders could redeem more than seniorAssets");
        assertEq(handler.claimAboveNav(), 0, "a claim paid more than the shares' NAV");
        assertEq(handler.depositMintedAboveValue(), 0, "a deposit minted shares worth more than it");
    }

    function _redeem(uint256 sh, uint256 assets, uint256 supply) internal pure returns (uint256) {
        return sh * (assets + 1) / (supply + OFFSET);
    }

    /// @dev Reach counters for the RESULTS write-up: summed over runs in env vars (state resets per run,
    ///      the process env does not), printed with -vv. Shows the campaign really hits each path.
    function afterInvariant() public {
        _acc("settles", handler.settles());
        _acc("stripBuys", handler.stripBuys());
        _acc("withdrawClaims", handler.claimsInWindow());
        _acc("cancels", handler.cancels());
        _acc("lapses", handler.lapses());
        _acc("unstakeClaims", handler.unstakeClaims());
        _acc("haircuts", handler.haircuts());
        _acc("seniorLossSteps", handler.seniorLossSteps());
        _acc("houseReturnsWithProceeds", handler.houseIn() != 0 ? 1 : 0);
        _acc("runs", 1);
    }

    function _acc(string memory k, uint256 v) internal {
        string memory key = string.concat("WI_FUZZ_", k);
        uint256 t = vm.envOr(key, uint256(0)) + v;
        vm.setEnv(key, vm.toString(t));
        console2.log(k, t);
    }
}
