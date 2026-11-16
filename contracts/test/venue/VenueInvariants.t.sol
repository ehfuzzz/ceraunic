// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {console} from "forge-std/Test.sol";
import {MockUSDC} from "../../src/MockUSDC.sol";
import {VenueFixture} from "./VenueFixture.sol";
import {VenueEscrow} from "../../src/venue/VenueEscrow.sol";
import {ClpVault} from "../../src/venue/ClpVault.sol";

/// @notice Random actions on the venue contracts: trades with the vault, a maker and matches, early closes, marks,
///         deposits, withdrawals, reports, settlement in steps, and attempts to replay a used quote.
contract VenueHandler is VenueFixture {
    address[] internal takers;
    address public desk = makeAddr("desk");
    address public foundation = makeAddr("foundation");
    address public partner = makeAddr("partner");
    bytes32[] internal ids;
    mapping(bytes32 => uint64) internal endOf;
    uint256[] internal openIds;

    uint256 public minted;
    uint256 public replaysTried;
    uint256 public replaysThatWorked;
    uint256 public lockedPaidOut; // times cash fell below locked right after a call
    uint256 public opens;
    uint256 public closes;
    uint256 public settles;
    uint256 public withdrawalsPaid;

    VenueEscrow.Quote internal lastQuote;
    bytes internal lastSig;
    address internal lastSender;

    constructor() {
        vm.warp(1_762_732_800);
        _deploy();
        _give(foundation, 250_000 * USD);
        vm.prank(owner);
        vault.setDepositor(foundation, true);
        vm.prank(foundation);
        vault.deposit(250_000 * USD);
        for (uint256 i = 0; i < 4; i++) {
            takers.push(makeAddr(string.concat("taker", vm.toString(i))));
            _give(takers[i], 50_000 * USD);
            vm.prank(owner);
            vault.setDepositor(takers[i], true);
        }
        vm.prank(owner);
        escrow.setMaker(desk, makerQuoter);
        _give(desk, 100_000 * USD);
        for (uint256 i = 0; i < 6; i++) {
            ids.push(keccak256(abi.encode("contract", i)));
            endOf[ids[i]] = uint64(block.timestamp + (i + 1) * 3 days);
        }
    }

    function _give(address who, uint256 amount) internal {
        minted += amount;
        _fund(who, amount);
    }

    function _after() internal {
        if (vault.cash() < vault.lockedTotal()) lockedPaidOut++;
    }

    function trade(uint256 idSeed, uint256 takerSeed, uint256 kind, bool takerIsYes, uint256 size, uint256 price) external {
        takerSeed = takerSeed % 12;
        address taker = takers[takerSeed % takers.length];
        kind = kind % 3;
        address counter = kind == 0 ? address(vault) : kind == 1 ? desk : takers[(takerSeed + 1) % takers.length];
        VenueEscrow.Quote memory q = _build(ids[idSeed % ids.length], taker, counter, takerIsYes, bound(size, 1, 3000) * USD, bound(price, 1, 99));
        if (kind == 2) {
            // A match: the other taker pays a fee on its side too.
            if (takerIsYes) q.noFee = q.noPays / 100 / CENT * CENT;
            else q.yesFee = q.yesPays / 100 / CENT * CENT;
        }
        if (takerSeed % 3 == 0) q.partner = partner;
        bytes memory sig = _sign(kind == 2 ? operatorKey : _keyFor(counter), escrow.quoteDigest(q));
        vm.prank(taker);
        try escrow.open(q, sig) returns (uint256 first) {
            opens++;
            openIds.push(first);
            if (kind == 2) openIds.push(first + 1);
            lastQuote = q;
            lastSig = sig;
            lastSender = taker;
        } catch {}
        _after();
    }

    function _build(bytes32 id, address taker, address counter, bool takerIsYes, uint256 size, uint256 pricePct)
        internal
        returns (VenueEscrow.Quote memory q)
    {
        uint256 premium = size * pricePct / 100;
        q.contractId = id;
        q.yesParty = takerIsYes ? taker : counter;
        q.noParty = takerIsYes ? counter : taker;
        q.size = size;
        q.yesPays = takerIsYes ? premium : size - premium;
        q.noPays = size - q.yesPays;
        if (takerIsYes) q.yesFee = premium / 100 / CENT * CENT;
        else q.noFee = premium / 100 / CENT * CENT;
        q.windowEnd = endOf[id];
        q.deadline = uint64(block.timestamp + 600);
        q.nonce = ++nonce;
    }

    function replay() external {
        if (lastSender == address(0)) return;
        replaysTried++;
        vm.prank(lastSender);
        try escrow.open(lastQuote, lastSig) {
            replaysThatWorked++;
        } catch {}
    }

    function closeEarly(uint256 seed, uint256 price) external {
        if (openIds.length == 0) return;
        uint256 id = openIds[seed % openIds.length];
        VenueEscrow.Position memory p = escrow.position(id);
        if (p.status != VenueEscrow.Status.Open || p.counter == address(0)) return;
        uint256 gross = uint256(p.size) * bound(price, 0, 100) / 100;
        VenueEscrow.CloseQuote memory c = VenueEscrow.CloseQuote(id, gross, gross / 100 / CENT * CENT, uint64(block.timestamp + 600), ++nonce);
        bytes memory sig = _sign(_keyFor(p.counter), escrow.closeDigest(c));
        vm.prank(p.holder);
        try escrow.close(c, sig) {
            closes++;
        } catch {}
        _after();
    }

    function mark(uint256 share) external {
        uint256 owed = vault.lockedTotal() * bound(share, 0, 100) / 100 / CENT * CENT;
        vm.prank(quoter);
        vault.setMark(owed);
    }

    function deposit(uint256 seed, uint256 amount) external {
        address who = takers[seed % takers.length];
        amount = bound(amount, 1, 20_000) * USD;
        vm.prank(who);
        try vault.deposit(amount) {} catch {}
    }

    function requestWithdraw(uint256 seed, uint256 share) external {
        address who = seed % 5 == 4 ? foundation : takers[seed % takers.length];
        uint256 shares = vault.availableShares(who) * bound(share, 1, 100) / 100;
        if (shares == 0) return;
        vm.prank(who);
        vault.requestWithdraw(shares);
    }

    function payWithdrawals(uint256 max) external {
        try vault.processWithdrawals(bound(max, 1, 20)) returns (uint256 paid) {
            if (paid > 0) withdrawalsPaid++;
        } catch {}
        _after();
    }

    function passTime(uint256 hours_) external {
        skip(bound(hours_, 1, 72) * 1 hours);
    }

    function reportAndSettle(uint256 idSeed, uint256 result, uint256 steps) external {
        bytes32 id = ids[idSeed % ids.length];
        if (block.timestamp < endOf[id]) return;
        if (oracle.resolved(id) == 0) {
            if (oracle.outcome(id).windowEnd == 0) return; // never traded
            _resolve(id, uint8(result % 3) + 1, 0);
        }
        escrow.settleSome(id, bound(steps, 1, 50));
        settles++;
        _after();
    }

    function claim(uint256 seed) external {
        address who = seed % 2 == 0 ? treasury : partner;
        vm.prank(who);
        try escrow.claimFees() {} catch {}
    }

    function holders() external view returns (address[] memory all) {
        all = new address[](takers.length + 4);
        for (uint256 i = 0; i < takers.length; i++) {
            all[i] = takers[i];
        }
        all[takers.length] = desk;
        all[takers.length + 1] = foundation;
        all[takers.length + 2] = treasury;
        all[takers.length + 3] = partner;
    }

    function parts() external view returns (address, address, address, address) {
        return (address(usdc), address(vault), address(escrow), address(lens));
    }
}

contract VenueInvariantsTest is VenueFixture {
    VenueHandler internal handler;

    function setUp() public {
        handler = new VenueHandler();
        (address usdc_, address vault_, address escrow_,) = handler.parts();
        usdc = MockUSDC(usdc_);
        vault = ClpVault(vault_);
        escrow = VenueEscrow(escrow_);
        targetContract(address(handler));
    }

    /// Money is conserved: every test dollar minted is in a wallet, the escrow or the vault, and the escrow's
    /// balance is exactly its five ledgers.
    function invariant_money_is_conserved() public view {
        address[] memory who = handler.holders();
        uint256 sum = usdc.balanceOf(address(escrow)) + usdc.balanceOf(address(vault));
        for (uint256 i = 0; i < who.length; i++) {
            sum += usdc.balanceOf(who[i]);
        }
        assertEq(sum, handler.minted(), "test dollars appeared or vanished");
        assertEq(usdc.totalSupply(), handler.minted());
        (uint256 a, uint256 b, uint256 c, uint256 d, uint256 e) = escrow.ledger();
        assertEq(usdc.balanceOf(address(escrow)), a + b + c + d + e, "escrow balance is not its ledgers");
        assertEq(usdc.balanceOf(address(vault)), vault.cash(), "vault balance is not its cash");
    }

    /// The vault never pays locked money: cash covers the locked amount after every call.
    function invariant_vault_never_pays_locked_money() public view {
        assertGe(vault.cash(), vault.lockedTotal(), "cash below locked");
        assertEq(handler.lockedPaidOut(), 0, "cash fell below locked during a call");
        assertLe(vault.owedMark(), vault.lockedTotal(), "mark above locked");
    }

    /// A quote cannot be used twice.
    function invariant_a_quote_cannot_be_used_twice() public view {
        assertEq(handler.replaysThatWorked(), 0, "a used quote opened a second position");
    }

    /// Not a check: shows in -vv that the last run did real work.
    function afterInvariant() public view {
        console.log("last run: opens", handler.opens());
        console.log("last run: closes", handler.closes());
        console.log("last run: settle calls", handler.settles());
        console.log("last run: withdrawal payments", handler.withdrawalsPaid());
        console.log("last run: replays tried", handler.replaysTried());
    }
}
