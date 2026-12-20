export const KOVA_VAULT_ABI = [
  {
    type: "event",
    name: "VaultEvent",
    inputs: [
      {
        name: "vaultHash",
        type: "bytes32",
        indexed: true,
      },
      {
        name: "eventType",
        type: "uint8",
        indexed: false,
      },
      {
        name: "timestamp",
        type: "uint64",
        indexed: false,
      },
    ],
    anonymous: false,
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
    name: "checkAllStrategies",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "dueStrategyMask", type: "uint8" }],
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
] as const;
