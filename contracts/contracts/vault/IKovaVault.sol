// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

/**
 * @title IKovaVault
 * @notice Interface for Kova's confidential personal finance vault with strictly metadata-safe events.
 */
interface IKovaVault {
    enum EventType {
        None,
        Deposit,
        Withdraw,
        SplitConfigured,
        SplitExecuted,
        RebalanceConfigured,
        RebalanceExecuted,
        AutoPayConfigured,
        AutoPayExecuted,
        ProfitFloorUpdated,
        StrategyCreated,
        StrategyFunded,
        StrategyDeallocated,
        StrategyRebalanced,
        StrategyConditionUpdated
    }

    struct VaultSummary {
        bool vaultConfigured;
        bool splitConfigured;
        bool rebalanceConfigured;
        bool spendOnlyProfits;
        bool autoRebalanceEnabled;
        bool permissionlessAutomation;
        address authorizedKeeper;
        uint64 rebalanceCadenceSeconds;
        uint64 lastRebalanceAt;
        uint8 activeAutoPayCount;
        uint8 activeStrategyCount;
        bytes32 vaultHash;
    }

    struct StrategyPublicInfo {
        uint8 strategyId;
        uint64 cadenceSeconds;
        uint64 lastRebalanceAt;
        bool autoRebalanceEnabled;
        bool active;
        bytes32 allocatedHandle;
    }

    struct StrategyConditionInfo {
        bool hasCondition;
        uint8 conditionAsset;
        uint8 conditionOp;
        bytes32 thresholdHandle;
    }

    error InvalidTokenAddress();
    error InvalidConditionAsset();
    error InvalidConditionOp();
    error InvalidOraclePrice();
    error StaleOraclePrice();
    error OraclePriceOverflow();
    error InvalidBucket();
    error InvalidBucketIndex();
    error InvalidRuleId();
    error InvalidRecipient();
    error InvalidInterval();
    error InvalidCadence();
    error InvalidStrategyId();
    error StrategyNotActive();
    error UnauthorizedCaller();
    error SplitNotConfigured();
    error RebalanceNotConfigured();
    error AutoRebalanceDisabled();
    error RebalanceCadenceNotElapsed();
    error AutoPayRuleInactive();
    error AutoPayIntervalNotElapsed();

    /**
     * @notice Strictly metadata-safe audit event. Never emits amounts, weights, balances, or plaintext addresses.
     * @param vaultHash Pseudonymous hash derived from vault domain, chainId, contract address, and owner.
     * @param eventType Numeric code from EventType enum.
     * @param timestamp Block timestamp of the action.
     */
    event VaultEvent(bytes32 indexed vaultHash, uint8 eventType, uint64 timestamp);

    function deposit(externalEuint64 encAmount, bytes calldata inputProof) external;

    function withdraw(uint8 bucket, externalEuint64 encAmount, bytes calldata inputProof) external;

    function configureSplit(
        externalEuint64 wSavings,
        externalEuint64 wInvestments,
        externalEuint64 wSpending,
        bytes calldata inputProof
    ) external;

    function executePrivateSplit() external;

    function configureRebalance(
        externalEuint64 driftThresholdBps,
        address keeper,
        bytes calldata inputProof
    ) external;

    function configureAutomation(
        externalEuint64 driftThresholdBps,
        address keeper,
        uint64 cadenceSeconds,
        bool autoRebalanceEnabled,
        bool permissionlessAutomation,
        bytes calldata inputProof
    ) external;

    function executeBlindRebalance(address owner) external;

    function configureAutoPay(
        uint8 ruleId,
        address recipient,
        externalEuint64 encAmount,
        uint64 intervalSeconds,
        bool active,
        bytes calldata inputProof
    ) external;

    function executeAutoPay(address owner, uint8 ruleId) external;

    function setSpendOnlyProfits(
        bool enabled,
        externalEuint64 encPrincipalFloor,
        bytes calldata inputProof
    ) external;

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
    ) external;

    function allocateToStrategy(uint8 strategyId, externalEuint64 encryptedAmount, bytes calldata inputProof) external;

    function deallocateFromStrategy(
        uint8 strategyId,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external;

    function executeStrategyRebalance(address owner, uint8 strategyId) external;

    function setStrategyCondition(
        uint8 strategyId,
        uint8 conditionAsset,
        uint8 conditionOp,
        externalEuint64 encryptedThresholdCents,
        externalEuint64 elseWeight0Bps,
        externalEuint64 elseWeight1Bps,
        externalEuint64 elseWeight2Bps,
        bytes calldata inputProof
    ) external;

    function clearStrategyCondition(uint8 strategyId) external;

    function getStrategyConditionInfo(
        address owner,
        uint8 strategyId
    ) external view returns (StrategyConditionInfo memory);

    function checkRebalance(address owner) external view returns (bool canExec, bytes memory execPayload);

    function checkAutoPay(address owner, uint8 ruleId) external view returns (bool canExec, bytes memory execPayload);

    function checkStrategyRebalance(
        address owner,
        uint8 strategyId
    ) external view returns (bool canExec, bytes memory execPayload);

    function checkAllStrategies(address owner) external view returns (uint8 dueStrategyMask);

    function checkVaultAutomation(address owner) external view returns (bool canExec, bytes memory execPayload);

    function vaultConfigured(address owner) external view returns (bool);

    function rebalanceCadence(address owner) external view returns (uint64);

    function lastRebalanceTimestamp(address owner) external view returns (uint64);

    function autoPayRuleCount(address owner) external view returns (uint8);

    function getVaultSummary(address owner) external view returns (VaultSummary memory);

    function getAutomatedVaultCount() external view returns (uint256);

    function getAutomatedVaults(uint256 offset, uint256 limit) external view returns (address[] memory);

    function getUnallocatedCash(address owner) external view returns (euint64);

    function getTotalStrategyAllocated(address owner) external view returns (euint64);

    function getStrategyInfo(address owner, uint8 strategyId) external view returns (StrategyPublicInfo memory);

    function getStrategyBuckets(address owner, uint8 strategyId) external view returns (euint64, euint64, euint64);

    function getBucketBalances(
        address owner
    ) external view returns (euint64 savings, euint64 investments, euint64 spending);

    function getTargetWeights(
        address owner
    ) external view returns (euint64 wSavings, euint64 wInvestments, euint64 wSpending);

    function getDriftThreshold(address owner) external view returns (euint64);

    function getPrincipalFloor(address owner) external view returns (euint64);

    function getTotalDeposited(address owner) external view returns (euint64);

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
        );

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
        );

    function getVaultHash(address owner) external view returns (bytes32);
}
