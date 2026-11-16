// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title VenueOracle
/// @notice Outcome of one venue contract (weather market + place + line + window), keyed by
///         `contractId = keccak256(contractKey)`. Same design as the v0 OracleAdapter: an allow-listed
///         reporter signs a report, anyone posts it, a dispute window runs, then anyone finalizes.
/// @dev Life of a contract id:
///      - the escrow registers it with the time its window ends, at the first trade;
///      - from `windowEnd` a signed report may be posted; a newer revision may replace it until finalize;
///      - `finalize` works once `disputeWindow` has passed since the latest post;
///      - a report may say "void" (too much weather data missing); the contract then finalizes void;
///      - if nothing is posted by `windowEnd + voidGrace`, anyone may void it.
contract VenueOracle is Ownable2Step, EIP712 {
    enum Status {
        None,
        Posted,
        Final,
        Void
    }

    struct Report {
        bytes32 contractId;
        int256 value; // the reading, times 1e6
        bool hit; // YES pays
        bool isVoid; // the reading cannot be judged: refund everyone
        uint16 revision;
        uint64 asOf; // when the reporter read the source
    }

    struct Outcome {
        uint64 windowEnd;
        uint64 postedAt;
        uint64 asOf;
        uint16 revision;
        Status status;
        bool hit;
        bool voidReported;
        int256 value;
    }

    bytes32 public constant REPORT_TYPEHASH =
        keccak256("Report(bytes32 contractId,int256 value,bool hit,bool isVoid,uint16 revision,uint64 asOf)");

    uint8 public constant PENDING = 0;
    uint8 public constant HIT = 1;
    uint8 public constant MISS = 2;
    uint8 public constant VOID = 3;

    uint64 public immutable disputeWindow;
    uint64 public immutable voidGrace;
    address public registrar; // the escrow
    mapping(address => bool) public isReporter;
    mapping(bytes32 => Outcome) internal _outcome;

    event RegistrarSet(address registrar);
    event ReporterSet(address indexed reporter, bool allowed);
    event Registered(bytes32 indexed contractId, uint64 windowEnd);
    event Posted(bytes32 indexed contractId, int256 value, bool hit, bool isVoid, uint16 revision, uint64 asOf, address reporter);
    event Finalized(bytes32 indexed contractId, uint8 result, int256 value);
    event Voided(bytes32 indexed contractId);

    error NotRegistrar();
    error BadConfig();
    error WindowMismatch();
    error WindowOver();
    error NotRegistered();
    error AlreadyFinal();
    error WindowNotOver();
    error AsOfInFuture();
    error RevisionNotNewer();
    error BadSigner();
    error NothingPosted();
    error AlreadyPosted();
    error TooEarly();

    constructor(address owner_, uint64 disputeWindow_, uint64 voidGrace_) Ownable(owner_) EIP712("ceraunic-venue-oracle", "1") {
        if (disputeWindow_ == 0) revert BadConfig();
        disputeWindow = disputeWindow_;
        voidGrace = voidGrace_;
    }

    // ---- admin ----

    function setRegistrar(address registrar_) external onlyOwner {
        registrar = registrar_;
        emit RegistrarSet(registrar_);
    }

    function setReporter(address reporter, bool allowed) external onlyOwner {
        isReporter[reporter] = allowed;
        emit ReporterSet(reporter, allowed);
    }

    // ---- life of a contract id ----

    /// @notice Called by the escrow at every trade. The first call fixes the window end; later calls must agree.
    ///         No trade once the window is over.
    function register(bytes32 contractId, uint64 windowEnd) external {
        if (msg.sender != registrar) revert NotRegistrar();
        Outcome storage o = _outcome[contractId];
        if (windowEnd <= block.timestamp) revert WindowOver();
        if (o.windowEnd == 0) {
            o.windowEnd = windowEnd;
            emit Registered(contractId, windowEnd);
        } else if (o.windowEnd != windowEnd) {
            revert WindowMismatch();
        }
    }

    function post(Report calldata r, bytes calldata signature) external {
        Outcome storage o = _outcome[r.contractId];
        if (o.windowEnd == 0) revert NotRegistered();
        if (o.status == Status.Final || o.status == Status.Void) revert AlreadyFinal();
        if (r.asOf < o.windowEnd) revert WindowNotOver();
        if (r.asOf > block.timestamp) revert AsOfInFuture();
        if (o.status == Status.Posted && r.revision <= o.revision) revert RevisionNotNewer();
        address signer = ECDSA.recover(reportDigest(r), signature);
        if (!isReporter[signer]) revert BadSigner();
        o.status = Status.Posted;
        o.postedAt = uint64(block.timestamp);
        o.asOf = r.asOf;
        o.revision = r.revision;
        o.hit = r.hit;
        o.voidReported = r.isVoid;
        o.value = r.value;
        emit Posted(r.contractId, r.value, r.hit, r.isVoid, r.revision, r.asOf, signer);
    }

    function finalize(bytes32 contractId) external {
        Outcome storage o = _outcome[contractId];
        if (o.status == Status.Final || o.status == Status.Void) revert AlreadyFinal();
        if (o.status != Status.Posted) revert NothingPosted();
        if (block.timestamp < o.postedAt + disputeWindow) revert TooEarly();
        o.status = o.voidReported ? Status.Void : Status.Final;
        emit Finalized(contractId, resolved(contractId), o.value);
    }

    /// @notice Nothing was posted in time: void the contract so the escrow can refund.
    function voidUnreported(bytes32 contractId) external {
        Outcome storage o = _outcome[contractId];
        if (o.windowEnd == 0) revert NotRegistered();
        if (o.status == Status.Posted) revert AlreadyPosted();
        if (o.status != Status.None) revert AlreadyFinal();
        if (block.timestamp < uint256(o.windowEnd) + voidGrace) revert TooEarly();
        o.status = Status.Void;
        emit Voided(contractId);
    }

    // ---- views ----

    /// @return PENDING (0), HIT (1), MISS (2) or VOID (3). The escrow settles only on 1, 2 or 3.
    function resolved(bytes32 contractId) public view returns (uint8) {
        Outcome storage o = _outcome[contractId];
        if (o.status == Status.Void) return VOID;
        if (o.status == Status.Final) return o.hit ? HIT : MISS;
        return PENDING;
    }

    function outcome(bytes32 contractId) external view returns (Outcome memory) {
        return _outcome[contractId];
    }

    function reportDigest(Report calldata r) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(REPORT_TYPEHASH, r)));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
