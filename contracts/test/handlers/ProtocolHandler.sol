// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {MockUSDC} from "../../src/MockUSDC.sol";
import {WIToken} from "../../src/WIToken.sol";
import {PoolVault} from "../../src/PoolVault.sol";
import {SeniorShare} from "../../src/SeniorShare.sol";
import {WIStaking} from "../../src/WIStaking.sol";
import {PolicyManager} from "../../src/PolicyManager.sol";
import {BatchAuction} from "../../src/BatchAuction.sol";
import {OracleAdapter} from "../../src/OracleAdapter.sol";
import {IPoolVault} from "../../src/interfaces/IPoolVault.sol";
import {IWIStaking} from "../../src/interfaces/IWIStaking.sol";
import {IPolicyManager} from "../../src/interfaces/IPolicyManager.sol";
import {IBatchAuction} from "../../src/interfaces/IBatchAuction.sol";
import {IOracleAdapter} from "../../src/interfaces/IOracleAdapter.sol";

/// @notice Whole-protocol lifecycle handler (tw-alpha fuzz pass, 2026-10-29). Adds what PoolHandler
///         does not drive: WI staking (stake / unstake / claim at random times, haircuts through
///         closeDay), withdraw claims / cancels / lapses at random times (inside, before and after
///         the 3-day window), settle attempts before the oracle is final, repeat settles and binds,
///         strips (open / buy day / close), auction order and position claims, and several junior
///         holders. Every money flow into or out of the pool is measured by USDC balance deltas, not by
///         reading the pool's own ledgers, so the ledger identity in ProtocolInvariants is a real check.
contract ProtocolHandler is Test {
    uint256 constant UNIT = 1_000_000;
    uint256 constant OFFSET = 1e6;
    uint256 constant WITHDRAW_DELAY = 12 days; // fixture value, written down independently of the pool
    uint256 constant CLAIM_WINDOW = 3 days; // SPEC 8.2
    uint256 constant COOLDOWN = 12 days; // SPEC 8.7 / 08-COOLDOWN
    uint32 constant DAYS = 60;

    MockUSDC public usdc;
    WIToken public wi;
    PoolVault public pool;
    SeniorShare public senior;
    WIStaking public staking;
    PolicyManager public pm;
    BatchAuction public auction;
    OracleAdapter public oracle;
    uint256 housePk;
    uint256 reporterPk;
    address public house;
    address public admin;
    address public treasury;
    bytes32 public idxLoc;
    bytes32 public idxBasis;
    uint32 public day0;

    address[] public buyers;
    address[] public seniorLps; // admin + 4
    address[] public juniorLps; // admin + house + 2
    address[] public stakers;

    uint256[] public policyIds;
    uint256[] public houseOrders;
    uint256[] public allOrders;
    uint256[] public withdrawIds;
    uint256[] public unstakeIds;
    uint256[] public stripIds;
    uint32[] public fundedDays;
    uint256 nonce;

    // ---------------------------------------------------------------- P1 ledger, all from USDC deltas
    uint256 public seedCapital;
    uint256 public lpIn; // LP deposits received by the pool
    uint256 public lpOut; // LP withdrawals paid by the pool
    uint256 public premIn; // kept premium moved into the pool by bind
    uint256 public houseIn; // USDC the house returned (hedge proceeds)
    uint256 public houseClosed; // deployments closed by return or write-off
    uint256 public polPaid; // pool -> policyholder (bound settles and bound voids)
    uint256 public donated;
    uint256 public minted;
    uint256 public payoutNotFromPool; // buyer delta != pool delta on a bound settle
    uint256 public wrongPayout; // settled payout != boundUnits * L(x) from the final value

    // ---------------------------------------------------------------- P2 waterfall
    uint256 public juniorHitMismatch;
    uint256 public seniorHitWhileJuniorLeft;
    uint256 public seniorPriceDropNoSeniorLoss; // senior NAV/share fell in a step where junior covered every loss
    uint256 public juniorPriceDropNoLoss; // junior NAV/share fell in a step with no loss at all
    uint256 public seniorLossSteps; // reach counter: steps where a loss exceeded junior
    bool lossInStep;
    bool lossBeyondJunior;

    // ---------------------------------------------------------------- P3 withdrawals
    enum ReqState {
        Open,
        Claimed,
        Cancelled,
        Lapsed
    }

    mapping(uint256 => uint256) public reqCreatedAt;
    mapping(uint256 => ReqState) public reqState;
    uint256 public claimOutsideWindow;
    uint256 public claimOfClosed; // claimed after claim, cancel or lapse
    uint256 public earlyLapse;
    uint256 public lateCancel;
    uint256 public cancelOfClosed;
    uint256 public cancelRefused; // owner's cancel of an open, unmatured request reverted
    uint256 public lapseRefused; // lapse of an open request past its window reverted
    uint256 public closeMovedValue; // cancel/lapse changed cash, tranche assets or share supply
    uint256 public claimAboveNav; // a claim paid more than shares * (assets + 1) / (supply + OFFSET)
    uint256 public claimableAtWrong;
    uint256 public claimsInWindow;
    uint256 public lapses;
    uint256 public cancels;

    // ---------------------------------------------------------------- P4 policies
    mapping(uint256 => uint256) public timesPaid;
    uint256 public settledBeforeFinal; // bound policy settled while the day was neither final nor void
    uint256 public boughtSettledNoVoid; // unbound policy closed while the day was not void
    uint256 public doublePay; // a second settle or a bind after settle succeeded
    uint256 public stripBuyAfterClose;
    uint256 public positionClaimBeforeFinal;
    uint256 public settles;
    uint256 public stripBuys;

    // ---------------------------------------------------------------- P5 staking
    mapping(uint256 => uint256) public unstakeCreatedAt;
    uint256 public wiSupply0;
    uint256 public unstakeEarly;
    uint256 public unstakeAboveValue;
    uint256 public haircutAboveCap;
    uint256 public haircutOnGainDay;
    uint256 public haircutBurnMismatch; // staked drop != WI supply drop
    uint256 public haircutMovedShares;
    uint256 public unstakeClaims;
    uint256 public haircuts;

    // ---------------------------------------------------------------- P6 rounding
    uint256 public depositMintedAboveValue; // new shares redeemable for more than the deposit

    struct Addrs {
        MockUSDC usdc;
        WIToken wi;
        PoolVault pool;
        WIStaking staking;
        PolicyManager pm;
        BatchAuction auction;
        OracleAdapter oracle;
        address admin;
        address treasury;
    }

    constructor(Addrs memory a, uint256 housePk_, uint256 reporterPk_, bytes32 idxLoc_, bytes32 idxBasis_, uint32 day0_, address[] memory juniorExtra)
    {
        (usdc, wi, pool, staking, pm, auction, oracle) = (a.usdc, a.wi, a.pool, a.staking, a.pm, a.auction, a.oracle);
        senior = pool.senior();
        (admin, treasury) = (a.admin, a.treasury);
        (housePk, reporterPk) = (housePk_, reporterPk_);
        house = vm.addr(housePk_);
        (idxLoc, idxBasis, day0) = (idxLoc_, idxBasis_, day0_);
        seedCapital = pool.capital();
        wiSupply0 = wi.totalSupply();
        seniorLps.push(admin);
        juniorLps.push(admin);
        juniorLps.push(house);
        for (uint256 i; i < juniorExtra.length; ++i) {
            juniorLps.push(juniorExtra[i]);
            _approveAll(juniorExtra[i]);
        }
        for (uint256 i; i < 4; ++i) {
            buyers.push(address(uint160(0xB100 + i)));
            seniorLps.push(address(uint160(0xC100 + i)));
            stakers.push(address(uint160(0xD100 + i)));
            _approveAll(buyers[i]);
            _approveAll(seniorLps[i + 1]);
            _mint(buyers[i], 1e12);
            vm.prank(admin);
            wi.transfer(stakers[i], 10_000_000 ether);
            vm.prank(stakers[i]);
            wi.approve(address(staking), type(uint256).max);
        }
        _approveAll(house);
        _approveAll(admin);
        _mint(house, 1e13);
    }

    function _approveAll(address who) internal {
        vm.startPrank(who);
        usdc.approve(address(pool), type(uint256).max);
        usdc.approve(address(pm), type(uint256).max);
        usdc.approve(address(auction), type(uint256).max);
        vm.stopPrank();
    }

    function _mint(address who, uint256 amt) internal {
        usdc.mint(who, amt);
        minted += amt;
    }

    // ---------------------------------------------------------------- step wrapper (P2 price checks)

    uint256 sA0;
    uint256 sS0;
    uint256 jA0;
    uint256 jS0;

    modifier step() {
        _pre();
        _;
        _post();
    }

    function _pre() internal {
        (sA0, sS0, jA0, jS0) = (pool.seniorAssets(), senior.totalSupply(), pool.juniorAssets(), pool.totalJuniorShares());
        lossInStep = false;
        lossBeyondJunior = false;
    }

    /// @dev price p = (assets + 1) / (shares + OFFSET); p1 < p0  <=>  (a1+1)(s0+O) < (a0+1)(s1+O)
    function _post() internal {
        if (lossBeyondJunior) seniorLossSteps++;
        if ((pool.seniorAssets() + 1) * (sS0 + OFFSET) < (sA0 + 1) * (senior.totalSupply() + OFFSET)) {
            if (!lossBeyondJunior) seniorPriceDropNoSeniorLoss++;
        }
        if ((pool.juniorAssets() + 1) * (jS0 + OFFSET) < (jA0 + 1) * (pool.totalJuniorShares() + OFFSET)) {
            if (!lossInStep) juniorPriceDropNoLoss++;
        }
    }

    function _noteLoss(uint256 j0, uint256 l) internal {
        if (l == 0) return;
        lossInStep = true;
        if (l > j0) lossBeyondJunior = true;
    }

    function _checkWaterfall(uint256 j0, uint256 s0, uint256 l) internal {
        uint256 j1 = pool.juniorAssets();
        uint256 s1 = pool.seniorAssets();
        uint256 jHit = l < j0 ? l : j0;
        if (j0 < j1 || s0 < s1 || j0 - j1 != jHit || s0 - s1 != l - jHit) juniorHitMismatch++;
        if (s1 < s0 && j1 != 0) seniorHitWhileJuniorLeft++;
    }

    // ---------------------------------------------------------------- day helpers

    function _locMarket(uint32 d, bool put) internal view returns (bytes32) {
        return put ? pm.marketIdOf(idxLoc, d, 650, 700) : pm.marketIdOf(idxLoc, d, 880, 940);
    }

    function _basisMarket(uint32 d) internal view returns (bytes32) {
        return pm.marketIdOf(idxBasis, d, -50, 50);
    }

    function _openDay(uint256 seed) internal view returns (uint32 d, bool ok) {
        for (d = day0; d < day0 + DAYS; ++d) {
            if (block.timestamp < pm.getMarket(_locMarket(d, false)).saleCutoff) {
                d += uint32(seed % 2);
                return (d, d < day0 + DAYS);
            }
        }
    }

    function _policyDay(uint256 seed) internal view returns (uint32, bool) {
        if (policyIds.length == 0) return (0, false);
        return (pm.getMarket(pm.getPolicy(policyIds[seed % policyIds.length]).market).day, true);
    }

    function _signQuote(IPolicyManager.Quote memory q) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(housePk, pm.quoteDigest(q));
        return abi.encodePacked(r, s, v);
    }

    // ================================================================ policies (P1, P4)

    function buy(uint256 buyerSeed, uint256 daySeed, bool put, uint256 units, uint256 premiumBps, uint256 feeBps)
        external
        step
    {
        (uint32 d, bool ok) = _openDay(daySeed);
        if (!ok) return;
        bytes32 m = _locMarket(d, put);
        units = bound(units, 1, 20_000);
        uint128 premium = uint128(Math.mulDiv(units * UNIT, bound(premiumBps, 1, 10_000), 10_000));
        uint128 fee = uint128(Math.mulDiv(premium, bound(feeBps, 0, 10_000), 10_000));
        address buyer = buyers[buyerSeed % buyers.length];
        IPolicyManager.Quote memory q = IPolicyManager.Quote(
            m, buyer, !put, uint128(units), premium, fee, uint64(block.timestamp + 1 hours), ++nonce
        );
        bytes memory sig = _signQuote(q);
        vm.prank(buyer);
        try pm.buyPolicy(q, sig) returns (uint256 id) {
            policyIds.push(id);
        } catch {}
    }

    function openStrip(uint256 buyerSeed, uint256 units, uint256 span) external step {
        (uint32 d, bool ok) = _openDay(0);
        if (!ok) return;
        address owner = buyers[buyerSeed % buyers.length];
        uint32 end = d + uint32(bound(span, 0, 5));
        vm.prank(owner);
        stripIds.push(pm.openStrip(idxLoc, 880, 940, true, uint128(bound(units, 1, 2_000)), uint128(2_000 * UNIT), d, end));
    }

    function closeStrip(uint256 seed) external step {
        if (stripIds.length == 0) return;
        uint256 id = stripIds[seed % stripIds.length];
        vm.prank(pm.getStrip(id).owner);
        pm.closeStrip(id);
    }

    function buyStripDay(uint256 seed, uint256 daySeed, uint256 premiumBps) external step {
        if (stripIds.length == 0) return;
        uint256 id = stripIds[seed % stripIds.length];
        IPolicyManager.Strip memory s = pm.getStrip(id);
        (uint32 d, bool ok) = _openDay(daySeed);
        if (!ok) return;
        uint128 premium = uint128(Math.mulDiv(uint256(s.units) * UNIT, bound(premiumBps, 1, 2_000), 10_000));
        if (premium > s.maxDailyPremium) premium = s.maxDailyPremium;
        IPolicyManager.Quote memory q = IPolicyManager.Quote(
            _locMarket(d, false), s.owner, true, s.units, premium, premium / 10, uint64(block.timestamp + 1 hours), ++nonce
        );
        bytes memory sig = _signQuote(q);
        vm.prank(house);
        try pm.buyStripDay(id, q, sig) returns (uint256 pid) {
            policyIds.push(pid);
            stripBuys++;
            if (!s.open) stripBuyAfterClose++;
        } catch {}
    }

    function houseOrder(uint256 daySeed, uint256 tick, uint256 h, bool isBid) external step {
        (uint32 d, bool ok) = _openDay(daySeed);
        if (!ok) return;
        bytes32 m = _basisMarket(d);
        IBatchAuction.Book memory b = auction.getBook(m);
        if (block.timestamp >= b.houseCutoff) return;
        vm.prank(house);
        try auction.placeOrder(m, isBid, uint8(bound(tick, 1, 99)), uint128(bound(h, 1, 50))) returns (uint256 id) {
            houseOrders.push(id);
            allOrders.push(id);
        } catch {}
    }

    function publicOrder(uint256 daySeed, uint256 buyerSeed, uint256 tick, uint256 qty, bool isBid) external step {
        (uint32 d, bool ok) = _openDay(daySeed);
        if (!ok) return;
        bytes32 m = _basisMarket(d);
        address who = buyers[buyerSeed % buyers.length];
        tick = bound(tick, 1, 99);
        qty = bound(qty, 1, 50);
        uint256 side = isBid ? tick : 100 - tick;
        if (qty * side < 100) qty = (99 + side) / side; // public minimum escrow: 1 USDC
        vm.prank(who);
        try auction.placeOrder(m, isBid, uint8(tick), uint128(qty)) returns (uint256 id) {
            allOrders.push(id);
        } catch {}
    }

    function clear(uint256 daySeed) external step {
        (uint32 d, bool ok) = _policyDay(daySeed);
        if (!ok) return;
        bytes32 m = _basisMarket(d);
        IBatchAuction.Book memory b = auction.getBook(m);
        if (b.cleared) return;
        if (block.timestamp < b.cutoff) vm.warp(b.cutoff);
        auction.clear(m);
    }

    function claimOrder(uint256 seed) external step {
        if (allOrders.length == 0) return;
        try auction.claim(allOrders[seed % allOrders.length]) {} catch {}
    }

    function claimPosition(uint256 seed, uint256 whoSeed) external step {
        if (allOrders.length == 0) return;
        IBatchAuction.Order memory o = auction.getOrder(allOrders[seed % allOrders.length]);
        address who = whoSeed % 2 == 0 ? o.trader : house;
        IPolicyManager.Market memory m = pm.getMarket(o.market);
        IOracleAdapter.Observation memory obs = oracle.observation(m.indexId, m.day);
        vm.prank(who);
        try pm.claimPosition(o.market) {
            if (!obs.finalized && !obs.voided) positionClaimBeforeFinal++;
        } catch {}
    }

    function bind(uint256 policySeed, uint256 orderSeed, bool useOrder, bool late) external step {
        if (policyIds.length == 0) return;
        uint256 id = policyIds[policySeed % policyIds.length];
        IPolicyManager.Policy memory p = pm.getPolicy(id);
        if (p.status != IPolicyManager.PolicyStatus.Bought) {
            // a second bind of a bound, settled or voided policy must revert
            vm.prank(house);
            try pm.bind(id, 0) {
                doublePay++;
            } catch {}
            return;
        }
        IPolicyManager.Market memory m = pm.getMarket(p.market);
        if (oracle.isVoid(m.indexId, m.day)) return;
        uint256 rid;
        address caller = house;
        if (late || block.timestamp >= m.bindBy) {
            if (block.timestamp < m.bindBy) vm.warp(m.bindBy);
            caller = address(0xBEEF);
        } else if (useOrder && houseOrders.length != 0) {
            rid = houseOrders[orderSeed % houseOrders.length];
            IBatchAuction.Order memory o = auction.getOrder(rid);
            if (pm.orderUsed(rid) || pm.getMarket(o.market).day != m.day) return;
            IBatchAuction.Book memory b = auction.getBook(o.market);
            if (!b.cleared) {
                if (b.cutoff >= m.bindBy) return;
                if (block.timestamp < b.cutoff) vm.warp(b.cutoff);
                auction.clear(o.market);
            }
        }
        uint256 pool0 = usdc.balanceOf(address(pool));
        vm.prank(caller);
        try pm.bind(id, rid) {
            premIn += usdc.balanceOf(address(pool)) - pool0;
        } catch {}
    }

    function finalizeDay(uint256 daySeed, int64 xLoc, int64 xBasis) external step {
        (uint32 d, bool ok) = _policyDay(daySeed);
        if (!ok) return;
        _finalize(idxLoc, d, int64(bound(xLoc, 600, 1000)));
        _finalize(idxBasis, d, int64(bound(xBasis, -80, 80)));
    }

    function voidDay(uint256 daySeed) external step {
        if (daySeed % 4 != 0) return;
        (uint32 d, bool ok) = _policyDay(daySeed / 4);
        if (!ok) return;
        IOracleAdapter.Observation memory o = oracle.observation(idxLoc, d);
        if (o.posted || o.voided) return;
        uint256 at = uint256(oracle.finalizeAt(idxLoc, d)) + oracle.indexConfig(idxLoc).voidGrace;
        if (block.timestamp < at) vm.warp(at);
        oracle.voidDay(idxLoc, d);
    }

    /// @dev No warp: tries to settle at whatever time it is, so many tries land before the day is final.
    function settle(uint256 policySeed) external step {
        if (policyIds.length == 0) return;
        _settle(policyIds[policySeed % policyIds.length]);
    }

    /// @dev One policy end to end: bind it after bindBy if still unbound (anyone, full units), finalize
    ///      its day, settle. Raises the share of runs where settlement really pays out.
    function lifecycle(uint256 policySeed, int64 x) external step {
        if (policyIds.length == 0) return;
        uint256 id = policyIds[policySeed % policyIds.length];
        IPolicyManager.Policy memory p = pm.getPolicy(id);
        IPolicyManager.Market memory m = pm.getMarket(p.market);
        if (p.status == IPolicyManager.PolicyStatus.Bought && !oracle.isVoid(m.indexId, m.day)) {
            if (block.timestamp < m.bindBy) vm.warp(m.bindBy);
            uint256 pool0 = usdc.balanceOf(address(pool));
            vm.prank(address(0xBEEF));
            try pm.bind(id, 0) {
                premIn += usdc.balanceOf(address(pool)) - pool0;
            } catch {}
        }
        _finalize(m.indexId, m.day, int64(bound(x, 600, 1000)));
        _settle(id);
    }

    function _settle(uint256 id) internal {
        IPolicyManager.Policy memory p = pm.getPolicy(id);
        IPolicyManager.Market memory m = pm.getMarket(p.market);
        IOracleAdapter.Observation memory obs = oracle.observation(m.indexId, m.day);
        (uint256 j0, uint256 s0) = (pool.juniorAssets(), pool.seniorAssets());
        uint256 pool0 = usdc.balanceOf(address(pool));
        uint256 buyer0 = usdc.balanceOf(p.buyer);
        try pm.settlePolicy(id) returns (uint256 payout) {
            settles++;
            if (++timesPaid[id] > 1) doublePay++;
            if (p.status == IPolicyManager.PolicyStatus.Bought) {
                if (!obs.voided) boughtSettledNoVoid++;
                if (usdc.balanceOf(address(pool)) != pool0) payoutNotFromPool++; // refund comes from PM escrow
            } else {
                if (!obs.finalized && !obs.voided) settledBeforeFinal++;
                uint256 fromPool = pool0 - usdc.balanceOf(address(pool));
                if (fromPool != payout || usdc.balanceOf(p.buyer) - buyer0 != payout) payoutNotFromPool++;
                polPaid += fromPool;
                if (!obs.voided) {
                    uint256 l = _spec_L(obs.value, m.lo, m.hi);
                    if (payout != uint256(p.boundUnits) * (p.isLong ? l : UNIT - l)) wrongPayout++;
                }
                _noteLoss(j0, payout);
                _checkWaterfall(j0, s0, payout);
            }
        } catch {}
        // a second settle in the same block must always revert
        try pm.settlePolicy(id) {
            doublePay++;
        } catch {}
    }

    /// @dev SPEC 2 written out: 0 at or below lo, UNIT at or above hi, linear and floored between.
    function _spec_L(int64 x, int64 lo, int64 hi) internal pure returns (uint256) {
        if (x <= lo) return 0;
        if (x >= hi) return UNIT;
        return uint256(int256(x - lo)) * UNIT / uint256(int256(hi - lo));
    }

    // ================================================================ house hedge book (P1, P2)

    function fundHouse(uint256 daySeed, uint256 amount) external step {
        // 1 in 4: a large deployment, so a write-off or bad return can wipe junior and reach senior
        amount = bound(amount, 1, daySeed % 4 == 0 ? 40_000 * UNIT : 5_000 * UNIT);
        (uint32 d, bool ok) = _openDay(daySeed);
        if (!ok) return;
        vm.prank(house);
        try pool.fundHouse(d, amount) {
            fundedDays.push(d);
        } catch {}
    }

    function returnHouse(uint256 daySeed, uint256 amount) external step {
        if (fundedDays.length == 0) return;
        uint32 d = fundedDays[daySeed % fundedDays.length];
        uint256 dep = pool.deployedByDay(d);
        amount = bound(amount, 0, dep * 2 + 1);
        (uint256 j0, uint256 s0) = (pool.juniorAssets(), pool.seniorAssets());
        uint256 pool0 = usdc.balanceOf(address(pool));
        vm.prank(house);
        try pool.returnFromHouse(d, amount) returns (int256 pnl) {
            houseIn += usdc.balanceOf(address(pool)) - pool0;
            houseClosed += dep;
            if (pnl < 0) {
                _noteLoss(j0, uint256(-pnl));
                _checkWaterfall(j0, s0, uint256(-pnl));
            }
        } catch {}
    }

    function writeOff(uint256 daySeed) external step {
        if (fundedDays.length == 0 || daySeed % 4 != 0) return;
        uint32 d = fundedDays[(daySeed / 4) % fundedDays.length];
        uint256 dep = pool.deployedByDay(d);
        if (dep == 0) return;
        uint256 at = uint256(d) * 1 days + pool.houseReturnWindow();
        if (block.timestamp < at) vm.warp(at);
        (uint256 j0, uint256 s0) = (pool.juniorAssets(), pool.seniorAssets());
        pool.writeOffHouse(d);
        houseClosed += dep;
        _noteLoss(j0, dep);
        _checkWaterfall(j0, s0, dep);
    }

    // ================================================================ LPs (P1, P3, P6)

    function deposit(uint256 lpSeed, bool junior, uint256 amount) external step {
        amount = bound(amount, 1, 20_000 * UNIT);
        address lp = junior ? juniorLps[1 + lpSeed % (juniorLps.length - 1)] : seniorLps[1 + lpSeed % (seniorLps.length - 1)];
        _mint(lp, amount);
        uint256 pool0 = usdc.balanceOf(address(pool));
        uint256 a0 = junior ? pool.juniorAssets() : pool.seniorAssets();
        uint256 s0 = junior ? pool.totalJuniorShares() : senior.totalSupply();
        vm.prank(lp);
        (bool ok, bytes memory ret) =
            address(pool).call(abi.encodeCall(junior ? pool.depositJunior : pool.depositSenior, (amount)));
        if (!ok) return;
        uint256 got = usdc.balanceOf(address(pool)) - pool0;
        lpIn += got;
        // the new shares, redeemed at once, are worth at most the deposit
        uint256 shares = abi.decode(ret, (uint256));
        uint256 a1 = junior ? pool.juniorAssets() : pool.seniorAssets();
        uint256 s1 = junior ? pool.totalJuniorShares() : senior.totalSupply();
        if (s1 - s0 != shares || a1 - a0 != got) depositMintedAboveValue++;
        if (Math.mulDiv(shares, a1 + 1, s1 + OFFSET) > amount) depositMintedAboveValue++;
    }

    function requestWithdraw(uint256 lpSeed, bool junior, uint256 fracBps) external step {
        address lp = junior ? juniorLps[lpSeed % juniorLps.length] : seniorLps[lpSeed % seniorLps.length];
        uint256 bal = junior ? pool.juniorSharesOf(lp) : senior.balanceOf(lp);
        uint256 shares = Math.mulDiv(bal, bound(fracBps, 1, 10_000), 10_000);
        if (shares == 0) return;
        vm.prank(lp);
        uint256 id = pool.requestWithdraw(junior ? IPoolVault.Tranche.Junior : IPoolVault.Tranche.Senior, shares);
        withdrawIds.push(id);
        reqCreatedAt[id] = block.timestamp;
        if (pool.getWithdrawRequest(id).claimableAt != block.timestamp + WITHDRAW_DELAY) claimableAtWrong++;
    }

    /// @dev 3 calls in 4 pick the next open request from a random start; 1 in 4 picks any (probes closed ones).
    function _pickReq(uint256 seed) internal view returns (uint256) {
        uint256 n = withdrawIds.length;
        uint256 start = seed % n;
        if ((seed / n) % 4 == 0) return withdrawIds[start];
        for (uint256 k; k < n; ++k) {
            uint256 id = withdrawIds[(start + k) % n];
            if (reqState[id] == ReqState.Open) return id;
        }
        return withdrawIds[start];
    }

    /// @dev On 2 calls in 3 moves time to claimableAt + offset, offset in [-1 d, +4 d] (never backwards); then claims.
    function claimWithdraw(uint256 seed, uint256 offsetSeed) external step {
        if (withdrawIds.length == 0) return;
        uint256 id = _pickReq(seed);
        IPoolVault.WithdrawRequest memory r = pool.getWithdrawRequest(id);
        uint256 matureAt = reqCreatedAt[id] + WITHDRAW_DELAY;
        // jump on 2 calls in 3 (else try at the current time, which probes early claims)
        uint256 target = matureAt + bound(offsetSeed, 0, 5 days) - 1 days;
        if (offsetSeed % 3 != 0 && block.timestamp < target) vm.warp(target);
        bool junior = r.tranche == IPoolVault.Tranche.Junior;
        uint256 a0 = junior ? pool.juniorAssets() : pool.seniorAssets();
        uint256 s0 = junior ? pool.totalJuniorShares() : senior.totalSupply();
        uint256 owner0 = usdc.balanceOf(r.owner);
        uint256 pool0 = usdc.balanceOf(address(pool));
        try pool.claimWithdraw(id) returns (uint256 assets) {
            if (reqState[id] != ReqState.Open) claimOfClosed++;
            if (block.timestamp < matureAt || block.timestamp >= matureAt + CLAIM_WINDOW) claimOutsideWindow++;
            reqState[id] = ReqState.Claimed;
            claimsInWindow++;
            uint256 paid = usdc.balanceOf(r.owner) - owner0;
            if (paid != assets || pool0 - usdc.balanceOf(address(pool)) != assets) claimAboveNav++;
            if (assets * (s0 + OFFSET) > r.shares * (a0 + 1)) claimAboveNav++;
            lpOut += paid;
        } catch {}
    }

    /// @dev Owner cancel at the current time; also probes cancel of closed or matured requests.
    function cancelWithdraw(uint256 seed) external step {
        if (withdrawIds.length == 0) return;
        uint256 id = _pickReq(seed);
        IPoolVault.WithdrawRequest memory r = pool.getWithdrawRequest(id);
        bool shouldWork = reqState[id] == ReqState.Open && block.timestamp < reqCreatedAt[id] + WITHDRAW_DELAY;
        if (shouldWork && (seed / 7) % 3 != 0) return; // cancel only 1 in 3 open requests, so some mature
        bytes32 v0 = _valueHash();
        vm.prank(r.owner);
        try pool.cancelWithdraw(id) {
            if (reqState[id] != ReqState.Open) cancelOfClosed++;
            else if (!shouldWork) lateCancel++;
            reqState[id] = ReqState.Cancelled;
            cancels++;
            if (_valueHash() != v0) closeMovedValue++;
        } catch {
            if (shouldWork) cancelRefused++;
        }
    }

    /// @dev Anyone lapses; `toEnd` jumps to the end of the window first, else tries at the current time.
    function lapseWithdraw(uint256 seed, bool toEnd) external step {
        if (withdrawIds.length == 0) return;
        uint256 id = _pickReq(seed);
        uint256 endAt = reqCreatedAt[id] + WITHDRAW_DELAY + CLAIM_WINDOW;
        if (toEnd && seed % 3 == 0 && block.timestamp < endAt) vm.warp(endAt);
        bool shouldWork = reqState[id] == ReqState.Open && block.timestamp >= endAt;
        bytes32 v0 = _valueHash();
        vm.prank(address(0xD00D));
        try pool.lapseWithdraw(id) {
            if (reqState[id] != ReqState.Open) claimOfClosed++;
            else if (!shouldWork) earlyLapse++;
            reqState[id] = ReqState.Lapsed;
            lapses++;
            if (_valueHash() != v0) closeMovedValue++;
        } catch {
            if (shouldWork) lapseRefused++;
        }
    }

    function _valueHash() internal view returns (bytes32) {
        return keccak256(
            abi.encode(
                usdc.balanceOf(address(pool)),
                pool.juniorAssets(),
                pool.seniorAssets(),
                pool.totalJuniorShares(),
                senior.totalSupply()
            )
        );
    }

    // ================================================================ day close + WI staking (P5)

    function closeDay(uint256 daySeed) external step {
        (uint32 d, bool ok) = _policyDay(daySeed);
        if (!ok) d = day0 + uint32(daySeed % DAYS);
        int256 pnl = pool.dayPnl(d);
        uint256 st0 = staking.totalStaked();
        uint256 sh0 = staking.totalShares();
        uint256 sup0 = wi.totalSupply();
        uint256 cap = staking.haircutCapBps();
        try pool.closeDay(d) {
            uint256 burned = st0 - staking.totalStaked();
            if (burned != 0) haircuts++;
            if (sup0 - wi.totalSupply() != burned) haircutBurnMismatch++;
            if (staking.totalShares() != sh0) haircutMovedShares++;
            if (burned * 10_000 > st0 * cap) haircutAboveCap++;
            if (pnl >= 0 && burned != 0) haircutOnGainDay++;
        } catch {}
    }

    function stake(uint256 seed, uint256 amount) external step {
        address s = stakers[seed % stakers.length];
        uint256 bal = wi.balanceOf(s);
        if (bal == 0) return;
        amount = bound(amount, 1, bal);
        vm.prank(s);
        try staking.stake(amount) {} catch {}
    }

    function requestUnstake(uint256 seed, uint256 fracBps) external step {
        address s = stakers[seed % stakers.length];
        uint256 shares = Math.mulDiv(staking.sharesOf(s), bound(fracBps, 1, 10_000), 10_000);
        if (shares == 0) return;
        vm.prank(s);
        uint256 id = staking.requestUnstake(shares);
        unstakeIds.push(id);
        unstakeCreatedAt[id] = block.timestamp;
    }

    /// @dev On 1 call in 3 moves time to request + 12 d + offset, offset in [-3 d, +2 d] (never backwards); then claims.
    function claimUnstake(uint256 seed, uint256 offsetSeed) external step {
        if (unstakeIds.length == 0) return;
        uint256 id = unstakeIds[seed % unstakeIds.length];
        IWIStaking.UnstakeRequest memory r = staking.getUnstakeRequest(id);
        uint256 target = unstakeCreatedAt[id] + COOLDOWN + bound(offsetSeed, 0, 5 days) - 3 days;
        if (offsetSeed % 3 == 0 && block.timestamp < target) vm.warp(target);
        uint256 st0 = staking.totalStaked();
        uint256 sh0 = staking.totalShares();
        uint256 bal0 = wi.balanceOf(r.owner);
        vm.prank(address(0xD00D));
        try staking.claimUnstake(id) returns (uint256 amount) {
            unstakeClaims++;
            if (block.timestamp < unstakeCreatedAt[id] + COOLDOWN) unstakeEarly++;
            if (wi.balanceOf(r.owner) - bal0 != amount) unstakeAboveValue++;
            if (amount * (sh0 + OFFSET) > r.shares * (st0 + 1)) unstakeAboveValue++;
        } catch {}
    }

    // ================================================================ misc

    function donate(uint256 amount) external step {
        amount = bound(amount, 1, 1_000 * UNIT);
        _mint(address(this), amount);
        usdc.transfer(address(pool), amount);
        donated += amount;
    }

    function skipTime(uint256 dt) external step {
        vm.warp(block.timestamp + bound(dt, 1, 12 hours));
    }

    function _finalize(bytes32 idx, uint32 d, int64 x) internal {
        IOracleAdapter.Observation memory o = oracle.observation(idx, d);
        if (o.finalized || o.voided) return;
        uint64 fAt = oracle.fetchAt(idx, d);
        if (block.timestamp < fAt) vm.warp(fAt);
        if (block.timestamp < oracle.finalizeAt(idx, d)) {
            uint16 rev = o.posted ? o.revision + 1 : 0;
            uint64 asOf = uint64(block.timestamp);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(reporterPk, oracle.reportDigest(idx, d, x, rev, asOf));
            oracle.post(idx, d, x, rev, asOf, bytes32(0), abi.encodePacked(r, s, v));
        }
        if (!oracle.observation(idx, d).posted) return;
        vm.warp(oracle.finalizeAt(idx, d));
        oracle.finalize(idx, d);
    }

    // ================================================================ views for the invariants

    function juniorLpCount() external view returns (uint256) {
        return juniorLps.length;
    }

    function seniorLpCount() external view returns (uint256) {
        return seniorLps.length;
    }

    function withdrawCount() external view returns (uint256) {
        return withdrawIds.length;
    }

    function unstakeCount() external view returns (uint256) {
        return unstakeIds.length;
    }

    function stakerCount() external view returns (uint256) {
        return stakers.length;
    }

    function knownUsdc() external view returns (uint256 sum) {
        sum = usdc.balanceOf(address(pool)) + usdc.balanceOf(address(pm)) + usdc.balanceOf(address(auction))
            + usdc.balanceOf(house) + usdc.balanceOf(treasury) + usdc.balanceOf(address(this)) + usdc.balanceOf(admin);
        for (uint256 i; i < 4; ++i) sum += usdc.balanceOf(buyers[i]) + usdc.balanceOf(seniorLps[i + 1]);
        for (uint256 i = 2; i < juniorLps.length; ++i) sum += usdc.balanceOf(juniorLps[i]);
    }
}
