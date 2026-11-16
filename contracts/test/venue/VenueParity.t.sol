// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {console} from "forge-std/Test.sol";
import {VenueFixture} from "./VenueFixture.sol";
import {VenueEscrow} from "../../src/venue/VenueEscrow.sol";

/// @notice Replays the scenario that apps/venue/chain/parity.mjs played through the JS engine and checks every
///         ledger against the engine's, to the cent, at every step the engine was asked for its balances.
contract VenueParityTest is VenueFixture {
    string internal json;
    address[] internal actor; // index 0 is nobody
    uint256[] internal kind;
    uint256[] internal a;
    uint256[] internal b;
    uint256[] internal c;
    uint256[] internal d;
    uint256[] internal n1;
    uint256[] internal n2;
    uint256[] internal n3;
    uint256[] internal n4;
    uint256[] internal n5;
    uint256[] internal n6;
    bytes32[] internal key;
    int256[] internal iv;

    function setUp() public {
        json = vm.readFile(string.concat(vm.projectRoot(), "/test/fixtures/venue/parity.json"));
        vm.warp(vm.parseJsonUint(json, ".startTs"));
        _deploy();

        string[] memory names = vm.parseJsonStringArray(json, ".actors");
        for (uint256 i = 0; i < names.length; i++) {
            bytes32 h = keccak256(bytes(names[i]));
            address who = i == 0 ? address(0) : h == keccak256("vault") ? address(vault) : h == keccak256("treasury") ? treasury : address(uint160(uint256(h)));
            actor.push(who);
            if (i > 0 && who != address(vault)) _fund(who, 0);
        }
        uint256[] memory makers = vm.parseJsonUintArray(json, ".makers");
        for (uint256 i = 0; i < makers.length; i++) {
            vm.prank(owner);
            escrow.setMaker(actor[makers[i]], makerQuoter);
        }
        uint256[] memory depositors = vm.parseJsonUintArray(json, ".depositors");
        for (uint256 i = 0; i < depositors.length; i++) {
            vm.prank(owner);
            vault.setDepositor(actor[depositors[i]], true);
        }
        uint256[] memory seedActor = vm.parseJsonUintArray(json, ".seedActor");
        uint256[] memory seedCents = vm.parseJsonUintArray(json, ".seedCents");
        for (uint256 i = 0; i < seedActor.length; i++) {
            usdc.mint(actor[seedActor[i]], seedCents[i] * CENT);
        }
        address first = actor[vm.parseJsonUint(json, ".vaultSeedActor")];
        uint256 seed = vm.parseJsonUint(json, ".vaultSeedCents") * CENT;
        usdc.mint(first, seed);
        vm.prank(first);
        vault.deposit(seed);

        kind = vm.parseJsonUintArray(json, ".steps.kind");
        a = vm.parseJsonUintArray(json, ".steps.a");
        b = vm.parseJsonUintArray(json, ".steps.b");
        c = vm.parseJsonUintArray(json, ".steps.c");
        d = vm.parseJsonUintArray(json, ".steps.d");
        n1 = vm.parseJsonUintArray(json, ".steps.n1");
        n2 = vm.parseJsonUintArray(json, ".steps.n2");
        n3 = vm.parseJsonUintArray(json, ".steps.n3");
        n4 = vm.parseJsonUintArray(json, ".steps.n4");
        n5 = vm.parseJsonUintArray(json, ".steps.n5");
        n6 = vm.parseJsonUintArray(json, ".steps.n6");
        key = vm.parseJsonBytes32Array(json, ".steps.key");
        iv = vm.parseJsonIntArray(json, ".steps.iv");
    }

    function test_contract_ids_are_the_hash_of_the_contract_key() public view {
        string[] memory keys = vm.parseJsonStringArray(json, ".contractKeys");
        bytes32[] memory ids = vm.parseJsonBytes32Array(json, ".contractIds");
        assertGt(keys.length, 0);
        for (uint256 i = 0; i < keys.length; i++) {
            assertEq(keccak256(bytes(keys[i])), ids[i], keys[i]);
        }
    }

    function test_parity_with_the_engine_to_the_cent() public {
        uint256[] memory checkAfter = vm.parseJsonUintArray(json, ".checkAfter");
        uint256[] memory expect = vm.parseJsonUintArray(json, ".expect");
        string[] memory labels = vm.parseJsonStringArray(json, ".checkLabels");
        uint256 stride = vm.parseJsonUint(json, ".stride");
        assertEq(stride, actor.length + 3, "fixture shape");
        assertEq(expect.length, checkAfter.length * stride, "fixture shape");
        uint256 next;
        uint256 compared;
        for (uint256 i = 0; i < kind.length; i++) {
            _play(i);
            _assertBooks();
            while (next < checkAfter.length && checkAfter[next] == i + 1) {
                compared += _compare(expect, next * stride, labels[next]);
                next++;
            }
        }
        assertEq(next, checkAfter.length, "not every check was reached");
        assertEq(usdc.totalSupply(), vm.parseJsonUint(json, ".finalTotalCents") * CENT, "total test dollars");
        assertEq(escrow.premiumsHeld() + escrow.makerHeldTotal() + escrow.matchPoolTotal() + escrow.feesPendingTotal(), 0, "escrow still holds position money");
        assertEq(vault.lockedTotal(), 0, "vault still locked");
        console.log("parity: steps replayed", kind.length);
        console.log("parity: checkpoints", checkAfter.length);
        console.log("parity: balances compared to the cent", compared);
    }

    function _play(uint256 i) internal {
        uint256 k = kind[i];
        if (k == 1) {
            usdc.mint(actor[a[i]], n1[i] * CENT);
        } else if (k == 2) {
            VenueEscrow.Quote memory q = VenueEscrow.Quote({
                contractId: key[i],
                yesParty: actor[a[i]],
                noParty: actor[b[i]],
                size: n1[i] * CENT,
                yesPays: n2[i] * CENT,
                noPays: n3[i] * CENT,
                yesFee: n4[i] * CENT,
                noFee: n5[i] * CENT,
                partner: actor[c[i]],
                windowEnd: uint64(n6[i]),
                deadline: uint64(block.timestamp + 600),
                nonce: i
            });
            address counter = escrow.isMaker(q.yesParty) ? q.yesParty : escrow.isMaker(q.noParty) ? q.noParty : address(0);
            _open(q, _keyFor(counter), actor[d[i]]);
        } else if (k == 3) {
            _close(n1[i], n2[i] * CENT, n3[i] * CENT, _keyFor(actor[a[i]]), actor[d[i]]);
        } else if (k == 4) {
            _mark(n1[i] * CENT);
        } else if (k == 5) {
            vm.prank(actor[a[i]]);
            vault.deposit(n1[i] * CENT);
        } else if (k == 6) {
            vm.prank(actor[a[i]]);
            vault.requestWithdraw(n1[i]);
        } else if (k == 7) {
            if (n1[i] > block.timestamp) vm.warp(n1[i]);
        } else if (k == 8) {
            vault.processWithdrawals(type(uint256).max);
        } else if (k == 9) {
            _resolve(key[i], uint8(n1[i]), iv[i]);
            escrow.settle(key[i]);
        } else {
            revert("unknown step kind");
        }
    }

    function _compare(uint256[] memory expect, uint256 at, string memory label) internal view returns (uint256 compared) {
        for (uint256 j = 1; j < actor.length; j++) {
            if (actor[j] == address(vault)) continue;
            uint256 have = lens.wealth(actor[j]);
            assertEq(have % CENT, 0, "not whole cents");
            assertEq(have / CENT, expect[at + j - 1], string.concat(label, ": actor ", vm.toString(j)));
            compared++;
        }
        uint256 n = actor.length - 1;
        assertEq((escrow.premiumsHeld() + escrow.matchPoolTotal()) / CENT, expect[at + n], string.concat(label, ": escrow"));
        assertEq(vault.cash() / CENT, expect[at + n + 1], string.concat(label, ": vault cash"));
        assertEq(vault.cash() % CENT, 0, "vault cash not whole cents");
        assertEq(vault.lockedTotal() / CENT, expect[at + n + 2], string.concat(label, ": vault locked"));
        assertEq(vault.totalShares(), expect[at + n + 3], string.concat(label, ": vault shares"));
        return compared + 4;
    }
}
