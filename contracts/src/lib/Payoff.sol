// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Payoff
/// @notice The scalar unit (docs/SPEC.md section 2). One unit on market (indexId, day, lo, hi) pays
///         the long L(x) and the short UNIT - L(x), so a long/short pair pays exactly UNIT.
/// @dev Same expression as wi.engine.units.L: 0 if x <= lo, UNIT if x >= hi, else
///      (x - lo) * UNIT / (hi - lo) with truncating division (quotient > 0, so it equals floor).
library Payoff {
    uint256 internal constant UNIT = 1_000_000;
    uint256 internal constant TICK = 10_000;

    error BadRange();

    function L(int64 x, int64 lo, int64 hi) internal pure returns (uint256) {
        if (lo >= hi) revert BadRange();
        if (x <= lo) return 0;
        if (x >= hi) return UNIT;
        // int256 cannot overflow: |x - lo| < 2^65, times 1e6 < 2^85.
        return uint256((int256(x) - int256(lo)) * int256(UNIT) / (int256(hi) - int256(lo)));
    }

    /// @notice longQty * L + shortQty * (UNIT - L). qty up to 2^128 - 1 fits in uint256.
    function payout(uint256 longQty, uint256 shortQty, uint256 l) internal pure returns (uint256) {
        return longQty * l + shortQty * (UNIT - l);
    }
}
