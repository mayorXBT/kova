"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import {
  X,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  ArrowDown,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  RefreshCw,
  Split,
  Plus,
  ArrowDownUp,
  Lock,
  ExternalLink,
  AlertCircle,
  Wallet,
  Repeat,
  Layers,
  ChevronDown,
  Check,
} from "lucide-react";
import type { Hex } from "viem";
import { usePrivacyView } from "@/components/Providers";
import { AssetIcon } from "@/components/dashboard/AssetIcons";
import {
  BNB_TESTNET_FAUCET_URL,
  BSC_TESTNET_ASSETS,
  PANCAKE_V2_ROUTER_TESTNET,
  bscScanTxUrl,
} from "@/lib/bscTestnetAssets";
import type {
  LiveBscTestnetBalances,
  OnchainStrategyPosition,
  OnchainVaultHandles,
  PancakeSwapSymbol,
  SplitWeights,
  TxActionResult,
} from "@/hooks/useKovaVault";
import type { SavedUserStrategy } from "@/lib/vaultStorage";
import { shortenHandle } from "@/hooks/useZamaClient";
import {
  BUCKET_META,
  CADENCE_LABELS,
  bpsToPercentSplit,
  formatBpsPercent,
  type BucketBps,
  type BucketKey,
  type RebalanceCadence,
} from "@/components/dashboard/strategyTemplates";
import {
  CRYPTO_ASSETS,
  type StrategyAssetItem,
} from "@/components/dashboard/kovaCatalog";

export type ExecutionFlowKind =
  | "save-strategy"
  | "wrap"
  | "deposit"
  | "allocate"
  | "deallocate"
  | "withdraw"
  | "swap"
  | "rebalance"
  | "salary-split";

export interface SaveStrategyOptions {
  autoRebalanceEnabled: boolean;
  permissionlessAutomation: boolean;
  cadenceSeconds: number;
  targetSlotOverride?: number;
}

export interface SaveStrategyResult extends TxActionResult {
  slotId?: number;
}

const CADENCE_SECONDS_MAP: Record<RebalanceCadence, number> = {
  hourly: 3_600,
  "4h": 14_400,
  "12h": 43_200,
  daily: 86_400,
  "3d": 259_200,
  weekly: 604_800,
  monthly: 2_592_000,
};

const SWAP_SYMBOLS: PancakeSwapSymbol[] = ["tBNB", "USDT", "BUSD"];

const WITHDRAW_BUCKET_OPTIONS: Array<{
  index: 0 | 1 | 2 | 3;
  key: BucketKey | "unallocatedCash";
  label: string;
  symbol: string;
}> = [
  { index: 3, key: "unallocatedCash", label: "Vault Cash", symbol: "Cash" },
  { index: 0, key: "savings", label: "Savings", symbol: "cSAV" },
  { index: 1, key: "investments", label: "Investments", symbol: "cINV" },
  { index: 2, key: "spending", label: "Spending", symbol: "cSPD" },
];

interface ExecutionPreviewModalProps {
  open: boolean;
  flow: ExecutionFlowKind;
  initialAmount?: number;
  onClose: () => void;
  strategyName: string;
  onStrategyNameChange: (name: string) => void;
  draftWeightsBps: BucketBps;
  strategyAssets?: StrategyAssetItem[];
  draftDriftBps: number;
  draftCadence: RebalanceCadence;
  draftSpendOnlyProfits: boolean;
  draftPrincipalFloorUsd: number;
  keeperAddress: string;
  testUsdcBalance: number;
  cUsdcBalance: number;
  unallocatedCash?: number;
  strategyPositions?: OnchainStrategyPosition[];
  savedStrategies?: SavedUserStrategy[];
  selectedStrategySlot?: number;
  isConnected?: boolean;
  isVaultOperator?: boolean;
  onchainHandles?: OnchainVaultHandles;
  hasDecryptedSession?: boolean;
  onDecryptBalances?: () => Promise<TxActionResult>;
  bscTestnetBalances?: LiveBscTestnetBalances;
  lastTxHash?: Hex | null;
  buckets: Record<BucketKey, number>;
  splitWeights?: SplitWeights;
  autoRebalanceEnabled?: boolean;
  permissionlessAutomation?: boolean;
  spendOnlyProfitsOnchain?: boolean;
  totalVaultUsd: number;
  busyAction: string | null;
  statusMessage?: string | null;
  onPrewarmDeposit?: (amountUsd: number) => void;
  onMintFaucet: (amountUsd: number) => Promise<TxActionResult>;
  onWrap: (amountUsd: number) => Promise<TxActionResult>;
  onWrapBnbToWbnb?: (amountBnb: number) => Promise<TxActionResult>;
  onDeposit: (amountUsd: number) => Promise<TxActionResult>;
  onWithdraw?: (
    bucketIndex: 0 | 1 | 2 | 3,
    amountUsd: number
  ) => Promise<TxActionResult>;
  onAllocateToStrategy?: (
    strategyId: number,
    amountUsd: number
  ) => Promise<TxActionResult>;
  onDeallocateFromStrategy?: (
    strategyId: number,
    amountUsd: number
  ) => Promise<TxActionResult>;
  onRebalanceStrategy?: (strategyId: number) => Promise<TxActionResult>;
  onFundAfterSave?: (slotId: number) => void;
  onQuoteSwap?: (
    fromSymbol: PancakeSwapSymbol,
    toSymbol: PancakeSwapSymbol,
    amountIn: number
  ) => Promise<number | null>;
  onSwap?: (
    fromSymbol: PancakeSwapSymbol,
    toSymbol: PancakeSwapSymbol,
    amountIn: number
  ) => Promise<TxActionResult>;
  onSaveStrategy: (options: SaveStrategyOptions) => Promise<SaveStrategyResult>;
  onTriggerRebalance: () => Promise<TxActionResult>;
  onExecuteSalarySplit: () => Promise<TxActionResult>;
}

const FLOW_META: Record<
  ExecutionFlowKind,
  {
    title: string;
    subtitle: string;
    contractCall: string;
    confirmLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  "save-strategy": {
    title: "Save Encrypted Strategy",
    subtitle:
      "Store encrypted weights, drift threshold, and automation rules in a dedicated on-chain slot (1 tx).",
    contractCall: "KovaVault.createOrUpdateStrategy(slotId, weights, drift)",
    confirmLabel: "Encrypt & Save On-Chain",
    icon: ShieldCheck,
  },
  wrap: {
    title: "Wrap & Deposit to Vault Cash",
    subtitle:
      "Shield TestUSDC into ERC-7984 cUSDC and deposit privately into your unallocated Vault Cash.",
    contractCall: "cUSDC.wrap() -> KovaVault.deposit(euint64, zkProof)",
    confirmLabel: "Deposit to Vault Cash",
    icon: ArrowDownUp,
  },
  deposit: {
    title: "Deposit cUSDC → Vault Cash",
    subtitle:
      "Shield TestUSDC into ERC-7984 cUSDC and deposit privately into your unallocated Vault Cash.",
    contractCall: "cUSDC.wrap() -> KovaVault.deposit(euint64, zkProof)",
    confirmLabel: "Deposit to Vault Cash",
    icon: ArrowDownUp,
  },
  allocate: {
    title: "Fund Strategy from Vault Cash",
    subtitle:
      "Move encrypted cUSDC from your unallocated Vault Cash into an active strategy slot.",
    contractCall: "KovaVault.allocateToStrategy(strategyId, euint64, zkProof)",
    confirmLabel: "Confirm Strategy Funding",
    icon: Layers,
  },
  deallocate: {
    title: "Pull Funds to Vault Cash",
    subtitle:
      "Return encrypted funds from a strategy slot back into your unallocated Vault Cash.",
    contractCall:
      "KovaVault.deallocateFromStrategy(strategyId, euint64, zkProof)",
    confirmLabel: "Confirm Pull to Vault Cash",
    icon: ArrowDown,
  },
  withdraw: {
    title: "Confidential Withdrawal",
    subtitle:
      "Withdraw encrypted cUSDC from your Vault Cash or a vault bucket back to your wallet.",
    contractCall: "KovaVault.withdraw(bucket, euint64, zkProof)",
    confirmLabel: "Confirm FHE Withdrawal",
    icon: ArrowUpRight,
  },
  swap: {
    title: "PancakeSwap V2 Testnet Swap",
    subtitle:
      "Execute a live Chain 97 token swap with 2% slippage protection via PancakeSwap V2.",
    contractCall: `PancakeRouter(${PANCAKE_V2_ROUTER_TESTNET.slice(0, 6)}...${PANCAKE_V2_ROUTER_TESTNET.slice(-4)}).swap()`,
    confirmLabel: "Sign & Swap on Chain 97",
    icon: Repeat,
  },
  rebalance: {
    title: "Trigger Blind Rebalance",
    subtitle:
      "Realign encrypted holdings to target weights over Zama FHE ciphertext.",
    contractCall: "KovaVault.executeStrategyRebalance(vaultOwner, strategyId)",
    confirmLabel: "Execute Blind Rebalance",
    icon: RefreshCw,
  },
  "salary-split": {
    title: "Execute Private Split",
    subtitle:
      "Redistribute your existing confidential vault balance across your encrypted split weights.",
    contractCall: "KovaVault.executePrivateSplit()",
    confirmLabel: "Confirm Private Split",
    icon: Split,
  },
};

function renderSwapTokenIcon(symbol: PancakeSwapSymbol, size = 18) {
  if (symbol === "tBNB") return <AssetIcon symbol="BNB" size={size} />;
  if (symbol === "USDT") return <AssetIcon symbol="USDT" size={size} />;
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#F0B90B] font-mono text-[10px] font-bold text-[#111112]"
    >
      B
    </span>
  );
}

function formatHandleOrEmpty(handle: Hex | null | undefined): string {
  if (!handle) return "Uninitialized";
  return shortenHandle(handle);
}

export function ExecutionPreviewModal({
  open,
  flow,
  initialAmount,
  onClose,
  strategyName,
  onStrategyNameChange,
  draftWeightsBps,
  strategyAssets,
  draftDriftBps,
  draftCadence,
  draftSpendOnlyProfits,
  draftPrincipalFloorUsd,
  testUsdcBalance,
  cUsdcBalance,
  unallocatedCash = 0,
  strategyPositions = [],
  savedStrategies = [],
  selectedStrategySlot,
  isConnected = false,
  isVaultOperator = false,
  onchainHandles,
  hasDecryptedSession = false,
  onDecryptBalances,
  bscTestnetBalances,
  lastTxHash = null,
  buckets,
  splitWeights,
  autoRebalanceEnabled = true,
  permissionlessAutomation = true,
  spendOnlyProfitsOnchain = false,
  totalVaultUsd,
  busyAction,
  statusMessage,
  onMintFaucet,
  onWrap,
  onWrapBnbToWbnb,
  onDeposit,
  onWithdraw,
  onAllocateToStrategy,
  onDeallocateFromStrategy,
  onRebalanceStrategy,
  onFundAfterSave,
  onQuoteSwap,
  onSwap,
  onSaveStrategy,
  onTriggerRebalance,
  onExecuteSalarySplit,
}: ExecutionPreviewModalProps) {
  const { mode } = usePrivacyView();
  const isPublic = mode === "public";

  const [activeFlow, setActiveFlow] = useState<ExecutionFlowKind>(flow);
  const [phase, setPhase] = useState<"preview" | "confirm" | "done">("preview");
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedTxHash, setCompletedTxHash] = useState<Hex | null>(null);
  const [savedSlotId, setSavedSlotId] = useState<number | null>(null);

  // Wrap / Deposit state
  const [depositStep, setDepositStep] = useState<"wrap" | "deposit">("wrap");
  const [wrapAsset, setWrapAsset] = useState<"cusdc" | "wbnb">("cusdc");
  const [wrapAmount, setWrapAmount] = useState("1000");
  const [bnbWrapAmount, setBnbWrapAmount] = useState("0.01");
  const [depositAmount, setDepositAmount] = useState("1000");

  // Strategy Allocate / Deallocate / Rebalance state
  const [targetSlotId, setTargetSlotId] = useState<number>(
    selectedStrategySlot ?? 0
  );
  const [rebalanceMenuOpen, setRebalanceMenuOpen] = useState(false);
  const [withdrawMenuOpen, setWithdrawMenuOpen] = useState(false);
  const [allocateAmount, setAllocateAmount] = useState("250");
  const [deallocateAmount, setDeallocateAmount] = useState("100");

  // Withdraw state (defaults to Vault Cash = bucket 3)
  const [withdrawBucket, setWithdrawBucket] = useState<0 | 1 | 2 | 3>(3);
  const [withdrawAmount, setWithdrawAmount] = useState("100");

  // Swap state
  const [swapFrom, setSwapFrom] = useState<PancakeSwapSymbol>("tBNB");
  const [swapTo, setSwapTo] = useState<PancakeSwapSymbol>("USDT");
  const [swapAmount, setSwapAmount] = useState("0.01");
  const [swapQuote, setSwapQuote] = useState<number | null>(null);
  const [isQuotingSwap, setIsQuotingSwap] = useState(false);

  // Save Strategy state
  const [strategyDesc, setStrategyDesc] = useState("");
  const [saveFundAmount, setSaveFundAmount] = useState("");
  const [saveAutoRebalance, setSaveAutoRebalance] =
    useState<boolean>(autoRebalanceEnabled);
  const [savePermissionless, setSavePermissionless] = useState<boolean>(
    permissionlessAutomation
  );
  const [saveKeeperSettingsOpen, setSaveKeeperSettingsOpen] = useState(false);

  const dialogCardRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);
  const confettiLayerRef = useRef<HTMLDivElement | null>(null);
  const stepPillRef = useRef<HTMLSpanElement | null>(null);
  const wrapTabRef = useRef<HTMLButtonElement | null>(null);
  const depositTabRef = useRef<HTMLButtonElement | null>(null);
  const prevStepRectRef = useRef<{ left: number; width: number } | null>(null);

  const isDepositFlow = activeFlow === "deposit" || activeFlow === "wrap";

  // Unified list of on-chain active strategy slots merged with saved user strategy names & assets
  const availableStrategies = useMemo(() => {
    const bySlot = new Map<
      number,
      {
        slotId: number;
        name: string;
        allocatedUsd: number;
        allocatedHandle: Hex | null;
        active: boolean;
        assets: StrategyAssetItem[];
      }
    >();

    for (const pos of strategyPositions) {
      if (!pos.active) continue;
      bySlot.set(pos.strategyId, {
        slotId: pos.strategyId,
        name: `On-Chain Strategy #${pos.strategyId + 1}`,
        allocatedUsd: pos.allocatedUsd,
        allocatedHandle: pos.allocatedHandle,
        active: true,
        assets: [],
      });
    }

    for (const saved of savedStrategies) {
      if (typeof saved.slotId !== "number") continue;
      const existing = bySlot.get(saved.slotId);
      if (existing) {
        existing.name = saved.name;
        existing.assets = saved.assets ?? [];
      } else {
        bySlot.set(saved.slotId, {
          slotId: saved.slotId,
          name: saved.name,
          allocatedUsd: 0,
          allocatedHandle: null,
          active: false,
          assets: saved.assets ?? [],
        });
      }
    }

    return Array.from(bySlot.values()).sort((a, b) => a.slotId - b.slotId);
  }, [savedStrategies, strategyPositions]);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      prevStepRectRef.current = null;
      return;
    }

    // Only reset modal state when transitioning from closed -> open.
    // Never wipe `phase === "done"` when post-tx balance updates arrive!
    if (wasOpenRef.current) {
      return;
    }
    wasOpenRef.current = true;

    setActiveFlow(flow);
    setPhase("preview");
    setLocalError(null);
    setRebalanceMenuOpen(false);
    setWithdrawMenuOpen(false);
    setCompletedTxHash(null);
    setSavedSlotId(null);
    setSaveFundAmount("");
    setSaveKeeperSettingsOpen(false);
    setSaveAutoRebalance(autoRebalanceEnabled);
    setSavePermissionless(permissionlessAutomation);
    setWithdrawBucket(3);

    const resolvedSlot =
      selectedStrategySlot !== undefined
        ? selectedStrategySlot
        : (availableStrategies[0]?.slotId ?? 0);
    setTargetSlotId(resolvedSlot);

    if (flow === "wrap") {
      setDepositStep("wrap");
    } else if (flow === "deposit") {
      setDepositStep("deposit");
    }

    if (initialAmount && initialAmount > 0) {
      setDepositAmount(String(initialAmount));
      setWrapAmount(String(initialAmount));
      setWithdrawAmount(String(initialAmount));
      setAllocateAmount(String(initialAmount));
      setDeallocateAmount(String(initialAmount));
      if (flow === "save-strategy") {
        setSaveFundAmount(String(initialAmount));
      }
    } else {
      setWrapAmount(
        testUsdcBalance > 0
          ? String(Math.min(1000, Math.floor(testUsdcBalance)))
          : ""
      );
      setDepositAmount(
        cUsdcBalance > 0
          ? String(Math.min(1000, Math.floor(cUsdcBalance)))
          : ""
      );
      if (flow === "allocate") {
        setAllocateAmount(
          unallocatedCash > 0
            ? String(Math.floor(unallocatedCash * 100) / 100)
            : "100"
        );
      }
      if (flow === "deallocate") {
        const matched = availableStrategies.find(
          (s) => s.slotId === resolvedSlot
        );
        setDeallocateAmount(
          matched && matched.allocatedUsd > 0
            ? String(Math.floor(matched.allocatedUsd * 100) / 100)
            : "100"
        );
      }
    }
  }, [
    open,
    flow,
    cUsdcBalance,
    unallocatedCash,
    onchainHandles?.cUsdc,
    initialAmount,
    selectedStrategySlot,
    availableStrategies,
    autoRebalanceEnabled,
    permissionlessAutomation,
  ]);

  // Crisp GSAP Confetti Celebration Burst whenever a transaction confirms (`phase === "done"`)
  useEffect(() => {
    if (!open || phase !== "done") return;
    const container = confettiLayerRef.current;
    if (!container) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const colors = ["#34D399", "#FA7029", "#F5F5F7", "#F0B90B", "#38BDF8"];
    const particles: HTMLSpanElement[] = [];

    for (let i = 0; i < 42; i++) {
      const el = document.createElement("span");
      const size = 5 + Math.random() * 5;
      const isCircle = i % 3 === 0;
      el.style.position = "absolute";
      el.style.left = "50%";
      el.style.top = "36%";
      el.style.width = `${size}px`;
      el.style.height = isCircle ? `${size}px` : `${size * 1.65}px`;
      el.style.borderRadius = isCircle ? "9999px" : "2px";
      el.style.backgroundColor = colors[i % colors.length];
      el.style.pointerEvents = "none";
      el.style.willChange = "transform, opacity";
      container.appendChild(el);
      particles.push(el);

      const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.35;
      const velocity = 90 + Math.random() * 145;
      const dx = Math.cos(angle) * velocity;
      const dyUp = Math.sin(angle) * velocity - 65;
      const dyFall = dyUp + 120 + Math.random() * 90;

      const tl = gsap.timeline({
        onComplete: () => {
          el.remove();
        },
      });
      tl.fromTo(
        el,
        { x: 0, y: 0, scale: 0.4, opacity: 1, rotation: 0 },
        {
          x: dx * 0.65,
          y: dyUp,
          scale: 1,
          rotation: (Math.random() - 0.5) * 260,
          duration: 0.42 + Math.random() * 0.16,
          ease: "power3.out",
        }
      ).to(el, {
        x: dx,
        y: dyFall,
        rotation: (Math.random() - 0.5) * 520,
        opacity: 0,
        scale: 0.65,
        duration: 0.72 + Math.random() * 0.25,
        ease: "power2.in",
      });
    }

    return () => {
      particles.forEach((p) => {
        gsap.killTweensOf(p);
        p.remove();
      });
    };
  }, [open, phase]);

  // Live debounced PancakeSwap V2 Testnet quote
  useEffect(() => {
    if (!open || activeFlow !== "swap" || !onQuoteSwap) {
      setSwapQuote(null);
      setIsQuotingSwap(false);
      return;
    }
    const amt = Number(swapAmount);
    if (!Number.isFinite(amt) || amt <= 0 || swapFrom === swapTo) {
      setSwapQuote(null);
      setIsQuotingSwap(false);
      return;
    }

    let cancelled = false;
    setIsQuotingSwap(true);
    const timer = window.setTimeout(async () => {
      try {
        const quoted = await onQuoteSwap(swapFrom, swapTo, amt);
        if (!cancelled) {
          setSwapQuote(quoted);
        }
      } catch {
        if (!cancelled) {
          setSwapQuote(null);
        }
      } finally {
        if (!cancelled) {
          setIsQuotingSwap(false);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, activeFlow, onQuoteSwap, swapFrom, swapTo, swapAmount]);

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && busyAction === null) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busyAction, onClose]);

  // Crisp modal entrance animation
  useEffect(() => {
    const card = dialogCardRef.current;
    if (!open || !card) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const tween = gsap.fromTo(
      card,
      { opacity: 0, y: 10, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power3.out" }
    );
    return () => {
      tween.kill();
    };
  }, [open]);

  // GSAP segmented pill glide for Wrap / Deposit tabs
  useLayoutEffect(() => {
    if (!open || !isDepositFlow || phase !== "preview") return;
    const pill = stepPillRef.current;
    const activeBtn =
      depositStep === "wrap" ? wrapTabRef.current : depositTabRef.current;
    if (!pill || !activeBtn) return;

    const nextLeft = activeBtn.offsetLeft;
    const nextWidth = activeBtn.offsetWidth;
    const prev = prevStepRectRef.current;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!prev || reduced) {
      gsap.set(pill, { x: nextLeft, width: nextWidth, opacity: 1 });
      prevStepRectRef.current = { left: nextLeft, width: nextWidth };
      return;
    }

    if (prev.left === nextLeft && prev.width === nextWidth) return;

    const tl = gsap.timeline();
    if (nextLeft > prev.left) {
      tl.to(pill, {
        width: nextLeft + nextWidth - prev.left,
        duration: 0.14,
        ease: "power2.out",
      }).to(
        pill,
        { x: nextLeft, width: nextWidth, duration: 0.22, ease: "power3.out" },
        "-=0.04"
      );
    } else {
      tl.to(pill, {
        x: nextLeft,
        width: prev.left + prev.width - nextLeft,
        duration: 0.14,
        ease: "power2.out",
      }).to(
        pill,
        { width: nextWidth, duration: 0.22, ease: "power3.out" },
        "-=0.04"
      );
    }

    prevStepRectRef.current = { left: nextLeft, width: nextWidth };
    return () => {
      tl.kill();
    };
  }, [open, isDepositFlow, phase, depositStep]);

  if (!open) return null;

  const meta = FLOW_META[activeFlow];
  const Icon = meta.icon;
  const percentSplit = bpsToPercentSplit(draftWeightsBps);
  const activeSplitWeights: SplitWeights = splitWeights ?? percentSplit;

  const numericWrap = Math.max(0, Number(wrapAmount) || 0);
  const numericBnbWrap = Math.max(0, Number(bnbWrapAmount) || 0);
  const numericDeposit = Math.max(0, Number(depositAmount) || 0);
  const numericWithdraw = Math.max(0, Number(withdrawAmount) || 0);
  const numericAllocate = Math.max(0, Number(allocateAmount) || 0);
  const numericDeallocate = Math.max(0, Number(deallocateAmount) || 0);
  const numericSwap = Math.max(0, Number(swapAmount) || 0);

  const tbnbBalance = bscTestnetBalances?.tbnb ?? 0;
  const wbnbBalance = bscTestnetBalances?.wbnb ?? 0;
  const usdtBalance = bscTestnetBalances?.usdt ?? 0;
  const busdBalance = bscTestnetBalances?.busd ?? 0;

  const isWbnbWrapMode =
    isDepositFlow && depositStep === "wrap" && wrapAsset === "wbnb";
  const isFheFlow = activeFlow !== "swap" && !isWbnbWrapMode;

  const activeDepositMax =
    depositStep === "wrap"
      ? wrapAsset === "wbnb"
        ? Math.max(0, Number((tbnbBalance - 0.002).toFixed(4)))
        : testUsdcBalance
      : cUsdcBalance;

  const activeDepositAmount =
    depositStep === "wrap"
      ? wrapAsset === "wbnb"
        ? numericBnbWrap
        : numericWrap
      : numericDeposit;

  const selectedStrategyEntry =
    availableStrategies.find((s) => s.slotId === targetSlotId) ??
    availableStrategies[0] ?? {
      slotId: targetSlotId,
      name: strategyName.trim() || `Strategy #${targetSlotId + 1}`,
      allocatedUsd: 0,
      allocatedHandle: null,
      active: false,
    };

  const hasLegacyBuckets =
    buckets.savings > 0 || buckets.investments > 0 || buckets.spending > 0;
  const isStrategySlotRebalance =
    activeFlow === "rebalance" &&
    Boolean(onRebalanceStrategy) &&
    (selectedStrategySlot !== undefined ||
      (availableStrategies.some((s) => s.active) && !hasLegacyBuckets));

  const selectedWithdrawMeta =
    WITHDRAW_BUCKET_OPTIONS.find((opt) => opt.index === withdrawBucket) ??
    WITHDRAW_BUCKET_OPTIONS[0];
  const selectedBucketBalance =
    withdrawBucket === 3
      ? unallocatedCash
      : withdrawBucket === 0
        ? buckets.savings
        : withdrawBucket === 1
          ? buckets.investments
          : buckets.spending;
  const selectedBucketHandle =
    withdrawBucket === 3
      ? (onchainHandles?.unallocatedCash ?? null)
      : withdrawBucket === 0
        ? (onchainHandles?.savings ?? null)
        : withdrawBucket === 1
          ? (onchainHandles?.investments ?? null)
          : (onchainHandles?.spending ?? null);

  const swapFromBalance =
    swapFrom === "tBNB"
      ? tbnbBalance
      : swapFrom === "USDT"
        ? usdtBalance
        : busdBalance;
  const swapMaxAmount =
    swapFrom === "tBNB"
      ? Math.max(0, Number((tbnbBalance - 0.002).toFixed(4)))
      : swapFromBalance;

  const setActiveAmount = (val: string) => {
    setLocalError(null);
    if (val.includes("-")) return;
    const sanitized = val.replace(/[^0-9.]/g, "");
    if (sanitized !== "" && Number(sanitized) < 0) return;
    if (depositStep === "wrap") {
      if (wrapAsset === "wbnb") setBnbWrapAmount(sanitized);
      else setWrapAmount(sanitized);
    } else {
      setDepositAmount(sanitized);
    }
  };

  const applyPctPreset = (pct: number) => {
    setLocalError(null);
    if (isWbnbWrapMode) {
      const computed = Number(((activeDepositMax * pct) / 100).toFixed(4));
      setActiveAmount(String(Math.max(0, computed)));
      return;
    }
    const computed = Math.floor((activeDepositMax * pct) / 100);
    setActiveAmount(String(Math.max(0, computed)));
  };

  const applyWithdrawPct = (pct: number) => {
    setLocalError(null);
    const computed =
      Math.floor(((selectedBucketBalance * pct) / 100) * 100) / 100;
    setWithdrawAmount(String(Math.max(0, computed)));
  };

  const applyAllocatePct = (pct: number) => {
    setLocalError(null);
    const computed = Math.floor(((unallocatedCash * pct) / 100) * 100) / 100;
    setAllocateAmount(String(Math.max(0, computed)));
  };

  const numericSaveFund = Math.max(0, Number(saveFundAmount) || 0);
  const saveFundExceedsCash =
    numericSaveFund > 0 && numericSaveFund > unallocatedCash + 0.0001;

  const applySaveFundPct = (pct: number) => {
    setLocalError(null);
    if (pct === 0) {
      setSaveFundAmount("");
      return;
    }
    const computed = Math.floor(((unallocatedCash * pct) / 100) * 100) / 100;
    setSaveFundAmount(computed > 0 ? String(computed) : "");
  };

  const applyDeallocatePct = (pct: number) => {
    setLocalError(null);
    const maxAmt = selectedStrategyEntry.allocatedUsd;
    const computed = Math.floor(((maxAmt * pct) / 100) * 100) / 100;
    setDeallocateAmount(String(Math.max(0, computed)));
  };

  const applySwapPct = (pct: number) => {
    setLocalError(null);
    const precision = swapFrom === "tBNB" ? 4 : 2;
    const computed = Number(((swapMaxAmount * pct) / 100).toFixed(precision));
    setSwapAmount(String(Math.max(0, computed)));
  };

  const handleFlipSwapPair = () => {
    setLocalError(null);
    const prevFrom = swapFrom;
    setSwapFrom(swapTo);
    setSwapTo(prevFrom);
    setSwapQuote(null);
  };

  const handleSelectSwapFrom = (nextFrom: PancakeSwapSymbol) => {
    setLocalError(null);
    if (nextFrom === swapTo) {
      setSwapTo(swapFrom);
    }
    setSwapFrom(nextFrom);
    setSwapQuote(null);
  };

  const handleSelectSwapTo = (nextTo: PancakeSwapSymbol) => {
    setLocalError(null);
    if (nextTo === swapFrom) {
      setSwapFrom(swapTo);
    }
    setSwapTo(nextTo);
    setSwapQuote(null);
  };

  const handleFaucetClick = async () => {
    if (!isConnected) {
      setLocalError(
        "Connect your wallet on BSC Testnet to mint TestUSDC from the faucet."
      );
      return;
    }
    setLocalError(null);
    const res = await onMintFaucet(2500);
    if (!res.ok) {
      setLocalError(res.error || "TestUSDC faucet transaction failed.");
    }
  };

  const handleConfirm = async () => {
    if (isSubmitting || busyAction !== null) return;
    if (!isConnected) {
      setLocalError(
        "Connect your wallet on BSC Testnet to sign this transaction."
      );
      return;
    }

    setLocalError(null);
    setIsSubmitting(true);
    try {
      await executeConfirm();
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeConfirm = async () => {
    let res: TxActionResult;

    if (activeFlow === "save-strategy") {
      if (saveFundExceedsCash) {
        setLocalError(
          `Allocation amount exceeds available Vault Cash ($${unallocatedCash.toLocaleString()}).`
        );
        return;
      }
      const saveRes = await onSaveStrategy({
        autoRebalanceEnabled: saveAutoRebalance,
        permissionlessAutomation: savePermissionless,
        cadenceSeconds: CADENCE_SECONDS_MAP[draftCadence] ?? 86_400,
      });
      if (!saveRes.ok) {
        setLocalError(saveRes.error || "Failed to save encrypted strategy.");
        return;
      }
      const createdSlot = saveRes.slotId ?? selectedStrategySlot ?? 0;
      setSavedSlotId(createdSlot);

      if (numericSaveFund > 0 && onAllocateToStrategy) {
        const allocRes = await onAllocateToStrategy(
          createdSlot,
          numericSaveFund
        );
        if (!allocRes.ok) {
          setLocalError(
            `Strategy saved to Slot #${createdSlot + 1}, but funding failed: ${allocRes.error ?? "rejected"}`
          );
          return;
        }
        setCompletedTxHash(allocRes.hash ?? saveRes.hash ?? lastTxHash ?? null);
      } else {
        setCompletedTxHash(saveRes.hash ?? lastTxHash ?? null);
      }
      setPhase("done");
      return;
    }

    if (activeFlow === "allocate") {
      if (!onAllocateToStrategy || numericAllocate <= 0) {
        setLocalError("Enter a valid allocation amount greater than 0.");
        return;
      }
      let targetSlot = selectedStrategyEntry.slotId;
      // If this saved strategy isn't deployed on the current KovaVault contract yet,
      // deploy it on-chain first so allocateToStrategy never reverts with StrategyNotActive.
      if (!selectedStrategyEntry.active) {
        const deployRes = await onSaveStrategy({
          autoRebalanceEnabled: saveAutoRebalance,
          permissionlessAutomation: savePermissionless,
          cadenceSeconds: CADENCE_SECONDS_MAP[draftCadence] ?? 86_400,
          targetSlotOverride: selectedStrategyEntry.slotId,
        });
        if (!deployRes.ok) {
          setLocalError(
            deployRes.error ||
              "Failed to deploy strategy to KovaVault v4 before funding."
          );
          return;
        }
        targetSlot = deployRes.slotId ?? targetSlot;
      }
      res = await onAllocateToStrategy(targetSlot, numericAllocate);
      if (!res.ok) {
        setLocalError(res.error || "Funding strategy from Vault Cash failed.");
        return;
      }
      setCompletedTxHash(res.hash ?? lastTxHash ?? null);
      setPhase("done");
      return;
    }

    if (activeFlow === "deallocate") {
      if (!onDeallocateFromStrategy || numericDeallocate <= 0) {
        setLocalError("Enter a valid amount to pull back to Vault Cash.");
        return;
      }
      res = await onDeallocateFromStrategy(
        selectedStrategyEntry.slotId,
        numericDeallocate
      );
      if (!res.ok) {
        setLocalError(res.error || "Pulling funds to Vault Cash failed.");
        return;
      }
      setCompletedTxHash(res.hash ?? lastTxHash ?? null);
      setPhase("done");
      return;
    }

    if (activeFlow === "rebalance") {
      res =
        isStrategySlotRebalance && onRebalanceStrategy
          ? await onRebalanceStrategy(selectedStrategyEntry.slotId)
          : await onTriggerRebalance();
      if (!res.ok) {
        setLocalError(res.error || "Blind rebalance transaction failed.");
        return;
      }
      setCompletedTxHash(res.hash ?? lastTxHash ?? null);
      setPhase("done");
      return;
    }

    if (activeFlow === "salary-split") {
      res = await onExecuteSalarySplit();
      if (!res.ok) {
        setLocalError(res.error || "Private split transaction failed.");
        return;
      }
      setCompletedTxHash(res.hash ?? lastTxHash ?? null);
      setPhase("done");
      return;
    }

    if (activeFlow === "withdraw") {
      if (!onWithdraw || numericWithdraw <= 0) {
        setLocalError("Enter a valid withdrawal amount greater than 0.");
        return;
      }
      res = await onWithdraw(withdrawBucket, numericWithdraw);
      if (!res.ok) {
        setLocalError(res.error || "Confidential withdrawal failed.");
        return;
      }
      setCompletedTxHash(res.hash ?? lastTxHash ?? null);
      setPhase("done");
      return;
    }

    if (activeFlow === "swap") {
      if (!onSwap || numericSwap <= 0 || swapFrom === swapTo) {
        setLocalError("Enter a valid swap pair and amount.");
        return;
      }
      res = await onSwap(swapFrom, swapTo, numericSwap);
      if (!res.ok) {
        setLocalError(res.error || "PancakeSwap Testnet swap failed.");
        return;
      }
      setCompletedTxHash(res.hash ?? lastTxHash ?? null);
      setPhase("done");
      return;
    }

    if (isDepositFlow) {
      if (depositStep === "wrap") {
        if (wrapAsset === "wbnb") {
          if (!onWrapBnbToWbnb || numericBnbWrap <= 0) {
            setLocalError("Enter a valid tBNB amount to wrap.");
            return;
          }
          res = await onWrapBnbToWbnb(numericBnbWrap);
          if (!res.ok) {
            setLocalError(res.error || "WBNB wrap transaction failed.");
            return;
          }
          setCompletedTxHash(res.hash ?? lastTxHash ?? null);
          setPhase("done");
          return;
        }
        if (numericWrap <= 0 || numericWrap > testUsdcBalance) {
          setLocalError("Wrap amount exceeds your available TestUSDC balance.");
          return;
        }
        res = await onWrap(numericWrap);
        if (!res.ok) {
          setLocalError(res.error || "Wrapping TestUSDC into cUSDC failed.");
          return;
        }
        setDepositAmount(String(numericWrap));
        setDepositStep("deposit");
        setPhase("preview");
      } else {
        if (numericDeposit <= 0) {
          setLocalError("Enter a valid cUSDC deposit amount.");
          return;
        }
        res = await onDeposit(numericDeposit);
        if (!res.ok) {
          setLocalError(res.error || "KovaVault deposit failed.");
          return;
        }
        setCompletedTxHash(res.hash ?? lastTxHash ?? null);
        setPhase("done");
      }
    }
  };

  const hasEncryptedCUsdc = Boolean(onchainHandles?.cUsdc);
  const hasEncryptedCash = Boolean(onchainHandles?.unallocatedCash);
  const canProceedPreview =
    isConnected &&
    (isDepositFlow
      ? depositStep === "wrap"
        ? wrapAsset === "wbnb"
          ? numericBnbWrap > 0 && numericBnbWrap <= tbnbBalance
          : numericWrap > 0 && numericWrap <= testUsdcBalance
        : numericDeposit > 0 &&
          (cUsdcBalance > 0
            ? numericDeposit <= cUsdcBalance
            : hasEncryptedCUsdc)
      : activeFlow === "allocate"
        ? numericAllocate > 0 &&
          availableStrategies.length > 0 &&
          (unallocatedCash > 0
            ? numericAllocate <= unallocatedCash
            : hasEncryptedCash)
        : activeFlow === "deallocate"
          ? numericDeallocate > 0 &&
            availableStrategies.length > 0 &&
            (selectedStrategyEntry.allocatedUsd > 0
              ? numericDeallocate <= selectedStrategyEntry.allocatedUsd
              : Boolean(selectedStrategyEntry.allocatedHandle))
          : activeFlow === "withdraw"
            ? numericWithdraw > 0 &&
              (selectedBucketBalance > 0
                ? numericWithdraw <= selectedBucketBalance
                : Boolean(selectedBucketHandle))
            : activeFlow === "swap"
              ? numericSwap > 0 &&
                numericSwap <= swapFromBalance &&
                swapFrom !== swapTo &&
                swapQuote !== null &&
                swapQuote > 0
              : activeFlow === "save-strategy"
                ? !saveFundExceedsCash
                : true);

  const cUsdcHandleDisplay = formatHandleOrEmpty(onchainHandles?.cUsdc);
  const cashHandleDisplay = formatHandleOrEmpty(
    onchainHandles?.unallocatedCash
  );
  const savHandleDisplay = formatHandleOrEmpty(onchainHandles?.savings);
  const invHandleDisplay = formatHandleOrEmpty(onchainHandles?.investments);
  const spdHandleDisplay = formatHandleOrEmpty(onchainHandles?.spending);

  const finalTxHash = completedTxHash ?? lastTxHash;
  const swapRouteLabel =
    swapFrom === "tBNB" || swapTo === "tBNB"
      ? `${swapFrom} -> ${swapTo}`
      : `${swapFrom} -> WBNB -> ${swapTo}`;
  const swapMinOut = swapQuote !== null ? swapQuote * 0.98 : null;

  const isNeobankSheet = isDepositFlow || activeFlow === "swap";
  const isSwapNeobank = activeFlow === "swap" && phase === "preview";
  const isFundNeobank =
    (activeFlow === "allocate" || activeFlow === "deallocate") &&
    phase === "preview";
  const isWithdrawNeobank = activeFlow === "withdraw" && phase === "preview";
  const isRebalanceNeobank = activeFlow === "rebalance" && phase === "preview";
  const isSaveStrategyNeobank =
    activeFlow === "save-strategy" && phase === "preview";
  const isUnifiedNeobankPreview =
    (isDepositFlow && phase === "preview") ||
    isSwapNeobank ||
    isFundNeobank ||
    isWithdrawNeobank ||
    isRebalanceNeobank ||
    isSaveStrategyNeobank;
  const isCompactModal = isUnifiedNeobankPreview || phase === "done";
  const nextSaveSlotNum = Math.min(8, availableStrategies.length + 1);

  const doneSummary = (() => {
    if (isDepositFlow) {
      if (isWbnbWrapMode) {
        return {
          label: "Wrap Confirmed",
          hero: `${activeDepositAmount} WBNB`,
          fromIcon: "BNB",
          fromText: "tBNB",
          toIcon: "BNB",
          toText: "WBNB",
        };
      }
      if (depositStep === "wrap") {
        return {
          label: "Wrap Confirmed",
          hero: `$${activeDepositAmount.toLocaleString()}`,
          fromIcon: "USDC",
          fromText: "TestUSDC",
          toIcon: "cUSDC",
          toText: "Wallet cUSDC",
        };
      }
      return {
        label: "Deposit Confirmed",
        hero: `$${activeDepositAmount.toLocaleString()}`,
        fromIcon: "cUSDC",
        fromText: "cUSDC",
        toIcon: "cUSDC",
        toText: "Vault Cash",
      };
    }
    if (activeFlow === "rebalance") {
      return {
        label: "Blind Rebalance Confirmed",
        hero: isStrategySlotRebalance
          ? selectedStrategyEntry.name
          : "Vault Portfolio",
        fromIcon: selectedStrategyEntry.assets?.[0]?.symbol ?? "cUSDC",
        fromText: isStrategySlotRebalance
          ? `Slot #${selectedStrategyEntry.slotId + 1}`
          : "Encrypted Vault",
        toIcon: "cUSDC",
        toText: "Target weights synced",
      };
    }
    if (activeFlow === "allocate") {
      return {
        label: "Strategy Funded",
        hero: `$${numericAllocate.toLocaleString()}`,
        fromIcon: "cUSDC",
        fromText: "Vault Cash",
        toIcon: selectedStrategyEntry.assets?.[0]?.symbol ?? "cUSDC",
        toText: selectedStrategyEntry.name,
      };
    }
    if (activeFlow === "deallocate") {
      return {
        label: "Pulled to Vault Cash",
        hero: `$${numericDeallocate.toLocaleString()}`,
        fromIcon: selectedStrategyEntry.assets?.[0]?.symbol ?? "cUSDC",
        fromText: selectedStrategyEntry.name,
        toIcon: "cUSDC",
        toText: "Vault Cash",
      };
    }
    if (activeFlow === "withdraw") {
      return {
        label: "Withdrawal Confirmed",
        hero: `$${numericWithdraw.toLocaleString()}`,
        fromIcon: "cUSDC",
        fromText: "Vault",
        toIcon: "cUSDC",
        toText: "Wallet cUSDC",
      };
    }
    if (activeFlow === "swap") {
      return {
        label: "Swap Confirmed",
        hero: `${numericSwap} ${swapFrom}`,
        fromIcon: swapFrom === "tBNB" ? "BNB" : swapFrom,
        fromText: swapFrom,
        toIcon: swapTo === "tBNB" ? "BNB" : swapTo,
        toText: swapTo,
      };
    }
    if (activeFlow === "save-strategy") {
      return {
        label: "Strategy Saved On-Chain",
        hero: strategyName.trim() || "Encrypted Strategy",
        fromIcon: strategyAssets?.[0]?.symbol ?? "cUSDC",
        fromText: `Slot #${(savedSlotId ?? 0) + 1}`,
        toIcon: "cUSDC",
        toText: "Encrypted via Zama",
      };
    }
    return {
      label: "Transaction Confirmed",
      hero: meta.title,
      fromIcon: "cUSDC",
      fromText: "Kova Vault",
      toIcon: "cUSDC",
      toText: "BSC Testnet",
    };
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      onClick={() => {
        if (busyAction === null) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        ref={dialogCardRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full overflow-hidden rounded-2xl border border-[#262629] bg-[#141416] shadow-2xl ${
          isCompactModal ? "max-w-[440px]" : "max-w-[520px]"
        }`}
      >
        {/* Confetti Celebration Layer */}
        <div
          ref={confettiLayerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
        />
        {/* Header: Clean Minimal Top Bar for Neobank Sheets & Confirmed Receipt */}
        {phase === "done" ? (
          <div className="flex items-center justify-end px-5 pt-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : isFundNeobank ? (
          <div className="flex items-center justify-between border-b border-[#232326] px-5 pt-4">
            <div className="flex items-center gap-5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setLocalError(null);
                  setRebalanceMenuOpen(false);
                  setActiveFlow("allocate");
                  setPhase("preview");
                }}
                className={`border-b-2 pb-3 text-xs font-semibold transition-colors cursor-pointer ${
                  activeFlow === "allocate"
                    ? "border-[#F5F5F7] text-[#F5F5F7]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Fund Strategy
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setLocalError(null);
                  setRebalanceMenuOpen(false);
                  setActiveFlow("deallocate");
                  setPhase("preview");
                }}
                className={`border-b-2 pb-3 text-xs font-semibold transition-colors cursor-pointer ${
                  activeFlow === "deallocate"
                    ? "border-[#F5F5F7] text-[#F5F5F7]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Pull to Vault
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busyAction !== null}
              aria-label="Close modal"
              className="mb-2.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : isWithdrawNeobank ? (
          <div className="flex items-center justify-between border-b border-[#232326] px-5 py-4">
            <span className="font-display text-xs font-semibold text-[#F5F5F7]">
              Withdraw to Wallet
            </span>
            <button
              type="button"
              onClick={onClose}
              disabled={busyAction !== null}
              aria-label="Close modal"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : isRebalanceNeobank ? (
          <div className="flex items-center justify-between border-b border-[#232326] px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-semibold text-[#F5F5F7]">
                Blind Rebalance
              </span>
              {isStrategySlotRebalance && (
                <span className="rounded-full bg-[#232326] px-2 py-0.5 font-mono text-[11px] font-medium text-[#A1A1AA]">
                  Slot #{selectedStrategyEntry.slotId + 1}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busyAction !== null}
              aria-label="Close modal"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : isSaveStrategyNeobank ? (
          <div className="flex items-center justify-between border-b border-[#232326] px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-semibold tracking-tight text-[#F5F5F7]">
                Save Strategy
              </span>
              <span className="rounded-full border border-[#2A2A2E] bg-[#1C1C20] px-2 py-0.5 font-mono text-[11px] font-medium text-[#A1A1AA]">
                Slot #{nextSaveSlotNum}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busyAction !== null}
              aria-label="Close modal"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : isNeobankSheet ? (
          <div className="flex items-center justify-between border-b border-[#232326] px-5 pt-4">
            <div className="flex items-center gap-5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setLocalError(null);
                  setActiveFlow("deposit");
                  setDepositStep("deposit");
                  setPhase("preview");
                }}
                className={`border-b-2 pb-3 text-xs font-semibold transition-colors cursor-pointer ${
                  isDepositFlow && depositStep === "deposit"
                    ? "border-[#F5F5F7] text-[#F5F5F7]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Deposit
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setLocalError(null);
                  setActiveFlow("deposit");
                  setDepositStep("wrap");
                  setPhase("preview");
                }}
                className={`border-b-2 pb-3 text-xs font-semibold transition-colors cursor-pointer ${
                  isDepositFlow && depositStep === "wrap"
                    ? "border-[#F5F5F7] text-[#F5F5F7]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Wrap
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setLocalError(null);
                  setActiveFlow("swap");
                  setPhase("preview");
                }}
                className={`border-b-2 pb-3 text-xs font-semibold transition-colors cursor-pointer ${
                  activeFlow === "swap"
                    ? "border-[#F5F5F7] text-[#F5F5F7]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Swap
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busyAction !== null}
              aria-label="Close modal"
              className="mb-2.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-4 border-b border-[#232326] px-5 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#262629] bg-[#1C1C20] text-[#F5F5F7]">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-[15px] font-semibold tracking-tight text-[#F5F5F7]">
                  {meta.title}
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[#8E8E93]">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busyAction !== null}
              aria-label="Close modal"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="max-h-[72vh] space-y-4 overflow-y-auto kova-no-scrollbar px-5 py-5">
          {/* Wallet Connection Gate */}
          {!isConnected && phase !== "done" && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#3A3A3F] bg-[#1C1C20] px-3.5 py-2.5 text-xs text-[#F5F5F7]">
              <Wallet className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span>
                Connect your wallet on BSC Testnet to sign this transaction.
              </span>
            </div>
          )}

          {/* Inline Error Banner */}
          {localError && phase !== "done" && (
            <div className="flex items-start justify-between gap-2.5 rounded-xl border border-[#E5484D]/35 bg-[#E5484D]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
              <div className="space-y-1.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5484D]" />
                  <span>{localError}</span>
                </div>
                {(localError.toLowerCase().includes("tbnb") ||
                  localError.toLowerCase().includes("gas")) && (
                  <a
                    href={BNB_TESTNET_FAUCET_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-6 inline-flex items-center gap-1 font-medium text-[#FEE2E2] underline underline-offset-2 hover:text-white"
                  >
                    <span>Get free tBNB from BSC Testnet Faucet</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLocalError(null)}
                aria-label="Dismiss error"
                className="shrink-0 text-[#FCA5A5]/80 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {phase === "done" ? (
            <div className="space-y-6 px-1 pb-1 pt-0">
              {/* Centered Hero Confirmation */}
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]">
                  <Check className="h-5 w-5" />
                </div>
                <p className="mt-4 text-xs font-medium text-[#8E8E93]">
                  {doneSummary.label}
                </p>
                <p className="mt-1 truncate font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#F5F5F7] sm:text-4xl">
                  {doneSummary.hero}
                </p>
                <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                  <AssetIcon
                    symbol={doneSummary.fromIcon as StrategyAssetItem["symbol"]}
                    size={16}
                  />
                  <span>{doneSummary.fromText}</span>
                  <span className="text-[#6E6E73]">→</span>
                  <span className="font-medium text-[#F5F5F7]">
                    {doneSummary.toText}
                  </span>
                </div>
              </div>

              {/* Clean 2-Row Hairline Receipt */}
              <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#8E8E93]">Network</span>
                  <span className="font-medium text-[#F5F5F7]">
                    BSC Testnet (Chain 97)
                  </span>
                </div>
                {finalTxHash && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#8E8E93]">Explorer</span>
                    <a
                      href={bscScanTxUrl(finalTxHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[#34D399] hover:underline"
                    >
                      <span>
                        {finalTxHash.slice(0, 6)}...{finalTxHash.slice(-4)}
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Full-Width Done Pill (+ Optional Fund After Save) */}
              <div className="space-y-2">
                {activeFlow === "save-strategy" && onFundAfterSave && (
                  <button
                    type="button"
                    onClick={() => onFundAfterSave(savedSlotId ?? 0)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#F4F4F5] py-3 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                  >
                    <span>Fund from Vault Cash</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className={`flex w-full items-center justify-center rounded-full py-3 text-xs transition-colors cursor-pointer ${
                    activeFlow === "save-strategy" && onFundAfterSave
                      ? "border border-[#2E2E32] bg-[#141416] font-medium text-[#F5F5F7] hover:bg-[#232326]"
                      : "bg-[#F4F4F5] font-semibold text-[#111112] hover:bg-white"
                  }`}
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Minimal Option 1: Unified Neobank Save Strategy Sheet */}
              {phase === "preview" && activeFlow === "save-strategy" && (
                <div className="space-y-4">
                  {/* 1. Name + compact allocation strip */}
                  <div className="space-y-2.5">
                    <input
                      id="kova-strategy-name"
                      type="text"
                      value={strategyName}
                      onChange={(e) => onStrategyNameChange(e.target.value)}
                      placeholder="Strategy name"
                      className="w-full rounded-xl border border-[#262629] bg-[#18181B] px-3.5 py-2.5 text-sm font-semibold tracking-tight text-[#F5F5F7] placeholder:text-[#71717A] focus:border-[#3A3A3F] focus:outline-none"
                    />

                    {strategyAssets && strategyAssets.length > 0 && (
                      <>
                        <div className="flex h-1 w-full gap-0.5 overflow-hidden rounded-full bg-[#1C1C20]">
                          {strategyAssets.map((item) => {
                            const pct = item.weightBps / 100;
                            const color =
                              CRYPTO_ASSETS[item.symbol]?.color ?? "#A1A1AA";
                            return (
                              <div
                                key={item.symbol}
                                style={{
                                  width: `${Math.max(2, pct)}%`,
                                  backgroundColor: color,
                                }}
                                className="h-full rounded-full"
                              />
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {strategyAssets.map((item) => (
                            <span
                              key={item.symbol}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#242428] bg-[#18181B] py-1 pl-1.5 pr-2.5 text-[11.5px] font-medium text-[#E4E4E7]"
                            >
                              <AssetIcon symbol={item.symbol} size={15} />
                              <span>{item.symbol}</span>
                              <span className="font-mono text-[11px] text-[#8E8E93]">
                                {formatBpsPercent(item.weightBps)}
                              </span>
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* 2. Optional Initial Funding from Vault Cash */}
                  <div className="rounded-2xl border border-[#262629] bg-[#18181B] p-3.5 transition-colors focus-within:border-[#3A3A3F]">
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <label
                        htmlFor="kova-save-fund-amount"
                        className="font-medium text-[#8E8E93]"
                      >
                        Initial funding
                      </label>
                      <div className="flex items-center gap-1">
                        {[0, 25, 50, 100].map((pct) => {
                          const isActive =
                            (pct === 0 && numericSaveFund === 0) ||
                            (pct === 100 &&
                              unallocatedCash > 0 &&
                              Math.abs(numericSaveFund - unallocatedCash) <
                                0.02);
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => applySaveFundPct(pct)}
                              disabled={pct > 0 && unallocatedCash <= 0}
                              className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold transition-colors disabled:opacity-35 cursor-pointer ${
                                isActive
                                  ? "border-[#F5F5F7] bg-[#F5F5F7] text-[#0A0A0A]"
                                  : "border-[#2A2A30] bg-[#1F1F24] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#F5F5F7]"
                              }`}
                            >
                              {pct === 0
                                ? "Skip"
                                : pct === 100
                                  ? "MAX"
                                  : `${pct}%`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-3">
                      <input
                        id="kova-save-fund-amount"
                        type="number"
                        step="1"
                        min="0"
                        max={unallocatedCash}
                        value={saveFundAmount}
                        onChange={(e) => {
                          setLocalError(null);
                          setSaveFundAmount(e.target.value);
                        }}
                        placeholder="0"
                        className="w-full min-w-0 bg-transparent font-mono text-2xl font-semibold tabular-nums text-[#F5F5F7] placeholder:text-[#52525B] focus:outline-none"
                      />
                      <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2C2C33] bg-[#212126] py-1.5 pl-2 pr-3">
                        <AssetIcon symbol="cUSDC" size={17} />
                        <span className="text-xs font-semibold text-[#F5F5F7]">
                          cUSDC
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-[#71717A]">
                      <span>From Vault Cash</span>
                      <span className="font-mono text-[#A1A1AA]">
                        $
                        {unallocatedCash.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        available
                      </span>
                    </div>

                    {saveFundExceedsCash && (
                      <p className="mt-1.5 text-[11px] text-[#E5484D]">
                        Exceeds available Vault Cash ($
                        {unallocatedCash.toLocaleString()}).
                      </p>
                    )}
                  </div>

                  {/* 3. Single Automation Row + Collapsible Keeper Settings */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#232327] bg-[#161619] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#F5F5F7]">
                          Automated rebalancing
                        </p>
                        <p className="text-[11px] text-[#8E8E93]">
                          {CADENCE_LABELS[draftCadence]} ·{" "}
                          {(draftDriftBps / 100).toFixed(1)}% encrypted drift
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={saveAutoRebalance}
                        onClick={() => setSaveAutoRebalance((prev) => !prev)}
                        className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          saveAutoRebalance ? "bg-[#F5F5F7]" : "bg-[#27272C]"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                            saveAutoRebalance
                              ? "translate-x-[19px] bg-[#0A0A0A]"
                              : "translate-x-[3px] bg-[#8E8E93]"
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSaveKeeperSettingsOpen((prev) => !prev)
                      }
                      className="inline-flex items-center gap-1.5 px-1 text-[11.5px] text-[#71717A] transition-colors hover:text-[#D4D4D8] cursor-pointer"
                    >
                      <span>{saveKeeperSettingsOpen ? "▾" : "▸"}</span>
                      <span>
                        Keeper settings (Permissionless:{" "}
                        {saveAutoRebalance && savePermissionless ? "On" : "Off"}
                        )
                      </span>
                    </button>

                    {saveKeeperSettingsOpen && (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#222226] bg-[#131316] px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#F5F5F7]">
                            Permissionless keepers
                          </p>
                          <p className="text-[11px] text-[#8E8E93]">
                            Allow any BSC keeper to trigger ciphertext rebalances
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={savePermissionless}
                          disabled={!saveAutoRebalance}
                          onClick={() =>
                            setSavePermissionless((prev) => !prev)
                          }
                          className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors disabled:opacity-40 cursor-pointer ${
                            saveAutoRebalance && savePermissionless
                              ? "bg-[#F5F5F7]"
                              : "bg-[#27272C]"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                              saveAutoRebalance && savePermissionless
                                ? "translate-x-[19px] bg-[#0A0A0A]"
                                : "translate-x-[3px] bg-[#8E8E93]"
                            }`}
                          />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 4. Inline Clean CTA */}
                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={busyAction !== null}
                      className="rounded-full border border-[#2A2A2E] px-4 py-2.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={
                        !isConnected || !canProceedPreview || busyAction !== null
                      }
                      onClick={handleConfirm}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#F5F5F7] px-5 py-2.5 text-xs font-semibold text-[#0A0A0A] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      {busyAction !== null ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Signing on Chain 97...</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {numericSaveFund > 0
                              ? `Save & Fund $${numericSaveFund.toLocaleString(
                                  undefined,
                                  { maximumFractionDigits: 2 }
                                )}`
                              : "Save Strategy"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Option 1: Neobank Single-Focus Sheet for Deposit & Wrap */}
              {phase === "preview" && isDepositFlow && (
                <div className="space-y-6 pt-1">
                  {/* Wrap Pair Pills (colored asset logos in front of names) */}
                  {depositStep === "wrap" && (
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setWrapAsset("cusdc");
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          wrapAsset === "cusdc"
                            ? "border-[#3A3A3F] bg-[#232326] text-[#F5F5F7]"
                            : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                        }`}
                      >
                        <AssetIcon symbol="USDC" size={16} />
                        <span>TestUSDC</span>
                        <span className="text-[#6E6E73]">→</span>
                        <AssetIcon symbol="cUSDC" size={16} />
                        <span>cUSDC</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setWrapAsset("wbnb");
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          wrapAsset === "wbnb"
                            ? "border-[#3A3A3F] bg-[#232326] text-[#F5F5F7]"
                            : "border-transparent text-[#8E8E93] hover:text-[#F5F5F7]"
                        }`}
                      >
                        <AssetIcon symbol="BNB" size={16} />
                        <span>tBNB</span>
                        <span className="text-[#6E6E73]">→</span>
                        <AssetIcon symbol="BNB" size={16} />
                        <span>WBNB</span>
                      </button>
                    </div>
                  )}

                  {/* Centered Oversized Amount Hero */}
                  <div className="pt-1 text-center">
                    <div className="inline-flex items-baseline justify-center gap-1">
                      {!isWbnbWrapMode && (
                        <span className="font-mono text-3xl font-medium text-[#6E6E73]">
                          $
                        </span>
                      )}
                      <input
                        id="kova-modal-amount"
                        aria-label={
                          depositStep === "wrap"
                            ? "Amount to wrap"
                            : "Amount to deposit"
                        }
                        type="number"
                        step={isWbnbWrapMode ? "0.001" : "1"}
                        min={isWbnbWrapMode ? "0.0001" : "0"}
                        value={
                          depositStep === "wrap"
                            ? isWbnbWrapMode
                              ? bnbWrapAmount
                              : wrapAmount
                            : depositAmount
                        }
                        onKeyDown={(e) => {
                          if (
                            e.key === "-" ||
                            e.key === "+" ||
                            e.key === "e" ||
                            e.key === "E"
                          ) {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => setActiveAmount(e.target.value)}
                        placeholder="0"
                        className="w-44 bg-transparent text-center font-mono text-5xl font-semibold tracking-tight tabular-nums text-[#F5F5F7] placeholder:text-[#3A3A3F] focus:outline-none"
                      />
                    </div>

                    {/* Available Balance + Colored Asset Logo + Inline Faucet */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#8E8E93]">
                      <span>Available:</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F7]">
                        <AssetIcon
                          symbol={
                            isWbnbWrapMode
                              ? "BNB"
                              : depositStep === "wrap"
                                ? "USDC"
                                : "cUSDC"
                          }
                          size={16}
                        />
                        {isWbnbWrapMode ? (
                          <span className="font-mono tabular-nums">
                            {tbnbBalance.toFixed(4)} tBNB
                          </span>
                        ) : depositStep === "wrap" ? (
                          <span className="font-mono tabular-nums">
                            ${testUsdcBalance.toLocaleString()} TestUSDC
                          </span>
                        ) : isPublic ? (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#F59E0B]">
                            <Lock className="h-3 w-3" />
                            {cUsdcHandleDisplay}
                          </span>
                        ) : !hasDecryptedSession &&
                          cUsdcBalance === 0 &&
                          Boolean(onchainHandles?.cUsdc) ? (
                          <button
                            type="button"
                            onClick={() => void onDecryptBalances?.()}
                            disabled={busyAction !== null}
                            className="inline-flex items-center gap-1 font-mono text-[#34D399] hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            <Lock className="h-3 w-3" />
                            <span>Encrypted (••••) · Decrypt</span>
                          </button>
                        ) : (
                          <span className="font-mono tabular-nums">
                            ${cUsdcBalance.toLocaleString()} cUSDC
                          </span>
                        )}
                      </span>

                      {!isWbnbWrapMode && depositStep === "wrap" && (
                        <button
                          type="button"
                          onClick={handleFaucetClick}
                          disabled={!isConnected || busyAction !== null}
                          className="font-medium text-[#34D399] transition-opacity hover:underline disabled:opacity-45 cursor-pointer"
                        >
                          + Faucet
                        </button>
                      )}
                      {isWbnbWrapMode && tbnbBalance <= 0 && (
                        <a
                          href={BNB_TESTNET_FAUCET_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#34D399] hover:underline"
                        >
                          <span>+ tBNB Faucet</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {/* Quick Percentage Pills (25%, 50%, 75%, Max) */}
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {[25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyPctPreset(pct)}
                          className="rounded-full border border-[#262629] bg-[#0F0F10] px-3 py-1 font-mono text-xs text-[#A1A1AA] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                        >
                          {pct === 100 ? "Max" : `${pct}%`}
                        </button>
                      ))}
                    </div>

                    {/* 3-Step Helper when Deposit opens with 0 cUSDC */}
                    {depositStep === "deposit" &&
                      cUsdcBalance <= 0 &&
                      !onchainHandles?.cUsdc && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5 text-left text-[11px] text-[#A1A1AA]">
                          <span>
                            Need cUSDC?{" "}
                            <strong className="font-medium text-[#F5F5F7]">
                              1. Mint TestUSDC → 2. Wrap → 3. Deposit
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              setDepositStep("wrap");
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#232326] px-2.5 py-1 font-medium text-[#F5F5F7] transition-colors hover:bg-[#2E2E32] cursor-pointer"
                          >
                            <span>Go to Wrap</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                  </div>

                  {/* Clean 2-Row Route & Privacy Summary (Zero Nested Boxes) */}
                  <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Route</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F7]">
                        <AssetIcon
                          symbol={
                            isWbnbWrapMode
                              ? "BNB"
                              : depositStep === "wrap"
                                ? "USDC"
                                : "cUSDC"
                          }
                          size={15}
                        />
                        <span>
                          {isWbnbWrapMode
                            ? "tBNB"
                            : depositStep === "wrap"
                              ? "TestUSDC"
                              : "Wallet cUSDC"}
                        </span>
                        <span className="text-[#6E6E73]">→</span>
                        <AssetIcon
                          symbol={isWbnbWrapMode ? "BNB" : "cUSDC"}
                          size={15}
                        />
                        <span>
                          {isWbnbWrapMode
                            ? "WBNB"
                            : depositStep === "wrap"
                              ? "Wallet cUSDC"
                              : "Vault Cash"}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Privacy</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#34D399]">
                        <Lock className="h-3 w-3" />
                        <span>
                          {isWbnbWrapMode
                            ? "Standard ERC-20"
                            : depositStep === "wrap"
                              ? "ERC-7984 Shielded"
                              : "Encrypted via Zama"}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Single Full-Width Primary CTA */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={
                        !isConnected ||
                        !canProceedPreview ||
                        isSubmitting ||
                        busyAction !== null
                      }
                      onClick={handleConfirm}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] py-3 text-xs font-semibold text-[#111112] transition-all hover:bg-white active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                    >
                      {isSubmitting || busyAction !== null ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>
                            {statusMessage &&
                            statusMessage.toLowerCase().includes("encrypt")
                              ? "Encrypting with Zama..."
                              : statusMessage &&
                                  statusMessage.toLowerCase().includes("wait")
                                ? "Confirming on Chain 97..."
                                : "Confirm in wallet..."}
                          </span>
                        </>
                      ) : isWbnbWrapMode ? (
                        <span>
                          Wrap {activeDepositAmount || 0} tBNB to WBNB
                        </span>
                      ) : depositStep === "wrap" ? (
                        <span>
                          Wrap ${activeDepositAmount.toLocaleString()} to cUSDC
                        </span>
                      ) : (
                        <span>
                          Deposit ${activeDepositAmount.toLocaleString()} to
                          Vault Cash
                        </span>
                      )}
                    </button>

                    {depositStep === "deposit" && !isVaultOperator && (
                      <p className="text-center text-[11px] text-[#71717A]">
                        First deposit includes a one-time operator approval.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Option 1: Unified Neobank Sheet for Fund Strategy (Allocate) & Pull to Vault (Deallocate) */}
              {isFundNeobank && (
                <div className="space-y-6 pt-1">
                  {/* Inline Deposit Prompt if Funding with $0 Vault Cash */}
                  {activeFlow === "allocate" && unallocatedCash <= 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5 text-xs">
                      <span className="text-[#A1A1AA]">
                        {hasEncryptedCash
                          ? "Decrypt or deposit cUSDC first."
                          : "Vault Cash is $0.00."}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setActiveFlow("deposit");
                          setDepositStep(
                            cUsdcBalance > 0 || hasEncryptedCUsdc
                              ? "deposit"
                              : "wrap"
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11px] font-semibold text-[#111112] hover:bg-white cursor-pointer"
                      >
                        <span>Deposit cUSDC</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}

                  {/* Scalable Strategy Dropdown (1..8 slots) */}
                  {availableStrategies.length === 0 ? (
                    <div className="rounded-xl border border-[#262629] bg-[#0F0F10] p-3.5 text-center text-xs text-[#8E8E93]">
                      No active on-chain strategies yet. Save a strategy in
                      Build first.
                    </div>
                  ) : (
                    <div className="relative">
                      <button
                        type="button"
                        disabled={availableStrategies.length <= 1}
                        onClick={() => setRebalanceMenuOpen((prev) => !prev)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5 text-left transition-colors hover:border-[#3A3A3F] disabled:cursor-default cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex shrink-0 -space-x-1.5">
                            {(selectedStrategyEntry.assets &&
                            selectedStrategyEntry.assets.length > 0
                              ? selectedStrategyEntry.assets.slice(0, 3)
                              : ([
                                  {
                                    symbol: "cUSDC" as StrategyAssetItem["symbol"],
                                    weightBps: 10000,
                                  },
                                ] as StrategyAssetItem[])
                            ).map((asset) => (
                              <span
                                key={asset.symbol}
                                className="inline-flex rounded-full ring-2 ring-[#0F0F10]"
                              >
                                <AssetIcon symbol={asset.symbol} size={20} />
                              </span>
                            ))}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#F5F5F7]">
                              {selectedStrategyEntry.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#8E8E93]">
                              Slot #{selectedStrategyEntry.slotId + 1} ·
                              Invested:{" "}
                              {isPublic
                                ? "Encrypted"
                                : `$${selectedStrategyEntry.allocatedUsd.toLocaleString(
                                    undefined,
                                    {
                                      minimumFractionDigits: 0,
                                      maximumFractionDigits: 2,
                                    }
                                  )}`}
                            </p>
                          </div>
                        </div>

                        {availableStrategies.length > 1 && (
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                              rebalanceMenuOpen ? "rotate-180" : ""
                            }`}
                          />
                        )}
                      </button>

                      {rebalanceMenuOpen && availableStrategies.length > 1 && (
                        <div className="absolute left-0 right-0 z-20 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-[#2C2C30] bg-[#141416] p-1 shadow-2xl">
                          {availableStrategies.map((strat) => {
                            const isSelected =
                              selectedStrategyEntry.slotId === strat.slotId;
                            return (
                              <button
                                key={strat.slotId}
                                type="button"
                                onClick={() => {
                                  setLocalError(null);
                                  setTargetSlotId(strat.slotId);
                                  setRebalanceMenuOpen(false);
                                  if (
                                    activeFlow === "deallocate" &&
                                    strat.allocatedUsd > 0
                                  ) {
                                    setDeallocateAmount(
                                      String(
                                        Math.floor(strat.allocatedUsd * 100) /
                                          100
                                      )
                                    );
                                  }
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-[#232326] text-[#F5F5F7]"
                                    : "text-[#A1A1AA] hover:bg-[#1C1C20] hover:text-[#F5F5F7]"
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <AssetIcon
                                    symbol={
                                      strat.assets?.[0]?.symbol ?? "cUSDC"
                                    }
                                    size={18}
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-[#F5F5F7]">
                                      {strat.name}
                                    </p>
                                    <p className="font-mono text-[10px] text-[#8E8E93]">
                                      Slot #{strat.slotId + 1}
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 font-mono text-xs tabular-nums text-[#D4D4D8]">
                                  {isPublic
                                    ? "Encrypted"
                                    : `$${strat.allocatedUsd.toLocaleString(
                                        undefined,
                                        {
                                          minimumFractionDigits: 0,
                                          maximumFractionDigits: 2,
                                        }
                                      )}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Centered Oversized Amount Hero */}
                  <div className="text-center">
                    <div className="inline-flex items-baseline justify-center gap-1">
                      <span className="font-mono text-3xl font-medium text-[#6E6E73]">
                        $
                      </span>
                      <input
                        id={
                          activeFlow === "allocate"
                            ? "kova-allocate-amount"
                            : "kova-deallocate-amount"
                        }
                        aria-label={
                          activeFlow === "allocate"
                            ? "Amount to fund strategy"
                            : "Amount to pull to Vault Cash"
                        }
                        type="number"
                        step="1"
                        min="0.01"
                        value={
                          activeFlow === "allocate"
                            ? allocateAmount
                            : deallocateAmount
                        }
                        onChange={(e) => {
                          setLocalError(null);
                          if (activeFlow === "allocate") {
                            setAllocateAmount(e.target.value);
                          } else {
                            setDeallocateAmount(e.target.value);
                          }
                        }}
                        placeholder="0"
                        className="w-44 bg-transparent text-center font-mono text-5xl font-semibold tracking-tight tabular-nums text-[#F5F5F7] placeholder:text-[#3A3A3F] focus:outline-none"
                      />
                    </div>

                    {/* Available Line with Colored cUSDC Logo */}
                    <div className="mt-2.5 flex items-center justify-center gap-1.5 text-xs text-[#8E8E93]">
                      <span>
                        {activeFlow === "allocate"
                          ? "Vault Cash:"
                          : "Invested:"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F7]">
                        <AssetIcon symbol="cUSDC" size={16} />
                        {isPublic ? (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#F59E0B]">
                            <Lock className="h-3 w-3" />
                            {activeFlow === "allocate"
                              ? cashHandleDisplay
                              : formatHandleOrEmpty(
                                  selectedStrategyEntry.allocatedHandle
                                )}
                          </span>
                        ) : (
                          <span className="font-mono tabular-nums">
                            $
                            {(activeFlow === "allocate"
                              ? unallocatedCash
                              : selectedStrategyEntry.allocatedUsd
                            ).toLocaleString(undefined, {
                              minimumFractionDigits: 0,
                              maximumFractionDigits: 2,
                            })}{" "}
                            cUSDC
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Quick Percentage Pills (25%, 50%, 75%, Max) */}
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {[25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            activeFlow === "allocate"
                              ? applyAllocatePct(pct)
                              : applyDeallocatePct(pct)
                          }
                          className="rounded-full border border-[#262629] bg-[#0F0F10] px-3 py-1 font-mono text-xs text-[#A1A1AA] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                        >
                          {pct === 100 ? "Max" : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Clean 2-Row Hairline Summary */}
                  <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Route</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F7]">
                        {activeFlow === "allocate" ? (
                          <>
                            <AssetIcon symbol="cUSDC" size={15} />
                            <span>Vault Cash</span>
                            <span className="text-[#6E6E73]">→</span>
                            <AssetIcon
                              symbol={
                                selectedStrategyEntry.assets?.[0]?.symbol ??
                                "cUSDC"
                              }
                              size={15}
                            />
                            <span className="truncate max-w-[140px]">
                              {selectedStrategyEntry.name}
                            </span>
                          </>
                        ) : (
                          <>
                            <AssetIcon
                              symbol={
                                selectedStrategyEntry.assets?.[0]?.symbol ??
                                "cUSDC"
                              }
                              size={15}
                            />
                            <span className="truncate max-w-[140px]">
                              {selectedStrategyEntry.name}
                            </span>
                            <span className="text-[#6E6E73]">→</span>
                            <AssetIcon symbol="cUSDC" size={15} />
                            <span>Vault Cash</span>
                          </>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Privacy</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#34D399]">
                        <Lock className="h-3 w-3" />
                        <span>Encrypted via Zama</span>
                      </span>
                    </div>
                  </div>

                  {/* Single Direct Full-Width Primary CTA */}
                  <button
                    type="button"
                    disabled={
                      !isConnected ||
                      !canProceedPreview ||
                      isSubmitting ||
                      busyAction !== null
                    }
                    onClick={handleConfirm}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] py-3 text-xs font-semibold text-[#111112] transition-all hover:bg-white active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting || busyAction !== null ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>
                          {statusMessage &&
                          statusMessage.toLowerCase().includes("encrypt")
                            ? "Encrypting with Zama..."
                            : statusMessage &&
                                statusMessage.toLowerCase().includes("wait")
                              ? "Confirming on Chain 97..."
                              : "Confirm in wallet..."}
                        </span>
                      </>
                    ) : activeFlow === "allocate" ? (
                      <span>
                        {selectedStrategyEntry.active ? "Fund" : "Deploy & Fund"}{" "}
                        ${numericAllocate.toLocaleString()} to{" "}
                        {selectedStrategyEntry.name}
                      </span>
                    ) : (
                      <span>
                        Pull ${numericDeallocate.toLocaleString()} to Vault Cash
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Option 1: Neobank Blind Rebalance Sheet (Scalable Strategy Dropdown for 1..8 Slots) */}
              {isRebalanceNeobank && (
                <div className="space-y-6 pt-1">
                  {/* Scalable Strategy Dropdown Selector */}
                  {isStrategySlotRebalance && (
                    <div className="relative">
                      <button
                        type="button"
                        disabled={availableStrategies.length <= 1}
                        onClick={() => setRebalanceMenuOpen((prev) => !prev)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5 text-left transition-colors hover:border-[#3A3A3F] disabled:cursor-default cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex shrink-0 -space-x-1.5">
                            {(selectedStrategyEntry.assets &&
                            selectedStrategyEntry.assets.length > 0
                              ? selectedStrategyEntry.assets.slice(0, 3)
                              : ([
                                  {
                                    symbol: "cUSDC" as StrategyAssetItem["symbol"],
                                    weightBps: 10000,
                                  },
                                ] as StrategyAssetItem[])
                            ).map((asset) => (
                              <span
                                key={asset.symbol}
                                className="inline-flex rounded-full ring-2 ring-[#0F0F10]"
                              >
                                <AssetIcon symbol={asset.symbol} size={20} />
                              </span>
                            ))}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#F5F5F7]">
                              {selectedStrategyEntry.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#8E8E93]">
                              Slot #{selectedStrategyEntry.slotId + 1} ·{" "}
                              {availableStrategies.length}{" "}
                              {availableStrategies.length === 1
                                ? "strategy"
                                : "strategies"}
                            </p>
                          </div>
                        </div>

                        {availableStrategies.length > 1 && (
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                              rebalanceMenuOpen ? "rotate-180" : ""
                            }`}
                          />
                        )}
                      </button>

                      {rebalanceMenuOpen && availableStrategies.length > 1 && (
                        <div className="absolute left-0 right-0 z-20 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-[#2C2C30] bg-[#141416] p-1 shadow-2xl">
                          {availableStrategies.map((strat) => {
                            const isSelected =
                              selectedStrategyEntry.slotId === strat.slotId;
                            return (
                              <button
                                key={strat.slotId}
                                type="button"
                                onClick={() => {
                                  setLocalError(null);
                                  setTargetSlotId(strat.slotId);
                                  setRebalanceMenuOpen(false);
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-[#232326] text-[#F5F5F7]"
                                    : "text-[#A1A1AA] hover:bg-[#1C1C20] hover:text-[#F5F5F7]"
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <AssetIcon
                                    symbol={
                                      strat.assets?.[0]?.symbol ?? "cUSDC"
                                    }
                                    size={18}
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-[#F5F5F7]">
                                      {strat.name}
                                    </p>
                                    <p className="font-mono text-[10px] text-[#8E8E93]">
                                      Slot #{strat.slotId + 1}
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 font-mono text-xs tabular-nums text-[#D4D4D8]">
                                  {isPublic
                                    ? "Encrypted"
                                    : `$${strat.allocatedUsd.toLocaleString(
                                        undefined,
                                        {
                                          minimumFractionDigits: 0,
                                          maximumFractionDigits: 2,
                                        }
                                      )}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Centered Oversized Balance Hero */}
                  <div className="text-center">
                    <p className="text-xs text-[#8E8E93]">Invested balance</p>
                    {isPublic ? (
                      <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-lg font-medium text-[#F59E0B]">
                        <Lock className="h-4 w-4" />
                        <span>
                          {formatHandleOrEmpty(
                            selectedStrategyEntry.allocatedHandle
                          )}
                        </span>
                      </p>
                    ) : (
                      <p className="mt-1 font-mono text-5xl font-semibold tracking-tight tabular-nums text-[#F5F5F7]">
                        $
                        {(isStrategySlotRebalance
                          ? selectedStrategyEntry.allocatedUsd
                          : totalVaultUsd
                        ).toLocaleString(undefined, {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                    )}

                    {/* Colored Asset Weight Chips */}
                    {selectedStrategyEntry.assets &&
                      selectedStrategyEntry.assets.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                          {selectedStrategyEntry.assets
                            .slice(0, 5)
                            .map((asset) => (
                              <span
                                key={asset.symbol}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#232326] bg-[#0F0F10] px-2.5 py-1 text-[11px] font-medium text-[#D4D4D8]"
                              >
                                <AssetIcon symbol={asset.symbol} size={14} />
                                <span>{asset.symbol}</span>
                                <span className="font-mono text-[#8E8E93]">
                                  {(asset.weightBps / 100).toFixed(0)}%
                                </span>
                              </span>
                            ))}
                        </div>
                      )}
                  </div>

                  {/* Clean 2-Row Hairline Summary */}
                  <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Execution</span>
                      <span className="font-medium text-[#F5F5F7]">
                        Realign to target weights
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Privacy</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#34D399]">
                        <Lock className="h-3 w-3" />
                        <span>Encrypted via Zama</span>
                      </span>
                    </div>
                  </div>

                  {/* Single Direct Full-Width Primary CTA */}
                  <button
                    type="button"
                    disabled={!isConnected || isSubmitting || busyAction !== null}
                    onClick={handleConfirm}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] py-3 text-xs font-semibold text-[#111112] transition-all hover:bg-white active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting || busyAction !== null ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>
                          {statusMessage &&
                          statusMessage.toLowerCase().includes("wait")
                            ? "Confirming on Chain 97..."
                            : "Confirm in wallet..."}
                        </span>
                      </>
                    ) : (
                      <span>
                        Rebalance{" "}
                        {isStrategySlotRebalance
                          ? selectedStrategyEntry.name
                          : "Vault"}
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Option 1: Unified Neobank Sheet for Confidential Withdraw */}
              {isWithdrawNeobank && (
                <div className="space-y-6 pt-1">
                  {/* Source Dropdown (Vault Cash or Legacy Buckets) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setWithdrawMenuOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5 text-left transition-colors hover:border-[#3A3A3F] cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AssetIcon symbol="cUSDC" size={22} />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#F5F5F7]">
                            {selectedWithdrawMeta.label}
                          </p>
                          <p className="font-mono text-[11px] text-[#8E8E93]">
                            Available:{" "}
                            {isPublic
                              ? formatHandleOrEmpty(
                                  selectedWithdrawMeta.key === "unallocatedCash"
                                    ? onchainHandles?.unallocatedCash
                                    : onchainHandles?.[selectedWithdrawMeta.key]
                                )
                              : `$${(selectedWithdrawMeta.key ===
                                "unallocatedCash"
                                  ? unallocatedCash
                                  : buckets[selectedWithdrawMeta.key]
                                ).toLocaleString(undefined, {
                                  minimumFractionDigits: 0,
                                  maximumFractionDigits: 2,
                                })} cUSDC`}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                          withdrawMenuOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {withdrawMenuOpen && (
                      <div className="absolute left-0 right-0 z-20 mt-1.5 rounded-xl border border-[#2C2C30] bg-[#141416] p-1 shadow-2xl">
                        {WITHDRAW_BUCKET_OPTIONS.map((opt) => {
                          const isSelected = withdrawBucket === opt.index;
                          const bal =
                            opt.key === "unallocatedCash"
                              ? unallocatedCash
                              : buckets[opt.key];
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setLocalError(null);
                                setWithdrawBucket(opt.index);
                                setWithdrawMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-[#232326] text-[#F5F5F7]"
                                  : "text-[#A1A1AA] hover:bg-[#1C1C20] hover:text-[#F5F5F7]"
                              }`}
                            >
                              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F5F7]">
                                <AssetIcon symbol="cUSDC" size={16} />
                                <span>{opt.label}</span>
                              </span>
                              <span className="font-mono text-xs tabular-nums text-[#D4D4D8]">
                                {isPublic
                                  ? "Encrypted"
                                  : `$${bal.toLocaleString(undefined, {
                                      minimumFractionDigits: 0,
                                      maximumFractionDigits: 2,
                                    })}`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Centered Oversized Amount Hero */}
                  <div className="text-center">
                    <div className="inline-flex items-baseline justify-center gap-1">
                      <span className="font-mono text-3xl font-medium text-[#6E6E73]">
                        $
                      </span>
                      <input
                        id="kova-withdraw-amount"
                        aria-label="Amount to withdraw"
                        type="number"
                        step="1"
                        min="0.01"
                        value={withdrawAmount}
                        onChange={(e) => {
                          setLocalError(null);
                          setWithdrawAmount(e.target.value);
                        }}
                        placeholder="0"
                        className="w-44 bg-transparent text-center font-mono text-5xl font-semibold tracking-tight tabular-nums text-[#F5F5F7] placeholder:text-[#3A3A3F] focus:outline-none"
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-center gap-2">
                      {[25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyWithdrawPct(pct)}
                          className="rounded-full border border-[#262629] bg-[#0F0F10] px-3 py-1 font-mono text-xs text-[#A1A1AA] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                        >
                          {pct === 100 ? "Max" : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Clean 2-Row Hairline Summary */}
                  <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Route</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F7]">
                        <AssetIcon symbol="cUSDC" size={15} />
                        <span>{selectedWithdrawMeta.label}</span>
                        <span className="text-[#6E6E73]">→</span>
                        <AssetIcon symbol="cUSDC" size={15} />
                        <span>Wallet cUSDC</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Privacy</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#34D399]">
                        <Lock className="h-3 w-3" />
                        <span>Encrypted via Zama</span>
                      </span>
                    </div>
                  </div>

                  {/* Single Direct Full-Width Primary CTA */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={
                        !isConnected ||
                        !canProceedPreview ||
                        isSubmitting ||
                        busyAction !== null
                      }
                      onClick={handleConfirm}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] py-3 text-xs font-semibold text-[#111112] transition-all hover:bg-white active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                    >
                      {isSubmitting || busyAction !== null ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>
                            {statusMessage &&
                            statusMessage.toLowerCase().includes("encrypt")
                              ? "Encrypting with Zama..."
                              : statusMessage &&
                                  statusMessage.toLowerCase().includes("wait")
                                ? "Confirming on Chain 97..."
                                : "Confirm in wallet..."}
                          </span>
                        </>
                      ) : (
                        <span>
                          Withdraw ${numericWithdraw.toLocaleString()} to Wallet
                        </span>
                      )}
                    </button>

                    {spendOnlyProfitsOnchain && (
                      <p className="text-center text-[11px] text-[#71717A]">
                        Spend-Only-Profits guard active: withdrawals breaching
                        your encrypted principal floor clamp to $0.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Option 1: Unified Neobank Sheet for PancakeSwap V2 Testnet Swap */}
              {isSwapNeobank && (
                <div className="space-y-5 pt-1">
                  <div className="relative space-y-2">
                    {/* Pay Card */}
                    <div className="rounded-xl border border-[#232326] bg-[#0F0F10] p-4 transition-colors focus-within:border-[#3A3A3F]">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#8E8E93]">
                          Pay ·{" "}
                          <span className="font-mono text-[#D4D4D8]">
                            {swapFromBalance.toFixed(
                              swapFrom === "tBNB" ? 4 : 2
                            )}{" "}
                            {swapFrom}
                          </span>
                        </span>
                        <div className="flex items-center gap-1">
                          {[25, 50, 100].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => applySwapPct(pct)}
                              className="rounded-full border border-[#262629] px-2 py-0.5 font-mono text-[10px] text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                            >
                              {pct === 100 ? "Max" : `${pct}%`}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <input
                          aria-label="Swap input amount"
                          type="number"
                          step={swapFrom === "tBNB" ? "0.001" : "1"}
                          min="0"
                          value={swapAmount}
                          onChange={(e) => {
                            setLocalError(null);
                            setSwapAmount(e.target.value);
                          }}
                          placeholder="0.00"
                          className="w-full min-w-0 bg-transparent font-mono text-3xl font-semibold tabular-nums text-[#F5F5F7] placeholder:text-[#3A3A3F] focus:outline-none"
                        />

                        <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#262629] bg-[#171718] p-0.5">
                          {SWAP_SYMBOLS.map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => handleSelectSwapFrom(sym)}
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                swapFrom === sym
                                  ? "bg-[#27272A] text-[#F5F5F7]"
                                  : "text-[#8E8E93] hover:text-[#F5F5F7]"
                              }`}
                            >
                              {renderSwapTokenIcon(sym, 14)}
                              <span>{sym}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Centered Flip Button */}
                    <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
                      <button
                        type="button"
                        onClick={handleFlipSwapPair}
                        aria-label="Flip swap direction"
                        className="pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#2E2E32] bg-[#141416] text-[#A1A1AA] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <ArrowDownUp className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Receive Card */}
                    <div className="rounded-xl border border-[#232326] bg-[#0F0F10] p-4">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#8E8E93]">Receive</span>
                        {isQuotingSwap ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#8E8E93]">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>Quoting</span>
                          </span>
                        ) : (
                          <span className="text-[#71717A]">PancakeSwap V2</span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <p className="truncate font-mono text-3xl font-semibold tabular-nums text-[#34D399]">
                          {swapQuote !== null && swapQuote > 0
                            ? swapQuote.toFixed(swapTo === "tBNB" ? 5 : 4)
                            : "0.00"}
                        </p>

                        <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#262629] bg-[#171718] p-0.5">
                          {SWAP_SYMBOLS.map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => handleSelectSwapTo(sym)}
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                swapTo === sym
                                  ? "bg-[#27272A] text-[#F5F5F7]"
                                  : "text-[#8E8E93] hover:text-[#F5F5F7]"
                              }`}
                            >
                              {renderSwapTokenIcon(sym, 14)}
                              <span>{sym}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {!isQuotingSwap &&
                        numericSwap > 0 &&
                        swapQuote === null && (
                          <p className="mt-2 border-t border-[#232326] pt-2 text-[11px] text-[#8E8E93]">
                            Unable to quote this pair on PancakeSwap V2 Testnet
                            for the entered amount.
                          </p>
                        )}
                    </div>
                  </div>

                  {/* Clean 2-Row Hairline Summary */}
                  <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">
                        Min received (2% slippage)
                      </span>
                      <span className="font-mono font-medium tabular-nums text-[#34D399]">
                        {swapMinOut !== null
                          ? `${swapMinOut.toFixed(swapTo === "tBNB" ? 5 : 4)} ${swapTo}`
                          : "--"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Route</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F7]">
                        {renderSwapTokenIcon(swapFrom, 15)}
                        <span>{swapFrom}</span>
                        <span className="text-[#6E6E73]">→</span>
                        {renderSwapTokenIcon(swapTo, 15)}
                        <span>{swapTo}</span>
                      </span>
                    </div>
                  </div>

                  {/* Single Direct Full-Width Primary CTA */}
                  <button
                    type="button"
                    disabled={
                      !isConnected ||
                      !canProceedPreview ||
                      isSubmitting ||
                      busyAction !== null
                    }
                    onClick={handleConfirm}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] py-3 text-xs font-semibold text-[#111112] transition-all hover:bg-white active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting || busyAction !== null ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>
                          {statusMessage &&
                          statusMessage.toLowerCase().includes("wait")
                            ? "Confirming on Chain 97..."
                            : "Confirm in wallet..."}
                        </span>
                      </>
                    ) : (
                      <span>
                        Swap {numericSwap || 0} {swapFrom} → {swapTo}
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Unified Obsidian Summary Card (hidden on all Neobank Sheets) */}
              {!isUnifiedNeobankPreview && (
              <div className="divide-y divide-[#232326] rounded-xl border border-[#262629] bg-[#0F0F10]">
                <div className="space-y-2 p-4 text-xs">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[11px] font-medium text-[#8E8E93]">
                      Summary
                    </span>
                    <span className="font-mono text-[11px] text-[#71717A]">
                      {phase === "confirm"
                        ? "Ready to sign"
                        : "BSC Testnet (Chain 97)"}
                    </span>
                  </div>

                  {activeFlow === "save-strategy" && (
                    <div className="space-y-3">
                      {strategyAssets && strategyAssets.length > 0 && (
                        <>
                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#1C1C20]">
                            {strategyAssets.map((item) => {
                              const pct = item.weightBps / 100;
                              const color =
                                CRYPTO_ASSETS[item.symbol]?.color ?? "#A1A1AA";
                              return (
                                <div
                                  key={item.symbol}
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: color,
                                  }}
                                  className="h-full first:rounded-l-full last:rounded-r-full"
                                  title={`${item.symbol} ${pct.toFixed(1)}%`}
                                />
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            {strategyAssets.slice(0, 6).map((item) => (
                              <div
                                key={item.symbol}
                                className="flex items-center justify-between rounded-lg border border-[#232326] bg-[#141416] px-2.5 py-1.5"
                              >
                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                  <AssetIcon symbol={item.symbol} size={18} />
                                  <span className="truncate font-medium text-[#F5F5F7]">
                                    {item.symbol}
                                  </span>
                                </span>
                                <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
                                  {formatBpsPercent(item.weightBps)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      <div className="grid grid-cols-3 gap-2 border-t border-[#232326] pt-2.5">
                        <div>
                          <p className="text-[10px] text-[#71717A]">
                            Vault split
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#F5F5F7]">
                            {percentSplit.savings}/{percentSplit.investments}/
                            {percentSplit.spending}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#71717A]">
                            Automation
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#F5F5F7]">
                            {saveAutoRebalance
                              ? `${(draftDriftBps / 100).toFixed(1)}% · ${CADENCE_LABELS[draftCadence]}`
                              : "Manual only"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#71717A]">
                            Principal floor
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#F5F5F7]">
                            {draftSpendOnlyProfits
                              ? `$${draftPrincipalFloorUsd.toLocaleString()}`
                              : "Off"}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#232326] bg-[#141416] px-3 py-2 text-[11px] leading-relaxed text-[#8E8E93]">
                        {numericSaveFund > 0 ? (
                          <>
                            Saves strategy on-chain, then moves{" "}
                            <span className="font-mono font-medium text-[#34D399]">
                              ${numericSaveFund.toLocaleString()} cUSDC
                            </span>{" "}
                            from Vault Cash ($
                            {Math.max(
                              0,
                              unallocatedCash - numericSaveFund
                            ).toLocaleString()}{" "}
                            remaining in Vault Cash).
                          </>
                        ) : (
                          <>
                            Single encrypted on-chain tx (
                            <span className="font-mono text-[#F5F5F7]">
                              createOrUpdateStrategy
                            </span>
                            ). Leaves Vault Cash untouched. Enter an amount
                            above or fund anytime later.
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {activeFlow === "allocate" && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">From</span>
                        <span className="font-medium text-[#F5F5F7]">
                          Vault Cash (Unallocated)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">To</span>
                        <span className="font-medium text-[#F5F5F7]">
                          {selectedStrategyEntry.name} (Slot #
                          {selectedStrategyEntry.slotId + 1})
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">
                          Encrypted allocation
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#34D399]">
                          ${numericAllocate.toLocaleString()}{" "}
                          <span className="font-normal text-[#8E8E93]">
                            cUSDC
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Execution</span>
                        <span className="font-mono text-[11px] text-[#8E8E93]">
                          Zama FHE proof · BSC Testnet (97)
                        </span>
                      </div>
                    </>
                  )}

                  {activeFlow === "deallocate" && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">From</span>
                        <span className="font-medium text-[#F5F5F7]">
                          {selectedStrategyEntry.name} (Slot #
                          {selectedStrategyEntry.slotId + 1})
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">To</span>
                        <span className="font-medium text-[#F5F5F7]">
                          Vault Cash (Unallocated)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">
                          Encrypted transfer
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#34D399]">
                          ${numericDeallocate.toLocaleString()}{" "}
                          <span className="font-normal text-[#8E8E93]">
                            cUSDC
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Execution</span>
                        <span className="font-mono text-[11px] text-[#8E8E93]">
                          Zama FHE proof · BSC Testnet (97)
                        </span>
                      </div>
                    </>
                  )}

                  {activeFlow === "rebalance" && (
                    <>
                      {isStrategySlotRebalance ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-[#8E8E93]">Strategy</span>
                            <span className="font-medium text-[#F5F5F7]">
                              {selectedStrategyEntry.name} (Slot #
                              {selectedStrategyEntry.slotId + 1})
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#8E8E93]">
                              Invested balance
                            </span>
                            <span className="font-mono tabular-nums text-[#F5F5F7]">
                              {isPublic
                                ? formatHandleOrEmpty(
                                    selectedStrategyEntry.allocatedHandle
                                  )
                                : `$${selectedStrategyEntry.allocatedUsd.toLocaleString(
                                    undefined,
                                    {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    }
                                  )}`}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#8E8E93]">Execution</span>
                            <span className="font-mono text-[11px] text-[#8E8E93]">
                              FHE ciphertext rebalance · zero balance leakage
                            </span>
                          </div>
                        </>
                      ) : (
                        (["savings", "investments", "spending"] as BucketKey[]).map(
                          (k) => {
                            const targetUsd =
                              Math.round(
                                ((totalVaultUsd * activeSplitWeights[k]) / 100) *
                                  100
                              ) / 100;
                            return (
                              <div
                                key={k}
                                className="flex items-center justify-between"
                              >
                                <span className="text-[#8E8E93]">
                                  {BUCKET_META[k].name} ({BUCKET_META[k].symbol})
                                </span>
                                <span className="font-mono tabular-nums text-[#F5F5F7]">
                                  {isPublic
                                    ? formatHandleOrEmpty(onchainHandles?.[k])
                                    : `$${buckets[k].toLocaleString()} -> $${targetUsd.toLocaleString()}`}
                                </span>
                              </div>
                            );
                          }
                        )
                      )}
                    </>
                  )}

                  {activeFlow === "salary-split" && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">
                          Confidential vault total
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                          {isPublic
                            ? savHandleDisplay
                            : `$${totalVaultUsd.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}`}
                        </span>
                      </div>
                      {(["savings", "investments", "spending"] as BucketKey[]).map(
                        (k) => {
                          const targetShare =
                            Math.round(
                              ((totalVaultUsd * activeSplitWeights[k]) / 100) *
                                100
                            ) / 100;
                          return (
                            <div
                              key={k}
                              className="flex items-center justify-between"
                            >
                              <span className="text-[#8E8E93]">
                                {BUCKET_META[k].name} ({activeSplitWeights[k]}%)
                              </span>
                              <span className="font-mono tabular-nums text-[#34D399]">
                                {isPublic
                                  ? formatHandleOrEmpty(onchainHandles?.[k])
                                  : `$${targetShare.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}`}
                              </span>
                            </div>
                          );
                        }
                      )}
                      {totalVaultUsd === 0 &&
                        !onchainHandles?.savings &&
                        !onchainHandles?.investments &&
                        !onchainHandles?.spending && (
                          <p className="pt-1 text-[11px] text-[#8E8E93]">
                            No encrypted vault balance detected yet. Deposit
                            cUSDC first to redistribute funds across buckets.
                          </p>
                        )}
                    </>
                  )}

                  {activeFlow === "withdraw" && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Source</span>
                        <span className="font-medium text-[#F5F5F7]">
                          {withdrawBucket === 3
                            ? "Vault Cash (Unallocated)"
                            : `${selectedWithdrawMeta.label} (${selectedWithdrawMeta.symbol})`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">
                          Encrypted withdrawal
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#34D399]">
                          ${numericWithdraw.toLocaleString()}{" "}
                          <span className="font-normal text-[#8E8E93]">
                            cUSDC
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Execution</span>
                        <span className="font-mono text-[11px] text-[#8E8E93]">
                          Zama FHE proof · BSC Testnet (97)
                        </span>
                      </div>
                    </>
                  )}

                  {activeFlow === "swap" && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Route</span>
                        <span className="font-mono text-[11px] text-[#F5F5F7]">
                          {swapRouteLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">
                          Min received (2% slippage)
                        </span>
                        <span className="font-mono tabular-nums text-[#34D399]">
                          {swapMinOut !== null
                            ? `${swapMinOut.toFixed(swapTo === "tBNB" ? 5 : 4)} ${swapTo}`
                            : "--"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Router</span>
                        <span className="font-mono text-[11px] text-[#8E8E93]">
                          {PANCAKE_V2_ROUTER_TESTNET.slice(0, 6)}...
                          {PANCAKE_V2_ROUTER_TESTNET.slice(-4)}
                        </span>
                      </div>
                    </>
                  )}

                  {isDepositFlow && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Action</span>
                        <span className="font-medium text-[#F5F5F7]">
                          {isWbnbWrapMode
                            ? "Wrap tBNB -> WBNB (Chain 97)"
                            : depositStep === "wrap"
                              ? "Wrap TestUSDC -> cUSDC"
                              : "Deposit cUSDC -> Vault Cash"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">
                          {depositStep === "wrap"
                            ? "You receive"
                            : "Deposit amount"}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#34D399]">
                          {isWbnbWrapMode ? (
                            <>
                              {activeDepositAmount}{" "}
                              <span className="font-normal text-[#8E8E93]">
                                WBNB
                              </span>
                            </>
                          ) : (
                            <>
                              ${activeDepositAmount.toLocaleString()}{" "}
                              <span className="font-normal text-[#8E8E93]">
                                cUSDC
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                      {!isWbnbWrapMode && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#8E8E93]">Destination</span>
                          <span className="font-medium text-[#F5F5F7]">
                            {depositStep === "wrap"
                              ? "Wallet cUSDC (ERC-7984)"
                              : "Vault Cash (Unallocated)"}
                          </span>
                        </div>
                      )}
                      {!isWbnbWrapMode && depositStep === "deposit" && (
                        <p className="rounded-lg border border-[#232326] bg-[#141416] px-2.5 py-2 text-[11px] leading-relaxed text-[#8E8E93]">
                          Deposits land safely in your encrypted Vault Cash and
                          will not auto-invest until you fund a strategy.
                        </p>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">Execution</span>
                        <span className="font-mono text-[11px] text-[#8E8E93]">
                          Wallet signature (BSC Testnet 97)
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Real On-Chain Ciphertext Handles Row (FHE flows) */}
                {isFheFlow && (
                  <div className="space-y-2 p-4 text-xs">
                    <div className="flex items-center justify-between pb-0.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8E8E93]">
                        <Lock className="h-3 w-3 text-[#71717A]" />
                        <span>Live on-chain handles (BSC Testnet)</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#71717A]">
                        euint64
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5 sm:grid-cols-4">
                      {[
                        { label: "Vault Cash", handle: cashHandleDisplay },
                        { label: "cSAV", handle: savHandleDisplay },
                        { label: "cINV", handle: invHandleDisplay },
                        { label: "cSPD", handle: spdHandleDisplay },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-lg border border-[#232326] bg-[#141416] px-2.5 py-2"
                        >
                          <p className="font-mono text-[10px] text-[#71717A]">
                            {item.label}
                          </p>
                          <p
                            className={`mt-0.5 truncate font-mono text-[11px] tabular-nums ${
                              item.handle === "Uninitialized"
                                ? "text-[#52525B]"
                                : isPublic
                                  ? "text-[#F59E0B]"
                                  : "text-[#A1A1AA]"
                            }`}
                          >
                            {item.handle}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Confirm Phase Details */}
                {phase === "confirm" && (
                  <div className="space-y-2 p-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#8E8E93]">Network</span>
                      <span className="font-mono text-[#F5F5F7]">
                        BSC Testnet (97)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="shrink-0 text-[#8E8E93]">Call</span>
                      <span className="truncate font-mono text-[11px] text-[#F5F5F7]">
                        {isWbnbWrapMode
                          ? `WBNB(${BSC_TESTNET_ASSETS.WBNB.address.slice(0, 6)}...${BSC_TESTNET_ASSETS.WBNB.address.slice(-4)}).deposit()`
                          : activeFlow === "rebalance" &&
                              !isStrategySlotRebalance
                            ? "KovaVault.executeBlindRebalance(vaultOwner)"
                            : meta.contractCall}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions (Neobank Sheets have their own inline full-width CTA) */}
        {phase !== "done" && !isUnifiedNeobankPreview && (
          <div className="flex items-center justify-between gap-3 border-t border-[#232326] bg-[#0F0F10]/60 px-5 py-3.5">
            {phase === "preview" ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-[#2E2E32] px-4 py-2 text-xs font-medium text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canProceedPreview || busyAction !== null}
                  onClick={() => {
                    setLocalError(null);
                    setPhase("confirm");
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F4F4F5] px-5 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
                >
                  <span>Review &amp; Confirm</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setPhase("preview");
                  }}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] px-4 py-2 text-xs font-medium text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={!isConnected || busyAction !== null}
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F4F4F5] px-5 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
                >
                  {busyAction !== null ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Signing on Chain 97...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        {isDepositFlow && depositStep === "wrap"
                          ? isWbnbWrapMode
                            ? "Sign & Wrap tBNB -> WBNB"
                            : "Confirm Wrap to cUSDC"
                          : meta.confirmLabel}
                      </span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
