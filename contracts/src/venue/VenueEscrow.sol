// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ClpVault} from "./ClpVault.sol";
import {VenueOracle} from "./VenueOracle.sol";

/// @title VenueEscrow
/// @notice Positions of the venue, traded by firm signed quote (apps/venue/src/venue.js on chain).
/// @dev A venue contract is a weather market + place + line + window; `contractId = keccak256(contractKey)`.
///      A position pays `size` to its holder if its side wins and nothing if it loses.
///
///      Who stands behind a position (its `counter`):
///      - the vault: the taker's price sits here; the vault locks the payout and pays the rest if the taker wins;
///      - an outside maker: the taker's price and the maker's `size - price` both sit here (full collateral);
///      - nobody (a match): two takers hold opposite sides; their two prices are the whole payout.
///
///      Quotes. `open` takes one EIP-712 `Quote`, single use, dead after `deadline`:
///      - vault or maker trade: signed by that maker's quoter key and sent by the taker;
///      - match: signed by the venue's match operator and sent by one of the two takers. The other taker's
///        consent is its token allowance to this contract (its resting order lives off chain).
///      `close` takes a `CloseQuote` signed by the quoter of whoever stands behind the position.
///
///      Fees. A taker pays its fee on top of its price. The vault's share goes to the vault at once; the
///      treasury's and the partner's shares wait here until the position ends, because a void refunds price
///      and fee. Then they can be claimed. Split: 30% to the partner if there is one, then half of the rest
///      to the vault (rounded down) and the rest to the treasury, all in whole cents.
///
///      Every amount must be a whole number of cents. Pause stops new positions only.
contract VenueEscrow is Ownable2Step, Pausable, ReentrancyGuard, EIP712 {
    using SafeERC20 for IERC20;

    struct Quote {
        bytes32 contractId;
        address yesParty;
        address noParty;
        uint256 size; // payout
        uint256 yesPays; // yesPays + noPays == size
        uint256 noPays;
        uint256 yesFee; // fee a taker pays on top; zero for the vault or a maker
        uint256 noFee;
        address partner; // earns a share of the sender's fee; zero for none
        uint64 windowEnd; // when the contract's window is over and it can be reported
        uint64 deadline;
        uint256 nonce;
    }

    struct CloseQuote {
        uint256 positionId;
        uint256 gross; // what the counter pays for the position
        uint256 fee; // taken from `gross`
        uint64 deadline;
        uint256 nonce;
    }

    enum Status {
        None,
        Open,
        Closed,
        Settled,
        Void
    }

    struct Position {
        address holder;
        bool isYes;
        Status status;
        address counter; // the vault, a maker, or zero for a match
        bytes32 contractId;
        uint128 size;
        uint128 premium; // what the holder paid, held here
        address partner;
        uint80 feeVault;
        uint80 feeTreasury;
        uint80 feePartner;
    }

    struct Progress {
        uint8 phase; // 0: losers and voids, 1: winners, 2: done
        uint64 cursor;
    }

    bytes32 public constant QUOTE_TYPEHASH = keccak256(
        "Quote(bytes32 contractId,address yesParty,address noParty,uint256 size,uint256 yesPays,uint256 noPays,uint256 yesFee,uint256 noFee,address partner,uint64 windowEnd,uint64 deadline,uint256 nonce)"
    );
    bytes32 public constant CLOSE_TYPEHASH =
        keccak256("CloseQuote(uint256 positionId,uint256 gross,uint256 fee,uint64 deadline,uint256 nonce)");
    uint256 public constant PARTNER_FEE_BPS = 3000;
    uint256 public constant MAX_FEE_BPS = 100; // a fee is at most 1% of the price, plus one cent of rounding
    uint256 internal constant BPS = 10_000;

    IERC20 public immutable asset;
    ClpVault public immutable vault;
    VenueOracle public immutable oracle;
    uint256 public immutable CENT;

    address public immutable treasury;
    address public matchOperator;
    mapping(address => address) public makerQuoter; // maker -> the key that signs its quotes; zero: not a maker

    uint256 public positionCount;
    mapping(uint256 => Position) internal _positions;
    mapping(bytes32 => uint256[]) internal _byContract;
    mapping(bytes32 => Progress) public progress;
    mapping(bytes32 => bool) public quoteUsed;

    // What the token balance of this contract is made of.
    uint256 public premiumsHeld; // prices paid by holders of open positions
    uint256 public makerHeldTotal; // makers' `size - price` behind open positions
    uint256 public matchPoolTotal; // prices of lost matched positions, waiting for the winners
    uint256 public feesPendingTotal; // treasury and partner fee shares of open positions
    uint256 public claimableTotal;
    mapping(address => uint256) public makerHeld;
    mapping(bytes32 => uint256) public matchPool;
    mapping(address => uint256) public feesPending;
    mapping(address => uint256) public claimable;

    event MatchOperatorSet(address operator);
    event MakerSet(address indexed maker, address quoter);
    event Opened(
        uint256 indexed positionId, bytes32 indexed contractId, address indexed holder, address counter, bool isYes, uint256 size, uint256 premium, uint256 fee
    );
    event Closed(uint256 indexed positionId, uint256 gross, uint256 fee);
    event PositionSettled(uint256 indexed positionId, uint8 result, uint256 paid);
    event ContractSettled(bytes32 indexed contractId, uint8 result);
    event FeesClaimed(address indexed account, uint256 amount);

    error Expired();
    error QuoteUsed();
    error BadAmounts();
    error BadParties();
    error BadSigner();
    error NotTaker();
    error FeeTooHigh();
    error NotOpen();
    error NotHolder();
    error NotFinal();
    error AlreadyFinal();
    error NothingToClaim();

    constructor(IERC20 asset_, ClpVault vault_, VenueOracle oracle_, address owner_, address treasury_, address matchOperator_)
        Ownable(owner_)
        EIP712("ceraunic-venue", "1")
    {
        asset = asset_;
        vault = vault_;
        oracle = oracle_;
        CENT = vault_.CENT();
        treasury = treasury_;
        matchOperator = matchOperator_;
    }

    // ---- admin ----

    function setMatchOperator(address operator) external onlyOwner {
        matchOperator = operator;
        emit MatchOperatorSet(operator);
    }

    /// @notice List an outside maker with the key that signs its quotes. A zero quoter removes it.
    function setMaker(address maker, address quoter) external onlyOwner {
        if (maker == address(vault) || maker == address(0)) revert BadParties();
        makerQuoter[maker] = quoter;
        emit MakerSet(maker, quoter);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ---- open ----

    function open(Quote calldata q, bytes calldata signature) external whenNotPaused nonReentrant returns (uint256 positionId) {
        return _open(q, signature);
    }

    /// @notice A bundle: every leg opens or none does.
    function openBatch(Quote[] calldata quotes, bytes[] calldata signatures) external whenNotPaused nonReentrant returns (uint256 firstId) {
        if (quotes.length == 0 || quotes.length != signatures.length) revert BadAmounts();
        firstId = positionCount + 1;
        for (uint256 i = 0; i < quotes.length; i++) {
            _open(quotes[i], signatures[i]);
        }
    }

    function _open(Quote calldata q, bytes calldata signature) internal returns (uint256 positionId) {
        if (block.timestamp > q.deadline) revert Expired();
        if (q.size == 0 || q.yesPays + q.noPays != q.size) revert BadAmounts();
        if (q.size > type(uint128).max || q.yesPays % CENT != 0 || q.noPays % CENT != 0 || q.yesFee % CENT != 0 || q.noFee % CENT != 0) {
            revert BadAmounts();
        }
        if (q.yesParty == q.noParty || q.yesParty == address(0) || q.noParty == address(0)) revert BadParties();
        bytes32 digest = quoteDigest(q);
        if (quoteUsed[digest]) revert QuoteUsed();
        quoteUsed[digest] = true;
        address signer = ECDSA.recover(digest, signature);

        bool yesIsMaker = isMaker(q.yesParty);
        bool noIsMaker = isMaker(q.noParty);
        if (yesIsMaker && noIsMaker) revert BadParties();
        oracle.register(q.contractId, q.windowEnd);

        if (!yesIsMaker && !noIsMaker) {
            // A match between two takers. The partner earns on the sender's fee only.
            if (signer != matchOperator) revert BadSigner();
            if (msg.sender != q.yesParty && msg.sender != q.noParty) revert NotTaker();
            positionId = _take(q, true, address(0), msg.sender == q.yesParty ? q.partner : address(0));
            _take(q, false, address(0), msg.sender == q.noParty ? q.partner : address(0));
            return positionId;
        }

        address maker = yesIsMaker ? q.yesParty : q.noParty;
        bool takerIsYes = noIsMaker;
        if (signer != quoterOf(maker)) revert BadSigner();
        if (msg.sender != (takerIsYes ? q.yesParty : q.noParty)) revert NotTaker();
        if ((yesIsMaker ? q.yesFee : q.noFee) != 0) revert BadAmounts();
        positionId = _take(q, takerIsYes, maker, q.partner);
        uint256 premium = takerIsYes ? q.yesPays : q.noPays;
        if (maker == address(vault)) {
            vault.commit(q.contractId, takerIsYes, q.size, premium);
        } else {
            uint256 funded = q.size - premium;
            makerHeld[maker] += funded;
            makerHeldTotal += funded;
            asset.safeTransferFrom(maker, address(this), funded);
        }
    }

    /// @dev Pull the price and fee of the taker on one side of a quote and record its position.
    function _take(Quote calldata q, bool isYes, address counter, address partner) internal returns (uint256 positionId) {
        address holder = isYes ? q.yesParty : q.noParty;
        uint256 premium = isYes ? q.yesPays : q.noPays;
        uint256 fee = isYes ? q.yesFee : q.noFee;
        if (fee * BPS > premium * MAX_FEE_BPS + CENT * BPS) revert FeeTooHigh();
        positionId = ++positionCount;
        _byContract[q.contractId].push(positionId);
        premiumsHeld += premium;
        asset.safeTransferFrom(holder, address(this), premium + fee);
        _record(positionId, q.contractId, holder, counter, isYes, q.size, premium, partner);
        _bookFee(positionId, fee, partner);
        emit Opened(positionId, q.contractId, holder, counter, isYes, q.size, premium, fee);
    }

    function _record(uint256 positionId, bytes32 contractId, address holder, address counter, bool isYes, uint256 size, uint256 premium, address partner)
        internal
    {
        Position storage p = _positions[positionId];
        p.holder = holder;
        p.isYes = isYes;
        p.status = Status.Open;
        p.counter = counter;
        p.contractId = contractId;
        p.size = uint128(size);
        p.premium = uint128(premium);
        p.partner = partner;
    }

    /// @dev Split an opening fee: the vault's share goes now, the rest is held until the position ends.
    function _bookFee(uint256 positionId, uint256 fee, address partner) internal {
        if (fee == 0) return;
        (uint256 toPartner, uint256 toVault, uint256 toTreasury) = splitFee(fee, partner);
        Position storage p = _positions[positionId];
        p.feeVault = uint80(toVault);
        p.feeTreasury = uint80(toTreasury);
        p.feePartner = uint80(toPartner);
        _holdFee(treasury, toTreasury);
        _holdFee(partner, toPartner);
        _feeToVault(toVault);
    }

    // ---- close early ----

    /// @notice The holder sells its position back to whoever stands behind it, at a fresh signed price.
    function close(CloseQuote calldata c, bytes calldata signature) external nonReentrant {
        Position storage p = _positions[c.positionId];
        if (p.status != Status.Open) revert NotOpen();
        if (msg.sender != p.holder) revert NotHolder();
        if (p.counter == address(0)) revert BadParties(); // a matched position has nobody to sell back to
        if (block.timestamp > c.deadline) revert Expired();
        if (oracle.resolved(p.contractId) != 0) revert AlreadyFinal();
        if (c.gross > p.size || c.fee > c.gross || c.gross % CENT != 0 || c.fee % CENT != 0) revert BadAmounts();
        if (c.fee * BPS > c.gross * MAX_FEE_BPS + CENT * BPS) revert FeeTooHigh();
        bytes32 digest = closeDigest(c);
        if (quoteUsed[digest]) revert QuoteUsed();
        quoteUsed[digest] = true;
        if (ECDSA.recover(digest, signature) != quoterOf(p.counter)) revert BadSigner();

        uint256 size = p.size;
        uint256 premium = p.premium;
        p.status = Status.Closed;
        premiumsHeld -= premium;
        _releaseFees(p);
        if (p.counter == address(vault)) {
            if (c.gross >= premium) {
                vault.resolve(p.contractId, p.isYes, size, premium, 0, c.gross - premium, address(this));
            } else {
                asset.safeTransfer(address(vault), premium - c.gross);
                vault.resolve(p.contractId, p.isYes, size, premium, premium - c.gross, 0, address(0));
            }
        } else {
            uint256 funded = size - premium;
            makerHeld[p.counter] -= funded;
            makerHeldTotal -= funded;
            asset.safeTransfer(p.counter, size - c.gross);
        }
        (uint256 toPartner, uint256 toVault, uint256 toTreasury) = splitFee(c.fee, p.partner);
        _credit(treasury, toTreasury);
        _credit(p.partner, toPartner);
        _feeToVault(toVault);
        asset.safeTransfer(p.holder, c.gross - c.fee);
        emit Closed(c.positionId, c.gross, c.fee);
    }

    // ---- settle ----

    /// @notice Pay every position of a contract once the oracle is final (or void).
    function settle(bytes32 contractId) external {
        settleSome(contractId, type(uint256).max);
    }

    /// @notice The same in steps of at most `maxSteps` positions, for a contract with many positions. Losing
    ///         and void positions go first, so the vault has every lost price before it pays a winner.
    function settleSome(bytes32 contractId, uint256 maxSteps) public nonReentrant {
        uint8 result = oracle.resolved(contractId);
        if (result == 0) revert NotFinal();
        Progress memory at = progress[contractId];
        uint256[] storage ids = _byContract[contractId];
        while (at.phase < 2 && maxSteps > 0) {
            if (at.cursor == ids.length) {
                at.phase = result == 3 ? 2 : at.phase + 1;
                at.cursor = 0;
                continue;
            }
            uint256 id = ids[at.cursor++];
            Position storage p = _positions[id];
            if (p.status != Status.Open) continue;
            bool wins = result != 3 && p.isYes == (result == 1);
            if (wins != (at.phase == 1)) continue;
            maxSteps--;
            if (result == 3) _refund(id, p);
            else if (wins) _win(id, p, result);
            else _lose(id, p, result);
        }
        progress[contractId] = at;
        if (at.phase == 2) emit ContractSettled(contractId, result);
    }

    function _lose(uint256 id, Position storage p, uint8 result) internal {
        uint256 premium = p.premium;
        p.status = Status.Settled;
        premiumsHeld -= premium;
        _releaseFees(p);
        if (p.counter == address(vault)) {
            asset.safeTransfer(address(vault), premium);
            vault.resolve(p.contractId, p.isYes, p.size, premium, premium, 0, address(0));
        } else if (p.counter == address(0)) {
            matchPool[p.contractId] += premium;
            matchPoolTotal += premium;
        } else {
            uint256 funded = p.size - premium;
            makerHeld[p.counter] -= funded;
            makerHeldTotal -= funded;
            asset.safeTransfer(p.counter, p.size);
        }
        emit PositionSettled(id, result, 0);
    }

    function _win(uint256 id, Position storage p, uint8 result) internal {
        uint256 size = p.size;
        uint256 premium = p.premium;
        uint256 rest = size - premium;
        p.status = Status.Settled;
        premiumsHeld -= premium;
        _releaseFees(p);
        if (p.counter == address(vault)) {
            vault.resolve(p.contractId, p.isYes, size, premium, 0, rest, p.holder);
            asset.safeTransfer(p.holder, premium);
        } else {
            if (p.counter == address(0)) {
                matchPool[p.contractId] -= rest;
                matchPoolTotal -= rest;
            } else {
                makerHeld[p.counter] -= rest;
                makerHeldTotal -= rest;
            }
            asset.safeTransfer(p.holder, size);
        }
        emit PositionSettled(id, result, size);
    }

    /// @dev Void: everyone gets back exactly what it paid, the fee included.
    function _refund(uint256 id, Position storage p) internal {
        uint256 premium = p.premium;
        uint256 heldFee = uint256(p.feeTreasury) + p.feePartner;
        p.status = Status.Void;
        premiumsHeld -= premium;
        feesPending[treasury] -= p.feeTreasury;
        if (p.feePartner > 0) feesPending[p.partner] -= p.feePartner;
        feesPendingTotal -= heldFee;
        if (p.counter == address(vault)) {
            vault.resolve(p.contractId, p.isYes, p.size, premium, 0, p.feeVault, p.holder);
        } else {
            // The vault got its fee share at the trade; it gives it back.
            vault.returnFee(p.feeVault, p.holder);
            if (p.counter != address(0)) {
                uint256 funded = p.size - premium;
                makerHeld[p.counter] -= funded;
                makerHeldTotal -= funded;
                asset.safeTransfer(p.counter, funded);
            }
        }
        asset.safeTransfer(p.holder, premium + heldFee);
        emit PositionSettled(id, 3, premium + heldFee + p.feeVault);
    }

    // ---- fees ----

    /// @notice Split a fee in whole cents: partner 30% (rounded to the nearest cent, half up) if there is a
    ///         partner, then the vault half of the rest (rounded down), the treasury what is left.
    function splitFee(uint256 fee, address partner) public view returns (uint256 toPartner, uint256 toVault, uint256 toTreasury) {
        uint256 cents = fee / CENT;
        uint256 partnerCents = partner == address(0) ? 0 : (cents * PARTNER_FEE_BPS + BPS / 2) / BPS;
        uint256 vaultCents = (cents - partnerCents) / 2;
        return (partnerCents * CENT, vaultCents * CENT, (cents - partnerCents - vaultCents) * CENT);
    }

    function claimFees() external nonReentrant returns (uint256 amount) {
        amount = claimable[msg.sender];
        if (amount == 0) revert NothingToClaim();
        claimable[msg.sender] = 0;
        claimableTotal -= amount;
        asset.safeTransfer(msg.sender, amount);
        emit FeesClaimed(msg.sender, amount);
    }

    function _holdFee(address to, uint256 amount) internal {
        if (amount == 0) return;
        feesPending[to] += amount;
        feesPendingTotal += amount;
    }

    function _credit(address to, uint256 amount) internal {
        if (amount == 0) return;
        claimable[to] += amount;
        claimableTotal += amount;
    }

    /// @dev The position has ended and is not void: its held fee shares are earned.
    function _releaseFees(Position storage p) internal {
        uint256 toTreasury = p.feeTreasury;
        uint256 toPartner = p.feePartner;
        feesPending[treasury] -= toTreasury;
        if (toPartner > 0) feesPending[p.partner] -= toPartner;
        feesPendingTotal -= toTreasury + toPartner;
        _credit(treasury, toTreasury);
        _credit(p.partner, toPartner);
    }

    function _feeToVault(uint256 amount) internal {
        if (amount == 0) return;
        asset.safeTransfer(address(vault), amount);
        vault.creditFee(amount);
    }

    // ---- views ----

    function isMaker(address account) public view returns (bool) {
        return account == address(vault) || makerQuoter[account] != address(0);
    }

    function quoterOf(address maker) public view returns (address) {
        return maker == address(vault) ? vault.houseQuoter() : makerQuoter[maker];
    }

    function position(uint256 positionId) external view returns (Position memory) {
        return _positions[positionId];
    }

    function positionsOf(bytes32 contractId) external view returns (uint256[] memory) {
        return _byContract[contractId];
    }

    /// @notice The five parts of this contract's token balance. Their sum is the balance, always.
    function ledger() external view returns (uint256 premiums, uint256 makers, uint256 matchPools, uint256 pendingFees, uint256 claimables) {
        return (premiumsHeld, makerHeldTotal, matchPoolTotal, feesPendingTotal, claimableTotal);
    }

    function quoteDigest(Quote calldata q) public view returns (bytes32) {
        // Every member is a fixed-size value, so encoding the struct whole is the EIP-712 member-by-member encoding.
        return _hashTypedDataV4(keccak256(abi.encode(QUOTE_TYPEHASH, q)));
    }

    function closeDigest(CloseQuote calldata c) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(CLOSE_TYPEHASH, c)));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
