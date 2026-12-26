"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  encodeAbiParameters,
  formatUnits,
  isAddress,
  keccak256,
  parseAbiParameters,
  parseEther,
  parseEventLogs,
  parseUnits,
  toHex,
  zeroAddress,
  type Address,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { bscTestnet } from "viem/chains";
import {
  useAccount,
  useBalance,
  usePublicClient,
  useReadContracts,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import {
  CONFIDENTIAL_USDC_ABI,
  CONTRACT_ADDRESSES,
  IS_LIVE_ONCHAIN,
  KOVA_VAULT_ABI,
  TEST_USDC_ABI,
  VAULT_EVENT_LABELS,
  computeVaultHash,
} from "@/lib/contracts";
import {
  BSC_TESTNET_ASSETS,
  ERC20_BALANCE_ABI,
  ERC20_WRITE_ABI,
  PANCAKE_V2_ROUTER_ABI,
  PANCAKE_V2_ROUTER_TESTNET,
  WBNB_ABI,
} from "@/lib/bscTestnetAssets";
import {
  DEFAULT_VAULT_MILESTONES,
  loadAutoPayMeta,
  loadDecryptedLedger,
  loadStoredVaultEvents,
  loadVaultMilestones,
  patchDecryptedLedger,
  patchVaultMilestones,
  saveAutoPayMeta,
  saveStoredVaultEvents,
  setAutoPayRuleMeta,
  type AutoPayMetaMap,
  type DecryptedBucketBalances,
  type StoredVaultEvent,
  type VaultMilestones,
} from "@/lib/vaultStorage";
import {
  isZeroHandle,
  useZamaClient,
  type DecryptHandlePair,
} from "@/hooks/useZamaClient";

export type PancakeSwapSymbol = "tBNB" | "USDT" | "BUSD";

export interface TxActionResult {
  ok: boolean;
  hash?: Hex;
  error?: string;
}

export interface AutoPayRule {
  id: number;
  label: string;
  recipient: Address;
  amountUsd: number;
  amountHandle: Hex;
  intervalSeconds: number;
  intervalDays: number;
  lastPaidAt: number | null;
  active: boolean;
}

export interface MetadataSafeEvent {
  id: string;
  vaultHash: Hex;
  eventType: number;
  eventLabel: string;
  timestamp: number;
  txHash?: Hex;
  blockNumber?: bigint;
  txMode: "live";
}

export interface SplitWeights {
  savings: number; // 0..100
  investments: number; // 0..100
  spending: number; // 0..100
}

export interface LiveBscTestnetBalances {
  tbnb: number;
  wbnb: number;
  usdt: number;
  busd: number;
  usdc: number;
  isLoading: boolean;
}

export interface OnchainVaultHandles {
  cUsdc: Hex | null;
  unallocatedCash: Hex | null;
  totalStrategyAllocated: Hex | null;
  savings: Hex | null;
  investments: Hex | null;
  spending: Hex | null;
}

export interface OnchainVaultSummary {
  vaultConfigured: boolean;
  splitConfigured: boolean;
  rebalanceConfigured: boolean;
  spendOnlyProfits: boolean;
  autoRebalanceEnabled: boolean;
  permissionlessAutomation: boolean;
  authorizedKeeper: Address;
  rebalanceCadenceSeconds: number;
  lastRebalanceAt: number;
  activeAutoPayCount: number;
  activeStrategyCount: number;
  vaultHash: Hex;
}

export interface OnchainStrategyPosition {
  strategyId: number;
  active: boolean;
  cadenceSeconds: number;
  lastRebalanceAt: number;
  autoRebalanceEnabled: boolean;
  allocatedHandle: Hex | null;
  allocatedUsd: number;
  buckets?: [number, number, number];
  targetWeightsBps?: [number, number, number];
}

const DEFAULT_SPLIT_WEIGHTS: SplitWeights = {
  savings: 50,
  investments: 30,
  spending: 20,
};

const EMPTY_BUCKETS: DecryptedBucketBalances = {
  savings: 0,
  investments: 0,
  spending: 0,
};

const MAX_AUTOPAY_SLOTS = 5;
const MAX_STRATEGIES = 8;
const OPERATOR_DURATION_SECONDS = 30 * 86_400; // 30 days (fits uint48)

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatSafeNumber(raw: bigint | undefined, decimals: number): number {
  if (!raw) return 0;
  const parsed = Number(formatUnits(raw, decimals));
  return Number.isFinite(parsed) ? parsed : 0;
}

function toFixedDecimalString(value: number, maxDecimals: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return value.toFixed(maxDecimals).replace(/\.?0+$/, "") || "0";
}

function normalizeHandle(raw: unknown): Hex | null {
  if (typeof raw !== "string" || !raw.startsWith("0x")) return null;
  const hex = raw as Hex;
  return isZeroHandle(hex) ? null : hex;
}

function lookupDecryptedValue(
  map: Record<Hex, bigint>,
  handle: Hex | null | undefined
): bigint | undefined {
  if (!handle) return undefined;
  if (handle in map) return map[handle];
  const lower = handle.toLowerCase() as Hex;
  if (lower in map) return map[lower];
  for (const [k, v] of Object.entries(map)) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function buildSwapPath(
  fromSymbol: PancakeSwapSymbol,
  toSymbol: PancakeSwapSymbol
): Address[] {
  const tokenAddress: Record<PancakeSwapSymbol, Address> = {
    tBNB: BSC_TESTNET_ASSETS.WBNB.address,
    USDT: BSC_TESTNET_ASSETS.USDT.address,
    BUSD: BSC_TESTNET_ASSETS.BUSD.address,
  };

  if (fromSymbol === "tBNB") {
    return [BSC_TESTNET_ASSETS.WBNB.address, tokenAddress[toSymbol]];
  }
  if (toSymbol === "tBNB") {
    return [tokenAddress[fromSymbol], BSC_TESTNET_ASSETS.WBNB.address];
  }
  // Route ERC-20 <-> ERC-20 via WBNB where PancakeSwap V2 Testnet pools are deep
  return [
    tokenAddress[fromSymbol],
    BSC_TESTNET_ASSETS.WBNB.address,
    tokenAddress[toSymbol],
  ];
}

function formatTxError(err: unknown, fallback: string): string {
  if (!err) return fallback;
  const rawMessage =
    typeof err === "object" && err !== null && "shortMessage" in err
      ? String((err as { shortMessage?: unknown }).shortMessage || "")
      : err instanceof Error
        ? err.message
        : String(err);

  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("user rejected") ||
    lower.includes("user denied") ||
    lower.includes("rejected the request") ||
    lower.includes("action_rejected")
  ) {
    return "Transaction signature rejected in wallet.";
  }
  if (
    lower.includes("insufficient funds") ||
    lower.includes("exceeds the balance of the account") ||
    lower.includes("gas * gas fee + value") ||
    lower.includes("not enough funds") ||
    lower.includes("insufficient balance")
  ) {
    return "Insufficient tBNB on BSC Testnet to cover gas or swap value.";
  }
  if (lower.includes("splitnotconfigured")) {
    return "Configure your encrypted split weights before running this action.";
  }
  if (lower.includes("rebalancenotconfigured")) {
    return "Configure blind rebalance automation before triggering a rebalance.";
  }
  if (lower.includes("autopayintervalnotelapsed")) {
    return "Auto-Pay interval has not elapsed yet for this rule.";
  }
  if (lower.includes("autopayruleinactive")) {
    return "This Auto-Pay rule is inactive on-chain.";
  }
  if (lower.includes("invalidcadence")) {
    return "Rebalance cadence must be at least 60 seconds when enabled.";
  }
  if (lower.includes("invalidstrategyid")) {
    return "Strategy slot must be between 0 and 7.";
  }
  if (lower.includes("strategynotactive")) {
    return "This strategy slot is not active on-chain yet.";
  }
  if (lower.includes("rebalancecadencenotelapsed")) {
    return "Rebalance cadence has not elapsed yet for this strategy.";
  }
  if (lower.includes("autorebalancedisabled")) {
    return "Auto-rebalance is disabled for this strategy.";
  }
  if (lower.includes("invalidbucketindex")) {
    return "Invalid vault bucket selected.";
  }
  if (lower.includes("unauthorizedcaller")) {
    return "Connected wallet is not authorized to execute this vault action.";
  }
  if (lower.includes("faucetamountexceedslimit")) {
    return "Requested TestUSDC amount exceeds the faucet per-call limit.";
  }
  return rawMessage.trim() || fallback;
}

function mergeEvents(
  incoming: MetadataSafeEvent[],
  existing: MetadataSafeEvent[]
): MetadataSafeEvent[] {
  const byKey = new Map<string, MetadataSafeEvent>();
  for (const item of [...incoming, ...existing]) {
    const key = item.txHash
      ? `${item.txHash.toLowerCase()}:${item.eventType}`
      : item.id;
    if (!byKey.has(key)) {
      byKey.set(key, item);
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      const blockA = a.blockNumber ?? 0n;
      const blockB = b.blockNumber ?? 0n;
      return blockB > blockA ? 1 : blockB < blockA ? -1 : 0;
    })
    .slice(0, 100);
}

function serializeEvents(events: MetadataSafeEvent[]): StoredVaultEvent[] {
  return events.map((e) => ({
    id: e.id,
    vaultHash: e.vaultHash,
    eventType: e.eventType,
    eventLabel: e.eventLabel,
    timestamp: e.timestamp,
    txHash: e.txHash,
    blockNumber: e.blockNumber !== undefined ? e.blockNumber.toString() : undefined,
    txMode: e.txMode,
  }));
}

function deserializeEvents(stored: StoredVaultEvent[]): MetadataSafeEvent[] {
  return stored.map((e) => ({
    id: e.id,
    vaultHash: e.vaultHash,
    eventType: e.eventType,
    eventLabel: e.eventLabel,
    timestamp: e.timestamp,
    txHash: e.txHash,
    blockNumber: e.blockNumber ? BigInt(e.blockNumber) : undefined,
    txMode: "live",
  }));
}

export function useKovaVault() {
  const { address, isConnected, chainId } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const { switchChainAsync } = useSwitchChain();
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const zama = useZamaClient();

  const activeAddress: Address | null = address ?? null;

  // Live BSC Testnet (Chain 97) native tBNB balance
  const {
    data: nativeBnbData,
    isLoading: isLoadingNative,
    refetch: refetchNativeBnb,
  } = useBalance({
    address,
    chainId: bscTestnet.id,
    query: {
      enabled: Boolean(isConnected && address),
    },
  });

  // Live BSC Testnet (Chain 97) contract reads:
  // [0] WBNB, [1] USDT, [2] BUSD, [3] USDC,
  // [4] TestUSDC, [5] cUSDC handle, [6] cUSDC isOperator,
  // [7] KovaVault getVaultSummary, [8] KovaVault getBucketBalances,
  // [9..13] KovaVault getAutoPayRule(0..4),
  // [14] KovaVault getTargetWeights, [15] KovaVault getDriftThreshold, [16] KovaVault getPrincipalFloor,
  // [17] KovaVault getUnallocatedCash, [18] KovaVault getTotalStrategyAllocated,
  // [19..26] KovaVault getStrategyInfo(0..7)
  const {
    data: onchainReads,
    isLoading: isLoadingReads,
    refetch: refetchOnchainReads,
  } = useReadContracts({
    contracts: address
      ? [
          {
            address: BSC_TESTNET_ASSETS.WBNB.address,
            abi: ERC20_BALANCE_ABI,
            functionName: "balanceOf",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: BSC_TESTNET_ASSETS.USDT.address,
            abi: ERC20_BALANCE_ABI,
            functionName: "balanceOf",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: BSC_TESTNET_ASSETS.BUSD.address,
            abi: ERC20_BALANCE_ABI,
            functionName: "balanceOf",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: BSC_TESTNET_ASSETS.USDC.address,
            abi: ERC20_BALANCE_ABI,
            functionName: "balanceOf",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.testUsdc,
            abi: TEST_USDC_ABI,
            functionName: "balanceOf",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.cUsdc,
            abi: CONFIDENTIAL_USDC_ABI,
            functionName: "confidentialBalanceOf",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.cUsdc,
            abi: CONFIDENTIAL_USDC_ABI,
            functionName: "isOperator",
            args: [address, CONTRACT_ADDRESSES.kovaVault],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getVaultSummary",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getBucketBalances",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getAutoPayRule",
            args: [address, 0],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getAutoPayRule",
            args: [address, 1],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getAutoPayRule",
            args: [address, 2],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getAutoPayRule",
            args: [address, 3],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getAutoPayRule",
            args: [address, 4],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getTargetWeights",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getDriftThreshold",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getPrincipalFloor",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getUnallocatedCash",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getTotalStrategyAllocated",
            args: [address],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 0],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 1],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 2],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 3],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 4],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 5],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 6],
            chainId: bscTestnet.id,
          },
          {
            address: CONTRACT_ADDRESSES.kovaVault,
            abi: KOVA_VAULT_ABI,
            functionName: "getStrategyInfo",
            args: [address, 7],
            chainId: bscTestnet.id,
          },
        ]
      : [],
    query: {
      enabled: Boolean(isConnected && address),
    },
  });

  // Live BSC Testnet token balances
  const bscTestnetBalances: LiveBscTestnetBalances = useMemo(
    () => ({
      tbnb: formatSafeNumber(nativeBnbData?.value, 18),
      wbnb: formatSafeNumber(
        onchainReads?.[0]?.result as bigint | undefined,
        BSC_TESTNET_ASSETS.WBNB.decimals
      ),
      usdt: formatSafeNumber(
        onchainReads?.[1]?.result as bigint | undefined,
        BSC_TESTNET_ASSETS.USDT.decimals
      ),
      busd: formatSafeNumber(
        onchainReads?.[2]?.result as bigint | undefined,
        BSC_TESTNET_ASSETS.BUSD.decimals
      ),
      usdc: formatSafeNumber(
        onchainReads?.[3]?.result as bigint | undefined,
        BSC_TESTNET_ASSETS.USDC.decimals
      ),
      isLoading: isLoadingNative || isLoadingReads,
    }),
    [nativeBnbData, onchainReads, isLoadingNative, isLoadingReads]
  );

  // Live TestUSDC balance (6 decimals), strictly 0 when disconnected or empty on-chain
  const testUsdcBalance = useMemo(
    () =>
      isConnected && address
        ? formatSafeNumber(onchainReads?.[4]?.result as bigint | undefined, 6)
        : 0,
    [address, isConnected, onchainReads]
  );

  // Live operator approval status for KovaVault on ConfidentialUSDC
  const isVaultOperator = Boolean(onchainReads?.[6]?.result);

  // Live KovaVault summary struct
  const vaultSummary: OnchainVaultSummary | null = useMemo(() => {
    if (!isConnected || !address) return null;
    const raw = onchainReads?.[7]?.result as
      | {
          vaultConfigured: boolean;
          splitConfigured: boolean;
          rebalanceConfigured: boolean;
          spendOnlyProfits: boolean;
          autoRebalanceEnabled: boolean;
          permissionlessAutomation: boolean;
          authorizedKeeper: Address;
          rebalanceCadenceSeconds: bigint;
          lastRebalanceAt: bigint;
          activeAutoPayCount: number;
          activeStrategyCount: number;
          vaultHash: Hex;
        }
      | undefined;
    if (!raw) return null;
    return {
      vaultConfigured: Boolean(raw.vaultConfigured),
      splitConfigured: Boolean(raw.splitConfigured),
      rebalanceConfigured: Boolean(raw.rebalanceConfigured),
      spendOnlyProfits: Boolean(raw.spendOnlyProfits),
      autoRebalanceEnabled: Boolean(raw.autoRebalanceEnabled),
      permissionlessAutomation: Boolean(raw.permissionlessAutomation),
      authorizedKeeper: raw.authorizedKeeper ?? zeroAddress,
      rebalanceCadenceSeconds: Number(raw.rebalanceCadenceSeconds ?? 0n),
      lastRebalanceAt: Number(raw.lastRebalanceAt ?? 0n),
      activeAutoPayCount: Number(raw.activeAutoPayCount ?? 0),
      activeStrategyCount: Number(raw.activeStrategyCount ?? 0),
      vaultHash: raw.vaultHash ?? computeVaultHash(address),
    };
  }, [address, isConnected, onchainReads]);

  const vaultHash: Hex | null = useMemo(() => {
    if (!address) return null;
    return vaultSummary?.vaultHash ?? computeVaultHash(address);
  }, [address, vaultSummary]);

  // Live on-chain euint64 ciphertext handles
  const onchainHandles: OnchainVaultHandles = useMemo(() => {
    if (!isConnected || !address) {
      return {
        cUsdc: null,
        unallocatedCash: null,
        totalStrategyAllocated: null,
        savings: null,
        investments: null,
        spending: null,
      };
    }
    const bucketTuple = onchainReads?.[8]?.result as
      | readonly [Hex, Hex, Hex]
      | undefined;
    return {
      cUsdc: normalizeHandle(onchainReads?.[5]?.result),
      unallocatedCash: normalizeHandle(onchainReads?.[17]?.result),
      totalStrategyAllocated: normalizeHandle(onchainReads?.[18]?.result),
      savings: normalizeHandle(bucketTuple?.[0]),
      investments: normalizeHandle(bucketTuple?.[1]),
      spending: normalizeHandle(bucketTuple?.[2]),
    };
  }, [address, isConnected, onchainReads]);

  // Live on-chain v3 strategy slots (0..7)
  const rawStrategySlots = useMemo(() => {
    if (!isConnected || !address) return [];
    const slots: Array<{
      strategyId: number;
      active: boolean;
      cadenceSeconds: number;
      lastRebalanceAt: number;
      autoRebalanceEnabled: boolean;
      allocatedHandle: Hex | null;
    }> = [];

    for (let i = 0; i < MAX_STRATEGIES; i++) {
      const raw = onchainReads?.[19 + i]?.result as
        | {
            strategyId: number;
            cadenceSeconds: bigint;
            lastRebalanceAt: bigint;
            autoRebalanceEnabled: boolean;
            active: boolean;
            allocatedHandle: Hex;
          }
        | undefined;
      if (!raw) continue;
      slots.push({
        strategyId: Number(raw.strategyId ?? i),
        active: Boolean(raw.active),
        cadenceSeconds: Number(raw.cadenceSeconds ?? 0n),
        lastRebalanceAt: Number(raw.lastRebalanceAt ?? 0n),
        autoRebalanceEnabled: Boolean(raw.autoRebalanceEnabled),
        allocatedHandle: normalizeHandle(raw.allocatedHandle),
      });
    }
    return slots;
  }, [address, isConnected, onchainReads]);

  // Auxiliary encrypted handles for optional owner decryption
  const auxiliaryHandles = useMemo(() => {
    if (!isConnected || !address) {
      return {
        wSavings: null as Hex | null,
        wInvestments: null as Hex | null,
        wSpending: null as Hex | null,
        driftThreshold: null as Hex | null,
        principalFloor: null as Hex | null,
      };
    }
    const weightsTuple = onchainReads?.[14]?.result as
      | readonly [Hex, Hex, Hex]
      | undefined;
    return {
      wSavings: normalizeHandle(weightsTuple?.[0]),
      wInvestments: normalizeHandle(weightsTuple?.[1]),
      wSpending: normalizeHandle(weightsTuple?.[2]),
      driftThreshold: normalizeHandle(onchainReads?.[15]?.result),
      principalFloor: normalizeHandle(onchainReads?.[16]?.result),
    };
  }, [address, isConnected, onchainReads]);

  // Wallet-scoped persisted milestones, decrypted ledger, and Auto-Pay metadata
  const [milestones, setMilestones] = useState<VaultMilestones>({
    ...DEFAULT_VAULT_MILESTONES,
  });
  const [autoPayMeta, setAutoPayMeta] = useState<AutoPayMetaMap>({});
  const [cUsdcBalance, setCUsdcBalance] = useState<number>(0);
  const [unallocatedCash, setUnallocatedCash] = useState<number>(0);
  const [strategyBalances, setStrategyBalances] = useState<
    Record<number, number>
  >({});
  const [strategyBucketBalances, setStrategyBucketBalances] = useState<
    Record<number, [number, number, number]>
  >({});
  const [strategyTargetWeightsBps, setStrategyTargetWeightsBps] = useState<
    Record<number, [number, number, number]>
  >({});
  const [hasDecryptedSession, setHasDecryptedSession] =
    useState<boolean>(false);
  const [buckets, setBuckets] = useState<DecryptedBucketBalances>({
    ...EMPTY_BUCKETS,
  });
  const [splitWeights, setSplitWeights] = useState<SplitWeights>({
    ...DEFAULT_SPLIT_WEIGHTS,
  });
  const [driftThresholdBps, setDriftThresholdBps] = useState<number>(500);
  const [principalFloorUsd, setPrincipalFloorUsd] = useState<number>(0);
  const [events, setEvents] = useState<MetadataSafeEvent[]>([]);

  // Action feedback state
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastTxHash, setLastTxHash] = useState<Hex | null>(null);

  const clearFeedback = useCallback(() => {
    setErrorMessage(null);
    setStatusMessage(null);
  }, []);

  // Hydrate wallet-scoped storage whenever connected address changes (or reset on disconnect)
  useEffect(() => {
    if (!isConnected || !address) {
      setMilestones({ ...DEFAULT_VAULT_MILESTONES });
      setAutoPayMeta({});
      setCUsdcBalance(0);
      setUnallocatedCash(0);
      setStrategyBalances({});
      setStrategyBucketBalances({});
      setStrategyTargetWeightsBps({});
      setHasDecryptedSession(false);
      setBuckets({ ...EMPTY_BUCKETS });
      setSplitWeights({ ...DEFAULT_SPLIT_WEIGHTS });
      setDriftThresholdBps(500);
      setPrincipalFloorUsd(0);
      setEvents([]);
      setErrorMessage(null);
      setStatusMessage(null);
      setLastTxHash(null);
      return;
    }

    const storedMilestones = loadVaultMilestones(address);
    const storedMeta = loadAutoPayMeta(address);
    const storedLedger = loadDecryptedLedger(address);

    setMilestones(storedMilestones);
    setAutoPayMeta(storedMeta);
    setCUsdcBalance(storedLedger?.cUsdcBalance ?? 0);
    setUnallocatedCash(storedLedger?.unallocatedCash ?? 0);
    setStrategyBalances(storedLedger?.strategyBalances ?? {});
    setStrategyBucketBalances({});
    setStrategyTargetWeightsBps(storedLedger?.strategyTargetWeightsBps ?? {});
    setHasDecryptedSession(false);
    setBuckets(storedLedger?.buckets ?? { ...EMPTY_BUCKETS });
    setSplitWeights(storedLedger?.splitWeights ?? { ...DEFAULT_SPLIT_WEIGHTS });
    setDriftThresholdBps(storedLedger?.driftThresholdBps ?? 500);
    setPrincipalFloorUsd(storedLedger?.principalFloorUsd ?? 0);
    setEvents(deserializeEvents(loadStoredVaultEvents(address)));
  }, [address, isConnected]);

  // Hydrate live on-chain Auto-Pay rules (slots 0..4) merged with wallet-scoped labels/amounts
  const rawAutoPaySlots = useMemo(() => {
    if (!isConnected || !address) return [];
    const slots: Array<{
      id: number;
      recipient: Address;
      amountHandle: Hex;
      intervalSeconds: number;
      lastPaidAt: number;
      active: boolean;
    }> = [];

    for (let i = 0; i < MAX_AUTOPAY_SLOTS; i++) {
      const tuple = onchainReads?.[9 + i]?.result as
        | readonly [Address, Hex, bigint, bigint, boolean]
        | undefined;
      if (!tuple) continue;
      const [recipient, amountHandle, intervalSeconds, lastPaidAt, active] =
        tuple;
      slots.push({
        id: i,
        recipient,
        amountHandle,
        intervalSeconds: Number(intervalSeconds ?? 0n),
        lastPaidAt: Number(lastPaidAt ?? 0n),
        active: Boolean(active),
      });
    }
    return slots;
  }, [address, isConnected, onchainReads]);

  const autoPayRules: AutoPayRule[] = useMemo(() => {
    return rawAutoPaySlots
      .filter((slot) => slot.active && slot.recipient !== zeroAddress)
      .map((slot) => {
        const meta = autoPayMeta[slot.id];
        return {
          id: slot.id,
          label: meta?.label || `Auto-Pay #${slot.id + 1}`,
          recipient: slot.recipient,
          amountUsd: meta?.amountUsd ?? 0,
          amountHandle: slot.amountHandle,
          intervalSeconds: slot.intervalSeconds,
          intervalDays: Math.max(1, Math.round(slot.intervalSeconds / 86_400)),
          lastPaidAt: slot.lastPaidAt > 0 ? slot.lastPaidAt : null,
          active: slot.active,
        };
      });
  }, [autoPayMeta, rawAutoPaySlots]);

  const appendAndPersistEvents = useCallback(
    (incoming: MetadataSafeEvent[]) => {
      if (incoming.length === 0) return;
      setEvents((prev) => {
        const next = mergeEvents(incoming, prev);
        if (address) {
          saveStoredVaultEvents(address, serializeEvents(next));
        }
        return next;
      });
    },
    [address]
  );

  // Fetch ALL historical VaultEvent logs for this vaultHash via our unpruned
  // BSC Testnet archive indexer (/api/vault-events), with a live RPC fallback
  // for the latest blocks.
  const fetchVaultEvents = useCallback(
    async (force = false) => {
      if (!vaultHash) return;
      try {
        const res = await fetch(
          `/api/vault-events?vaultHash=${vaultHash}${force ? "&force=1" : ""}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const payload = (await res.json()) as {
            events?: StoredVaultEvent[];
          };
          if (Array.isArray(payload.events) && payload.events.length > 0) {
            appendAndPersistEvents(deserializeEvents(payload.events));
            return;
          }
        }
      } catch {
        // Fall through to recent RPC log scan
      }

      if (!publicClient) return;
      try {
        const latestBlock = await publicClient.getBlockNumber();
        const fromBlock = latestBlock > 4000n ? latestBlock - 4000n : 0n;
        const logs = await publicClient.getLogs({
          address: CONTRACT_ADDRESSES.kovaVault,
          event: {
            type: "event",
            name: "VaultEvent",
            inputs: [
              { indexed: true, name: "vaultHash", type: "bytes32" },
              { indexed: false, name: "eventType", type: "uint8" },
              { indexed: false, name: "timestamp", type: "uint64" },
            ],
          },
          args: { vaultHash },
          fromBlock,
          toBlock: latestBlock,
        });

        const parsed: MetadataSafeEvent[] = logs.map((log, idx) => {
          const eventType = Number(log.args.eventType ?? 0);
          const timestamp = Number(log.args.timestamp ?? 0n);
          const txHash = log.transactionHash ?? undefined;
          return {
            id: `${txHash ?? "log"}-${log.logIndex ?? idx}`,
            vaultHash: (log.args.vaultHash ?? vaultHash) as Hex,
            eventType,
            eventLabel: VAULT_EVENT_LABELS[eventType] ?? `EVENT_${eventType}`,
            timestamp,
            txHash,
            blockNumber: log.blockNumber ?? undefined,
            txMode: "live",
          };
        });

        if (parsed.length > 0) {
          appendAndPersistEvents(parsed);
        }
      } catch {
        // Silently ignore transient RPC errors
      }
    },
    [appendAndPersistEvents, publicClient, vaultHash]
  );

  useEffect(() => {
    if (!isConnected || !vaultHash) return;
    void fetchVaultEvents();

    // Zero-PII session ping (sends only keccak256(address) vaultHash, never raw address or balances)
    if (typeof window !== "undefined") {
      const pingKey = `kova:analytics:connected:${vaultHash}`;
      try {
        if (!window.sessionStorage.getItem(pingKey)) {
          window.sessionStorage.setItem(pingKey, "1");
          const analyticsUrl =
            process.env.NEXT_PUBLIC_BOT_ANALYTICS_EVENT_URL ||
            "https://kova-bot.mayorstudiohub.workers.dev/analytics/event";
          void fetch(analyticsUrl, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ event: "wallet_connected", vaultHash }),
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }, [fetchVaultEvents, isConnected, vaultHash]);

  const recordReceiptEvents = useCallback(
    (
      receipt: TransactionReceipt,
      fallbackEvent?: { eventType: number; eventLabel: string }
    ) => {
      if (!vaultHash) return;
      let recordedCount = 0;
      try {
        const parsedLogs = parseEventLogs({
          abi: KOVA_VAULT_ABI,
          eventName: "VaultEvent",
          logs: receipt.logs,
          strict: false,
        });

        const confirmed: MetadataSafeEvent[] = parsedLogs
          .filter((log) => log.args.eventType !== undefined)
          .map((log, idx) => {
            const eventType = Number(log.args.eventType);
            const timestamp = Number(
              log.args.timestamp ?? BigInt(Math.floor(Date.now() / 1000))
            );
            return {
              id: `${receipt.transactionHash}-${idx}`,
              vaultHash: (log.args.vaultHash ?? vaultHash) as Hex,
              eventType,
              eventLabel: VAULT_EVENT_LABELS[eventType] ?? `EVENT_${eventType}`,
              timestamp,
              txHash: receipt.transactionHash,
              blockNumber: receipt.blockNumber,
              txMode: "live",
            };
          });

        if (confirmed.length > 0) {
          recordedCount = confirmed.length;
          appendAndPersistEvents(confirmed);

          // Push txHash to the Cloudflare Worker for <1s Telegram delivery (verified on-chain via receipt)
          const notifyUrl =
            process.env.NEXT_PUBLIC_BOT_NOTIFY_URL ||
            "https://kova-bot.mayorstudiohub.workers.dev/notify";
          void fetch(notifyUrl, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ txHash: receipt.transactionHash }),
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Non-KovaVault transactions (e.g., TestUSDC faucet, WBNB wrap, PancakeSwap) won't emit VaultEvent
      }

      if (recordedCount === 0 && fallbackEvent) {
        appendAndPersistEvents([
          {
            id: `${receipt.transactionHash}-fb-${fallbackEvent.eventType}`,
            vaultHash,
            eventType: fallbackEvent.eventType,
            eventLabel: fallbackEvent.eventLabel,
            timestamp: Math.floor(Date.now() / 1000),
            txHash: receipt.transactionHash,
            blockNumber: receipt.blockNumber,
            txMode: "live",
          },
        ]);
      }
    },
    [appendAndPersistEvents, vaultHash]
  );

  const refreshOnchainState = useCallback(async () => {
    await Promise.all([
      refetchNativeBnb(),
      refetchOnchainReads(),
      fetchVaultEvents(true),
    ]);
  }, [fetchVaultEvents, refetchNativeBnb, refetchOnchainReads]);

  // Derived v3 strategy positions & totals (zero synthetic state)
  const strategyPositions: OnchainStrategyPosition[] = useMemo(() => {
    return rawStrategySlots.map((slot) => ({
      ...slot,
      allocatedUsd: round2(strategyBalances[slot.strategyId] ?? 0),
      buckets: strategyBucketBalances[slot.strategyId],
      targetWeightsBps: strategyTargetWeightsBps[slot.strategyId],
    }));
  }, [
    rawStrategySlots,
    strategyBalances,
    strategyBucketBalances,
    strategyTargetWeightsBps,
  ]);

  const totalStrategyAllocated = useMemo(() => {
    if (rawStrategySlots.length > 0) {
      return round2(
        rawStrategySlots.reduce(
          (sum, slot) =>
            slot.active ? sum + (strategyBalances[slot.strategyId] ?? 0) : sum,
          0
        )
      );
    }
    return round2(
      Object.values(strategyBalances).reduce((sum, val) => sum + (val || 0), 0)
    );
  }, [rawStrategySlots, strategyBalances]);

  const totalVaultUsd = useMemo(
    () =>
      round2(
        unallocatedCash +
          totalStrategyAllocated +
          buckets.savings +
          buckets.investments +
          buckets.spending
      ),
    [unallocatedCash, totalStrategyAllocated, buckets]
  );

  const cUsdcHandleNonZero = Boolean(onchainHandles.cUsdc);

  const hasMinted = useMemo(
    () =>
      testUsdcBalance > 0 ||
      cUsdcBalance > 0 ||
      totalVaultUsd > 0 ||
      cUsdcHandleNonZero ||
      milestones.minted,
    [
      testUsdcBalance,
      cUsdcBalance,
      totalVaultUsd,
      cUsdcHandleNonZero,
      milestones.minted,
    ]
  );

  const hasWrapped = useMemo(
    () =>
      cUsdcHandleNonZero ||
      bscTestnetBalances.wbnb > 0 ||
      milestones.wrapped,
    [bscTestnetBalances.wbnb, cUsdcHandleNonZero, milestones.wrapped]
  );

  const hasSavedStrategy = useMemo(
    () =>
      Boolean(
        vaultSummary?.splitConfigured ||
          vaultSummary?.rebalanceConfigured ||
          (vaultSummary?.activeStrategyCount ?? 0) > 0
      ) || milestones.savedStrategy,
    [
      milestones.savedStrategy,
      vaultSummary?.activeStrategyCount,
      vaultSummary?.rebalanceConfigured,
      vaultSummary?.splitConfigured,
    ]
  );

  const lastRebalanceAt: number | null = useMemo(() => {
    if (vaultSummary?.lastRebalanceAt && vaultSummary.lastRebalanceAt > 0) {
      return Number(vaultSummary.lastRebalanceAt);
    }
    return milestones.lastRebalanceAt;
  }, [milestones.lastRebalanceAt, vaultSummary?.lastRebalanceAt]);

  // Vault config fields hydrated from live on-chain VaultSummary
  const spendOnlyProfits = vaultSummary?.spendOnlyProfits ?? false;
  const keeperAddress: string = vaultSummary?.authorizedKeeper ?? zeroAddress;
  const rebalanceCadenceSeconds = vaultSummary?.rebalanceCadenceSeconds ?? 3600;
  const autoRebalanceEnabled = vaultSummary?.autoRebalanceEnabled ?? false;
  const permissionlessAutomation =
    vaultSummary?.permissionlessAutomation ?? false;

  const updateMilestones = useCallback(
    (patch: Partial<VaultMilestones>) => {
      if (!address) return;
      const next = patchVaultMilestones(address, patch);
      setMilestones(next);
    },
    [address]
  );

  // Shared pre-flight check: require wallet connection + BSC Testnet (Chain 97)
  const ensureReadyForTx = useCallback(async (): Promise<Address> => {
    if (!isConnected || !address) {
      throw new Error(
        "Connect your wallet on BNB Smart Chain Testnet (Chain 97) first."
      );
    }
    if (!publicClient) {
      throw new Error("BSC Testnet RPC client is not ready yet.");
    }
    if (chainId !== bscTestnet.id) {
      await switchChainAsync({ chainId: bscTestnet.id });
    }
    return address;
  }, [address, chainId, isConnected, publicClient, switchChainAsync]);

  const waitForConfirmedReceipt = useCallback(
    async (
      hash: Hex,
      fallbackEvent?: { eventType: number; eventLabel: string }
    ): Promise<TransactionReceipt> => {
      if (!publicClient) {
        throw new Error("BSC Testnet RPC client is unavailable.");
      }
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status === "reverted") {
        throw new Error("Transaction reverted on BSC Testnet.");
      }
      recordReceiptEvents(receipt, fallbackEvent);
      return receipt;
    },
    [publicClient, recordReceiptEvents]
  );

  // ---------------------------------------------------------------------------
  // 1. Mint TestUSDC Faucet (6 decimals)
  // ---------------------------------------------------------------------------
  const mintFaucet = useCallback(
    async (amountUsd: number): Promise<TxActionResult> => {
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid TestUSDC amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("faucet");
      setErrorMessage(null);
      setStatusMessage("Confirm TestUSDC faucet mint in your wallet...");
      setLastTxHash(null);

      try {
        await ensureReadyForTx();
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.testUsdc,
          abi: TEST_USDC_ABI,
          functionName: "faucet",
          args: [rawAmount],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for BSC Testnet confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 103,
          eventLabel: "MINT_TEST_USDC",
        });
        updateMilestones({ minted: true });
        await refreshOnchainState();
        setStatusMessage(
          `Confirmed: minted $${amountUsd.toLocaleString()} TestUSDC on BSC Testnet.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "TestUSDC faucet transaction failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
    ]
  );

  // ---------------------------------------------------------------------------
  // 2. Wrap TestUSDC -> ConfidentialUSDC (ERC-7984)
  // ---------------------------------------------------------------------------
  const wrapToCUsdc = useCallback(
    async (amountUsd: number): Promise<TxActionResult> => {
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid amount of TestUSDC to wrap.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("wrap");
      setErrorMessage(null);
      setStatusMessage("Step 1/2: Approving TestUSDC for cUSDC wrapper...");
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);

        const approveHash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.testUsdc,
          abi: TEST_USDC_ABI,
          functionName: "approve",
          args: [CONTRACT_ADDRESSES.cUsdc, rawAmount],
        });
        setStatusMessage("Step 1/2: Waiting for TestUSDC approval receipt...");
        await waitForConfirmedReceipt(approveHash);

        setStatusMessage("Step 2/2: Confirm cUSDC wrap in your wallet...");
        const wrapHash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.cUsdc,
          abi: CONFIDENTIAL_USDC_ABI,
          functionName: "wrap",
          args: [userAddress, rawAmount],
        });
        setLastTxHash(wrapHash);
        setStatusMessage("Step 2/2: Waiting for cUSDC wrap confirmation...");
        await waitForConfirmedReceipt(wrapHash, {
          eventType: 101,
          eventLabel: "WRAP_CUSDC",
        });

        const nextCUsdc = round2(cUsdcBalance + amountUsd);
        setCUsdcBalance(nextCUsdc);
        patchDecryptedLedger(userAddress, { cUsdcBalance: nextCUsdc });
        updateMilestones({ minted: true, wrapped: true });
        await refreshOnchainState();
        setStatusMessage(
          `Confirmed: wrapped $${amountUsd.toLocaleString()} TestUSDC into confidential cUSDC.`
        );
        return { ok: true, hash: wrapHash };
      } catch (err) {
        const error = formatTxError(err, "Wrapping TestUSDC into cUSDC failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      cUsdcBalance,
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
    ]
  );

  // ---------------------------------------------------------------------------
  // 3. Wrap Native tBNB -> Official WBNB on BSC Testnet
  // ---------------------------------------------------------------------------
  const wrapBnbToWbnb = useCallback(
    async (amountBnb: number): Promise<TxActionResult> => {
      if (!Number.isFinite(amountBnb) || amountBnb <= 0) {
        const error = "Enter a valid tBNB amount to wrap.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("wrap-wbnb");
      setErrorMessage(null);
      setStatusMessage("Confirm tBNB wrap into WBNB in your wallet...");
      setLastTxHash(null);

      try {
        await ensureReadyForTx();
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: BSC_TESTNET_ASSETS.WBNB.address,
          abi: WBNB_ABI,
          functionName: "deposit",
          args: [],
          value: parseEther(toFixedDecimalString(amountBnb, 18)),
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for WBNB wrap confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 104,
          eventLabel: "WRAP_WBNB",
        });
        updateMilestones({ wrapped: true });
        await refreshOnchainState();
        setStatusMessage(
          `Confirmed: wrapped ${amountBnb} tBNB into official WBNB on BSC Testnet.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "WBNB wrap transaction failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
    ]
  );

  // ---------------------------------------------------------------------------
  // 4. PancakeSwap V2 Testnet Live Quote & Swap (tBNB / USDT / BUSD)
  // ---------------------------------------------------------------------------
  const quotePancakeSwap = useCallback(
    async (
      fromSymbol: PancakeSwapSymbol,
      toSymbol: PancakeSwapSymbol,
      amountIn: number
    ): Promise<number | null> => {
      if (
        !publicClient ||
        !Number.isFinite(amountIn) ||
        amountIn <= 0 ||
        fromSymbol === toSymbol
      ) {
        return null;
      }
      try {
        const path = buildSwapPath(fromSymbol, toSymbol);
        const rawIn = parseUnits(toFixedDecimalString(amountIn, 18), 18);
        const amounts = await publicClient.readContract({
          address: PANCAKE_V2_ROUTER_TESTNET,
          abi: PANCAKE_V2_ROUTER_ABI,
          functionName: "getAmountsOut",
          args: [rawIn, path],
        });
        const out = amounts[amounts.length - 1];
        return formatSafeNumber(out, 18);
      } catch {
        return null;
      }
    },
    [publicClient]
  );

  const swapOnPancakeTestnet = useCallback(
    async (
      fromSymbol: PancakeSwapSymbol,
      toSymbol: PancakeSwapSymbol,
      amountIn: number
    ): Promise<TxActionResult> => {
      if (!Number.isFinite(amountIn) || amountIn <= 0) {
        const error = "Enter a valid swap amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (fromSymbol === toSymbol) {
        const error = "Select two different assets to swap.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("pancake-swap");
      setErrorMessage(null);
      setStatusMessage(
        `Fetching live PancakeSwap Testnet quote (${fromSymbol} -> ${toSymbol})...`
      );
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        if (!publicClient) {
          throw new Error("BSC Testnet RPC client is unavailable.");
        }

        const path = buildSwapPath(fromSymbol, toSymbol);
        const rawAmountIn = parseUnits(toFixedDecimalString(amountIn, 18), 18);

        const amounts = await publicClient.readContract({
          address: PANCAKE_V2_ROUTER_TESTNET,
          abi: PANCAKE_V2_ROUTER_ABI,
          functionName: "getAmountsOut",
          args: [rawAmountIn, path],
        });
        const expectedOut = amounts[amounts.length - 1];
        if (!expectedOut || expectedOut <= 0n) {
          throw new Error("Unable to quote this pair on PancakeSwap Testnet.");
        }
        const amountOutMin = (expectedOut * 98n) / 100n; // 2% slippage tolerance
        const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);

        if (fromSymbol !== "tBNB") {
          const fromTokenAddress =
            fromSymbol === "USDT"
              ? BSC_TESTNET_ASSETS.USDT.address
              : BSC_TESTNET_ASSETS.BUSD.address;

          const currentAllowance = await publicClient.readContract({
            address: fromTokenAddress,
            abi: ERC20_WRITE_ABI,
            functionName: "allowance",
            args: [userAddress, PANCAKE_V2_ROUTER_TESTNET],
          });

          if (currentAllowance < rawAmountIn) {
            setStatusMessage(
              `Approving ${fromSymbol} for PancakeSwap V2 Testnet Router...`
            );
            const approveHash = await writeContractAsync({
              chainId: bscTestnet.id,
              address: fromTokenAddress,
              abi: ERC20_WRITE_ABI,
              functionName: "approve",
              args: [PANCAKE_V2_ROUTER_TESTNET, rawAmountIn],
            });
            await waitForConfirmedReceipt(approveHash);
          }
        }

        setStatusMessage(
          `Confirm PancakeSwap swap (${amountIn} ${fromSymbol} -> ${toSymbol}) in your wallet...`
        );

        let swapHash: Hex;
        if (fromSymbol === "tBNB") {
          swapHash = await writeContractAsync({
            chainId: bscTestnet.id,
            address: PANCAKE_V2_ROUTER_TESTNET,
            abi: PANCAKE_V2_ROUTER_ABI,
            functionName: "swapExactETHForTokens",
            args: [amountOutMin, path, userAddress, deadline],
            value: rawAmountIn,
          });
        } else if (toSymbol === "tBNB") {
          swapHash = await writeContractAsync({
            chainId: bscTestnet.id,
            address: PANCAKE_V2_ROUTER_TESTNET,
            abi: PANCAKE_V2_ROUTER_ABI,
            functionName: "swapExactTokensForETH",
            args: [rawAmountIn, amountOutMin, path, userAddress, deadline],
          });
        } else {
          swapHash = await writeContractAsync({
            chainId: bscTestnet.id,
            address: PANCAKE_V2_ROUTER_TESTNET,
            abi: PANCAKE_V2_ROUTER_ABI,
            functionName: "swapExactTokensForTokens",
            args: [rawAmountIn, amountOutMin, path, userAddress, deadline],
          });
        }

        setLastTxHash(swapHash);
        setStatusMessage("Waiting for PancakeSwap swap confirmation...");
        await waitForConfirmedReceipt(swapHash, {
          eventType: 105,
          eventLabel: "PANCAKESWAP_SWAP",
        });
        await refreshOnchainState();

        const estimatedOutDisplay = formatSafeNumber(expectedOut, 18);
        setStatusMessage(
          `Confirmed: swapped ${amountIn} ${fromSymbol} for ~${estimatedOutDisplay.toFixed(4)} ${toSymbol} on PancakeSwap Testnet.`
        );
        return { ok: true, hash: swapHash };
      } catch (err) {
        const error = formatTxError(err, "PancakeSwap Testnet swap failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      publicClient,
      refreshOnchainState,
      waitForConfirmedReceipt,
      writeContractAsync,
    ]
  );

  // ---------------------------------------------------------------------------
  // 5. Deposit cUSDC into KovaVault (Operator check -> FHE encrypt -> deposit)
  // ---------------------------------------------------------------------------
  const depositToVault = useCallback(
    async (amountUsd: number): Promise<TxActionResult> => {
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid cUSDC deposit amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("deposit");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        if (!publicClient) {
          throw new Error("BSC Testnet RPC client is unavailable.");
        }

        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);

        // Start FHE encryption immediately in parallel with operator check / approval
        setStatusMessage("Encrypting deposit amount with Zama FHEVM...");
        const encPromise = zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          rawAmount
        );

        // Skip redundant RPC round-trip when live read already confirmed operator approval
        let operatorApproved = isVaultOperator;
        if (!operatorApproved) {
          operatorApproved = await publicClient.readContract({
            address: CONTRACT_ADDRESSES.cUsdc,
            abi: CONFIDENTIAL_USDC_ABI,
            functionName: "isOperator",
            args: [userAddress, CONTRACT_ADDRESSES.kovaVault],
          });
        }

        if (!operatorApproved) {
          setStatusMessage(
            "Step 1/2: Authorizing KovaVault as cUSDC operator in your wallet..."
          );
          const until =
            Math.floor(Date.now() / 1000) + OPERATOR_DURATION_SECONDS;
          const opHash = await writeContractAsync({
            chainId: bscTestnet.id,
            address: CONTRACT_ADDRESSES.cUsdc,
            abi: CONFIDENTIAL_USDC_ABI,
            functionName: "setOperator",
            args: [CONTRACT_ADDRESSES.kovaVault, until],
          });
          setStatusMessage("Step 1/2: Waiting for operator approval receipt...");
          await waitForConfirmedReceipt(opHash);
        }

        const enc = await encPromise;

        setStatusMessage("Confirm confidential vault deposit in your wallet...");
        const depositHash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "deposit",
          args: [enc.handle, enc.proof],
        });
        setLastTxHash(depositHash);
        setStatusMessage("Waiting for KovaVault deposit confirmation...");
        await waitForConfirmedReceipt(depositHash, {
          eventType: 1,
          eventLabel: VAULT_EVENT_LABELS[1] ?? "DEPOSIT",
        });

        // Mirror exact KovaVault v3 deposit accounting: credits encrypted unallocatedCash
        const nextCUsdc = Math.max(0, round2(cUsdcBalance - amountUsd));
        const nextUnallocatedCash = round2(unallocatedCash + amountUsd);

        setCUsdcBalance(nextCUsdc);
        setUnallocatedCash(nextUnallocatedCash);
        patchDecryptedLedger(userAddress, {
          cUsdcBalance: nextCUsdc,
          unallocatedCash: nextUnallocatedCash,
        });
        updateMilestones({ minted: true, wrapped: true });
        void refreshOnchainState();

        setStatusMessage(
          `Confirmed: deposited $${amountUsd.toLocaleString()} cUSDC into your encrypted Vault Cash. Ready to allocate to any strategy.`
        );
        return { ok: true, hash: depositHash };
      } catch (err) {
        const error = formatTxError(err, "KovaVault deposit failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      cUsdcBalance,
      ensureReadyForTx,
      isVaultOperator,
      publicClient,
      refreshOnchainState,
      unallocatedCash,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 6. Withdraw cUSDC from KovaVault (0=Savings, 1=Investments, 2=Spending, 3=Vault Cash)
  // ---------------------------------------------------------------------------
  const withdrawFromVault = useCallback(
    async (
      bucketIndex: 0 | 1 | 2 | 3,
      amountUsd: number
    ): Promise<TxActionResult> => {
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid withdrawal amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("withdraw");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);

        setStatusMessage("Encrypting withdrawal amount with Zama FHEVM...");
        const enc = await zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          rawAmount
        );

        setStatusMessage("Confirm confidential withdrawal in your wallet...");
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "withdraw",
          args: [bucketIndex, enc.handle, enc.proof],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for KovaVault withdrawal confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 2,
          eventLabel: VAULT_EVENT_LABELS[2] ?? "WITHDRAW",
        });

        const blockedByFloor =
          spendOnlyProfits &&
          principalFloorUsd > 0 &&
          totalVaultUsd - amountUsd < principalFloorUsd;

        if (!blockedByFloor) {
          if (bucketIndex === 3) {
            if (unallocatedCash >= amountUsd) {
              const nextCash = Math.max(0, round2(unallocatedCash - amountUsd));
              const nextCUsdc = round2(cUsdcBalance + amountUsd);
              setUnallocatedCash(nextCash);
              setCUsdcBalance(nextCUsdc);
              patchDecryptedLedger(userAddress, {
                cUsdcBalance: nextCUsdc,
                unallocatedCash: nextCash,
              });
            }
          } else {
            const bucketKey =
              bucketIndex === 0
                ? "savings"
                : bucketIndex === 1
                  ? "investments"
                  : "spending";

            if (buckets[bucketKey] >= amountUsd) {
              const nextBuckets: DecryptedBucketBalances = {
                ...buckets,
                [bucketKey]: Math.max(
                  0,
                  round2(buckets[bucketKey] - amountUsd)
                ),
              };
              const nextCUsdc = round2(cUsdcBalance + amountUsd);
              setBuckets(nextBuckets);
              setCUsdcBalance(nextCUsdc);
              patchDecryptedLedger(userAddress, {
                cUsdcBalance: nextCUsdc,
                buckets: nextBuckets,
              });
            }
          }
        }

        await refreshOnchainState();
        const sourceLabel =
          bucketIndex === 3 ? "your Vault Cash" : "your vault bucket";
        setStatusMessage(
          blockedByFloor
            ? "Withdrawal confirmed on-chain (Spend-Only-Profits guard may have clamped payout to 0; click Decrypt to verify exact balance)."
            : `Confirmed: withdrew $${amountUsd.toLocaleString()} cUSDC from ${sourceLabel}.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "KovaVault withdrawal failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      buckets,
      cUsdcBalance,
      ensureReadyForTx,
      principalFloorUsd,
      refreshOnchainState,
      spendOnlyProfits,
      totalVaultUsd,
      unallocatedCash,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 7. Configure Encrypted 3-Bucket Split Weights (Single shared ZKPoK proof!)
  // ---------------------------------------------------------------------------
  const saveSplitWeights = useCallback(
    async (next: SplitWeights): Promise<TxActionResult> => {
      if (
        next.savings < 0 ||
        next.investments < 0 ||
        next.spending < 0 ||
        Math.round(next.savings + next.investments + next.spending) !== 100
      ) {
        const error = "Split weights must be non-negative and sum to 100%.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("save-split");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const wSavingsBps = BigInt(Math.round(next.savings * 100));
        const wInvestmentsBps = BigInt(Math.round(next.investments * 100));
        const wSpendingBps = 10_000n - wSavingsBps - wInvestmentsBps;

        setStatusMessage("Encrypting 3 bucket weights in a single FHE batch...");
        const batch = await zama.encryptUint64Batch(
          CONTRACT_ADDRESSES.kovaVault,
          [wSavingsBps, wInvestmentsBps, wSpendingBps]
        );

        setStatusMessage("Confirm encrypted split configuration in your wallet...");
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "configureSplit",
          args: [
            batch.handles[0],
            batch.handles[1],
            batch.handles[2],
            batch.proof,
          ],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for split configuration confirmation...");
        await waitForConfirmedReceipt(hash);

        setSplitWeights(next);
        patchDecryptedLedger(userAddress, { splitWeights: next });
        updateMilestones({ savedStrategy: true });
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: encrypted split weights (${next.savings}% / ${next.investments}% / ${next.spending}%) saved on-chain.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(
          err,
          "Saving encrypted split weights failed."
        );
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 8. Execute Private Split across encrypted vault buckets
  // ---------------------------------------------------------------------------
  const executePrivateSplit = useCallback(async (): Promise<TxActionResult> => {
    setBusyAction("run-split");
    setErrorMessage(null);
    setStatusMessage("Confirm private split execution in your wallet...");
    setLastTxHash(null);

    try {
      const userAddress = await ensureReadyForTx();
      const hash = await writeContractAsync({
        chainId: bscTestnet.id,
        address: CONTRACT_ADDRESSES.kovaVault,
        abi: KOVA_VAULT_ABI,
        functionName: "executePrivateSplit",
        args: [],
      });
      setLastTxHash(hash);
      setStatusMessage("Waiting for private split confirmation...");
      await waitForConfirmedReceipt(hash);

      const liquidUsd = round2(
        unallocatedCash +
          buckets.savings +
          buckets.investments +
          buckets.spending
      );
      if (liquidUsd > 0) {
        const nextBuckets: DecryptedBucketBalances = {
          savings: round2((liquidUsd * splitWeights.savings) / 100),
          investments: round2((liquidUsd * splitWeights.investments) / 100),
          spending: round2((liquidUsd * splitWeights.spending) / 100),
        };
        setBuckets(nextBuckets);
        setUnallocatedCash(0);
        patchDecryptedLedger(userAddress, {
          buckets: nextBuckets,
          unallocatedCash: 0,
        });
      }

      await refreshOnchainState();
      setStatusMessage(
        "Confirmed: private split executed over encrypted balances on BSC Testnet."
      );
      return { ok: true, hash };
    } catch (err) {
      const error = formatTxError(err, "Private split execution failed.");
      setErrorMessage(error);
      setStatusMessage(null);
      return { ok: false, error };
    } finally {
      setBusyAction(null);
    }
  }, [
    buckets,
    ensureReadyForTx,
    refreshOnchainState,
    splitWeights,
    unallocatedCash,
    waitForConfirmedReceipt,
    writeContractAsync,
  ]);

  // ---------------------------------------------------------------------------
  // 9. Configure Automation & Blind Rebalance
  // ---------------------------------------------------------------------------
  const saveAutomationConfig = useCallback(
    async (
      driftBps: number,
      keeper: string,
      cadenceSeconds: number,
      autoRebalance: boolean,
      permissionless: boolean
    ): Promise<TxActionResult> => {
      if (!Number.isFinite(driftBps) || driftBps < 0 || driftBps > 10_000) {
        const error = "Drift threshold must be between 0 and 10,000 bps.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      const trimmedKeeper = keeper.trim();
      const keeperAddr: Address =
        trimmedKeeper && isAddress(trimmedKeeper)
          ? (trimmedKeeper as Address)
          : zeroAddress;

      const normalizedCadence = autoRebalance
        ? Math.max(60, Math.floor(cadenceSeconds))
        : cadenceSeconds === 0
          ? 0
          : Math.max(60, Math.floor(cadenceSeconds));

      setBusyAction("save-rebalance");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        setStatusMessage("Encrypting drift threshold with Zama FHEVM...");
        const enc = await zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          BigInt(Math.round(driftBps))
        );

        setStatusMessage("Confirm automation settings in your wallet...");
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "configureAutomation",
          args: [
            enc.handle,
            keeperAddr,
            BigInt(normalizedCadence),
            autoRebalance,
            permissionless,
            enc.proof,
          ],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for automation configuration confirmation...");
        await waitForConfirmedReceipt(hash);

        setDriftThresholdBps(driftBps);
        patchDecryptedLedger(userAddress, { driftThresholdBps: driftBps });
        updateMilestones({ savedStrategy: true });
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: encrypted drift threshold (${(driftBps / 100).toFixed(1)}%) and automation saved.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(
          err,
          "Saving rebalance automation config failed."
        );
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // Clean wrapper for existing call sites
  const saveRebalanceConfig = useCallback(
    async (driftBps: number, keeper: string): Promise<TxActionResult> => {
      const normalizedKeeper = isAddress(keeper.trim())
        ? keeper.trim()
        : zeroAddress;
      return saveAutomationConfig(
        driftBps,
        normalizedKeeper,
        3600,
        true,
        normalizedKeeper === zeroAddress
      );
    },
    [saveAutomationConfig]
  );

  // ---------------------------------------------------------------------------
  // 10. Trigger Blind Rebalance
  // ---------------------------------------------------------------------------
  const triggerBlindRebalance = useCallback(async (): Promise<TxActionResult> => {
    setBusyAction("trigger-rebalance");
    setErrorMessage(null);
    setStatusMessage("Confirm blind rebalance execution in your wallet...");
    setLastTxHash(null);

    try {
      const userAddress = await ensureReadyForTx();
      const hash = await writeContractAsync({
        chainId: bscTestnet.id,
        address: CONTRACT_ADDRESSES.kovaVault,
        abi: KOVA_VAULT_ABI,
        functionName: "executeBlindRebalance",
        args: [userAddress],
      });
      setLastTxHash(hash);
      setStatusMessage("Waiting for blind rebalance confirmation...");
      await waitForConfirmedReceipt(hash);

      const now = Math.floor(Date.now() / 1000);
      updateMilestones({ lastRebalanceAt: now });
      await refreshOnchainState();

      setStatusMessage(
        "Confirmed: blind rebalance executed over ciphertext with zero bucket leakage."
      );
      return { ok: true, hash };
    } catch (err) {
      const error = formatTxError(err, "Blind rebalance execution failed.");
      setErrorMessage(error);
      setStatusMessage(null);
      return { ok: false, error };
    } finally {
      setBusyAction(null);
    }
  }, [
    ensureReadyForTx,
    refreshOnchainState,
    updateMilestones,
    waitForConfirmedReceipt,
    writeContractAsync,
  ]);

  // ---------------------------------------------------------------------------
  // 11. Add Encrypted Auto-Pay Rule
  // ---------------------------------------------------------------------------
  const addAutoPayRule = useCallback(
    async (
      label: string,
      recipient: Address,
      amountUsd: number,
      intervalDays: number
    ): Promise<TxActionResult> => {
      if (!label.trim()) {
        const error = "Enter a label for this Auto-Pay rule.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!isAddress(recipient) || recipient === zeroAddress) {
        const error = "Enter a valid non-zero recipient address.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid Auto-Pay amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!Number.isFinite(intervalDays) || intervalDays <= 0) {
        const error = "Enter a valid payment interval in days.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      // Find first available slot 0..4 from on-chain state
      const occupiedIds = new Set(
        rawAutoPaySlots.filter((s) => s.active).map((s) => s.id)
      );
      let nextSlot = -1;
      for (let slot = 0; slot < MAX_AUTOPAY_SLOTS; slot++) {
        if (!occupiedIds.has(slot)) {
          nextSlot = slot;
          break;
        }
      }
      if (nextSlot < 0) {
        const error =
          "Maximum of 5 active Auto-Pay rules reached on KovaVault.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("add-autopay");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);
        const intervalSeconds = BigInt(
          Math.max(60, Math.round(intervalDays * 86_400))
        );

        setStatusMessage("Encrypting Auto-Pay amount with Zama FHEVM...");
        const enc = await zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          rawAmount
        );

        setStatusMessage("Confirm Auto-Pay rule creation in your wallet...");
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "configureAutoPay",
          args: [
            nextSlot,
            recipient,
            enc.handle,
            intervalSeconds,
            true,
            enc.proof,
          ],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for Auto-Pay configuration confirmation...");
        await waitForConfirmedReceipt(hash);

        const nextMeta = setAutoPayRuleMeta(userAddress, nextSlot, {
          label: label.trim(),
          amountUsd,
        });
        setAutoPayMeta(nextMeta);
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: encrypted Auto-Pay rule "${label.trim()}" saved in slot #${nextSlot + 1}.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "Configuring Auto-Pay rule failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      rawAutoPaySlots,
      refreshOnchainState,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 12. Execute Auto-Pay Rule
  // ---------------------------------------------------------------------------
  const runAutoPayRule = useCallback(
    async (ruleId: number): Promise<TxActionResult> => {
      if (ruleId < 0 || ruleId >= MAX_AUTOPAY_SLOTS) {
        const error = "Invalid Auto-Pay rule slot.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction(`run-autopay-${ruleId}`);
      setErrorMessage(null);
      setStatusMessage("Confirm Auto-Pay execution in your wallet...");
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "executeAutoPay",
          args: [userAddress, ruleId],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for Auto-Pay execution confirmation...");
        await waitForConfirmedReceipt(hash);

        const rule = autoPayRules.find((r) => r.id === ruleId);
        const profitOk =
          !spendOnlyProfits ||
          (rule !== undefined &&
            totalVaultUsd - rule.amountUsd >= principalFloorUsd);
        if (rule && rule.amountUsd > 0 && profitOk) {
          if (buckets.spending >= rule.amountUsd) {
            const nextBuckets: DecryptedBucketBalances = {
              ...buckets,
              spending: Math.max(0, round2(buckets.spending - rule.amountUsd)),
            };
            setBuckets(nextBuckets);
            patchDecryptedLedger(userAddress, { buckets: nextBuckets });
          } else if (unallocatedCash >= rule.amountUsd) {
            const nextCash = Math.max(
              0,
              round2(unallocatedCash - rule.amountUsd)
            );
            setUnallocatedCash(nextCash);
            patchDecryptedLedger(userAddress, { unallocatedCash: nextCash });
          }
        }

        await refreshOnchainState();
        setStatusMessage(
          `Confirmed: confidential Auto-Pay "${rule?.label ?? `#${ruleId + 1}`}" executed via ERC-7984.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "Auto-Pay execution failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      autoPayRules,
      buckets,
      ensureReadyForTx,
      principalFloorUsd,
      refreshOnchainState,
      spendOnlyProfits,
      totalVaultUsd,
      unallocatedCash,
      waitForConfirmedReceipt,
      writeContractAsync,
    ]
  );

  // ---------------------------------------------------------------------------
  // 13. Configure Spend-Only-Profits Guard
  // ---------------------------------------------------------------------------
  const updateSpendOnlyProfits = useCallback(
    async (enabled: boolean, floorUsd: number): Promise<TxActionResult> => {
      if (!Number.isFinite(floorUsd) || floorUsd < 0) {
        const error = "Principal floor must be 0 or greater.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("spend-only-profits");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const rawFloor = parseUnits(toFixedDecimalString(floorUsd, 6), 6);

        setStatusMessage("Encrypting principal floor with Zama FHEVM...");
        const enc = await zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          rawFloor
        );

        setStatusMessage("Confirm Spend-Only-Profits update in your wallet...");
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "setSpendOnlyProfits",
          args: [enabled, enc.handle, enc.proof],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for Spend-Only-Profits confirmation...");
        await waitForConfirmedReceipt(hash);

        setPrincipalFloorUsd(floorUsd);
        patchDecryptedLedger(userAddress, { principalFloorUsd: floorUsd });
        await refreshOnchainState();

        setStatusMessage(
          enabled
            ? `Confirmed: principal floor updated to $${floorUsd.toLocaleString()} (Spend-Only-Profits enabled).`
            : floorUsd > 0
              ? `Confirmed: principal floor updated to $${floorUsd.toLocaleString()} (Spend-Only-Profits guard is off).`
              : "Confirmed: Spend-Only-Profits disabled on-chain."
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(
          err,
          "Updating Spend-Only-Profits guard failed."
        );
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 14. Create or Update Encrypted Multi-Strategy Slot (0..7)
  // ---------------------------------------------------------------------------
  const createOrUpdateStrategyOnChain = useCallback(
    async (
      slotId: number,
      weights: SplitWeights,
      driftBps: number,
      cadenceSeconds: number,
      autoRebalance: boolean,
      permissionless: boolean
    ): Promise<TxActionResult> => {
      if (!Number.isInteger(slotId) || slotId < 0 || slotId >= MAX_STRATEGIES) {
        const error = "Strategy slot must be an integer between 0 and 7.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (
        weights.savings < 0 ||
        weights.investments < 0 ||
        weights.spending < 0 ||
        Math.round(weights.savings + weights.investments + weights.spending) !==
          100
      ) {
        const error = "Strategy weights must be non-negative and sum to 100%.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!Number.isFinite(driftBps) || driftBps < 0 || driftBps > 10_000) {
        const error = "Drift threshold must be between 0 and 10,000 bps.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      const normalizedCadence = autoRebalance
        ? Math.max(60, Math.floor(cadenceSeconds))
        : cadenceSeconds === 0
          ? 0
          : Math.max(60, Math.floor(cadenceSeconds));

      setBusyAction(`save-strategy-${slotId}`);
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const w0Bps = BigInt(Math.round(weights.savings * 100));
        const w1Bps = BigInt(Math.round(weights.investments * 100));
        const w2Bps = 10_000n - w0Bps - w1Bps;
        const driftBig = BigInt(Math.round(driftBps));

        setStatusMessage(
          "Encrypting strategy weights & drift threshold in a single FHE batch..."
        );
        const batch = await zama.encryptUint64Batch(
          CONTRACT_ADDRESSES.kovaVault,
          [w0Bps, w1Bps, w2Bps, driftBig]
        );

        setStatusMessage(
          `Confirm strategy slot #${slotId + 1} creation in your wallet...`
        );
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "createOrUpdateStrategy",
          args: [
            slotId,
            batch.handles[0],
            batch.handles[1],
            batch.handles[2],
            batch.handles[3],
            BigInt(normalizedCadence),
            autoRebalance,
            permissionless,
            batch.proof,
          ],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for strategy configuration confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 10,
          eventLabel: VAULT_EVENT_LABELS[10] ?? "STRATEGY_CONFIGURED",
        });

        const nextSlotWeights: Record<number, [number, number, number]> = {
          ...strategyTargetWeightsBps,
          [slotId]: [Number(w0Bps), Number(w1Bps), Number(w2Bps)],
        };
        setStrategyTargetWeightsBps(nextSlotWeights);
        patchDecryptedLedger(userAddress, {
          strategyTargetWeightsBps: nextSlotWeights,
        });
        updateMilestones({ savedStrategy: true });
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: encrypted strategy slot #${slotId + 1} saved on-chain.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(
          err,
          "Saving encrypted strategy on-chain failed."
        );
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 15. Allocate Encrypted Vault Cash -> Strategy Slot
  // ---------------------------------------------------------------------------
  const allocateToStrategy = useCallback(
    async (strategyId: number, amountUsd: number): Promise<TxActionResult> => {
      if (
        !Number.isInteger(strategyId) ||
        strategyId < 0 ||
        strategyId >= MAX_STRATEGIES
      ) {
        const error = "Strategy slot must be an integer between 0 and 7.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid allocation amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction(`allocate-strategy-${strategyId}`);
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);

        setStatusMessage("Encrypting allocation amount with Zama FHEVM...");
        const enc = await zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          rawAmount
        );

        setStatusMessage(
          `Confirm allocation to strategy #${strategyId + 1} in your wallet...`
        );
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "allocateToStrategy",
          args: [strategyId, enc.handle, enc.proof],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for strategy allocation confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 11,
          eventLabel: VAULT_EVENT_LABELS[11] ?? "STRATEGY_ALLOCATED",
        });

        const nextCash = Math.max(0, round2(unallocatedCash - amountUsd));
        const nextStrategyBalances: Record<number, number> = {
          ...strategyBalances,
          [strategyId]: round2((strategyBalances[strategyId] ?? 0) + amountUsd),
        };

        setUnallocatedCash(nextCash);
        setStrategyBalances(nextStrategyBalances);
        patchDecryptedLedger(userAddress, {
          unallocatedCash: nextCash,
          strategyBalances: nextStrategyBalances,
        });
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: allocated $${amountUsd.toLocaleString()} from Vault Cash to strategy #${strategyId + 1}.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "Allocating to strategy failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyBalances,
      unallocatedCash,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 16. Deallocate Encrypted Funds from Strategy Slot -> Vault Cash
  // ---------------------------------------------------------------------------
  const deallocateFromStrategy = useCallback(
    async (strategyId: number, amountUsd: number): Promise<TxActionResult> => {
      if (
        !Number.isInteger(strategyId) ||
        strategyId < 0 ||
        strategyId >= MAX_STRATEGIES
      ) {
        const error = "Strategy slot must be an integer between 0 and 7.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = "Enter a valid deallocation amount greater than 0.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction(`deallocate-strategy-${strategyId}`);
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);

        setStatusMessage("Encrypting deallocation amount with Zama FHEVM...");
        const enc = await zama.encryptUint64(
          CONTRACT_ADDRESSES.kovaVault,
          rawAmount
        );

        setStatusMessage(
          `Confirm deallocation from strategy #${strategyId + 1} in your wallet...`
        );
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "deallocateFromStrategy",
          args: [strategyId, enc.handle, enc.proof],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for strategy deallocation confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 12,
          eventLabel: VAULT_EVENT_LABELS[12] ?? "STRATEGY_DEALLOCATED",
        });

        const prevAlloc = strategyBalances[strategyId] ?? 0;
        const nextAlloc = Math.max(0, round2(prevAlloc - amountUsd));
        const nextStrategyBalances: Record<number, number> = {
          ...strategyBalances,
          [strategyId]: nextAlloc,
        };
        const nextCash = round2(unallocatedCash + amountUsd);

        setStrategyBalances(nextStrategyBalances);
        setUnallocatedCash(nextCash);
        patchDecryptedLedger(userAddress, {
          unallocatedCash: nextCash,
          strategyBalances: nextStrategyBalances,
        });
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: deallocated $${amountUsd.toLocaleString()} from strategy #${strategyId + 1} back to Vault Cash.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(err, "Deallocating from strategy failed.");
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyBalances,
      unallocatedCash,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  // ---------------------------------------------------------------------------
  // 17. Execute Blind Rebalance on a Specific Strategy Slot
  // ---------------------------------------------------------------------------
  const rebalanceStrategy = useCallback(
    async (strategyId: number): Promise<TxActionResult> => {
      if (
        !Number.isInteger(strategyId) ||
        strategyId < 0 ||
        strategyId >= MAX_STRATEGIES
      ) {
        const error = "Strategy slot must be an integer between 0 and 7.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction(`rebalance-strategy-${strategyId}`);
      setErrorMessage(null);
      setStatusMessage(
        `Confirm blind rebalance for strategy #${strategyId + 1} in your wallet...`
      );
      setLastTxHash(null);

      try {
        const userAddress = await ensureReadyForTx();
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "executeStrategyRebalance",
          args: [userAddress, strategyId],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for strategy rebalance confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 13,
          eventLabel: VAULT_EVENT_LABELS[13] ?? "STRATEGY_REBALANCED",
        });

        const now = Math.floor(Date.now() / 1000);
        updateMilestones({ lastRebalanceAt: now });
        await refreshOnchainState();

        setStatusMessage(
          `Confirmed: blind rebalance executed on strategy #${strategyId + 1} with zero balance leakage.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(
          err,
          "Strategy blind rebalance execution failed."
        );
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      strategyTargetWeightsBps,
      updateMilestones,
      waitForConfirmedReceipt,
      writeContractAsync,
    ]
  );

  // ---------------------------------------------------------------------------
  // 18. Owner Decryption via Zama EIP-712 Session + Real userDecrypt
  // ---------------------------------------------------------------------------
  const decryptVaultBalances = useCallback(async (): Promise<TxActionResult> => {
    if (!isConnected || !address) {
      const error = "Connect your wallet to decrypt confidential FHE balances.";
      setErrorMessage(error);
      return { ok: false, error };
    }

    setBusyAction("decrypt");
    setErrorMessage(null);
    setStatusMessage("Sign EIP-712 decryption session in your wallet...");

    try {
      const session = await zama.authorizeOwnerView([
        CONTRACT_ADDRESSES.kovaVault,
        CONTRACT_ADDRESSES.cUsdc,
      ]);

      if (!session) {
        const error =
          zama.sdkError || "Owner decryption authorization was cancelled.";
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      }

      const seenPairKeys = new Set<string>();
      const pushUniquePair = (
        target: DecryptHandlePair[],
        handle: Hex | null | undefined,
        contractAddress: Address
      ) => {
        if (!handle || isZeroHandle(handle)) return;
        const key = `${contractAddress.toLowerCase()}:${handle.toLowerCase()}`;
        if (seenPairKeys.has(key)) return;
        seenPairKeys.add(key);
        target.push({ handle, contractAddress });
      };

      // Build primary balance handle pairs: cUSDC + Vault Cash + 3 buckets + active strategies
      const primaryPairs: DecryptHandlePair[] = [];
      pushUniquePair(primaryPairs, onchainHandles.cUsdc, CONTRACT_ADDRESSES.cUsdc);
      pushUniquePair(
        primaryPairs,
        onchainHandles.unallocatedCash,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        primaryPairs,
        onchainHandles.savings,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        primaryPairs,
        onchainHandles.investments,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        primaryPairs,
        onchainHandles.spending,
        CONTRACT_ADDRESSES.kovaVault
      );
      for (const slot of rawStrategySlots) {
        if (slot.active && slot.allocatedHandle) {
          pushUniquePair(
            primaryPairs,
            slot.allocatedHandle,
            CONTRACT_ADDRESSES.kovaVault
          );
        }
      }

      // Auxiliary encrypted config & Auto-Pay handles
      const auxPairs: DecryptHandlePair[] = [];
      pushUniquePair(
        auxPairs,
        auxiliaryHandles.wSavings,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        auxPairs,
        auxiliaryHandles.wInvestments,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        auxPairs,
        auxiliaryHandles.wSpending,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        auxPairs,
        auxiliaryHandles.driftThreshold,
        CONTRACT_ADDRESSES.kovaVault
      );
      pushUniquePair(
        auxPairs,
        auxiliaryHandles.principalFloor,
        CONTRACT_ADDRESSES.kovaVault
      );
      for (const slot of rawAutoPaySlots) {
        if (slot.active && !isZeroHandle(slot.amountHandle)) {
          pushUniquePair(auxPairs, slot.amountHandle, CONTRACT_ADDRESSES.kovaVault);
        }
      }

      // Fetch encrypted per-strategy bucket handles (b0, b1, b2) AND
      // on-chain encrypted targetWeightsBps[0..2] from _strategies[owner][slot] storage (base slot 3, offsets +4..+6)
      // so unfunded slots also reveal their real encrypted target weights across browser sessions.
      const slotBucketHandles: Record<
        number,
        [Hex | null, Hex | null, Hex | null]
      > = {};
      const slotWeightHandles: Record<
        number,
        [Hex | null, Hex | null, Hex | null]
      > = {};
      if (publicClient) {
        const activeSlots = rawStrategySlots.filter((s) => s.active);
        const outerStrategiesSlot = keccak256(
          encodeAbiParameters(parseAbiParameters("address, uint256"), [
            address,
            3n,
          ])
        );

        const [bucketResults, weightResults] = await Promise.all([
          Promise.allSettled(
            activeSlots.map((slot) =>
              publicClient.readContract({
                address: CONTRACT_ADDRESSES.kovaVault,
                abi: KOVA_VAULT_ABI,
                functionName: "getStrategyBuckets",
                args: [address, slot.strategyId],
              })
            )
          ),
          Promise.allSettled(
            activeSlots.map(async (slot) => {
              const structBase = BigInt(
                keccak256(
                  encodeAbiParameters(
                    parseAbiParameters("uint256, bytes32"),
                    [BigInt(slot.strategyId), outerStrategiesSlot]
                  )
                )
              );
              const [w0, w1, w2] = await Promise.all([
                publicClient.getStorageAt({
                  address: CONTRACT_ADDRESSES.kovaVault,
                  slot: toHex(structBase + 4n, { size: 32 }),
                }),
                publicClient.getStorageAt({
                  address: CONTRACT_ADDRESSES.kovaVault,
                  slot: toHex(structBase + 5n, { size: 32 }),
                }),
                publicClient.getStorageAt({
                  address: CONTRACT_ADDRESSES.kovaVault,
                  slot: toHex(structBase + 6n, { size: 32 }),
                }),
              ]);
              return [w0 ?? null, w1 ?? null, w2 ?? null] as const;
            })
          ),
        ]);

        activeSlots.forEach((slot, idx) => {
          const settled = bucketResults[idx];
          if (settled.status === "fulfilled" && Array.isArray(settled.value)) {
            const tuple = settled.value as readonly [Hex, Hex, Hex];
            const h0 = normalizeHandle(tuple[0]);
            const h1 = normalizeHandle(tuple[1]);
            const h2 = normalizeHandle(tuple[2]);
            slotBucketHandles[slot.strategyId] = [h0, h1, h2];
            pushUniquePair(auxPairs, h0, CONTRACT_ADDRESSES.kovaVault);
            pushUniquePair(auxPairs, h1, CONTRACT_ADDRESSES.kovaVault);
            pushUniquePair(auxPairs, h2, CONTRACT_ADDRESSES.kovaVault);
          }

          const settledWeights = weightResults[idx];
          if (settledWeights.status === "fulfilled") {
            const [raw0, raw1, raw2] = settledWeights.value;
            const w0 = normalizeHandle(raw0);
            const w1 = normalizeHandle(raw1);
            const w2 = normalizeHandle(raw2);
            slotWeightHandles[slot.strategyId] = [w0, w1, w2];
            pushUniquePair(auxPairs, w0, CONTRACT_ADDRESSES.kovaVault);
            pushUniquePair(auxPairs, w1, CONTRACT_ADDRESSES.kovaVault);
            pushUniquePair(auxPairs, w2, CONTRACT_ADDRESSES.kovaVault);
          }
        });
      }

      const allPairs = [...primaryPairs, ...auxPairs];
      if (allPairs.length === 0) {
        setCUsdcBalance(0);
        setUnallocatedCash(0);
        setBuckets({ ...EMPTY_BUCKETS });
        setStrategyBalances({});
        setStrategyBucketBalances({});
        setHasDecryptedSession(true);
        patchDecryptedLedger(address, {
          cUsdcBalance: 0,
          unallocatedCash: 0,
          buckets: { ...EMPTY_BUCKETS },
          strategyBalances: {},
        });
        setStatusMessage(
          "Owner decryption authorized. No encrypted balances exist on-chain yet."
        );
        return { ok: true };
      }

      setStatusMessage("Decrypting live on-chain FHE handles via Zama KMS...");
      let decoded: Record<Hex, bigint>;
      try {
        decoded = await zama.userDecrypt(allPairs, session);
      } catch {
        // Fallback to decrypting only the core balance handles if an auxiliary handle fails ACL
        if (primaryPairs.length === 0) throw new Error("Decryption failed.");
        decoded = await zama.userDecrypt(primaryPairs, session);
      }

      const nextCUsdc = formatSafeNumber(
        lookupDecryptedValue(decoded, onchainHandles.cUsdc),
        6
      );
      const nextUnallocatedCash = formatSafeNumber(
        lookupDecryptedValue(decoded, onchainHandles.unallocatedCash),
        6
      );
      const nextBuckets: DecryptedBucketBalances = {
        savings: formatSafeNumber(
          lookupDecryptedValue(decoded, onchainHandles.savings),
          6
        ),
        investments: formatSafeNumber(
          lookupDecryptedValue(decoded, onchainHandles.investments),
          6
        ),
        spending: formatSafeNumber(
          lookupDecryptedValue(decoded, onchainHandles.spending),
          6
        ),
      };

      const nextStrategyBalances: Record<number, number> = {};
      const nextStrategyBucketBalances: Record<
        number,
        [number, number, number]
      > = {};
      const nextStrategyTargetWeightsBps: Record<
        number,
        [number, number, number]
      > = { ...strategyTargetWeightsBps };
      for (const slot of rawStrategySlots) {
        if (!slot.active) continue;
        const rawAlloc = lookupDecryptedValue(decoded, slot.allocatedHandle);
        nextStrategyBalances[slot.strategyId] =
          rawAlloc !== undefined ? formatSafeNumber(rawAlloc, 6) : 0;

        const bucketHandles = slotBucketHandles[slot.strategyId];
        if (bucketHandles) {
          const b0 = formatSafeNumber(
            lookupDecryptedValue(decoded, bucketHandles[0]),
            6
          );
          const b1 = formatSafeNumber(
            lookupDecryptedValue(decoded, bucketHandles[1]),
            6
          );
          const b2 = formatSafeNumber(
            lookupDecryptedValue(decoded, bucketHandles[2]),
            6
          );
          if (b0 + b1 + b2 > 0) {
            nextStrategyBucketBalances[slot.strategyId] = [b0, b1, b2];
          }
        }

        const weightHandles = slotWeightHandles[slot.strategyId];
        if (weightHandles) {
          const w0 = lookupDecryptedValue(decoded, weightHandles[0]);
          const w1 = lookupDecryptedValue(decoded, weightHandles[1]);
          const w2 = lookupDecryptedValue(decoded, weightHandles[2]);
          if (
            w0 !== undefined &&
            w1 !== undefined &&
            w2 !== undefined &&
            w0 + w1 + w2 > 0n
          ) {
            nextStrategyTargetWeightsBps[slot.strategyId] = [
              Number(w0),
              Number(w1),
              Number(w2),
            ];
          }
        }
      }

      setCUsdcBalance(nextCUsdc);
      setUnallocatedCash(nextUnallocatedCash);
      setBuckets(nextBuckets);
      setStrategyBalances(nextStrategyBalances);
      setStrategyBucketBalances(nextStrategyBucketBalances);
      setStrategyTargetWeightsBps(nextStrategyTargetWeightsBps);
      setHasDecryptedSession(true);

      const ledgerPatch: Parameters<typeof patchDecryptedLedger>[1] = {
        cUsdcBalance: nextCUsdc,
        unallocatedCash: nextUnallocatedCash,
        buckets: nextBuckets,
        strategyBalances: nextStrategyBalances,
        strategyTargetWeightsBps: nextStrategyTargetWeightsBps,
      };

      const rawWS = lookupDecryptedValue(decoded, auxiliaryHandles.wSavings);
      const rawWI = lookupDecryptedValue(decoded, auxiliaryHandles.wInvestments);
      const rawWSp = lookupDecryptedValue(decoded, auxiliaryHandles.wSpending);
      if (
        rawWS !== undefined &&
        rawWI !== undefined &&
        rawWSp !== undefined &&
        rawWS + rawWI + rawWSp === 10_000n
      ) {
        const nextWeights: SplitWeights = {
          savings: Math.round(Number(rawWS) / 100),
          investments: Math.round(Number(rawWI) / 100),
          spending: Math.round(Number(rawWSp) / 100),
        };
        setSplitWeights(nextWeights);
        ledgerPatch.splitWeights = nextWeights;
      }

      const rawDrift = lookupDecryptedValue(
        decoded,
        auxiliaryHandles.driftThreshold
      );
      if (rawDrift !== undefined) {
        const nextDrift = Number(rawDrift);
        setDriftThresholdBps(nextDrift);
        ledgerPatch.driftThresholdBps = nextDrift;
      }

      const rawFloor = lookupDecryptedValue(
        decoded,
        auxiliaryHandles.principalFloor
      );
      if (rawFloor !== undefined) {
        const nextFloor = formatSafeNumber(rawFloor, 6);
        setPrincipalFloorUsd(nextFloor);
        ledgerPatch.principalFloorUsd = nextFloor;
      }

      // Hydrate decrypted Auto-Pay rule amounts if present
      let metaChanged = false;
      const updatedMeta: AutoPayMetaMap = { ...autoPayMeta };
      for (const slot of rawAutoPaySlots) {
        if (!slot.active) continue;
        const rawRuleAmt = lookupDecryptedValue(decoded, slot.amountHandle);
        if (rawRuleAmt !== undefined) {
          const amtUsd = formatSafeNumber(rawRuleAmt, 6);
          updatedMeta[slot.id] = {
            label: updatedMeta[slot.id]?.label || `Auto-Pay #${slot.id + 1}`,
            amountUsd: amtUsd,
          };
          metaChanged = true;
        }
      }
      if (metaChanged) {
        setAutoPayMeta(updatedMeta);
        saveAutoPayMeta(address, updatedMeta);
      }

      patchDecryptedLedger(address, ledgerPatch);
      setStatusMessage(
        "Decrypted your live confidential FHE balances via Zama EIP-712 session."
      );
      return { ok: true };
    } catch (err) {
      const error = formatTxError(
        err,
        "Failed to decrypt confidential FHE balances."
      );
      setErrorMessage(error);
      setStatusMessage(null);
      return { ok: false, error };
    } finally {
      setBusyAction(null);
    }
  }, [
    address,
    autoPayMeta,
    auxiliaryHandles,
    isConnected,
    onchainHandles,
    publicClient,
    rawAutoPaySlots,
    rawStrategySlots,
    strategyTargetWeightsBps,
    zama,
  ]);

  const setStrategyConditionOnChain = useCallback(
    async (
      strategyId: number,
      conditionAsset: 1 | 2 | 3,
      conditionOp: 0 | 1,
      thresholdUsd: number,
      elseSplit: SplitWeights
    ): Promise<TxActionResult> => {
      if (strategyId < 0 || strategyId >= 8) {
        const error = "Strategy slot must be between 1 and 8.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      if (!Number.isFinite(thresholdUsd) || thresholdUsd <= 0) {
        const error = "Enter a valid positive trigger price.";
        setErrorMessage(error);
        return { ok: false, error };
      }
      const totalPct =
        elseSplit.savings + elseSplit.investments + elseSplit.spending;
      if (totalPct !== 100) {
        const error = "ELSE branch weights must sum to 100%.";
        setErrorMessage(error);
        return { ok: false, error };
      }

      setBusyAction("condition");
      setErrorMessage(null);
      setLastTxHash(null);

      try {
        await ensureReadyForTx();
        const thresholdCents = BigInt(Math.round(thresholdUsd * 100));
        const w0Bps = BigInt(Math.round(elseSplit.savings * 100));
        const w1Bps = BigInt(Math.round(elseSplit.investments * 100));
        const w2Bps = 10_000n - w0Bps - w1Bps;

        setStatusMessage("Encrypting IF / ELSE trigger price and branch weights with Zama FHE...");
        const enc = await zama.encryptUint64Batch(CONTRACT_ADDRESSES.kovaVault, [
          thresholdCents,
          w0Bps,
          w1Bps,
          w2Bps,
        ]);

        setStatusMessage("Confirm encrypted IF / ELSE rule in your wallet...");
        const hash = await writeContractAsync({
          chainId: bscTestnet.id,
          address: CONTRACT_ADDRESSES.kovaVault,
          abi: KOVA_VAULT_ABI,
          functionName: "setStrategyCondition",
          args: [
            strategyId,
            conditionAsset,
            conditionOp,
            enc.handles[0],
            enc.handles[1],
            enc.handles[2],
            enc.handles[3],
            enc.proof,
          ],
        });
        setLastTxHash(hash);
        setStatusMessage("Waiting for encrypted IF / ELSE rule confirmation...");
        await waitForConfirmedReceipt(hash, {
          eventType: 14,
          eventLabel:
            VAULT_EVENT_LABELS[14] ?? "STRATEGY_CONDITION_UPDATED",
        });

        void refreshOnchainState();
        setStatusMessage(
          `Confirmed: encrypted IF / ELSE Chainlink rule attached to Strategy #${strategyId + 1}.`
        );
        return { ok: true, hash };
      } catch (err) {
        const error = formatTxError(
          err,
          "Failed to save encrypted IF / ELSE rule."
        );
        setErrorMessage(error);
        setStatusMessage(null);
        return { ok: false, error };
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureReadyForTx,
      refreshOnchainState,
      waitForConfirmedReceipt,
      writeContractAsync,
      zama,
    ]
  );

  const prewarmDepositProof = useCallback(
    (amountUsd: number) => {
      if (!isConnected || !Number.isFinite(amountUsd) || amountUsd <= 0) return;
      try {
        const rawAmount = parseUnits(toFixedDecimalString(amountUsd, 6), 6);
        zama.prewarmUint64(CONTRACT_ADDRESSES.kovaVault, rawAmount);
      } catch {
        // Ignore invalid intermediate input values
      }
    },
    [isConnected, zama]
  );

  return {
    activeAddress,
    isConnected,
    chainId,
    isLiveOnchain: IS_LIVE_ONCHAIN,
    isVaultOperator,
    vaultHash,
    vaultSummary,
    onchainHandles,
    bscTestnetBalances,
    testUsdcBalance,
    cUsdcBalance,
    unallocatedCash,
    totalStrategyAllocated,
    strategyPositions,
    strategyBalances,
    hasDecryptedSession,
    buckets,
    totalVaultUsd,
    milestones,
    hasMinted,
    hasWrapped,
    hasSavedStrategy,
    splitWeights,
    driftThresholdBps,
    keeperAddress,
    rebalanceCadenceSeconds,
    autoRebalanceEnabled,
    permissionlessAutomation,
    lastRebalanceAt,
    spendOnlyProfits,
    principalFloorUsd,
    autoPayRules,
    events,
    busyAction,
    statusMessage,
    errorMessage,
    lastTxHash,
    zama,
    clearFeedback,
    refreshOnchainState,
    updateMilestones,
    mintFaucet,
    wrapToCUsdc,
    wrapBnbToWbnb,
    quotePancakeSwap,
    swapOnPancakeTestnet,
    depositToVault,
    prewarmDepositProof,
    withdrawFromVault,
    saveSplitWeights,
    executePrivateSplit,
    saveAutomationConfig,
    saveRebalanceConfig,
    triggerBlindRebalance,
    addAutoPayRule,
    runAutoPayRule,
    updateSpendOnlyProfits,
    createOrUpdateStrategyOnChain,
    setStrategyConditionOnChain,
    allocateToStrategy,
    deallocateFromStrategy,
    rebalanceStrategy,
    decryptVaultBalances,
  };
}
