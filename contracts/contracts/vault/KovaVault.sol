// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {KovaFHEConfig} from "../config/KovaFHEConfig.sol";
import {FHEVaultMath} from "../libraries/FHEVaultMath.sol";
import {ConfidentialUSDC} from "../tokens/ConfidentialUSDC.sol";
import {IKovaVault} from "./IKovaVault.sol";

interface IAggregatorV3 {
    function decimals() external view returns (uint8);

    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/**
 * @title KovaVault (v4.1)
 * @notice Confidential personal finance vault powered by Zama FHEVM and ERC-7984 cUSDC.
 *         Supports encrypted 3-bucket salary splitting, blind keeper-triggered rebalancing,
 *         recurring private auto-pay rules, and spend-only-profits principal protection.
 *         Hardened with ReentrancyGuard, branchless encrypted weight invariant enforcement,
 *         Chainlink staleness/round/decimals guards, per-slot permissionless automation,
 *         and HCU-safe euint64 fixed-point math to prevent silent FHE wrap-around exploits.
 */
contract KovaVault is KovaFHEConfig, ReentrancyGuard, IKovaVault {
    uint64 public constant BPS_DENOMINATOR = 10_000;
    /// @notice Max vault balance (1.84B USDC in 6-decimal units) so `total * BPS_DENOMINATOR` never overflows uint64.
    uint64 public constant MAX_SAFE_BALANCE = type(uint64).max / BPS_DENOMINATOR;
    uint8 public constant BUCKET_SAVINGS = 0;
    uint8 public constant BUCKET_INVESTMENTS = 1;
    uint8 public constant BUCKET_SPENDING = 2;
    uint8 public constant BUCKET_CASH = 3;
    uint8 public constant MAX_AUTOPAY_RULES = 5;
    uint8 public constant MAX_STRATEGIES = 8;
    uint64 public constant MIN_REBALANCE_CADENCE = 60;
    uint64 public constant DEFAULT_REBALANCE_CADENCE = 3600;
    /// @notice Maximum allowed Chainlink oracle age (24h, compatible with BSC Testnet heartbeats).
    uint256 public constant MAX_ORACLE_STALENESS = 86400;
    uint8 public constant CONDITION_ASSET_NONE = 0;
    uint8 public constant CONDITION_ASSET_BNB = 1;
    uint8 public constant CONDITION_ASSET_BTC = 2;
    uint8 public constant CONDITION_ASSET_ETH = 3;
    uint8 public constant CONDITION_OP_GT = 0;
    uint8 public constant CONDITION_OP_LT = 1;

    ConfidentialUSDC public immutable cUSDC;
    address public immutable admin;
    mapping(uint8 assetId => address feed) public priceFeeds;

    struct AutoPayRule {
        address recipient;
        euint64 amount;
        uint64 intervalSeconds;
        uint64 lastPaidAt;
        bool active;
    }

    struct StrategyPosition {
        euint64 allocatedBalance;
        euint64[3] buckets;
        euint64[3] targetWeightsBps;
        euint64[3] elseWeightsBps;
        euint64 driftThresholdBps;
        euint64 conditionThresholdCents;
        uint64 cadenceSeconds;
        uint64 lastRebalanceAt;
        uint8 conditionAsset;
        uint8 conditionOp;
        bool hasCondition;
        bool autoRebalanceEnabled;
        bool permissionlessAutomation;
        bool active;
    }

    struct VaultState {
        euint64 unallocatedCash;
        euint64 totalStrategyAllocated;
        euint64 savings;
        euint64 investments;
        euint64 spending;
        euint64 totalDeposited;
        euint64 principalFloor;
        euint64[3] targetWeightsBps;
        euint64 driftThresholdBps;
        address authorizedKeeper;
        uint64 rebalanceCadenceSeconds;
        uint64 lastRebalanceAt;
        uint8 activeAutoPayCount;
        uint8 activeStrategyCount;
        uint8 permissionlessStrategyCount;
        bool initialized;
        bool splitConfigured;
        bool rebalanceConfigured;
        bool spendOnlyProfits;
        bool autoRebalanceEnabled;
        bool permissionlessAutomation;
    }

    mapping(address owner => VaultState) private _vaults;
    mapping(address owner => mapping(uint8 ruleId => AutoPayRule)) private _autoPayRules;
    mapping(address owner => mapping(uint8 strategyId => StrategyPosition)) private _strategies;
    address[] private _automatedVaults;
    mapping(address owner => uint256 indexPlusOne) private _automatedVaultIndex;

    constructor(address confidentialUsdcAddress) {
        if (confidentialUsdcAddress == address(0)) {
            revert InvalidTokenAddress();
        }
        cUSDC = ConfidentialUSDC(confidentialUsdcAddress);
        admin = msg.sender;

        // Pre-wire official live Chainlink Price Feeds on BNB Smart Chain Testnet (Chain 97)
        if (block.chainid == 97) {
            priceFeeds[CONDITION_ASSET_BNB] = 0x2514895c72f50D8bd4B4F9b1110F0D6bD2c97526;
            priceFeeds[CONDITION_ASSET_BTC] = 0x5741306c21795FdCBb9b265Ea0255F499DFe515C;
            priceFeeds[CONDITION_ASSET_ETH] = 0x143db3CEEfbdfe5631aDD3E50f7614B6ba708BA7;
        }
    }

    /// @notice Admin setter for Chainlink-compatible price feeds (used on local Hardhat tests or new networks).
    function setPriceFeed(uint8 assetId, address feed) external {
        if (msg.sender != admin) {
            revert UnauthorizedCaller();
        }
        if (assetId < CONDITION_ASSET_BNB || assetId > CONDITION_ASSET_ETH) {
            revert InvalidConditionAsset();
        }
        if (feed == address(0) || IAggregatorV3(feed).decimals() != 8) {
            revert InvalidOraclePrice();
        }
        priceFeeds[assetId] = feed;
    }

    modifier onlyOwnerOrKeeper(address owner) {
        VaultState storage v = _vaults[owner];
        bool isOwner = msg.sender == owner;
        bool isAuthorizedKeeper = v.authorizedKeeper != address(0) && msg.sender == v.authorizedKeeper;
        if (!isOwner && !isAuthorizedKeeper && !v.permissionlessAutomation) {
            revert UnauthorizedCaller();
        }
        _;
    }

    /// @inheritdoc IKovaVault
    function deposit(externalEuint64 encAmount, bytes calldata inputProof) external nonReentrant {
        VaultState storage v = _vaults[msg.sender];
        v.initialized = true;

        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        FHE.allowTransient(amount, address(cUSDC));
        euint64 transferred = cUSDC.confidentialTransferFrom(msg.sender, address(this), amount);

        // Enforce MAX_SAFE_BALANCE cap without uint64 addition overflow; refund excess branchlessly.
        euint64 curEquity = _computeTotalEquity(v);
        euint64 maxSafe = FHE.asEuint64(MAX_SAFE_BALANCE);
        euint64 headroom = FHE.select(FHE.le(curEquity, maxSafe), FHE.sub(maxSafe, curEquity), FHE.asEuint64(0));
        ebool withinCap = FHE.le(transferred, headroom);
        euint64 accepted = FHE.select(withinCap, transferred, FHE.asEuint64(0));
        euint64 refund = FHE.sub(transferred, accepted);

        v.unallocatedCash = FHE.add(_orZero(v.unallocatedCash), accepted);
        v.totalDeposited = FHE.add(_orZero(v.totalDeposited), accepted);

        FHE.allowThis(v.unallocatedCash);
        FHE.allow(v.unallocatedCash, msg.sender);
        FHE.allowThis(v.totalDeposited);
        FHE.allow(v.totalDeposited, msg.sender);

        FHE.allowTransient(refund, address(cUSDC));
        cUSDC.confidentialTransfer(msg.sender, refund);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.Deposit), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function withdraw(uint8 bucketIndex, externalEuint64 encAmount, bytes calldata inputProof) external nonReentrant {
        if (bucketIndex > BUCKET_CASH) {
            revert InvalidBucketIndex();
        }

        VaultState storage v = _vaults[msg.sender];
        euint64 requested = FHE.fromExternal(encAmount, inputProof);

        euint64 bucketBal;
        if (bucketIndex == BUCKET_SAVINGS) {
            bucketBal = _orZero(v.savings);
        } else if (bucketIndex == BUCKET_INVESTMENTS) {
            bucketBal = _orZero(v.investments);
        } else if (bucketIndex == BUCKET_SPENDING) {
            bucketBal = _orZero(v.spending);
        } else {
            bucketBal = _orZero(v.unallocatedCash);
        }

        ebool hasBucketBal = FHE.le(requested, bucketBal);
        ebool canWithdraw = hasBucketBal;

        if (v.spendOnlyProfits) {
            euint64 totalBal = _computeTotalEquity(v);
            euint64 profitAvailable = _computeSpendableProfit(totalBal, _orZero(v.principalFloor));
            canWithdraw = FHE.and(hasBucketBal, FHE.le(requested, profitAvailable));
        }

        euint64 actualAmount = FHE.select(canWithdraw, requested, FHE.asEuint64(0));

        if (bucketIndex == BUCKET_SAVINGS) {
            v.savings = FHE.sub(bucketBal, actualAmount);
            FHE.allowThis(v.savings);
            FHE.allow(v.savings, msg.sender);
        } else if (bucketIndex == BUCKET_INVESTMENTS) {
            v.investments = FHE.sub(bucketBal, actualAmount);
            FHE.allowThis(v.investments);
            FHE.allow(v.investments, msg.sender);
        } else if (bucketIndex == BUCKET_SPENDING) {
            v.spending = FHE.sub(bucketBal, actualAmount);
            FHE.allowThis(v.spending);
            FHE.allow(v.spending, msg.sender);
        } else {
            v.unallocatedCash = FHE.sub(bucketBal, actualAmount);
            FHE.allowThis(v.unallocatedCash);
            FHE.allow(v.unallocatedCash, msg.sender);
        }

        FHE.allowTransient(actualAmount, address(cUSDC));
        cUSDC.confidentialTransfer(msg.sender, actualAmount);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.Withdraw), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function configureSplit(
        externalEuint64 wSavings,
        externalEuint64 wInvestments,
        externalEuint64 wSpending,
        bytes calldata inputProof
    ) external {
        VaultState storage v = _vaults[msg.sender];

        euint64 raw0 = FHE.fromExternal(wSavings, inputProof);
        euint64 raw1 = FHE.fromExternal(wInvestments, inputProof);
        euint64 raw2 = FHE.fromExternal(wSpending, inputProof);

        // Homomorphically enforce: each weight <= 10_000 AND w0 + w1 + w2 == 10_000.
        // Prevents silent FHE.sub underflow exploits (Solodit FHE unchecked-arithmetic class).
        euint64 bpsMax = FHE.asEuint64(BPS_DENOMINATOR);
        ebool validWeights = FHEVaultMath.validateSimplex3(raw0, raw1, raw2);

        euint64 fallback0 = v.splitConfigured ? v.targetWeightsBps[0] : bpsMax;
        euint64 fallback1 = v.splitConfigured ? v.targetWeightsBps[1] : FHE.asEuint64(0);
        euint64 fallback2 = v.splitConfigured ? v.targetWeightsBps[2] : FHE.asEuint64(0);

        v.targetWeightsBps[0] = FHE.select(validWeights, raw0, fallback0);
        v.targetWeightsBps[1] = FHE.select(validWeights, raw1, fallback1);
        v.targetWeightsBps[2] = FHE.select(validWeights, raw2, fallback2);
        v.splitConfigured = true;
        v.initialized = true;

        for (uint256 i = 0; i < 3; i++) {
            FHE.allowThis(v.targetWeightsBps[i]);
            FHE.allow(v.targetWeightsBps[i], msg.sender);
        }

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.SplitConfigured), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function executePrivateSplit() external {
        VaultState storage v = _vaults[msg.sender];
        if (!v.splitConfigured) {
            revert SplitNotConfigured();
        }

        euint64 source = _computeLiquidBalance(v);

        (euint64 newSavings, euint64 newInvestments, euint64 newSpending) = _computeBucketTargets(
            source,
            v.targetWeightsBps[0],
            v.targetWeightsBps[1]
        );

        v.savings = newSavings;
        v.investments = newInvestments;
        v.spending = newSpending;
        v.unallocatedCash = FHE.asEuint64(0);

        _grantBucketPermissions(v, msg.sender);
        FHE.allowThis(v.unallocatedCash);
        FHE.allow(v.unallocatedCash, msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.SplitExecuted), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function configureRebalance(
        externalEuint64 driftThresholdBps,
        address keeper,
        bytes calldata inputProof
    ) external {
        VaultState storage v = _vaults[msg.sender];

        euint64 rawDrift = FHE.fromExternal(driftThresholdBps, inputProof);
        // Clamp drift threshold to [0, 10_000] bps to prevent overflow in drift comparisons.
        v.driftThresholdBps = FHE.min(rawDrift, FHE.asEuint64(BPS_DENOMINATOR));
        v.authorizedKeeper = keeper;
        v.rebalanceConfigured = true;
        v.initialized = true;
        v.autoRebalanceEnabled = (keeper != address(0));
        if (v.rebalanceCadenceSeconds == 0) {
            v.rebalanceCadenceSeconds = DEFAULT_REBALANCE_CADENCE;
        }
        v.lastRebalanceAt = 0;

        FHE.allowThis(v.driftThresholdBps);
        FHE.allow(v.driftThresholdBps, msg.sender);

        _syncAutomatedVault(msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.RebalanceConfigured), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function configureAutomation(
        externalEuint64 driftThresholdBps,
        address keeper,
        uint64 cadenceSeconds,
        bool autoRebalanceEnabled,
        bool permissionlessAutomation,
        bytes calldata inputProof
    ) external {
        if (autoRebalanceEnabled && cadenceSeconds < MIN_REBALANCE_CADENCE) {
            revert InvalidCadence();
        }
        if (cadenceSeconds != 0 && cadenceSeconds < MIN_REBALANCE_CADENCE) {
            revert InvalidCadence();
        }

        VaultState storage v = _vaults[msg.sender];

        euint64 rawDrift = FHE.fromExternal(driftThresholdBps, inputProof);
        v.driftThresholdBps = FHE.min(rawDrift, FHE.asEuint64(BPS_DENOMINATOR));
        v.authorizedKeeper = keeper;
        v.rebalanceCadenceSeconds = cadenceSeconds;
        v.autoRebalanceEnabled = autoRebalanceEnabled;
        v.permissionlessAutomation = permissionlessAutomation;
        v.rebalanceConfigured = true;
        v.initialized = true;

        FHE.allowThis(v.driftThresholdBps);
        FHE.allow(v.driftThresholdBps, msg.sender);

        _syncAutomatedVault(msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.RebalanceConfigured), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function executeBlindRebalance(address owner) external onlyOwnerOrKeeper(owner) {
        VaultState storage v = _vaults[owner];
        if (!v.splitConfigured) {
            revert SplitNotConfigured();
        }
        if (!v.rebalanceConfigured) {
            revert RebalanceNotConfigured();
        }

        if (msg.sender != owner) {
            if (!v.autoRebalanceEnabled) {
                revert AutoRebalanceDisabled();
            }
            if (
                v.lastRebalanceAt != 0 &&
                block.timestamp < uint256(v.lastRebalanceAt) + uint256(v.rebalanceCadenceSeconds)
            ) {
                revert RebalanceCadenceNotElapsed();
            }
        }

        (v.savings, v.investments, v.spending) = _rebalanceBuckets(
            _orZero(v.savings),
            _orZero(v.investments),
            _orZero(v.spending),
            v.targetWeightsBps[0],
            v.targetWeightsBps[1],
            v.driftThresholdBps
        );
        v.lastRebalanceAt = uint64(block.timestamp);

        _grantBucketPermissions(v, owner);

        emit VaultEvent(getVaultHash(owner), uint8(EventType.RebalanceExecuted), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function configureAutoPay(
        uint8 ruleId,
        address recipient,
        externalEuint64 encAmount,
        uint64 intervalSeconds,
        bool active,
        bytes calldata inputProof
    ) external {
        if (ruleId >= MAX_AUTOPAY_RULES) {
            revert InvalidRuleId();
        }
        if (recipient == address(0) || recipient == address(this)) {
            revert InvalidRecipient();
        }
        if (intervalSeconds == 0) {
            revert InvalidInterval();
        }

        AutoPayRule storage rule = _autoPayRules[msg.sender][ruleId];
        bool wasActive = rule.active;

        rule.recipient = recipient;
        rule.amount = FHE.fromExternal(encAmount, inputProof);
        rule.intervalSeconds = intervalSeconds;
        rule.lastPaidAt = uint64(block.timestamp);
        rule.active = active;

        VaultState storage v = _vaults[msg.sender];
        v.initialized = true;
        if (!wasActive && active) {
            v.activeAutoPayCount += 1;
        } else if (wasActive && !active && v.activeAutoPayCount > 0) {
            v.activeAutoPayCount -= 1;
        }

        FHE.allowThis(rule.amount);
        FHE.allow(rule.amount, msg.sender);

        _syncAutomatedVault(msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.AutoPayConfigured), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function executeAutoPay(address owner, uint8 ruleId) external nonReentrant onlyOwnerOrKeeper(owner) {
        if (ruleId >= MAX_AUTOPAY_RULES) {
            revert InvalidRuleId();
        }

        AutoPayRule storage rule = _autoPayRules[owner][ruleId];
        if (!rule.active) {
            revert AutoPayRuleInactive();
        }
        if (block.timestamp < uint256(rule.lastPaidAt) + uint256(rule.intervalSeconds)) {
            revert AutoPayIntervalNotElapsed();
        }

        VaultState storage v = _vaults[owner];
        euint64 curSpending = _orZero(v.spending);
        euint64 curCash = _orZero(v.unallocatedCash);

        ebool canPaySpending = FHE.ge(curSpending, rule.amount);
        ebool canPayCash = FHE.and(FHE.not(canPaySpending), FHE.ge(curCash, rule.amount));

        if (v.spendOnlyProfits) {
            euint64 totalBal = _computeTotalEquity(v);
            euint64 profitAvailable = _computeSpendableProfit(totalBal, _orZero(v.principalFloor));
            ebool profitOk = FHE.le(rule.amount, profitAvailable);
            canPaySpending = FHE.and(canPaySpending, profitOk);
            canPayCash = FHE.and(canPayCash, profitOk);
        }

        euint64 zero = FHE.asEuint64(0);
        euint64 fromSpending = FHE.select(canPaySpending, rule.amount, zero);
        euint64 fromCash = FHE.select(canPayCash, rule.amount, zero);
        euint64 actualAmount = FHE.select(FHE.or(canPaySpending, canPayCash), rule.amount, zero);

        v.spending = FHE.sub(curSpending, fromSpending);
        v.unallocatedCash = FHE.sub(curCash, fromCash);
        rule.lastPaidAt = uint64(block.timestamp);

        FHE.allowThis(v.spending);
        FHE.allow(v.spending, owner);
        FHE.allowThis(v.unallocatedCash);
        FHE.allow(v.unallocatedCash, owner);

        FHE.allowTransient(actualAmount, address(cUSDC));
        cUSDC.confidentialTransfer(rule.recipient, actualAmount);

        emit VaultEvent(getVaultHash(owner), uint8(EventType.AutoPayExecuted), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function setSpendOnlyProfits(
        bool enabled,
        externalEuint64 encPrincipalFloor,
        bytes calldata inputProof
    ) external {
        VaultState storage v = _vaults[msg.sender];

        v.initialized = true;
        v.spendOnlyProfits = enabled;
        v.principalFloor = FHE.fromExternal(encPrincipalFloor, inputProof);

        FHE.allowThis(v.principalFloor);
        FHE.allow(v.principalFloor, msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.ProfitFloorUpdated), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function createOrUpdateStrategy(
        uint8 strategyId,
        externalEuint64 weight0Bps,
        externalEuint64 weight1Bps,
        externalEuint64 weight2Bps,
        externalEuint64 driftThresholdBps,
        uint64 cadenceSeconds,
        bool autoRebalanceEnabled,
        bool permissionlessAutomation,
        bytes calldata inputProof
    ) external {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        if (autoRebalanceEnabled && cadenceSeconds < MIN_REBALANCE_CADENCE) {
            revert InvalidCadence();
        }
        if (cadenceSeconds != 0 && cadenceSeconds < MIN_REBALANCE_CADENCE) {
            revert InvalidCadence();
        }

        VaultState storage v = _vaults[msg.sender];
        StrategyPosition storage s = _strategies[msg.sender][strategyId];

        euint64 raw0 = FHE.fromExternal(weight0Bps, inputProof);
        euint64 raw1 = FHE.fromExternal(weight1Bps, inputProof);
        euint64 raw2 = FHE.fromExternal(weight2Bps, inputProof);
        euint64 rawDrift = FHE.fromExternal(driftThresholdBps, inputProof);

        // Solodit C-01 safe homomorphic weight invariant: each <= 10_000 AND sum == 10_000.
        euint64 bpsMax = FHE.asEuint64(BPS_DENOMINATOR);
        ebool validWeights = FHEVaultMath.validateSimplex3(raw0, raw1, raw2);

        euint64 fallback0 = s.active ? s.targetWeightsBps[0] : FHE.asEuint64(5_000);
        euint64 fallback1 = s.active ? s.targetWeightsBps[1] : FHE.asEuint64(3_000);
        euint64 fallback2 = s.active ? s.targetWeightsBps[2] : FHE.asEuint64(2_000);

        s.targetWeightsBps[0] = FHE.select(validWeights, raw0, fallback0);
        s.targetWeightsBps[1] = FHE.select(validWeights, raw1, fallback1);
        s.targetWeightsBps[2] = FHE.select(validWeights, raw2, fallback2);
        s.driftThresholdBps = FHE.min(rawDrift, bpsMax);

        bool wasPermissionless = s.active && s.permissionlessAutomation;
        if (!s.active) {
            s.active = true;
            v.activeStrategyCount += 1;
        }
        s.cadenceSeconds = cadenceSeconds;
        s.autoRebalanceEnabled = autoRebalanceEnabled;
        s.permissionlessAutomation = permissionlessAutomation;

        if (!wasPermissionless && permissionlessAutomation) {
            v.permissionlessStrategyCount += 1;
        } else if (wasPermissionless && !permissionlessAutomation && v.permissionlessStrategyCount > 0) {
            v.permissionlessStrategyCount -= 1;
        }
        v.initialized = true;

        for (uint256 i = 0; i < 3; i++) {
            FHE.allowThis(s.targetWeightsBps[i]);
            FHE.allow(s.targetWeightsBps[i], msg.sender);
        }
        FHE.allowThis(s.driftThresholdBps);
        FHE.allow(s.driftThresholdBps, msg.sender);

        _syncAutomatedVault(msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.StrategyCreated), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function allocateToStrategy(
        uint8 strategyId,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external nonReentrant {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[msg.sender][strategyId];
        if (!s.active) {
            revert StrategyNotActive();
        }

        VaultState storage v = _vaults[msg.sender];
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        euint64 curCash = _orZero(v.unallocatedCash);

        euint64 actual = FHE.select(FHE.le(amount, curCash), amount, FHE.asEuint64(0));

        v.unallocatedCash = FHE.sub(curCash, actual);
        v.totalStrategyAllocated = FHE.add(_orZero(v.totalStrategyAllocated), actual);
        s.allocatedBalance = FHE.add(_orZero(s.allocatedBalance), actual);

        (euint64 add0, euint64 add1, euint64 add2) = _computeBucketTargets(
            actual,
            s.targetWeightsBps[0],
            s.targetWeightsBps[1]
        );
        s.buckets[0] = FHE.add(_orZero(s.buckets[0]), add0);
        s.buckets[1] = FHE.add(_orZero(s.buckets[1]), add1);
        s.buckets[2] = FHE.add(_orZero(s.buckets[2]), add2);

        FHE.allowThis(v.unallocatedCash);
        FHE.allow(v.unallocatedCash, msg.sender);
        FHE.allowThis(v.totalStrategyAllocated);
        FHE.allow(v.totalStrategyAllocated, msg.sender);
        FHE.allowThis(s.allocatedBalance);
        FHE.allow(s.allocatedBalance, msg.sender);
        _grantStrategyBucketPermissions(s, msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.StrategyFunded), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function deallocateFromStrategy(
        uint8 strategyId,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external nonReentrant {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[msg.sender][strategyId];
        if (!s.active) {
            revert StrategyNotActive();
        }

        VaultState storage v = _vaults[msg.sender];
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        euint64 curAlloc = _orZero(s.allocatedBalance);

        euint64 actual = FHE.select(FHE.le(amount, curAlloc), amount, FHE.asEuint64(0));
        euint64 newAlloc = FHE.sub(curAlloc, actual);

        s.allocatedBalance = newAlloc;
        v.totalStrategyAllocated = FHE.sub(_orZero(v.totalStrategyAllocated), actual);
        v.unallocatedCash = FHE.add(_orZero(v.unallocatedCash), actual);

        (euint64 b0, euint64 b1, euint64 b2) = _computeBucketTargets(
            newAlloc,
            s.targetWeightsBps[0],
            s.targetWeightsBps[1]
        );
        s.buckets[0] = b0;
        s.buckets[1] = b1;
        s.buckets[2] = b2;

        FHE.allowThis(v.unallocatedCash);
        FHE.allow(v.unallocatedCash, msg.sender);
        FHE.allowThis(v.totalStrategyAllocated);
        FHE.allow(v.totalStrategyAllocated, msg.sender);
        FHE.allowThis(s.allocatedBalance);
        FHE.allow(s.allocatedBalance, msg.sender);
        _grantStrategyBucketPermissions(s, msg.sender);

        emit VaultEvent(getVaultHash(msg.sender), uint8(EventType.StrategyDeallocated), uint64(block.timestamp));
    }

    /// @inheritdoc IKovaVault
    function executeStrategyRebalance(address owner, uint8 strategyId) external {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        VaultState storage v = _vaults[owner];
        StrategyPosition storage s = _strategies[owner][strategyId];
        bool isOwner = msg.sender == owner;
        bool isAuthorizedKeeper = v.authorizedKeeper != address(0) && msg.sender == v.authorizedKeeper;
        if (!isOwner && !isAuthorizedKeeper && !s.permissionlessAutomation && !v.permissionlessAutomation) {
            revert UnauthorizedCaller();
        }
        if (!s.active) {
            revert StrategyNotActive();
        }

        if (!isOwner) {
            if (!s.autoRebalanceEnabled) {
                revert AutoRebalanceDisabled();
            }
            if (
                s.cadenceSeconds == 0 ||
                (s.lastRebalanceAt != 0 && block.timestamp < uint256(s.lastRebalanceAt) + uint256(s.cadenceSeconds))
            ) {
                revert RebalanceCadenceNotElapsed();
            }
        }

        euint64 activeW0 = s.targetWeightsBps[0];
        euint64 activeW1 = s.targetWeightsBps[1];

        // Homomorphic Conditional IF / ELSE Evaluation against live Chainlink Price Feed:
        // Neither the trigger price nor which branch (IF vs ELSE) fired is ever revealed on-chain.
        if (s.hasCondition && s.conditionAsset != CONDITION_ASSET_NONE) {
            address feed = priceFeeds[s.conditionAsset];
            if (feed == address(0)) {
                revert InvalidOraclePrice();
            }
            (uint80 roundId, int256 answer, , uint256 updatedAt, uint80 answeredInRound) = IAggregatorV3(feed)
                .latestRoundData();
            if (answeredInRound < roundId) {
                revert StaleOraclePrice();
            }
            // Validate positivity, staleness, and safe uint64 downcast via FHEVaultMath.
            uint64 priceCents = FHEVaultMath.scaleChainlinkAnswerToCents(answer, updatedAt, MAX_ORACLE_STALENESS);
            euint64 encPrice = FHE.asEuint64(priceCents);
            ebool condMet = s.conditionOp == CONDITION_OP_GT
                ? FHE.gt(encPrice, s.conditionThresholdCents)
                : FHE.lt(encPrice, s.conditionThresholdCents);

            activeW0 = FHE.select(condMet, s.targetWeightsBps[0], s.elseWeightsBps[0]);
            activeW1 = FHE.select(condMet, s.targetWeightsBps[1], s.elseWeightsBps[1]);
        }

        (s.buckets[0], s.buckets[1], s.buckets[2]) = _rebalanceBuckets(
            _orZero(s.buckets[0]),
            _orZero(s.buckets[1]),
            _orZero(s.buckets[2]),
            activeW0,
            activeW1,
            s.driftThresholdBps
        );

        uint64 nowTs = uint64(block.timestamp);
        s.lastRebalanceAt = nowTs;

        _grantStrategyBucketPermissions(s, owner);

        emit VaultEvent(getVaultHash(owner), uint8(EventType.StrategyRebalanced), nowTs);
    }

    /// @inheritdoc IKovaVault
    function setStrategyCondition(
        uint8 strategyId,
        uint8 conditionAsset,
        uint8 conditionOp,
        externalEuint64 encryptedThresholdCents,
        externalEuint64 elseWeight0Bps,
        externalEuint64 elseWeight1Bps,
        externalEuint64 elseWeight2Bps,
        bytes calldata inputProof
    ) external {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[msg.sender][strategyId];
        if (!s.active) {
            revert StrategyNotActive();
        }
        if (conditionAsset < CONDITION_ASSET_BNB || conditionAsset > CONDITION_ASSET_ETH) {
            revert InvalidConditionAsset();
        }
        if (conditionOp > CONDITION_OP_LT) {
            revert InvalidConditionOp();
        }

        euint64 threshold = FHE.fromExternal(encryptedThresholdCents, inputProof);
        euint64 raw0 = FHE.fromExternal(elseWeight0Bps, inputProof);
        euint64 raw1 = FHE.fromExternal(elseWeight1Bps, inputProof);
        euint64 raw2 = FHE.fromExternal(elseWeight2Bps, inputProof);

        ebool validWeights = FHEVaultMath.validateSimplex3(raw0, raw1, raw2);

        s.conditionThresholdCents = threshold;
        s.elseWeightsBps[0] = FHE.select(validWeights, raw0, s.targetWeightsBps[0]);
        s.elseWeightsBps[1] = FHE.select(validWeights, raw1, s.targetWeightsBps[1]);
        s.elseWeightsBps[2] = FHE.select(validWeights, raw2, s.targetWeightsBps[2]);
        s.conditionAsset = conditionAsset;
        s.conditionOp = conditionOp;
        s.hasCondition = true;

        FHE.allowThis(s.conditionThresholdCents);
        FHE.allow(s.conditionThresholdCents, msg.sender);
        for (uint256 i = 0; i < 3; i++) {
            FHE.allowThis(s.elseWeightsBps[i]);
            FHE.allow(s.elseWeightsBps[i], msg.sender);
        }

        emit VaultEvent(
            getVaultHash(msg.sender),
            uint8(EventType.StrategyConditionUpdated),
            uint64(block.timestamp)
        );
    }

    /// @inheritdoc IKovaVault
    function clearStrategyCondition(uint8 strategyId) external {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[msg.sender][strategyId];
        if (!s.active) {
            revert StrategyNotActive();
        }
        s.hasCondition = false;
        s.conditionAsset = CONDITION_ASSET_NONE;
        emit VaultEvent(
            getVaultHash(msg.sender),
            uint8(EventType.StrategyConditionUpdated),
            uint64(block.timestamp)
        );
    }

    /// @inheritdoc IKovaVault
    function getStrategyConditionInfo(
        address owner,
        uint8 strategyId
    ) external view returns (StrategyConditionInfo memory) {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[owner][strategyId];
        return
            StrategyConditionInfo({
                hasCondition: s.hasCondition,
                conditionAsset: s.conditionAsset,
                conditionOp: s.conditionOp,
                thresholdHandle: euint64.unwrap(s.conditionThresholdCents)
            });
    }

    /// @inheritdoc IKovaVault
    function checkRebalance(address owner) public view returns (bool canExec, bytes memory execPayload) {
        VaultState storage v = _vaults[owner];
        if (!v.splitConfigured || !v.rebalanceConfigured || !v.autoRebalanceEnabled) {
            return (false, bytes(""));
        }
        if (v.lastRebalanceAt != 0 && block.timestamp < uint256(v.lastRebalanceAt) + uint256(v.rebalanceCadenceSeconds)) {
            return (false, bytes(""));
        }
        return (true, abi.encodeCall(this.executeBlindRebalance, (owner)));
    }

    /// @inheritdoc IKovaVault
    function checkAutoPay(address owner, uint8 ruleId) public view returns (bool canExec, bytes memory execPayload) {
        if (ruleId >= MAX_AUTOPAY_RULES) {
            return (false, bytes(""));
        }
        AutoPayRule storage rule = _autoPayRules[owner][ruleId];
        if (!rule.active) {
            return (false, bytes(""));
        }
        if (block.timestamp < uint256(rule.lastPaidAt) + uint256(rule.intervalSeconds)) {
            return (false, bytes(""));
        }
        return (true, abi.encodeCall(this.executeAutoPay, (owner, ruleId)));
    }

    /// @inheritdoc IKovaVault
    function checkStrategyRebalance(
        address owner,
        uint8 strategyId
    ) public view returns (bool canExec, bytes memory execPayload) {
        if (strategyId >= MAX_STRATEGIES) {
            return (false, bytes(""));
        }
        VaultState storage v = _vaults[owner];
        StrategyPosition storage s = _strategies[owner][strategyId];
        if (v.authorizedKeeper == address(0) && !v.permissionlessAutomation && !s.permissionlessAutomation) {
            return (false, bytes(""));
        }
        if (!s.active || !s.autoRebalanceEnabled || s.cadenceSeconds == 0) {
            return (false, bytes(""));
        }
        if (s.lastRebalanceAt != 0 && block.timestamp < uint256(s.lastRebalanceAt) + uint256(s.cadenceSeconds)) {
            return (false, bytes(""));
        }
        return (true, abi.encodeCall(this.executeStrategyRebalance, (owner, strategyId)));
    }

    /// @inheritdoc IKovaVault
    function checkAllStrategies(address owner) external view returns (uint8 dueStrategyMask) {
        if (_vaults[owner].activeStrategyCount == 0) {
            return 0;
        }
        for (uint8 i = 0; i < MAX_STRATEGIES; i++) {
            (bool canExec, ) = checkStrategyRebalance(owner, i);
            if (canExec) {
                dueStrategyMask |= uint8(1 << i);
            }
        }
    }

    /// @inheritdoc IKovaVault
    function checkVaultAutomation(address owner) external view returns (bool canExec, bytes memory execPayload) {
        VaultState storage v = _vaults[owner];
        bool hasVaultExecutor = v.authorizedKeeper != address(0) || v.permissionlessAutomation;
        if (hasVaultExecutor) {
            (canExec, execPayload) = checkRebalance(owner);
            if (canExec) {
                return (true, execPayload);
            }

            if (v.activeAutoPayCount > 0) {
                for (uint8 ruleId = 0; ruleId < MAX_AUTOPAY_RULES; ruleId++) {
                    (canExec, execPayload) = checkAutoPay(owner, ruleId);
                    if (canExec) {
                        return (true, execPayload);
                    }
                }
            }
        }

        if (v.activeStrategyCount > 0) {
            for (uint8 strategyId = 0; strategyId < MAX_STRATEGIES; strategyId++) {
                (canExec, execPayload) = checkStrategyRebalance(owner, strategyId);
                if (canExec) {
                    return (true, execPayload);
                }
            }
        }

        return (false, bytes(""));
    }

    /// @inheritdoc IKovaVault
    function vaultConfigured(address owner) external view returns (bool) {
        return _vaults[owner].initialized;
    }

    /// @inheritdoc IKovaVault
    function rebalanceCadence(address owner) external view returns (uint64) {
        return _vaults[owner].rebalanceCadenceSeconds;
    }

    /// @inheritdoc IKovaVault
    function lastRebalanceTimestamp(address owner) external view returns (uint64) {
        return _vaults[owner].lastRebalanceAt;
    }

    /// @inheritdoc IKovaVault
    function autoPayRuleCount(address owner) external view returns (uint8) {
        return _vaults[owner].activeAutoPayCount;
    }

    /// @inheritdoc IKovaVault
    function getVaultSummary(address owner) external view returns (VaultSummary memory) {
        VaultState storage v = _vaults[owner];
        return
            VaultSummary({
                vaultConfigured: v.initialized,
                splitConfigured: v.splitConfigured,
                rebalanceConfigured: v.rebalanceConfigured,
                spendOnlyProfits: v.spendOnlyProfits,
                autoRebalanceEnabled: v.autoRebalanceEnabled,
                permissionlessAutomation: v.permissionlessAutomation,
                authorizedKeeper: v.authorizedKeeper,
                rebalanceCadenceSeconds: v.rebalanceCadenceSeconds,
                lastRebalanceAt: v.lastRebalanceAt,
                activeAutoPayCount: v.activeAutoPayCount,
                activeStrategyCount: v.activeStrategyCount,
                vaultHash: getVaultHash(owner)
            });
    }

    /// @inheritdoc IKovaVault
    function getAutomatedVaultCount() external view returns (uint256) {
        return _automatedVaults.length;
    }

    /// @inheritdoc IKovaVault
    function getAutomatedVaults(uint256 offset, uint256 limit) external view returns (address[] memory vaults) {
        uint256 total = _automatedVaults.length;
        if (offset >= total || limit == 0) {
            return new address[](0);
        }
        uint256 remaining = total - offset;
        uint256 count = limit < remaining ? limit : remaining;
        vaults = new address[](count);
        for (uint256 i = 0; i < count; i++) {
            vaults[i] = _automatedVaults[offset + i];
        }
    }

    /// @inheritdoc IKovaVault
    function getUnallocatedCash(address owner) external view returns (euint64) {
        return _vaults[owner].unallocatedCash;
    }

    /// @inheritdoc IKovaVault
    function getTotalStrategyAllocated(address owner) external view returns (euint64) {
        return _vaults[owner].totalStrategyAllocated;
    }

    /// @inheritdoc IKovaVault
    function getStrategyInfo(address owner, uint8 strategyId) external view returns (StrategyPublicInfo memory) {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[owner][strategyId];
        return
            StrategyPublicInfo({
                strategyId: strategyId,
                cadenceSeconds: s.cadenceSeconds,
                lastRebalanceAt: s.lastRebalanceAt,
                autoRebalanceEnabled: s.autoRebalanceEnabled,
                active: s.active,
                allocatedHandle: euint64.unwrap(s.allocatedBalance)
            });
    }

    /// @inheritdoc IKovaVault
    function getStrategyBuckets(address owner, uint8 strategyId) external view returns (euint64, euint64, euint64) {
        if (strategyId >= MAX_STRATEGIES) {
            revert InvalidStrategyId();
        }
        StrategyPosition storage s = _strategies[owner][strategyId];
        return (s.buckets[0], s.buckets[1], s.buckets[2]);
    }

    /// @inheritdoc IKovaVault
    function getBucketBalances(
        address owner
    ) external view returns (euint64 savings, euint64 investments, euint64 spending) {
        VaultState storage v = _vaults[owner];
        return (v.savings, v.investments, v.spending);
    }

    /// @inheritdoc IKovaVault
    function getTargetWeights(
        address owner
    ) external view returns (euint64 wSavings, euint64 wInvestments, euint64 wSpending) {
        VaultState storage v = _vaults[owner];
        return (v.targetWeightsBps[0], v.targetWeightsBps[1], v.targetWeightsBps[2]);
    }

    /// @inheritdoc IKovaVault
    function getDriftThreshold(address owner) external view returns (euint64) {
        return _vaults[owner].driftThresholdBps;
    }

    /// @inheritdoc IKovaVault
    function getPrincipalFloor(address owner) external view returns (euint64) {
        return _vaults[owner].principalFloor;
    }

    /// @inheritdoc IKovaVault
    function getTotalDeposited(address owner) external view returns (euint64) {
        return _vaults[owner].totalDeposited;
    }

    /// @inheritdoc IKovaVault
    function getVaultConfig(
        address owner
    )
        external
        view
        returns (
            address authorizedKeeper,
            bool splitConfigured,
            bool rebalanceConfigured,
            bool spendOnlyProfits
        )
    {
        VaultState storage v = _vaults[owner];
        return (v.authorizedKeeper, v.splitConfigured, v.rebalanceConfigured, v.spendOnlyProfits);
    }

    /// @inheritdoc IKovaVault
    function getAutoPayRule(
        address owner,
        uint8 ruleId
    )
        external
        view
        returns (
            address recipient,
            euint64 amount,
            uint64 intervalSeconds,
            uint64 lastPaidAt,
            bool active
        )
    {
        if (ruleId >= MAX_AUTOPAY_RULES) {
            revert InvalidRuleId();
        }
        AutoPayRule storage rule = _autoPayRules[owner][ruleId];
        return (rule.recipient, rule.amount, rule.intervalSeconds, rule.lastPaidAt, rule.active);
    }

    /// @inheritdoc IKovaVault
    function getVaultHash(address owner) public view returns (bytes32) {
        return keccak256(abi.encodePacked("KOVA_VAULT_V1", block.chainid, address(this), owner));
    }

    function _orZero(euint64 value) private returns (euint64) {
        return FHE.isInitialized(value) ? value : FHE.asEuint64(0);
    }

    function _addOpt(euint64 acc, euint64 val) private returns (euint64) {
        if (!FHE.isInitialized(val)) {
            return acc;
        }
        if (!FHE.isInitialized(acc)) {
            return val;
        }
        return FHE.add(acc, val);
    }

    function _computeLiquidBalance(VaultState storage v) private returns (euint64) {
        euint64 pairA = _addOpt(v.unallocatedCash, v.savings);
        euint64 pairB = _addOpt(v.investments, v.spending);
        return _orZero(_addOpt(pairA, pairB));
    }

    function _computeTotalEquity(VaultState storage v) private returns (euint64) {
        euint64 pairA = _addOpt(v.unallocatedCash, v.savings);
        euint64 pairB = _addOpt(v.investments, v.spending);
        euint64 liquid = _addOpt(pairA, pairB);
        return _orZero(_addOpt(liquid, v.totalStrategyAllocated));
    }

    function _computeBucketTargets(
        euint64 total,
        euint64 w0,
        euint64 w1
    ) private returns (euint64 target0, euint64 target1, euint64 target2) {
        return FHEVaultMath.computeClampedTargets3(total, w0, w1);
    }

    function _rebalanceBuckets(
        euint64 cur0,
        euint64 cur1,
        euint64 cur2,
        euint64 w0,
        euint64 w1,
        euint64 driftThresholdBps
    ) private returns (euint64 out0, euint64 out1, euint64 out2) {
        euint64 total = FHE.add(FHE.add(cur0, cur1), cur2);
        (euint64 target0, euint64 target1, euint64 target2) = _computeBucketTargets(total, w0, w1);

        euint64[3] memory curArr = [cur0, cur1, cur2];
        euint64[3] memory targetArr = [target0, target1, target2];
        ebool shouldRebalance = FHEVaultMath.exceedsMaxDriftBps(curArr, targetArr, total, driftThresholdBps);

        out0 = FHE.select(shouldRebalance, target0, cur0);
        out1 = FHE.select(shouldRebalance, target1, cur1);
        out2 = FHE.select(shouldRebalance, target2, cur2);
    }

    function _computeSpendableProfit(euint64 totalBal, euint64 floor) private returns (euint64) {
        ebool aboveFloor = FHE.gt(totalBal, floor);
        return FHE.select(aboveFloor, FHE.sub(totalBal, floor), FHE.asEuint64(0));
    }

    function _grantBucketPermissions(VaultState storage v, address owner) private {
        FHE.allowThis(v.savings);
        FHE.allow(v.savings, owner);
        FHE.allowThis(v.investments);
        FHE.allow(v.investments, owner);
        FHE.allowThis(v.spending);
        FHE.allow(v.spending, owner);
    }

    function _grantStrategyBucketPermissions(StrategyPosition storage s, address owner) private {
        for (uint256 i = 0; i < 3; i++) {
            FHE.allowThis(s.buckets[i]);
            FHE.allow(s.buckets[i], owner);
        }
    }

    function _shouldTrackAutomatedVault(VaultState storage v) private view returns (bool) {
        bool hasVaultExecutor = v.authorizedKeeper != address(0) || v.permissionlessAutomation;
        bool hasVaultTask = (v.rebalanceConfigured && v.autoRebalanceEnabled) ||
            v.activeAutoPayCount > 0 ||
            v.activeStrategyCount > 0;
        return (hasVaultExecutor && hasVaultTask) || v.permissionlessStrategyCount > 0;
    }

    function _syncAutomatedVault(address owner) private {
        VaultState storage v = _vaults[owner];
        bool shouldTrack = _shouldTrackAutomatedVault(v);
        uint256 idxPlusOne = _automatedVaultIndex[owner];

        if (shouldTrack && idxPlusOne == 0) {
            _automatedVaults.push(owner);
            _automatedVaultIndex[owner] = _automatedVaults.length;
        } else if (!shouldTrack && idxPlusOne != 0) {
            uint256 removeIdx = idxPlusOne - 1;
            uint256 lastIdx = _automatedVaults.length - 1;
            if (removeIdx != lastIdx) {
                address lastOwner = _automatedVaults[lastIdx];
                _automatedVaults[removeIdx] = lastOwner;
                _automatedVaultIndex[lastOwner] = idxPlusOne;
            }
            _automatedVaults.pop();
            delete _automatedVaultIndex[owner];
        }
    }
}
