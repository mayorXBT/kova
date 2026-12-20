"use client";

import React, { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Clock,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from "lucide-react";
import type { Hex } from "viem";
import { useAccount } from "wagmi";
import { usePrivacyView } from "@/components/Providers";
import {
  AssetIcon,
  AssetIconStack,
  MiniSparkline,
  type CryptoAssetSymbol,
} from "@/components/dashboard/AssetIcons";
import {
  CRYPTO_ASSETS,
  type StrategyAssetItem,
} from "@/components/dashboard/kovaCatalog";
import {
  CADENCE_LABELS,
  formatBpsPercent,
  type BucketKey,
} from "@/components/dashboard/strategyTemplates";
import type { ExecutionFlowKind } from "@/components/dashboard/ExecutionPreviewModal";
import type {
  OnchainStrategyPosition,
  OnchainVaultHandles,
  OnchainVaultSummary,
  SplitWeights,
} from "@/hooks/useKovaVault";
import { useMarketData } from "@/hooks/useMarketData";
import { shortenHandle } from "@/hooks/useZamaClient";
import { bscScanTxUrl } from "@/lib/bscTestnetAssets";
import {
  computeStrategyLivePnl,
  loadStrategyEntrySnapshots,
  recordStrategyEntrySnapshot,
  type SavedUserStrategy,
  type StrategyEntrySnapshotMap,
} from "@/lib/vaultStorage";

interface StrategiesWorkspaceProps {
  isConnected: boolean;
  totalVaultUsd: number;
  unallocatedCash: number;
  totalStrategyAllocated: number;
  strategyPositions: OnchainStrategyPosition[];
  buckets: Record<BucketKey, number>;
  splitWeights: SplitWeights;
  driftThresholdBps: number;
  rebalanceCadenceSeconds: number;
  autoRebalanceEnabled: boolean;
  permissionlessAutomation: boolean;
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  lastRebalanceAt: number | null;
  vaultSummary: OnchainVaultSummary | null;
  onchainHandles: OnchainVaultHandles;
  hasDecryptedSession?: boolean;
  savedStrategies: SavedUserStrategy[];
  activeStrategyId: string | null;
  busyAction: string | null;
  onDecryptBalances: () => Promise<unknown>;
  onOpenExecution: (
    flow: ExecutionFlowKind,
    initialAmount?: number,
    strategySlot?: number
  ) => void;
  onOpenAllocate: (slotId: number) => void;
  onOpenDeallocate: (slotId: number) => void;
  onRebalanceStrategy: (slotId: number) => void;
  onActivateStrategy: (strategy: SavedUserStrategy) => void;
  onEditStrategy: (strategy: SavedUserStrategy) => void;
  onInspectStrategy: (strategy: SavedUserStrategy) => void;
  onDeleteStrategy: (strategyId: string) => void;
  onGoToBuild: () => void;
  onGoToExplore: () => void;
}

interface UnifiedStrategyCard {
  key: string;
  slotId: number | null;
  name: string;
  assets: StrategyAssetItem[];
  weightsEncrypted?: boolean;
  allocatedUsd: number;
  allocatedHandle: Hex | null;
  isOnchainActive: boolean;
  isFunded: boolean;
  cadenceLabel: string;
  driftBps: number;
  autoRebalance: boolean;
  lastRebalanceAt: number | null;
  txHash?: Hex;
  savedRecord: SavedUserStrategy | null;
}

function formatUsd(n: number): string {
  return `$${n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCadenceSeconds(sec: number): string {
  if (!sec || sec <= 0) return "Manual";
  if (sec < 3600) return `Every ${Math.round(sec / 60)}m`;
  if (sec === 3600) return "Hourly";
  if (sec === 14400) return "Every 4h";
  if (sec === 43200) return "Every 12h";
  if (sec === 86400) return "Daily";
  if (sec === 259200) return "Every 3d";
  if (sec === 604800) return "Weekly";
  if (sec === 2592000) return "Monthly";
  return `Every ${Math.round(sec / 3600)}h`;
}

function formatRelativeTime(unixSec: number | null): string {
  if (!unixSec || unixSec <= 0) return "Not yet";
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSec);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function buildAssetsFromDecryptedSlot(
  targetWeightsBps?: [number, number, number],
  buckets?: [number, number, number]
): StrategyAssetItem[] {
  const symbols: CryptoAssetSymbol[] = ["cUSDC", "BNB", "USDC"];
  if (targetWeightsBps) {
    const sum =
      targetWeightsBps[0] + targetWeightsBps[1] + targetWeightsBps[2];
    if (sum > 0) {
      const items: StrategyAssetItem[] = [];
      targetWeightsBps.forEach((rawW, idx) => {
        const weightBps = Math.round((rawW / sum) * 10_000);
        if (weightBps > 0) {
          items.push({ symbol: symbols[idx], weightBps });
        }
      });
      if (items.length > 0) return items;
    }
  }
  if (!buckets) return [];
  const total = buckets[0] + buckets[1] + buckets[2];
  if (total <= 0) return [];
  const raw = buckets.map((b) => Math.round((b / total) * 10_000));
  const items: StrategyAssetItem[] = [];
  raw.forEach((weightBps, idx) => {
    if (weightBps > 0) {
      items.push({ symbol: symbols[idx], weightBps });
    }
  });
  return items;
}

export function StrategiesWorkspace({
  isConnected,
  totalVaultUsd,
  unallocatedCash,
  totalStrategyAllocated,
  strategyPositions,
  splitWeights,
  driftThresholdBps,
  autoRebalanceEnabled,
  permissionlessAutomation,
  lastRebalanceAt,
  onchainHandles,
  hasDecryptedSession = false,
  savedStrategies,
  busyAction,
  onDecryptBalances,
  onOpenExecution,
  onOpenAllocate,
  onOpenDeallocate,
  onRebalanceStrategy,
  onActivateStrategy,
  onEditStrategy,
  onInspectStrategy,
  onDeleteStrategy,
  onGoToBuild,
  onGoToExplore,
}: StrategiesWorkspaceProps) {
  const { mode } = usePrivacyView();
  const isPublic = mode === "public";
  const { address: walletAddress } = useAccount();
  const { assets: liveAssets, computeRealBacktest } = useMarketData();
  const [entrySnapshots, setEntrySnapshots] =
    React.useState<StrategyEntrySnapshotMap>(() =>
      loadStrategyEntrySnapshots(walletAddress)
    );

  useEffect(() => {
    setEntrySnapshots(loadStrategyEntrySnapshots(walletAddress));
  }, [walletAddress]);
  const [hiddenSlots, setHiddenSlots] = React.useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("kova:hiddenSlots");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const handleHideOrDelete = (strat: UnifiedStrategyCard) => {
    if (strat.savedRecord) {
      onDeleteStrategy(strat.savedRecord.id);
    }
    if (strat.slotId !== null) {
      setHiddenSlots((prev) => {
        const next = Array.from(new Set([...prev, strat.slotId!]));
        try {
          window.localStorage.setItem("kova:hiddenSlots", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".kova-strat-reveal",
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.34,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, el);
    return () => ctx.revert();
  }, []);

  const hasAnyEncryptedHandle = useMemo(() => {
    if (
      onchainHandles.unallocatedCash ||
      onchainHandles.totalStrategyAllocated ||
      onchainHandles.savings ||
      onchainHandles.investments ||
      onchainHandles.spending
    ) {
      return true;
    }
    return strategyPositions.some((p) => p.active && Boolean(p.allocatedHandle));
  }, [onchainHandles, strategyPositions]);

  // Combine savedStrategies (linked to slotId 0..7) + any active on-chain strategyPositions not yet in savedStrategies
  const unifiedStrategies: UnifiedStrategyCard[] = useMemo(() => {
    const positionBySlot = new Map<number, OnchainStrategyPosition>();
    for (const pos of strategyPositions) {
      positionBySlot.set(pos.strategyId, pos);
    }

    const coveredSlots = new Set<number>();
    const cards: UnifiedStrategyCard[] = [];

    for (const saved of savedStrategies) {
      const slotId = typeof saved.slotId === "number" ? saved.slotId : null;
      const pos = slotId !== null ? positionBySlot.get(slotId) : undefined;
      if (slotId !== null) {
        coveredSlots.add(slotId);
      }

      const allocatedUsd = pos?.allocatedUsd ?? 0;
      const allocatedHandle = pos?.allocatedHandle ?? null;
      const isFunded = allocatedUsd > 0 || Boolean(allocatedHandle);
      if (slotId !== null && hiddenSlots.includes(slotId) && allocatedUsd <= 0) {
        continue;
      }

      cards.push({
        key: saved.id,
        slotId,
        name: saved.name,
        assets: saved.assets,
        allocatedUsd,
        allocatedHandle,
        isOnchainActive: Boolean(pos?.active ?? slotId !== null),
        isFunded,
        cadenceLabel: pos?.cadenceSeconds
          ? formatCadenceSeconds(pos.cadenceSeconds)
          : CADENCE_LABELS[saved.cadence],
        driftBps: saved.driftBps,
        autoRebalance: pos ? pos.autoRebalanceEnabled : autoRebalanceEnabled,
        lastRebalanceAt:
          pos && pos.lastRebalanceAt > 0
            ? pos.lastRebalanceAt
            : lastRebalanceAt,
        txHash: saved.txHash,
        savedRecord: saved,
      });
    }

    for (const pos of strategyPositions) {
      if (!pos.active || coveredSlots.has(pos.strategyId)) continue;
      if (hiddenSlots.includes(pos.strategyId) && pos.allocatedUsd <= 0) continue;
      const isFunded = pos.allocatedUsd > 0 || Boolean(pos.allocatedHandle);
      const decryptedAssets = buildAssetsFromDecryptedSlot(
        pos.targetWeightsBps,
        pos.buckets
      );
      const hasRealWeights = decryptedAssets.length > 0;
      const synthesized: SavedUserStrategy = {
        id: `onchain-slot-${pos.strategyId}`,
        slotId: pos.strategyId,
        name: `On-Chain Strategy #${pos.strategyId + 1}`,
        assets: hasRealWeights ? decryptedAssets : [],
        weightingMode: "custom",
        cadence: "daily",
        driftBps: driftThresholdBps,
        spendOnlyProfits: false,
        principalFloorUsd: 0,
        savedAt: Date.now(),
      };
      cards.push({
        key: synthesized.id,
        slotId: pos.strategyId,
        name: synthesized.name,
        assets: synthesized.assets,
        weightsEncrypted: !hasRealWeights,
        allocatedUsd: pos.allocatedUsd,
        allocatedHandle: pos.allocatedHandle,
        isOnchainActive: true,
        isFunded,
        cadenceLabel: formatCadenceSeconds(pos.cadenceSeconds),
        driftBps: driftThresholdBps,
        autoRebalance: pos.autoRebalanceEnabled,
        lastRebalanceAt: pos.lastRebalanceAt > 0 ? pos.lastRebalanceAt : null,
        savedRecord: synthesized,
      });
    }

    return cards.sort((a, b) => {
      if (a.slotId !== null && b.slotId !== null) return a.slotId - b.slotId;
      if (a.slotId !== null) return -1;
      if (b.slotId !== null) return 1;
      return 0;
    });
  }, [
    autoRebalanceEnabled,
    driftThresholdBps,
    hiddenSlots,
    lastRebalanceAt,
    savedStrategies,
    strategyPositions,
  ]);

  const activeOnchainCount = useMemo(
    () =>
      unifiedStrategies.filter((s) => s.isOnchainActive && s.slotId !== null)
        .length,
    [unifiedStrategies]
  );

  const needsDecryptPrompt =
    isConnected &&
    !isPublic &&
    hasAnyEncryptedHandle &&
    unallocatedCash === 0 &&
    totalStrategyAllocated === 0 &&
    totalVaultUsd === 0;

  // Lazily record an initial entry price snapshot for any funded slot that does not have one yet
  useEffect(() => {
    if (!walletAddress || unifiedStrategies.length === 0) return;
    if (Object.keys(liveAssets).length === 0) return;
    let changed = false;
    let latest = loadStrategyEntrySnapshots(walletAddress);
    for (const strat of unifiedStrategies) {
      if (
        strat.slotId !== null &&
        strat.allocatedUsd > 0 &&
        strat.assets.length > 0 &&
        !latest[strat.slotId]
      ) {
        latest = recordStrategyEntrySnapshot(
          walletAddress,
          strat.slotId,
          strat.assets,
          liveAssets
        );
        changed = true;
      }
    }
    if (changed) {
      setEntrySnapshots(latest);
    }
  }, [walletAddress, unifiedStrategies, liveAssets]);

  return (
    <div ref={containerRef} className="space-y-6">
      {/* Header Row */}
      <div className="kova-strat-reveal flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F5F7]">
            Strategies
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#8E8E93]">
            Hold unallocated cUSDC in Vault Cash, deploy up to 8 independent
            encrypted strategies, and move funds between them privately.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToExplore}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#171718] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
          >
            <span>Explore blueprints</span>
          </button>
          <button
            type="button"
            onClick={onGoToBuild}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Strategy</span>
          </button>
        </div>
      </div>

      {/* Top Summary Bar: 2 Side-by-Side Obsidian Stat Cards */}
      <section className="kova-strat-reveal grid gap-4 md:grid-cols-2">
        {/* Card 1: Vault Cash (Unallocated) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#262629] bg-[#171718] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <AssetIcon symbol="cUSDC" size={20} />
                <span className="text-xs font-medium text-[#8E8E93]">
                  Vault Cash (Unallocated)
                </span>
              </div>
              {isPublic ? (
                <div className="mt-2 inline-flex items-center gap-2 font-mono text-2xl font-semibold text-[#F59E0B]">
                  <Lock className="h-4 w-4" />
                  <span>
                    {onchainHandles.unallocatedCash
                      ? shortenHandle(onchainHandles.unallocatedCash)
                      : "Encrypted"}
                  </span>
                </div>
              ) : !hasDecryptedSession &&
                unallocatedCash === 0 &&
                Boolean(onchainHandles.unallocatedCash) ? (
                <button
                  type="button"
                  onClick={() => void onDecryptBalances()}
                  disabled={busyAction !== null}
                  className="mt-2 inline-flex items-center gap-2 font-mono text-2xl font-semibold text-[#F5F5F7] transition-opacity hover:opacity-85 disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="h-4 w-4 text-[#34D399]" />
                  <span>Encrypted · ••••</span>
                </button>
              ) : (
                <p className="mt-1.5 font-display text-3xl font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                  {formatUsd(unallocatedCash)}
                </p>
              )}
              <p className="mt-1 text-xs text-[#8E8E93]">
                Shielded cUSDC sitting safely in your vault, ready to fund any
                strategy or withdraw anytime.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#232326] pt-4">
            <button
              type="button"
              onClick={() => onOpenExecution("deposit")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Deposit</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenExecution("withdraw")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-[#8E8E93]" />
              <span>Withdraw</span>
            </button>
            {needsDecryptPrompt && (
              <button
                type="button"
                onClick={() => void onDecryptBalances()}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#3A3A3F] bg-[#232326] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#2E2E32] disabled:opacity-50 cursor-pointer"
              >
                <Unlock className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Decrypt balances</span>
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Invested Across Strategies */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#262629] bg-[#171718] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#262629] bg-[#0F0F10] text-[#F5F5F7]">
                  <Layers className="h-3 w-3" />
                </span>
                <span className="text-xs font-medium text-[#8E8E93]">
                  Invested Across Strategies
                </span>
              </div>
              {isPublic ? (
                <div className="mt-2 inline-flex items-center gap-2 font-mono text-2xl font-semibold text-[#F59E0B]">
                  <Lock className="h-4 w-4" />
                  <span>
                    {onchainHandles.totalStrategyAllocated
                      ? shortenHandle(onchainHandles.totalStrategyAllocated)
                      : "Encrypted"}
                  </span>
                </div>
              ) : !hasDecryptedSession &&
                totalStrategyAllocated === 0 &&
                (Boolean(onchainHandles.totalStrategyAllocated) ||
                  strategyPositions.some(
                    (s) => s.active && Boolean(s.allocatedHandle)
                  )) ? (
                <button
                  type="button"
                  onClick={() => void onDecryptBalances()}
                  disabled={busyAction !== null}
                  className="mt-2 inline-flex items-center gap-2 font-mono text-2xl font-semibold text-[#F5F5F7] transition-opacity hover:opacity-85 disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="h-4 w-4 text-[#34D399]" />
                  <span>Encrypted · ••••</span>
                </button>
              ) : (
                <p className="mt-1.5 font-display text-3xl font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                  {formatUsd(totalStrategyAllocated)}
                </p>
              )}
              <p className="mt-1 text-xs text-[#8E8E93]">
                Across{" "}
                <span className="font-mono font-medium text-[#F5F5F7]">
                  {activeOnchainCount}
                </span>{" "}
                active on-chain{" "}
                {activeOnchainCount === 1 ? "strategy" : "strategies"} (of 8
                slots).
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#232326] pt-4">
            <button
              type="button"
              onClick={onGoToBuild}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Strategy</span>
            </button>
            {unifiedStrategies.some((s) => s.slotId !== null) && (
              <button
                type="button"
                onClick={() => {
                  const firstSlot = unifiedStrategies.find(
                    (s) => s.slotId !== null
                  )?.slotId;
                  if (firstSlot !== null && firstSlot !== undefined) {
                    onOpenAllocate(firstSlot);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5 text-[#8E8E93]" />
                <span>Fund a Strategy</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Your Strategies Grid (Slots 0..7) */}
      <section className="kova-strat-reveal space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
              Your Strategies ({unifiedStrategies.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#8E8E93]">
              Each strategy runs in its own encrypted on-chain slot (1–8) with
              an independent balance and blind rebalance schedule.
            </p>
          </div>
        </div>

        {unifiedStrategies.length === 0 ? (
          /* Clean Empty State */
          <div className="rounded-2xl border border-[#262629] bg-[#171718] p-8 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#262629] bg-[#0F0F10] text-[#8E8E93]">
              <Layers className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold text-[#F5F5F7]">
              {isConnected
                ? "No strategies deployed yet"
                : "Connect your wallet to manage your strategies"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#8E8E93]">
              {isConnected
                ? "Create your first encrypted strategy in Build or fork a curated blueprint from Explore. Saving takes 1 on-chain transaction and never auto-debits your Vault Cash."
                : "Your Vault Cash, encrypted strategy slots, and saved blueprints are scoped to your connected BSC Testnet wallet."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onGoToBuild}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-5 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create your first strategy in Build</span>
              </button>
              <button
                type="button"
                onClick={onGoToExplore}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
              >
                <span>Explore blueprints</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {unifiedStrategies.map((strat) => {
              const bt = computeRealBacktest(strat.assets, "1Y");
              const spark = computeRealBacktest(strat.assets, "1M");
              const positive = bt.cumulativeReturnPct >= 0;
              const slotId = strat.slotId;
              const livePnl =
                slotId !== null && strat.allocatedUsd > 0
                  ? computeStrategyLivePnl(
                      strat.allocatedUsd,
                      strat.assets,
                      entrySnapshots[slotId],
                      liveAssets
                    )
                  : null;
              const pnlPositive = (livePnl?.pnlUsd ?? 0) >= 0;
              const pnlFlat = Math.abs(livePnl?.pnlUsd ?? 0) < 0.005;

              return (
                <article
                  key={strat.key}
                  className="flex flex-col justify-between rounded-2xl border border-[#262629] bg-[#171718] p-5 transition-colors hover:border-[#3A3A3F]"
                >
                  <div className="space-y-4">
                    {/* Top Row: Identity + Invested Balance & Live Return */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-full border border-[#262629] bg-[#0F0F10] px-2 py-0.5 font-mono text-[10px] font-medium text-[#A1A1AA]">
                            {slotId !== null
                              ? `Slot #${slotId + 1}`
                              : "Local Draft"}
                          </span>

                          {strat.isFunded ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#262629] bg-[#0F0F10] px-2 py-0.5 text-[10px] font-medium text-[#F5F5F7]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                              <span>Funded</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-[#262629] bg-[#0F0F10] px-2 py-0.5 text-[10px] font-medium text-[#71717A]">
                              Unfunded
                            </span>
                          )}

                          {strat.txHash && (
                            <a
                              href={bscScanTxUrl(strat.txHash)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 rounded-full border border-[#262629] bg-[#0F0F10] px-2 py-0.5 font-mono text-[10px] text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7]"
                            >
                              <span>BscScan</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5">
                          <h3 className="truncate font-display text-base sm:text-lg font-semibold text-[#F5F5F7]">
                            {strat.name}
                          </h3>
                          {strat.assets.length > 0 && (
                            <AssetIconStack
                              symbols={strat.assets.map((a) => a.symbol)}
                              size={18}
                              max={4}
                            />
                          )}
                        </div>
                      </div>

                      {/* Exact Strategy Invested Balance + Live Return */}
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="text-[10px] text-[#71717A]">
                          Invested
                        </span>
                        {isPublic ? (
                          <span className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#F59E0B]">
                            <Lock className="h-3 w-3" />
                            <span>
                              {strat.allocatedHandle
                                ? shortenHandle(strat.allocatedHandle)
                                : "Encrypted"}
                            </span>
                          </span>
                        ) : !hasDecryptedSession &&
                          strat.allocatedUsd === 0 &&
                          Boolean(strat.allocatedHandle) ? (
                          <button
                            type="button"
                            onClick={() => void onDecryptBalances()}
                            disabled={busyAction !== null}
                            className="mt-0.5 inline-flex items-center gap-1 rounded-md border border-[#2E2E32] bg-[#0F0F10] px-2 py-0.5 font-mono text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
                          >
                            <Lock className="h-3 w-3 text-[#34D399]" />
                            <span>Encrypted · ••••</span>
                          </button>
                        ) : (
                          <p className="font-mono text-lg font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                            {formatUsd(strat.allocatedUsd)}
                          </p>
                        )}

                        <div className="mt-1 flex items-center gap-2">
                          <MiniSparkline
                            points={spark.series}
                            positive={positive}
                            width={48}
                            height={16}
                          />
                          <span
                            className={`font-mono text-[11px] font-medium tabular-nums ${
                              positive ? "text-[#34D399]" : "text-[#E5484D]"
                            }`}
                          >
                            {positive ? "+" : ""}
                            {bt.cumulativeReturnPct.toFixed(1)}% 1Y
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Compact Per-Asset Dollar Breakdown or Encrypted Weights Notice */}
                    {strat.weightsEncrypted || strat.assets.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#232326] bg-[#0F0F10] px-3 py-2.5 text-xs">
                        <div className="flex items-center gap-2 text-[#A1A1AA]">
                          <Lock className="h-3.5 w-3.5 text-[#34D399]" />
                          <span>
                            Encrypted weights (<span className="font-mono">euint64 · ••••</span>)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDecryptBalances()}
                          disabled={!isConnected || busyAction !== null}
                          className="inline-flex items-center gap-1 rounded-full border border-[#3A3A3F] bg-[#1C1C20] px-2.5 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#27272A] disabled:opacity-50 cursor-pointer"
                        >
                          <KeyRound className="h-3 w-3 text-[#34D399]" />
                          <span>Decrypt</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {strat.assets.slice(0, 6).map((item) => {
                          const assetUsd =
                            (strat.allocatedUsd * item.weightBps) / 10_000;
                          return (
                            <div
                              key={item.symbol}
                              className="flex items-center justify-between rounded-xl border border-[#232326] bg-[#0F0F10] px-2.5 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <AssetIcon symbol={item.symbol} size={20} />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-[#F5F5F7]">
                                    {item.symbol}
                                  </p>
                                  <p className="font-mono text-[10px] text-[#8E8E93]">
                                    {formatBpsPercent(item.weightBps)}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                {isPublic ? (
                                  <span className="font-mono text-[10px] text-[#F59E0B]">
                                    euint64
                                  </span>
                                ) : (
                                  <span className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                                    {formatUsd(assetUsd)}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Automation Line */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8E8E93]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#71717A]" />
                        <span>{strat.cadenceLabel}</span>
                      </span>
                      <span className="text-[#3A3A3F]">·</span>
                      <span className="font-mono tabular-nums">
                        {(strat.driftBps / 100).toFixed(1)}% drift
                      </span>
                      <span className="text-[#3A3A3F]">·</span>
                      <span>
                        Keeper:{" "}
                        <strong className="font-medium text-[#F5F5F7]">
                          {strat.autoRebalance
                            ? permissionlessAutomation
                              ? "Auto"
                              : "Auto (Designated)"
                            : "Manual"}
                        </strong>
                      </span>
                      <span className="text-[#3A3A3F]">·</span>
                      <span>
                        Last rebalance:{" "}
                        <strong className="font-mono font-medium text-[#F5F5F7]">
                          {formatRelativeTime(strat.lastRebalanceAt)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Direct Action Buttons Right on Every Card */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#232326] pt-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {slotId !== null ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenAllocate(slotId)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-3.5 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                          >
                            <ArrowRight className="h-3 w-3" />
                            <span>Fund from Vault</span>
                          </button>

                          <button
                            type="button"
                            disabled={!strat.isFunded}
                            onClick={() => onOpenDeallocate(slotId)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3 text-[#8E8E93]" />
                            <span>Pull to Vault</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onRebalanceStrategy(slotId)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3 text-[#8E8E93]" />
                            <span>Rebalance</span>
                          </button>
                        </>
                      ) : (
                        strat.savedRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onActivateStrategy(strat.savedRecord!)
                            }
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-3.5 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                          >
                            <span>Deploy to Slot</span>
                          </button>
                        )
                      )}

                      {strat.savedRecord && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditStrategy(strat.savedRecord!)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
                          >
                            <SlidersHorizontal className="h-3 w-3 text-[#8E8E93]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onInspectStrategy(strat.savedRecord!)
                            }
                            className="rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3 py-1.5 text-xs font-medium text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
                          >
                            View
                          </button>
                        </>
                      )}
                    </div>

                    {strat.allocatedUsd <= 0 && (
                      <button
                        type="button"
                        onClick={() => handleHideOrDelete(strat)}
                        title="Remove empty strategy"
                        aria-label={`Remove ${strat.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#232326] hover:text-[#E5484D] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
