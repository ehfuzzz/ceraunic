// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ClpVault} from "./ClpVault.sol";
import {VenueEscrow} from "./VenueEscrow.sol";

/// @title VenueLens
/// @notice Read-only. One call returns the money ledgers the venue engine keeps, so a server can compare.
contract VenueLens {
    IERC20 public immutable asset;
    ClpVault public immutable vault;
    VenueEscrow public immutable escrow;

    constructor(VenueEscrow escrow_) {
        escrow = escrow_;
        vault = escrow_.vault();
        asset = escrow_.asset();
    }

    /// @notice Everything an address owns in the venue: its tokens, what it has funded behind open positions as
    ///         a maker, and fee shares held or claimable for it.
    function wealth(address who) public view returns (uint256) {
        return asset.balanceOf(who) + escrow.makerHeld(who) + escrow.feesPending(who) + escrow.claimable(who);
    }

    /// @return wealths `wealth` of each address, in order
    /// @return core [escrow premiums + match pools, vault cash, vault locked, vault value, vault shares,
    ///              vault premiums held, vault mark, escrow token balance, vault token balance]
    function snapshot(address[] calldata who) external view returns (uint256[] memory wealths, uint256[9] memory core) {
        wealths = new uint256[](who.length);
        for (uint256 i = 0; i < who.length; i++) {
            wealths[i] = wealth(who[i]);
        }
        core[0] = escrow.premiumsHeld() + escrow.matchPoolTotal();
        core[1] = vault.cash();
        core[2] = vault.lockedTotal();
        core[3] = vault.value();
        core[4] = vault.totalShares();
        core[5] = vault.premiumsHeld();
        core[6] = vault.owedMark();
        core[7] = asset.balanceOf(address(escrow));
        core[8] = asset.balanceOf(address(vault));
    }
}
