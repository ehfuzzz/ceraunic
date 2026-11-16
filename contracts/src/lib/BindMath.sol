// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @title BindMath
/// @notice Downsizing at bind (SPEC 6.3). All floors, so rounding favours the buyer on the refund.
library BindMath {
    /// @dev h = the house residual order's qty (0 = no residual leg); fill = its auction fill.
    function boundUnits(uint256 units, uint256 fill, uint256 h) internal pure returns (uint256) {
        return h == 0 ? units : Math.mulDiv(units, fill, h);
    }

    function split(uint256 premium, uint256 fee, uint256 units, uint256 bound)
        internal
        pure
        returns (uint256 kept, uint256 refund, uint256 keptFee, uint256 toPool)
    {
        kept = Math.mulDiv(premium, bound, units);
        refund = premium - kept;
        keptFee = Math.mulDiv(fee, bound, units);
        toPool = kept - keptFee;
    }
}
