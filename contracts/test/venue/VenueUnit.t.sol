// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {VenueFixture} from "./VenueFixture.sol";
import {VenueEscrow} from "../../src/venue/VenueEscrow.sol";
import {VenueOracle} from "../../src/venue/VenueOracle.sol";
import {ClpVault} from "../../src/venue/ClpVault.sol";

contract VenueUnitTest is VenueFixture {
    bytes32 internal constant ID = keccak256("RAIN@NYC:58:2025W47");
    bytes32 internal constant ID2 = keccak256("HEAT@MIA:35:2025W48");
    address internal foundation = makeAddr("foundation");
    address internal amy = makeAddr("amy");
    address internal bo = makeAddr("bo");
    address internal desk = makeAddr("desk");
    address internal app = makeAddr("app");
    uint64 internal end;

    function setUp() public {
        vm.warp(1_762_732_800); // 2025-11-10
        _deploy();
        _seedVault(foundation, 250_000 * USD);
        _fund(amy, 10_000 * USD);
        _fund(bo, 10_000 * USD);
        _addMaker(desk, 25_000 * USD);
        end = uint64(block.timestamp + 14 days);
    }

    // ---------- open ----------

    function test_open_against_the_vault_moves_price_and_fee_and_locks_the_payout() public {
        VenueEscrow.Quote memory q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD, 120 * CENT, end);
        q.partner = app;
        uint256 id = _open(q, quoterKey, amy);
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 120 * USD - 120 * CENT);
        assertEq(escrow.premiumsHeld(), 120 * USD);
        // Fee 1.20: partner 0.36, vault floor(0.84 / 2) = 0.42, treasury 0.42.
        assertEq(escrow.feesPending(app), 36 * CENT);
        assertEq(escrow.feesPending(treasury), 42 * CENT);
        assertEq(vault.cash(), 250_000 * USD + 42 * CENT);
        (uint256 yes, uint256 no, uint256 locked) = vault.holding(ID);
        assertEq(yes, 400 * USD);
        assertEq(no, 0);
        assertEq(locked, 400 * USD);
        assertEq(vault.lockedTotal(), 400 * USD);
        assertEq(vault.premiumsHeld(), 120 * USD);
        VenueEscrow.Position memory p = escrow.position(id);
        assertEq(p.holder, amy);
        assertEq(p.counter, address(vault));
        assertTrue(p.isYes);
        assertEq(uint8(p.status), uint8(VenueEscrow.Status.Open));
        _assertBooks();
    }

    function test_opposite_sides_of_one_contract_net_in_the_vault_lock() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        _buy(ID, bo, address(vault), false, 250 * USD, 180 * USD, 0, end);
        assertEq(vault.lockedTotal(), 400 * USD);
        _buy(ID, bo, address(vault), false, 300 * USD, 210 * USD, 0, end);
        assertEq(vault.lockedTotal(), 550 * USD);
    }

    function test_a_quote_cannot_be_used_twice() public {
        VenueEscrow.Quote memory q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(amy);
        escrow.open(q, sig);
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.QuoteUsed.selector);
        escrow.open(q, sig);
    }

    function test_open_refuses_a_dead_quote_a_wrong_signer_a_wrong_sender_and_bad_amounts() public {
        VenueEscrow.Quote memory q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));

        vm.prank(bo);
        vm.expectRevert(VenueEscrow.NotTaker.selector);
        escrow.open(q, sig);

        bytes memory wrong = _sign(makerQuoterKey, escrow.quoteDigest(q));
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadSigner.selector);
        escrow.open(q, wrong);

        // The signature covers every field: a changed price no longer matches the house quoter.
        q.yesPays = 100 * USD;
        q.noPays = 300 * USD;
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadSigner.selector);
        escrow.open(q, sig);

        q.noPays = 299 * USD;
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadAmounts.selector);
        escrow.open(q, sig);

        q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD + 1, 0, end);
        sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadAmounts.selector); // not whole cents
        escrow.open(q, sig);

        q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD, 3 * USD, end);
        sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.FeeTooHigh.selector);
        escrow.open(q, sig);

        q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        sig = _sign(quoterKey, escrow.quoteDigest(q));
        skip(601);
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.Expired.selector);
        escrow.open(q, sig);
    }

    function test_no_trade_once_the_window_is_over() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        vm.warp(end);
        VenueEscrow.Quote memory q = _quote(ID, bo, address(vault), true, 100 * USD, 30 * USD, 0, end);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(bo);
        vm.expectRevert(VenueOracle.WindowOver.selector);
        escrow.open(q, sig);
    }

    function test_a_contract_keeps_the_window_end_of_its_first_trade() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        VenueEscrow.Quote memory q = _quote(ID, bo, address(vault), true, 100 * USD, 30 * USD, 0, end + 1 days);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(bo);
        vm.expectRevert(VenueOracle.WindowMismatch.selector);
        escrow.open(q, sig);
    }

    function test_an_outside_maker_funds_the_rest_of_the_payout() public {
        uint256 id = _buy(ID, amy, desk, true, 300 * USD, 93 * USD, 93 * CENT, end);
        assertEq(usdc.balanceOf(desk), 25_000 * USD - 207 * USD);
        assertEq(escrow.makerHeld(desk), 207 * USD);
        assertEq(lens.wealth(desk), 25_000 * USD);
        assertEq(vault.lockedTotal(), 0);
        assertEq(escrow.position(id).counter, desk);
        // The vault still earns its half of the fee: 0.93 -> vault 0.46, treasury 0.47.
        assertEq(vault.cash(), 250_000 * USD + 46 * CENT);
        assertEq(escrow.feesPending(treasury), 47 * CENT);
        _assertBooks();
    }

    function test_a_maker_quote_must_be_signed_by_that_makers_quoter() public {
        VenueEscrow.Quote memory q = _quote(ID, amy, desk, true, 300 * USD, 93 * USD, 0, end);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q)); // the house quoter cannot commit a maker
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadSigner.selector);
        escrow.open(q, sig);
    }

    function _matchQuote(uint256 size, uint256 yesPays) internal returns (VenueEscrow.Quote memory q) {
        q = _quote(ID, bo, amy, true, size, yesPays, 0, end);
        q.yesFee = yesPays / 100;
        q.noFee = (size - yesPays) / 100;
        q.partner = app;
    }

    function test_a_match_opens_two_funded_positions_and_the_partner_earns_on_the_senders_fee_only() public {
        VenueEscrow.Quote memory q = _matchQuote(300 * USD, 60 * USD);
        uint256 id = _open(q, operatorKey, bo);
        assertEq(escrow.positionCount(), 2);
        assertEq(escrow.position(id).holder, bo);
        assertEq(escrow.position(id + 1).holder, amy);
        assertEq(escrow.position(id).counter, address(0));
        assertEq(usdc.balanceOf(bo), 10_000 * USD - 60 * USD - 60 * CENT);
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 240 * USD - 240 * CENT);
        assertEq(escrow.premiumsHeld(), 300 * USD);
        assertEq(vault.lockedTotal(), 0);
        assertEq(escrow.feesPending(app), 18 * CENT); // 30% of bo's 0.60 only
        assertEq(escrow.position(id + 1).partner, address(0));
        _assertBooks();
    }

    function test_a_match_needs_the_match_operator_and_one_of_the_two_takers() public {
        VenueEscrow.Quote memory q = _matchQuote(300 * USD, 60 * USD);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(bo);
        vm.expectRevert(VenueEscrow.BadSigner.selector);
        escrow.open(q, sig);
        sig = _sign(operatorKey, escrow.quoteDigest(q));
        vm.prank(desk);
        vm.expectRevert(VenueEscrow.NotTaker.selector);
        escrow.open(q, sig);
    }

    function test_a_bundle_opens_every_leg_or_none() public {
        VenueEscrow.Quote[] memory quotes = new VenueEscrow.Quote[](2);
        bytes[] memory sigs = new bytes[](2);
        quotes[0] = _quote(ID, amy, address(vault), true, 200 * USD, 60 * USD, 60 * CENT, end);
        quotes[1] = _quote(ID2, amy, address(vault), false, 300 * USD, 200 * USD, 2 * USD, end + 7 days);
        sigs[0] = _sign(quoterKey, escrow.quoteDigest(quotes[0]));
        sigs[1] = _sign(makerQuoterKey, escrow.quoteDigest(quotes[1])); // wrong key on the second leg
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadSigner.selector);
        escrow.openBatch(quotes, sigs);
        assertEq(escrow.positionCount(), 0);
        assertEq(usdc.balanceOf(amy), 10_000 * USD);

        sigs[1] = _sign(quoterKey, escrow.quoteDigest(quotes[1]));
        vm.prank(amy);
        uint256 first = escrow.openBatch(quotes, sigs);
        assertEq(first, 1);
        assertEq(escrow.positionCount(), 2);
        assertEq(vault.lockedTotal(), 500 * USD);
    }

    function test_pause_stops_new_positions_but_not_settlement() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        vm.prank(owner);
        escrow.pause();
        VenueEscrow.Quote memory q = _quote(ID, bo, address(vault), true, 100 * USD, 30 * USD, 0, end);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(bo);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        escrow.open(q, sig);
        vm.warp(end);
        _resolve(ID, 1, 61e6);
        escrow.settle(ID);
        assertEq(usdc.balanceOf(amy), 10_000 * USD + 280 * USD);
    }

    // ---------- settle ----------

    function test_settle_pays_winners_in_full_and_hands_lost_prices_to_whoever_stood_behind() public {
        uint256 a1 = _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 120 * CENT, end);
        _buy(ID, bo, address(vault), false, 250 * USD, 180 * USD, 180 * CENT, end);
        _buy(ID, amy, desk, true, 300 * USD, 93 * USD, 0, end);
        _buy(ID, bo, desk, false, 100 * USD, 70 * USD, 0, end);
        _open(_matchQuote(300 * USD, 60 * USD), operatorKey, bo); // bo YES, amy NO
        uint256 cashBefore = vault.cash();

        vm.expectRevert(VenueEscrow.NotFinal.selector);
        escrow.settle(ID);
        vm.warp(end);
        _post(ID, 61e6, true, false, 0);
        vm.expectRevert(VenueEscrow.NotFinal.selector);
        escrow.settle(ID);
        skip(DISPUTE);
        oracle.finalize(ID);
        escrow.settle(ID);

        // YES wins. amy: house YES 400 and desk YES 300 win; her matched NO loses.
        assertEq(usdc.balanceOf(amy), 10_000 * USD - (120 * USD + 120 * CENT) - 93 * USD - (240 * USD + 240 * CENT) + 400 * USD + 300 * USD);
        // bo: house NO and desk NO lose; his matched YES wins 300.
        assertEq(usdc.balanceOf(bo), 10_000 * USD - (180 * USD + 180 * CENT) - 70 * USD - (60 * USD + 60 * CENT) + 300 * USD);
        // The vault paid 400 - 120 and took bo's 180.
        assertEq(vault.cash(), cashBefore - 280 * USD + 180 * USD);
        assertEq(vault.lockedTotal(), 0);
        assertEq(vault.premiumsHeld(), 0);
        // The maker paid 300 - 93 and took bo's 70.
        assertEq(usdc.balanceOf(desk), 25_000 * USD - 207 * USD + 70 * USD);
        assertEq(escrow.makerHeld(desk), 0);
        (uint256 premiums, uint256 makers, uint256 pools, uint256 pending,) = escrow.ledger();
        assertEq(premiums + makers + pools + pending, 0);
        assertEq(uint8(escrow.position(a1).status), uint8(VenueEscrow.Status.Settled));
        _assertBooks();

        // Fee shares are earned now and can be claimed once.
        uint256 due = escrow.claimable(treasury);
        assertGt(due, 0);
        vm.prank(treasury);
        escrow.claimFees();
        assertEq(usdc.balanceOf(treasury), due);
        vm.prank(treasury);
        vm.expectRevert(VenueEscrow.NothingToClaim.selector);
        escrow.claimFees();
        _assertBooks();

        // Settling again changes nothing.
        escrow.settle(ID);
        assertEq(vault.cash(), cashBefore - 100 * USD);
    }

    function test_a_miss_pays_the_no_side() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        _buy(ID, bo, address(vault), false, 250 * USD, 180 * USD, 0, end);
        vm.warp(end);
        _resolve(ID, 2, 12e6);
        escrow.settle(ID);
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 120 * USD);
        assertEq(usdc.balanceOf(bo), 10_000 * USD + 70 * USD);
        assertEq(vault.cash(), 250_000 * USD + 120 * USD - 70 * USD);
    }

    function test_a_void_gives_everyone_back_exactly_what_it_paid_fee_included() public {
        VenueEscrow.Quote memory q = _quote(ID, amy, address(vault), true, 400 * USD, 120 * USD, 120 * CENT, end);
        q.partner = app;
        _open(q, quoterKey, amy);
        _buy(ID, bo, desk, false, 100 * USD, 70 * USD, 70 * CENT, end);
        _open(_matchQuote(300 * USD, 60 * USD), operatorKey, bo);
        vm.warp(end);
        _resolve(ID, 3, 0);
        escrow.settle(ID);
        assertEq(usdc.balanceOf(amy), 10_000 * USD);
        assertEq(usdc.balanceOf(bo), 10_000 * USD);
        assertEq(usdc.balanceOf(desk), 25_000 * USD);
        assertEq(vault.cash(), 250_000 * USD);
        assertEq(usdc.balanceOf(address(escrow)), 0);
        assertEq(escrow.claimable(treasury) + escrow.claimable(app), 0);
        assertEq(vault.lockedTotal(), 0);
    }

    function test_a_contract_with_many_positions_settles_in_steps_losers_first() public {
        for (uint256 i = 0; i < 6; i++) {
            _buy(ID, i % 2 == 0 ? amy : bo, address(vault), i % 2 == 0, 100 * USD, 40 * USD, 0, end);
        }
        vm.warp(end);
        _resolve(ID, 1, 61e6);
        escrow.settleSome(ID, 2);
        // Two losing NO positions are done; no winner has been paid yet.
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 120 * USD);
        (uint8 phase,) = escrow.progress(ID);
        assertEq(phase, 0);
        escrow.settleSome(ID, 2);
        escrow.settleSome(ID, 2);
        escrow.settleSome(ID, 5);
        (phase,) = escrow.progress(ID);
        assertEq(phase, 2);
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 120 * USD + 300 * USD);
        assertEq(vault.lockedTotal(), 0);
        _assertBooks();
    }

    // ---------- close ----------

    function test_close_against_the_vault_above_and_below_the_price_paid() public {
        uint256 up = _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        uint256 down = _buy(ID2, bo, address(vault), true, 400 * USD, 120 * USD, 0, end);
        uint256 cash = vault.cash();
        _close(up, 150 * USD, 150 * CENT, quoterKey, amy); // the vault adds 30
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 120 * USD + 150 * USD - 150 * CENT);
        assertEq(vault.cash(), cash - 30 * USD + 75 * CENT);
        _close(down, 100 * USD, 1 * USD, quoterKey, bo); // the vault keeps 20
        assertEq(usdc.balanceOf(bo), 10_000 * USD - 120 * USD + 99 * USD);
        assertEq(vault.cash(), cash - 30 * USD + 75 * CENT + 20 * USD + 50 * CENT);
        assertEq(vault.lockedTotal(), 0);
        assertEq(escrow.premiumsHeld(), 0);
        assertEq(uint8(escrow.position(up).status), uint8(VenueEscrow.Status.Closed));
        _assertBooks();
    }

    function test_close_against_a_maker_returns_the_rest_of_the_payout_to_it() public {
        uint256 id = _buy(ID, amy, desk, true, 300 * USD, 93 * USD, 0, end);
        _close(id, 120 * USD, 120 * CENT, makerQuoterKey, amy);
        assertEq(usdc.balanceOf(desk), 25_000 * USD - 27 * USD);
        assertEq(usdc.balanceOf(amy), 10_000 * USD - 93 * USD + 120 * USD - 120 * CENT);
        assertEq(escrow.makerHeld(desk), 0);
        _assertBooks();
    }

    function test_close_refusals() public {
        uint256 id = _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        uint256 matched = _open(_matchQuote(300 * USD, 60 * USD), operatorKey, bo);
        VenueEscrow.CloseQuote memory c = VenueEscrow.CloseQuote(id, 150 * USD, 0, uint64(block.timestamp + 600), 77);
        bytes memory sig = _sign(quoterKey, escrow.closeDigest(c));
        vm.prank(bo);
        vm.expectRevert(VenueEscrow.NotHolder.selector);
        escrow.close(c, sig);
        bytes memory wrong = _sign(makerQuoterKey, escrow.closeDigest(c));
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.BadSigner.selector);
        escrow.close(c, wrong);
        VenueEscrow.CloseQuote memory m = VenueEscrow.CloseQuote(matched, 50 * USD, 0, uint64(block.timestamp + 600), 78);
        bytes memory sigM = _sign(operatorKey, escrow.closeDigest(m));
        vm.prank(bo);
        vm.expectRevert(VenueEscrow.BadParties.selector); // nobody stands behind a matched position
        escrow.close(m, sigM);
        vm.prank(amy);
        escrow.close(c, sig);
        vm.prank(amy);
        vm.expectRevert(VenueEscrow.NotOpen.selector);
        escrow.close(c, sig);
    }

    // ---------- vault ----------

    function test_only_approved_depositors_until_public_deposits_open() public {
        vm.prank(amy);
        vm.expectRevert(ClpVault.NotAllowed.selector);
        vault.deposit(100 * USD);
        vm.prank(owner);
        vault.setPublicDeposits(true);
        vm.prank(amy);
        assertEq(vault.deposit(100 * USD), 100 * USD); // 6-decimal shares at a price of 1
    }

    function test_the_cap_and_the_smallest_deposit() public {
        vm.startPrank(owner);
        vault.setCap(250_100 * USD);
        vault.setDepositor(amy, true);
        vm.stopPrank();
        vm.startPrank(amy);
        vm.expectRevert(ClpVault.OverCap.selector);
        vault.deposit(101 * USD);
        vm.expectRevert(ClpVault.BadAmount.selector);
        vault.deposit(99 * CENT);
        vault.deposit(100 * USD);
        vm.stopPrank();
    }

    function test_a_deposit_needs_a_mark_as_new_as_the_book_and_shares_follow_the_value() public {
        vm.prank(owner);
        vault.setDepositor(amy, true);
        _buy(ID, bo, address(vault), true, 400 * USD, 120 * USD, 0, end);
        vm.prank(amy);
        vm.expectRevert(ClpVault.MarkStale.selector);
        vault.deposit(1000 * USD);
        vm.expectRevert(ClpVault.NotHouseQuoter.selector);
        vault.setMark(100 * USD);
        vm.prank(quoter);
        vm.expectRevert(ClpVault.MarkTooHigh.selector);
        vault.setMark(401 * USD);
        _mark(100 * USD);
        // value = 250,000 + 120 - 100 = 250,020; 1,000 buys round(1000 * 250000 / 250020) shares.
        assertEq(vault.value(), 250_020 * USD);
        vm.prank(amy);
        assertEq(vault.deposit(1000 * USD), 999_920_006);
    }

    function test_a_withdrawal_waits_four_whole_days_and_pays_whole_cents() public {
        vm.prank(foundation);
        uint256 id = vault.requestWithdraw(30_000 * USD);
        assertEq(vault.withdrawal(id).claimableAt, block.timestamp + 4 days);
        assertEq(vault.availableShares(foundation), 220_000 * USD);
        vm.prank(foundation);
        vm.expectRevert(ClpVault.NotEnoughShares.selector);
        vault.requestWithdraw(220_000 * USD + 1);
        skip(4 days - 1);
        assertEq(vault.processWithdrawals(10), 0);
        skip(1);
        assertEq(vault.processWithdrawals(10), 30_000 * USD);
        assertEq(usdc.balanceOf(foundation), 30_000 * USD);
        assertEq(vault.totalShares(), 220_000 * USD);
        assertEq(vault.withdrawHead(), 1);
    }

    function test_a_withdrawal_never_takes_locked_money() public {
        vm.prank(owner);
        vault.setCap(10_000_000 * USD);
        // Lock 5,000 on each of 49 contracts: 245,000 of 250,000 (each is 2% of value, the most one contract may lock).
        for (uint256 i = 0; i < 49; i++) {
            _fund(amy, 1000 * USD);
            _buy(keccak256(abi.encode(i)), amy, address(vault), true, 5000 * USD, 1000 * USD, 0, end);
        }
        assertEq(vault.lockedTotal(), 245_000 * USD);
        _mark(0);
        vm.prank(foundation);
        vault.requestWithdraw(100_000 * USD);
        skip(4 days);
        uint256 paid = vault.processWithdrawals(10);
        assertEq(paid, 5000 * USD); // all the free cash, no more
        assertEq(vault.cash(), vault.lockedTotal());
        assertGt(vault.withdrawal(0).shares, 0);
        assertEq(vault.withdrawHead(), 0);
        assertEq(vault.processWithdrawals(10), 0);
        _assertBooks();
    }

    function test_one_contract_may_lock_two_percent_of_value_and_no_more() public {
        _fund(amy, 100_000 * USD);
        _buy(ID, amy, address(vault), true, 5000 * USD, 1000 * USD, 0, end);
        VenueEscrow.Quote memory q = _quote(ID, amy, address(vault), true, 100 * USD, 20 * USD, 0, end);
        bytes memory sig = _sign(quoterKey, escrow.quoteDigest(q));
        vm.prank(amy);
        vm.expectRevert(ClpVault.OverContractCap.selector);
        escrow.open(q, sig);
        // The other side nets, so it needs no new room.
        _buy(ID, bo, address(vault), false, 5000 * USD, 3000 * USD, 0, end);
        assertEq(vault.lockedTotal(), 5000 * USD);
    }

    function test_only_the_escrow_moves_vault_money_and_the_escrow_is_set_once() public {
        vm.expectRevert(ClpVault.NotEscrow.selector);
        vault.commit(ID, true, 1 * USD, 0);
        vm.expectRevert(ClpVault.NotEscrow.selector);
        vault.resolve(ID, true, 0, 0, 0, 1 * USD, amy);
        vm.expectRevert(ClpVault.NotEscrow.selector);
        vault.returnFee(1 * USD, amy);
        vm.prank(owner);
        vm.expectRevert(ClpVault.EscrowAlreadySet.selector);
        vault.setEscrow(amy);
    }

    function test_tokens_sent_to_the_vault_do_not_move_the_share_price() public {
        usdc.mint(address(vault), 1_000_000 * USD);
        assertEq(vault.value(), 250_000 * USD);
        assertEq(vault.assetsFor(1 * USD), 1 * USD);
    }

    function test_a_sole_holder_gets_the_whole_value_in_whole_cents() public {
        // Value moves to 250,040.37 by a lost price; the only holder redeems everything.
        _buy(ID, amy, address(vault), true, 400 * USD, 4037 * CENT, 0, end);
        vm.warp(end);
        _resolve(ID, 2, 0);
        escrow.settle(ID);
        assertEq(vault.value(), 250_000 * USD + 4037 * CENT);
        assertEq(vault.assetsFor(250_000 * USD), 250_000 * USD + 4037 * CENT);
        assertEq(vault.assetsFor(25_000 * USD), 25_004 * USD + 3 * CENT); // floor of 25,004.037
    }

    // ---------- oracle ----------

    function test_oracle_report_rules() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 0, end);
        VenueOracle.Report memory r = VenueOracle.Report(ID, 61e6, true, false, 0, uint64(block.timestamp));
        bytes memory sig = _sign(reporterKey, oracle.reportDigest(r));
        vm.expectRevert(VenueOracle.WindowNotOver.selector);
        oracle.post(r, sig);

        vm.warp(end + 10);
        r.asOf = end + 20;
        sig = _sign(reporterKey, oracle.reportDigest(r));
        vm.expectRevert(VenueOracle.AsOfInFuture.selector);
        oracle.post(r, sig);

        r.asOf = end;
        sig = _sign(quoterKey, oracle.reportDigest(r));
        vm.expectRevert(VenueOracle.BadSigner.selector);
        oracle.post(r, sig);

        vm.expectRevert(VenueOracle.NothingPosted.selector);
        oracle.finalize(ID);
        sig = _sign(reporterKey, oracle.reportDigest(r));
        oracle.post(r, sig);
        vm.expectRevert(VenueOracle.RevisionNotNewer.selector);
        oracle.post(r, sig);
        vm.expectRevert(VenueOracle.AlreadyPosted.selector);
        oracle.voidUnreported(ID);

        // A correction inside the dispute window replaces the report and restarts the window.
        skip(DISPUTE - 1);
        r.revision = 1;
        r.hit = false;
        r.value = 12e6;
        oracle.post(r, _sign(reporterKey, oracle.reportDigest(r)));
        skip(DISPUTE - 1);
        vm.expectRevert(VenueOracle.TooEarly.selector);
        oracle.finalize(ID);
        skip(1);
        oracle.finalize(ID);
        assertEq(oracle.resolved(ID), oracle.MISS());
        r.revision = 2;
        bytes memory late = _sign(reporterKey, oracle.reportDigest(r));
        vm.expectRevert(VenueOracle.AlreadyFinal.selector);
        oracle.post(r, late);
    }

    function test_a_contract_nobody_reports_goes_void_after_the_grace_and_refunds() public {
        _buy(ID, amy, address(vault), true, 400 * USD, 120 * USD, 120 * CENT, end);
        vm.warp(end + VOID_GRACE - 1);
        vm.expectRevert(VenueOracle.TooEarly.selector);
        oracle.voidUnreported(ID);
        skip(1);
        oracle.voidUnreported(ID);
        assertEq(oracle.resolved(ID), oracle.VOID());
        escrow.settle(ID);
        assertEq(usdc.balanceOf(amy), 10_000 * USD);
        vm.expectRevert(VenueOracle.NotRegistered.selector);
        oracle.voidUnreported(ID2);
        vm.expectRevert(VenueOracle.NotRegistrar.selector);
        oracle.register(ID2, end);
    }

    // ---------- fee split, against the engine's rule ----------

    /// forge-config: default.fuzz.runs = 2000
    function testFuzz_fee_split_is_whole_cents_and_adds_up(uint256 cents, bool withPartner) public view {
        cents = bound(cents, 0, 10_000_000);
        (uint256 p, uint256 v, uint256 t) = escrow.splitFee(cents * CENT, withPartner ? app : address(0));
        assertEq(p + v + t, cents * CENT);
        assertEq(p % CENT + v % CENT + t % CENT, 0);
        uint256 partnerCents = withPartner ? (cents * 3 + 5) / 10 : 0; // Math.round(cents * 0.3)
        assertEq(p, partnerCents * CENT);
        assertEq(v, (cents - partnerCents) / 2 * CENT); // Math.floor
    }
}
