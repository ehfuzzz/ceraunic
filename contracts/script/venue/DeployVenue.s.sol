// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../../src/MockUSDC.sol";
import {ClpVault} from "../../src/venue/ClpVault.sol";
import {VenueOracle} from "../../src/venue/VenueOracle.sol";
import {VenueEscrow} from "../../src/venue/VenueEscrow.sol";
import {VenueLens} from "../../src/venue/VenueLens.sol";

/// @notice Deploys and wires the venue contracts (test money only), then writes
///         deployments/<VENUE_BOOK or venue-<chainId>>.json. Steps for the owner: RUNBOOK-VENUE.md.
/// @dev The signer comes from the command line (`--account <keystore>` on a test network, `--unlocked` on a
///      local anvil). No key is read here. Roles are ADDRESSES passed by environment; each defaults to the deployer:
///        QUOTER          signs house quotes and posts the vault mark
///        MATCH_OPERATOR  signs matches between two takers
///        REPORTER        signs oracle reports
///        TREASURY        receives the treasury's fee share
///        DEPOSITORS      comma-separated addresses that may deposit into the vault
///        MAKERS          comma-separated outside makers; MAKER_QUOTERS the key address that signs for each
///      Numbers: DISPUTE_WINDOW_S (default 24 h), VOID_GRACE_S (72 h), VAULT_CAP (2,000,000 test dollars, in
///      token units), PUBLIC_DEPOSITS (false). USDC: an existing 6-decimal test token; left out, a MockUSDC is deployed.
contract DeployVenue is Script {
    address internal deployer;
    address internal quoter;
    address internal operator;
    address internal reporter;
    address internal treasury;
    address internal token;
    bool internal mock;
    VenueOracle internal oracle;
    ClpVault internal vault;
    VenueEscrow internal escrow;
    VenueLens internal lens;

    function run() external {
        vm.startBroadcast();
        (, deployer,) = vm.readCallers();
        quoter = vm.envOr("QUOTER", deployer);
        operator = vm.envOr("MATCH_OPERATOR", deployer);
        reporter = vm.envOr("REPORTER", deployer);
        treasury = vm.envOr("TREASURY", deployer);
        _create();
        _wire();
        vm.stopBroadcast();
        _write();
    }

    function _create() internal {
        token = vm.envOr("USDC", address(0));
        mock = token == address(0);
        if (mock) token = address(new MockUSDC());
        oracle = new VenueOracle(
            deployer, uint64(vm.envOr("DISPUTE_WINDOW_S", uint256(24 hours))), uint64(vm.envOr("VOID_GRACE_S", uint256(72 hours)))
        );
        vault = new ClpVault(IERC20(token), deployer, quoter, vm.envOr("VAULT_CAP", uint256(2_000_000e6)));
        escrow = new VenueEscrow(IERC20(token), vault, oracle, deployer, treasury, operator);
        lens = new VenueLens(escrow);
    }

    function _wire() internal {
        address[] memory none = new address[](0);
        address[] memory depositors = vm.envOr("DEPOSITORS", ",", none);
        address[] memory makers = vm.envOr("MAKERS", ",", none);
        address[] memory makerQuoters = vm.envOr("MAKER_QUOTERS", ",", none);
        require(makers.length == makerQuoters.length, "MAKERS and MAKER_QUOTERS must be the same length");
        vault.setEscrow(address(escrow));
        oracle.setRegistrar(address(escrow));
        oracle.setReporter(reporter, true);
        if (vm.envOr("PUBLIC_DEPOSITS", false)) vault.setPublicDeposits(true);
        for (uint256 i = 0; i < depositors.length; i++) {
            vault.setDepositor(depositors[i], true);
        }
        for (uint256 i = 0; i < makers.length; i++) {
            escrow.setMaker(makers[i], makerQuoters[i]);
        }
    }

    function _write() internal {
        string memory o = "venue";
        vm.serializeUint(o, "chainId", block.chainid);
        vm.serializeUint(o, "startBlock", block.number);
        vm.serializeAddress(o, "deployer", deployer);
        vm.serializeBool(o, "mockUsdc", mock);
        vm.serializeAddress(o, "usdc", token);
        vm.serializeAddress(o, "oracle", address(oracle));
        vm.serializeAddress(o, "vault", address(vault));
        vm.serializeAddress(o, "escrow", address(escrow));
        vm.serializeAddress(o, "lens", address(lens));
        vm.serializeAddress(o, "quoter", quoter);
        vm.serializeAddress(o, "matchOperator", operator);
        vm.serializeAddress(o, "reporter", reporter);
        string memory out = vm.serializeAddress(o, "treasury", treasury);
        string memory name = vm.envOr("VENUE_BOOK", string.concat("venue-", vm.toString(block.chainid)));
        string memory path = string.concat(vm.projectRoot(), "/deployments/", name, ".json");
        vm.writeJson(out, path);
        console.log("venue contracts written to", path);
    }
}
