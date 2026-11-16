// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../../src/MockUSDC.sol";
import {ClpVault} from "../../src/venue/ClpVault.sol";
import {VenueOracle} from "../../src/venue/VenueOracle.sol";
import {VenueEscrow} from "../../src/venue/VenueEscrow.sol";
import {VenueLens} from "../../src/venue/VenueLens.sol";

/// @notice Shared deployment and signing helpers for the venue tests. Keys here are forge test keys.
abstract contract VenueFixture is Test {
    uint256 internal constant CENT = 10_000; // MockUSDC has 6 decimals
    uint256 internal constant USD = 1_000_000;
    uint64 internal constant DISPUTE = 60;
    uint64 internal constant VOID_GRACE = 3 days;
    uint256 internal constant CAP = 2_000_000 * USD;

    MockUSDC internal usdc;
    VenueOracle internal oracle;
    ClpVault internal vault;
    VenueEscrow internal escrow;
    VenueLens internal lens;

    address internal owner = makeAddr("owner");
    address internal treasury = makeAddr("treasury");
    address internal quoter;
    uint256 internal quoterKey;
    address internal makerQuoter;
    uint256 internal makerQuoterKey;
    address internal operator;
    uint256 internal operatorKey;
    address internal reporter;
    uint256 internal reporterKey;
    uint256 internal nonce;

    function _deploy() internal {
        (quoter, quoterKey) = makeAddrAndKey("house quoter");
        (makerQuoter, makerQuoterKey) = makeAddrAndKey("maker quoter");
        (operator, operatorKey) = makeAddrAndKey("match operator");
        (reporter, reporterKey) = makeAddrAndKey("reporter");
        usdc = new MockUSDC();
        vm.startPrank(owner);
        oracle = new VenueOracle(owner, DISPUTE, VOID_GRACE);
        vault = new ClpVault(IERC20(address(usdc)), owner, quoter, CAP);
        escrow = new VenueEscrow(IERC20(address(usdc)), vault, oracle, owner, treasury, operator);
        vault.setEscrow(address(escrow));
        oracle.setRegistrar(address(escrow));
        oracle.setReporter(reporter, true);
        vm.stopPrank();
        lens = new VenueLens(escrow);
    }

    function _fund(address who, uint256 amount) internal {
        usdc.mint(who, amount);
        vm.startPrank(who);
        usdc.approve(address(escrow), type(uint256).max);
        usdc.approve(address(vault), type(uint256).max);
        vm.stopPrank();
    }

    function _addMaker(address maker, uint256 amount) internal {
        vm.prank(owner);
        escrow.setMaker(maker, makerQuoter);
        _fund(maker, amount);
    }

    function _seedVault(address who, uint256 amount) internal {
        vm.prank(owner);
        vault.setDepositor(who, true);
        _fund(who, amount);
        vm.prank(who);
        vault.deposit(amount);
    }

    function _sign(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    function _keyFor(address counter) internal view returns (uint256) {
        if (counter == address(vault)) return quoterKey;
        if (counter == address(0)) return operatorKey;
        return makerQuoterKey;
    }

    /// @dev A quote where `taker` takes one side for `premium` plus `fee`, against `counter` (the vault or a maker).
    function _quote(bytes32 id, address taker, address counter, bool takerIsYes, uint256 size, uint256 premium, uint256 fee, uint64 windowEnd)
        internal
        returns (VenueEscrow.Quote memory q)
    {
        q.contractId = id;
        q.yesParty = takerIsYes ? taker : counter;
        q.noParty = takerIsYes ? counter : taker;
        q.size = size;
        q.yesPays = takerIsYes ? premium : size - premium;
        q.noPays = size - q.yesPays;
        q.yesFee = takerIsYes ? fee : 0;
        q.noFee = takerIsYes ? 0 : fee;
        q.windowEnd = windowEnd;
        q.deadline = uint64(block.timestamp + 600);
        q.nonce = ++nonce;
    }

    function _open(VenueEscrow.Quote memory q, uint256 key, address sender) internal returns (uint256 id) {
        bytes memory sig = _sign(key, escrow.quoteDigest(q));
        vm.prank(sender);
        id = escrow.open(q, sig);
    }

    /// @dev Open against the vault or a maker, signed by the right quoter, sent by the taker.
    function _buy(bytes32 id, address taker, address counter, bool takerIsYes, uint256 size, uint256 premium, uint256 fee, uint64 windowEnd)
        internal
        returns (uint256)
    {
        return _open(_quote(id, taker, counter, takerIsYes, size, premium, fee, windowEnd), _keyFor(counter), taker);
    }

    function _close(uint256 positionId, uint256 gross, uint256 fee, uint256 key, address sender) internal {
        VenueEscrow.CloseQuote memory c =
            VenueEscrow.CloseQuote({positionId: positionId, gross: gross, fee: fee, deadline: uint64(block.timestamp + 600), nonce: ++nonce});
        bytes memory sig = _sign(key, escrow.closeDigest(c));
        vm.prank(sender);
        escrow.close(c, sig);
    }

    function _mark(uint256 owed) internal {
        vm.prank(quoter);
        vault.setMark(owed);
    }

    function _post(bytes32 id, int256 value, bool hit, bool isVoid, uint16 revision) internal {
        VenueOracle.Report memory r =
            VenueOracle.Report({contractId: id, value: value, hit: hit, isVoid: isVoid, revision: revision, asOf: uint64(block.timestamp)});
        oracle.post(r, _sign(reporterKey, oracle.reportDigest(r)));
    }

    /// @dev Report, wait out the dispute window, finalize. result: 1 hit, 2 miss, 3 void.
    function _resolve(bytes32 id, uint8 result, int256 value) internal {
        _post(id, value, result == 1, result == 3, 0);
        skip(DISPUTE);
        oracle.finalize(id);
    }

    /// @dev The escrow's token balance is exactly its five ledgers; the vault holds at least its counted cash and
    ///      its cash covers what is locked.
    function _assertBooks() internal view {
        (uint256 a, uint256 b, uint256 c, uint256 d, uint256 e) = escrow.ledger();
        assertEq(usdc.balanceOf(address(escrow)), a + b + c + d + e, "escrow balance is not its ledgers");
        assertGe(usdc.balanceOf(address(vault)), vault.cash(), "vault holds less than its cash");
        assertGe(vault.cash(), vault.lockedTotal(), "locked money is not covered by cash");
    }
}
