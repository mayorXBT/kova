import { encodePacked, isAddress, keccak256, type Address, type Hex } from "viem";

const DEFAULT_CONTRACT_ADDRESSES = {
  testUsdc: "0xE656D84d5F390A42372DFdbe74360652e767B3C5" as Address,
  cUsdc: "0x52eFc05c8701cB1772b7F50329C45486dC31fE03" as Address,
  kovaVault: "0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5" as Address,
} as const;

function parseEnvAddress(
  value: string | undefined,
  fallback: Address
): Address {
  if (!value) return fallback;
  const trimmed = value.trim();
  return isAddress(trimmed) ? (trimmed as Address) : fallback;
}

export const BSC_TESTNET_CHAIN_ID = 97n;

export const CONTRACT_ADDRESSES = {
  testUsdc: parseEnvAddress(
    process.env.NEXT_PUBLIC_TEST_USDC_ADDRESS,
    DEFAULT_CONTRACT_ADDRESSES.testUsdc
  ),
  cUsdc: parseEnvAddress(
    process.env.NEXT_PUBLIC_CUSDC_ADDRESS,
    DEFAULT_CONTRACT_ADDRESSES.cUsdc
  ),
  kovaVault: parseEnvAddress(
    process.env.NEXT_PUBLIC_KOVA_VAULT_ADDRESS,
    DEFAULT_CONTRACT_ADDRESSES.kovaVault
  ),
} as const;

export const IS_LIVE_ONCHAIN = Boolean(
  CONTRACT_ADDRESSES.testUsdc &&
    CONTRACT_ADDRESSES.cUsdc &&
    CONTRACT_ADDRESSES.kovaVault
);

export const TELEGRAM_BOT_HANDLE =
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_HANDLE || "@KovaZAMAbot";

/**
 * Computes the domain-separated pseudonymous vault identifier matching KovaVault.sol:
 * keccak256(abi.encodePacked("KOVA_VAULT_V1", block.chainid, address(this), owner))
 */
export function computeVaultHash(ownerAddress: Address): Hex {
  return keccak256(
    encodePacked(
      ["string", "uint256", "address", "address"],
      [
        "KOVA_VAULT_V1",
        BSC_TESTNET_CHAIN_ID,
        CONTRACT_ADDRESSES.kovaVault,
        ownerAddress,
      ]
    )
  );
}

export const TEST_USDC_ABI = [
  {
    type: "function",
    name: "faucet",
    stateMutability: "nonpayable",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

export const CONFIDENTIAL_USDC_ABI = [
  {
    type: "function",
    name: "wrap",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "unwrap",
    stateMutability: "nonpayable",
    inputs: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "encryptedAmount", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "setOperator",
    stateMutability: "nonpayable",
    inputs: [
      { name: "operator", type: "address" },
      { name: "until", type: "uint48" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "isOperator",
    stateMutability: "view",
    inputs: [
      { name: "holder", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "confidentialBalanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
] as const;

export const KOVA_VAULT_ABI = [
  // Write functions
  {
    type: "function",
    name: "deposit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "encAmount", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "withdraw",
    stateMutability: "nonpayable",
    inputs: [
      { name: "bucket", type: "uint8" },
      { name: "encAmount", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "configureSplit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "wSavings", type: "bytes32" },
      { name: "wInvestments", type: "bytes32" },
      { name: "wSpending", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "executePrivateSplit",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    name: "configureRebalance",
    stateMutability: "nonpayable",
    inputs: [
      { name: "driftThresholdBps", type: "bytes32" },
      { name: "keeper", type: "address" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "configureAutomation",
    stateMutability: "nonpayable",
    inputs: [
      { name: "driftThresholdBps", type: "bytes32" },
      { name: "keeper", type: "address" },
      { name: "cadenceSeconds", type: "uint64" },
      { name: "autoRebalanceEnabled", type: "bool" },
      { name: "permissionlessAutomation", type: "bool" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "executeBlindRebalance",
    stateMutability: "nonpayable",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [],
  },
  {
    type: "function",
    name: "configureAutoPay",
    stateMutability: "nonpayable",
    inputs: [
      { name: "ruleId", type: "uint8" },
      { name: "recipient", type: "address" },
      { name: "encAmount", type: "bytes32" },
      { name: "intervalSeconds", type: "uint64" },
      { name: "active", type: "bool" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "executeAutoPay",
    stateMutability: "nonpayable",
    inputs: [
      { name: "owner", type: "address" },
      { name: "ruleId", type: "uint8" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "setSpendOnlyProfits",
    stateMutability: "nonpayable",
    inputs: [
      { name: "enabled", type: "bool" },
      { name: "encPrincipalFloor", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "createOrUpdateStrategy",
    stateMutability: "nonpayable",
    inputs: [
      { name: "strategyId", type: "uint8" },
      { name: "weight0Bps", type: "bytes32" },
      { name: "weight1Bps", type: "bytes32" },
      { name: "weight2Bps", type: "bytes32" },
      { name: "driftThresholdBps", type: "bytes32" },
      { name: "cadenceSeconds", type: "uint64" },
      { name: "autoRebalanceEnabled", type: "bool" },
      { name: "permissionlessAutomation", type: "bool" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "allocateToStrategy",
    stateMutability: "nonpayable",
    inputs: [
      { name: "strategyId", type: "uint8" },
      { name: "encryptedAmount", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "deallocateFromStrategy",
    stateMutability: "nonpayable",
    inputs: [
      { name: "strategyId", type: "uint8" },
      { name: "encryptedAmount", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "executeStrategyRebalance",
    stateMutability: "nonpayable",
    inputs: [
      { name: "owner", type: "address" },
      { name: "strategyId", type: "uint8" },
    ],
    outputs: [],
  },
  // Read functions
  {
    type: "function",
    name: "MAX_STRATEGIES",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "getUnallocatedCash",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getTotalStrategyAllocated",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getStrategyInfo",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "strategyId", type: "uint8" },
    ],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "strategyId", type: "uint8" },
          { name: "cadenceSeconds", type: "uint64" },
          { name: "lastRebalanceAt", type: "uint64" },
          { name: "autoRebalanceEnabled", type: "bool" },
          { name: "active", type: "bool" },
          { name: "allocatedHandle", type: "bytes32" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "getStrategyBuckets",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "strategyId", type: "uint8" },
    ],
    outputs: [
      { name: "", type: "bytes32" },
      { name: "", type: "bytes32" },
      { name: "", type: "bytes32" },
    ],
  },
  {
    type: "function",
    name: "getBucketBalances",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [
      { name: "savings", type: "bytes32" },
      { name: "investments", type: "bytes32" },
      { name: "spending", type: "bytes32" },
    ],
  },
  {
    type: "function",
    name: "getTargetWeights",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [
      { name: "wSavings", type: "bytes32" },
      { name: "wInvestments", type: "bytes32" },
      { name: "wSpending", type: "bytes32" },
    ],
  },
  {
    type: "function",
    name: "getDriftThreshold",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getPrincipalFloor",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getTotalDeposited",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getVaultConfig",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [
      { name: "authorizedKeeper", type: "address" },
      { name: "splitConfigured", type: "bool" },
      { name: "rebalanceConfigured", type: "bool" },
      { name: "spendOnlyProfits", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "getVaultSummary",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "vaultConfigured", type: "bool" },
          { name: "splitConfigured", type: "bool" },
          { name: "rebalanceConfigured", type: "bool" },
          { name: "spendOnlyProfits", type: "bool" },
          { name: "autoRebalanceEnabled", type: "bool" },
          { name: "permissionlessAutomation", type: "bool" },
          { name: "authorizedKeeper", type: "address" },
          { name: "rebalanceCadenceSeconds", type: "uint64" },
          { name: "lastRebalanceAt", type: "uint64" },
          { name: "activeAutoPayCount", type: "uint8" },
          { name: "activeStrategyCount", type: "uint8" },
          { name: "vaultHash", type: "bytes32" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "getAutoPayRule",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "ruleId", type: "uint8" },
    ],
    outputs: [
      { name: "recipient", type: "address" },
      { name: "amount", type: "bytes32" },
      { name: "intervalSeconds", type: "uint64" },
      { name: "lastPaidAt", type: "uint64" },
      { name: "active", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "checkRebalance",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [
      { name: "canExec", type: "bool" },
      { name: "execPayload", type: "bytes" },
    ],
  },
  {
    type: "function",
    name: "checkAutoPay",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "ruleId", type: "uint8" },
    ],
    outputs: [
      { name: "canExec", type: "bool" },
      { name: "execPayload", type: "bytes" },
    ],
  },
  {
    type: "function",
    name: "checkStrategyRebalance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "strategyId", type: "uint8" },
    ],
    outputs: [
      { name: "canExec", type: "bool" },
      { name: "execPayload", type: "bytes" },
    ],
  },
  {
    type: "function",
    name: "checkAllStrategies",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "dueStrategyMask", type: "uint8" }],
  },
  {
    type: "function",
    name: "checkVaultAutomation",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [
      { name: "canExec", type: "bool" },
      { name: "execPayload", type: "bytes" },
    ],
  },
  {
    type: "function",
    name: "getVaultHash",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getAutomatedVaultCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "getAutomatedVaults",
    stateMutability: "view",
    inputs: [
      { name: "offset", type: "uint256" },
      { name: "limit", type: "uint256" },
    ],
    outputs: [{ name: "vaults", type: "address[]" }],
  },
  {
    type: "function",
    name: "setStrategyCondition",
    stateMutability: "nonpayable",
    inputs: [
      { name: "strategyId", type: "uint8" },
      { name: "conditionAsset", type: "uint8" },
      { name: "conditionOp", type: "uint8" },
      { name: "encryptedThresholdCents", type: "bytes32" },
      { name: "elseWeight0Bps", type: "bytes32" },
      { name: "elseWeight1Bps", type: "bytes32" },
      { name: "elseWeight2Bps", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "clearStrategyCondition",
    stateMutability: "nonpayable",
    inputs: [{ name: "strategyId", type: "uint8" }],
    outputs: [],
  },
  {
    type: "function",
    name: "getStrategyConditionInfo",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "strategyId", type: "uint8" },
    ],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "hasCondition", type: "bool" },
          { name: "conditionAsset", type: "uint8" },
          { name: "conditionOp", type: "uint8" },
          { name: "thresholdHandle", type: "bytes32" },
        ],
      },
    ],
  },
  // Events
  {
    type: "event",
    name: "VaultEvent",
    anonymous: false,
    inputs: [
      { indexed: true, name: "vaultHash", type: "bytes32" },
      { indexed: false, name: "eventType", type: "uint8" },
      { indexed: false, name: "timestamp", type: "uint64" },
    ],
  },
] as const;

export const VAULT_EVENT_LABELS: Record<number, string> = {
  1: "DEPOSIT_CONFIRMED",
  2: "WITHDRAWAL_CONFIRMED",
  3: "SPLIT_CONFIGURED",
  4: "PRIVATE_SPLIT_EXECUTED",
  5: "REBALANCE_CONFIGURED",
  6: "BLIND_REBALANCE_EXECUTED",
  7: "AUTOPAY_CONFIGURED",
  8: "AUTOPAY_EXECUTED",
  9: "SPEND_ONLY_PROFITS_UPDATED",
  10: "STRATEGY_CREATED",
  11: "STRATEGY_FUNDED",
  12: "STRATEGY_DEALLOCATED",
  13: "STRATEGY_REBALANCED",
  14: "STRATEGY_CONDITION_UPDATED",
};
