// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title ClpVault
/// @notice The one pool behind every house quote of the venue (apps/venue/src/vault.js on chain).
/// @dev Rules, in the engine's words:
///      - One pool, one share. A share has 6 decimals and starts at 1 unit of the asset.
///      - value = cash + premiums held in escrow on open house positions - the modelled value of what those
///        positions are owed. The model lives off chain: the house quoter posts that last number (`setMark`).
///        A deposit or a withdrawal payment needs a mark at least as new as the book.
///      - Full collateral: locked per contract = max(YES sold, NO sold), so opposite sides net.
///      - Only the escrow moves vault money, and only on a quote signed by the house quoter. On-chain caps:
///        one contract may lock at most 2% of value; total locked may never pass cash.
///      - Approved depositors only, until `publicDeposits` is switched on. A cap on value.
///      - A withdrawal waits 4 days (counted in whole UTC days, like the engine's clock), is paid at the share
///        price of the day it is paid, in whole cents, and only from cash that is not locked.
///      Share maths uses a virtual offset (one share-unit against one asset-unit, both scaled down by 1e12), so
///      an empty vault has a price and the offset can never move a result by a cent. `cash` is counted by the
///      vault, not read from the token balance, so sending tokens to the vault does not move the share price.
contract ClpVault is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Holding {
        uint128 yes; // payout the house has sold on the YES side
        uint128 no;
    }

    struct Withdrawal {
        address account;
        uint64 claimableAt;
        uint256 shares;
    }

    uint256 public constant LOCKUP_DAYS = 4;
    uint256 public constant CONTRACT_CAP_BPS = 200; // 2% of value
    uint256 internal constant BPS = 10_000;
    uint256 internal constant K = 1e12; // virtual offset scale
    uint256 internal constant FINE = 1e6; // withdrawals are worked out to 1e-6 of an asset unit, then cut to cents

    IERC20 public immutable asset;
    uint256 public immutable CENT; // asset units in one cent

    address public escrow;
    address public houseQuoter;
    uint256 public cap;
    bool public publicDeposits;
    mapping(address => bool) public approvedDepositor;

    uint256 public cash;
    uint256 public premiumsHeld;
    uint256 public lockedTotal;
    uint256 public owedMark;
    uint64 public bookEpoch; // +1 each time a house position enters or leaves
    uint64 public markEpoch; // the book epoch the mark was posted at

    uint256 public totalShares;
    mapping(address => uint256) public sharesOf; // shares waiting in a withdrawal are still counted here
    mapping(address => uint256) public pendingSharesOf;
    mapping(bytes32 => Holding) internal _holdings;
    Withdrawal[] internal _withdrawals;
    uint256 public withdrawHead; // every request before this index is fully paid

    event EscrowSet(address escrow);
    event HouseQuoterSet(address quoter);
    event CapSet(uint256 cap);
    event PublicDepositsSet(bool open);
    event DepositorSet(address indexed account, bool approved);
    event Deposited(address indexed account, uint256 assets, uint256 shares);
    event WithdrawRequested(uint256 indexed requestId, address indexed account, uint256 shares, uint64 claimableAt);
    event WithdrawPaid(uint256 indexed requestId, address indexed account, uint256 assets, uint256 shares, uint256 remainingShares);
    event Marked(uint256 owed, uint64 epoch);
    event Committed(bytes32 indexed contractId, bool isYes, uint256 size, uint256 premium, uint256 locked);
    event Resolved(bytes32 indexed contractId, bool isYes, uint256 size, uint256 premium, uint256 cashIn, uint256 cashOut);

    error NotEscrow();
    error NotHouseQuoter();
    error EscrowAlreadySet();
    error NotAllowed();
    error BadAmount();
    error MarkStale();
    error MarkTooHigh();
    error OverCap();
    error OverContractCap();
    error LockedMoney();
    error NotEnoughShares();
    error CashNotReceived();

    modifier onlyEscrow() {
        if (msg.sender != escrow) revert NotEscrow();
        _;
    }

    constructor(IERC20 asset_, address owner_, address houseQuoter_, uint256 cap_) Ownable(owner_) {
        asset = asset_;
        CENT = 10 ** (IERC20Metadata(address(asset_)).decimals() - 2);
        houseQuoter = houseQuoter_;
        cap = cap_;
    }

    // ---- admin ----

    function setEscrow(address escrow_) external onlyOwner {
        if (escrow != address(0)) revert EscrowAlreadySet();
        escrow = escrow_;
        emit EscrowSet(escrow_);
    }

    function setHouseQuoter(address quoter) external onlyOwner {
        houseQuoter = quoter;
        emit HouseQuoterSet(quoter);
    }

    function setCap(uint256 cap_) external onlyOwner {
        cap = cap_;
        emit CapSet(cap_);
    }

    function setPublicDeposits(bool open) external onlyOwner {
        publicDeposits = open;
        emit PublicDepositsSet(open);
    }

    function setDepositor(address account, bool approved) external onlyOwner {
        approvedDepositor[account] = approved;
        emit DepositorSet(account, approved);
    }

    // ---- value ----

    function value() public view returns (uint256) {
        uint256 gross = cash + premiumsHeld;
        return gross > owedMark ? gross - owedMark : 0;
    }

    /// @notice Cash that is not locked behind a position. Withdrawals are paid from this only.
    function free() public view returns (uint256) {
        return cash > lockedTotal ? cash - lockedTotal : 0;
    }

    function markFresh() public view returns (bool) {
        return markEpoch == bookEpoch;
    }

    /// @notice The house quoter posts the modelled value of what open house positions are owed.
    function setMark(uint256 owed) external {
        if (msg.sender != houseQuoter) revert NotHouseQuoter();
        if (owed > lockedTotal) revert MarkTooHigh();
        owedMark = owed;
        markEpoch = bookEpoch;
        emit Marked(owed, bookEpoch);
    }

    // ---- deposits and withdrawals ----

    function mayDeposit(address account) public view returns (bool) {
        return publicDeposits || approvedDepositor[account];
    }

    function deposit(uint256 assets) external nonReentrant returns (uint256 shares) {
        if (!mayDeposit(msg.sender)) revert NotAllowed();
        if (assets < 100 * CENT || assets % CENT != 0) revert BadAmount();
        if (!markFresh()) revert MarkStale();
        uint256 v = value();
        if (v + assets > cap) revert OverCap();
        shares = _divRound(assets * (totalShares * K + 1), v * K + 1);
        cash += assets;
        totalShares += shares;
        sharesOf[msg.sender] += shares;
        asset.safeTransferFrom(msg.sender, address(this), assets);
        emit Deposited(msg.sender, assets, shares);
    }

    function availableShares(address account) public view returns (uint256) {
        return sharesOf[account] - pendingSharesOf[account];
    }

    function requestWithdraw(uint256 shares) external returns (uint256 requestId) {
        if (shares == 0 || shares > availableShares(msg.sender)) revert NotEnoughShares();
        uint64 claimableAt = uint64((block.timestamp / 1 days + LOCKUP_DAYS) * 1 days);
        pendingSharesOf[msg.sender] += shares;
        requestId = _withdrawals.length;
        _withdrawals.push(Withdrawal(msg.sender, claimableAt, shares));
        emit WithdrawRequested(requestId, msg.sender, shares, claimableAt);
    }

    /// @notice What `shares` are worth now, cut to whole cents.
    function assetsFor(uint256 shares) public view returns (uint256) {
        if (totalShares == 0) return 0;
        uint256 fine = _divRound(shares * FINE * (value() * K + 1), totalShares * K + 1);
        return fine / (FINE * CENT) * CENT;
    }

    /// @notice Pay withdrawals that are due, oldest first, from free cash only. A request that cannot be paid in
    ///         full is paid in part and keeps its place. Anyone may call. Looks at up to `max` requests.
    function processWithdrawals(uint256 max) external nonReentrant returns (uint256 paidTotal) {
        if (!markFresh()) revert MarkStale();
        uint256 end = _withdrawals.length;
        if (max < end - withdrawHead) end = withdrawHead + max;
        for (uint256 i = withdrawHead; i < end; i++) {
            Withdrawal storage w = _withdrawals[i];
            if (w.shares == 0) continue;
            if (w.claimableAt > block.timestamp) break; // same lock-up for all, so the rest are not due either
            uint256 due = assetsFor(w.shares);
            uint256 room = free();
            uint256 pay = due < room ? due : room / CENT * CENT;
            if (pay == 0) continue;
            uint256 burned = pay == due ? w.shares : _divRound(w.shares * pay, due);
            cash -= pay;
            totalShares -= burned;
            sharesOf[w.account] -= burned;
            pendingSharesOf[w.account] -= burned;
            w.shares -= burned;
            paidTotal += pay;
            asset.safeTransfer(w.account, pay);
            emit WithdrawPaid(i, w.account, pay, burned, w.shares);
        }
        uint256 head = withdrawHead;
        while (head < _withdrawals.length && _withdrawals[head].shares == 0) head++;
        withdrawHead = head;
    }

    // ---- house positions (escrow only) ----

    /// @notice The house sells `size` of payout on one side of a contract for `premium`, which the escrow holds.
    ///         The escrow has checked the house quoter's signature. Locks max(YES sold, NO sold) and checks the caps.
    function commit(bytes32 contractId, bool isYes, uint256 size, uint256 premium) external onlyEscrow {
        Holding storage h = _holdings[contractId];
        uint256 before = _lock(h);
        if (isYes) h.yes += uint128(size);
        else h.no += uint128(size);
        uint256 locked = _lock(h);
        if (locked > before) {
            lockedTotal += locked - before;
            if (locked * BPS > value() * CONTRACT_CAP_BPS) revert OverContractCap();
            if (lockedTotal > cash) revert LockedMoney();
        }
        premiumsHeld += premium;
        bookEpoch++;
        emit Committed(contractId, isYes, size, premium, locked);
    }

    /// @notice A house position leaves the book (settled, void or closed early). `cashIn` is what the escrow has
    ///         just sent to the vault; `cashOut` is what the vault pays to `to`. Locked money is never paid out.
    function resolve(bytes32 contractId, bool isYes, uint256 size, uint256 premium, uint256 cashIn, uint256 cashOut, address to)
        external
        onlyEscrow
        nonReentrant
    {
        Holding storage h = _holdings[contractId];
        uint256 before = _lock(h);
        if (isYes) h.yes -= uint128(size);
        else h.no -= uint128(size);
        lockedTotal -= before - _lock(h);
        premiumsHeld -= premium;
        if (owedMark > lockedTotal) owedMark = lockedTotal;
        bookEpoch++;
        if (cashIn > 0) _take(cashIn);
        if (cashOut > 0) {
            cash -= cashOut;
            if (cash < lockedTotal) revert LockedMoney();
            asset.safeTransfer(to, cashOut);
        }
        emit Resolved(contractId, isYes, size, premium, cashIn, cashOut);
    }

    /// @notice The vault's share of a fee, already sent by the escrow.
    function creditFee(uint256 amount) external onlyEscrow {
        _take(amount);
    }

    /// @notice A position that was not the vault's went void: the vault gives back the fee share it was sent.
    function returnFee(uint256 amount, address to) external onlyEscrow nonReentrant {
        if (amount == 0) return;
        cash -= amount;
        if (cash < lockedTotal) revert LockedMoney();
        asset.safeTransfer(to, amount);
    }

    // ---- views ----

    function holding(bytes32 contractId) external view returns (uint256 yes, uint256 no, uint256 locked) {
        Holding storage h = _holdings[contractId];
        return (h.yes, h.no, _lock(h));
    }

    function withdrawal(uint256 requestId) external view returns (Withdrawal memory) {
        return _withdrawals[requestId];
    }

    function withdrawalCount() external view returns (uint256) {
        return _withdrawals.length;
    }

    // ---- internals ----

    function _take(uint256 amount) internal {
        cash += amount;
        if (asset.balanceOf(address(this)) < cash) revert CashNotReceived();
    }

    function _lock(Holding storage h) internal view returns (uint256) {
        return h.yes > h.no ? h.yes : h.no;
    }

    function _divRound(uint256 a, uint256 b) internal pure returns (uint256) {
        return (a + b / 2) / b;
    }
}
