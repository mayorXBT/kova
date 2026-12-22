"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, X } from "lucide-react";
import { BNB_TESTNET_FAUCET_URL, bscScanTxUrl } from "@/lib/bscTestnetAssets";
import { GasFaucetBanner } from "@/components/dashboard/GasFaucetBanner";
import {
  VaultHeader,
  type WorkspaceSection,
} from "@/components/dashboard/VaultHeader";
import { HomeDashboardView } from "@/components/dashboard/HomeDashboardView";
import { StrategiesWorkspace } from "@/components/dashboard/StrategiesWorkspace";
import {
  BuildWorkspace,
  type BuildStrategyDraft,
} from "@/components/dashboard/BuildWorkspace";
import { TemplatesView } from "@/components/dashboard/TemplatesView";
import { StrategyDetailView } from "@/components/dashboard/StrategyDetailView";
import { AutoPayWorkspace } from "@/components/dashboard/AutoPayWorkspace";
import { AlertsWorkspace } from "@/components/dashboard/AlertsWorkspace";
import {
  ExecutionPreviewModal,
  type ExecutionFlowKind,
  type SaveStrategyOptions,
  type SaveStrategyResult,
} from "@/components/dashboard/ExecutionPreviewModal";
import {
  INDEX_PRESETS,
  PUBLISHED_STRATEGIES,
  computeWeightsForMode,
  mapAssetsToBucketBps,
  type PublishedStrategy,
  type SectorPreset,
} from "@/components/dashboard/kovaCatalog";
import {
  CADENCE_LABELS,
  bpsToPercentSplit,
} from "@/components/dashboard/strategyTemplates";
import { useKovaVault } from "@/hooks/useKovaVault";
import { useMarketData } from "@/hooks/useMarketData";
import {
  clearBuildDraft,
  loadActiveStrategyId,
  loadBuildDraft,
  loadSavedStrategies,
  recordStrategyEntrySnapshot,
  removeSavedStrategy,
  saveActiveStrategyId,
  saveBuildDraft,
  upsertSavedStrategy,
  type SavedUserStrategy,
  type StrategyBuildDraft,
} from "@/lib/vaultStorage";

const DEFAULT_INDEX = INDEX_PRESETS[0];

const INITIAL_DRAFT: BuildStrategyDraft = {
  strategyName: DEFAULT_INDEX.name,
  assets: DEFAULT_INDEX.assets.map((a) => ({ ...a })),
  weightingMode: "market_cap",
  cadence: "daily",
  driftBps: 500,
  spendOnlyProfits: true,
  principalFloorUsd: 10000,
};

function storedDraftToBuildDraft(
  stored: StrategyBuildDraft
): BuildStrategyDraft {
  return {
    strategyName: stored.name || DEFAULT_INDEX.name,
    assets:
      stored.assets && stored.assets.length > 0
        ? stored.assets.map((a) => ({ ...a }))
        : DEFAULT_INDEX.assets.map((a) => ({ ...a })),
    weightingMode: stored.weightingMode,
    cadence: stored.cadence,
    driftBps: stored.driftBps,
    spendOnlyProfits: stored.spendOnlyProfits,
    principalFloorUsd: stored.principalFloorUsd,
  };
}

function savedStrategyToPublished(saved: SavedUserStrategy): PublishedStrategy {
  return {
    id: saved.id,
    name: saved.name,
    creator: "Your Vault",
    category: "Saved Strategy",
    tagline: `${CADENCE_LABELS[saved.cadence]} blind rebalance · ${(
      saved.driftBps / 100
    ).toFixed(1)}% drift threshold.`,
    about: `Your custom encrypted vault blueprint saved on BNB Smart Chain Testnet with ${saved.assets.length} assets.`,
    vaultsCount: 1,
    encryptedTvlUsd: 0,
    cadence: saved.cadence,
    driftBps: saved.driftBps,
    weighting: saved.weightingMode,
    spendOnlyProfits: saved.spendOnlyProfits,
    principalFloorUsd: saved.principalFloorUsd,
    holdings: saved.assets.map((a) => ({ ...a })),
    return1Y: 0,
    sparkline: [100, 100],
  };
}

function slugifyStrategyId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `user-${base || "strategy"}-${Date.now().toString(36)}`;
}

export default function VaultDashboardPage() {
  const vault = useKovaVault();
  const { assets: liveMarketAssets } = useMarketData();

  // Active section & optional Strategy Detail drill-down
  const [activeSection, setActiveSection] = useState<WorkspaceSection>("home");
  const [selectedStrategy, setSelectedStrategy] =
    useState<PublishedStrategy | null>(null);
  const [returnSection, setReturnSection] = useState<WorkspaceSection>("home");

  // Wallet-scoped saved user strategies & active strategy ID
  const [savedStrategies, setSavedStrategies] = useState<SavedUserStrategy[]>(
    []
  );
  const [activeStrategyId, setActiveStrategyId] = useState<string | null>(null);
  const [editingStrategyId, setEditingStrategyId] = useState<string | null>(
    null
  );

  // Build workspace stage ("starter" | "canvas") + persisted draft undo/redo history
  const [buildStage, setBuildStage] = useState<"starter" | "canvas">("starter");
  const [hasDraft, setHasDraft] = useState<boolean>(false);
  const [history, setHistory] = useState<BuildStrategyDraft[]>([INITIAL_DRAFT]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const hydratedAddressRef = useRef<string | null>(null);
  const appliedQueryStrategyRef = useRef<boolean>(false);

  const currentDraft = history[historyIdx] ?? INITIAL_DRAFT;

  // Hydrate wallet-scoped saved strategies & in-progress build draft on address change
  useEffect(() => {
    const addr = vault.activeAddress;
    if (!addr) {
      hydratedAddressRef.current = null;
      setSavedStrategies([]);
      setActiveStrategyId(null);
      setEditingStrategyId(null);
      setHasDraft(false);
      setHistory([INITIAL_DRAFT]);
      setHistoryIdx(0);
      return;
    }

    const storedStrategies = loadSavedStrategies(addr);
    const storedActiveId = loadActiveStrategyId(addr);
    const storedDraft = loadBuildDraft(addr);

    setSavedStrategies(storedStrategies);
    setActiveStrategyId(storedActiveId ?? storedStrategies[0]?.id ?? null);
    if (storedDraft) {
      setHistory([storedDraftToBuildDraft(storedDraft)]);
      setHistoryIdx(0);
      setHasDraft(true);
    } else {
      setHistory([INITIAL_DRAFT]);
      setHistoryIdx(0);
      setHasDraft(false);
    }
    hydratedAddressRef.current = addr.toLowerCase();
  }, [vault.activeAddress]);

  // Persist active build draft per connected wallet
  useEffect(() => {
    const addr = vault.activeAddress;
    if (!addr || !hasDraft) return;
    if (hydratedAddressRef.current !== addr.toLowerCase()) return;

    saveBuildDraft(addr, {
      name: currentDraft.strategyName,
      assets: currentDraft.assets,
      weightingMode: currentDraft.weightingMode,
      cadence: currentDraft.cadence,
      driftBps: currentDraft.driftBps,
      spendOnlyProfits: currentDraft.spendOnlyProfits,
      principalFloorUsd: currentDraft.principalFloorUsd,
    });
  }, [currentDraft, hasDraft, vault.activeAddress]);

  // Parse ?strategy=<id> query parameter on mount so shared links open directly
  useEffect(() => {
    if (appliedQueryStrategyRef.current || typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const strategyId = params.get("strategy");
    if (!strategyId) {
      appliedQueryStrategyRef.current = true;
      return;
    }

    const catalogMatch = PUBLISHED_STRATEGIES.find((s) => s.id === strategyId);
    if (catalogMatch) {
      setSelectedStrategy(catalogMatch);
      setReturnSection("build");
      appliedQueryStrategyRef.current = true;
      return;
    }

    const savedMatch = savedStrategies.find((s) => s.id === strategyId);
    if (savedMatch) {
      setSelectedStrategy(savedStrategyToPublished(savedMatch));
      setReturnSection("home");
      appliedQueryStrategyRef.current = true;
    }
  }, [savedStrategies]);

  const pushDraft = useCallback(
    (updater: (prev: BuildStrategyDraft) => BuildStrategyDraft) => {
      setHasDraft(true);
      setHistory((prevHistory) => {
        const safeIdx = Math.min(historyIdx, prevHistory.length - 1);
        const base = prevHistory[safeIdx] ?? INITIAL_DRAFT;
        const next = updater(base);
        const sliced = prevHistory.slice(0, safeIdx + 1);
        return [...sliced, next].slice(-30);
      });
      setHistoryIdx((idx) => Math.min(idx + 1, 29));
    },
    [historyIdx]
  );

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < history.length - 1;

  const handleUndo = () => {
    if (canUndo) setHistoryIdx((i) => i - 1);
  };

  const handleRedo = () => {
    if (canRedo) setHistoryIdx((i) => i + 1);
  };

  const handleDiscardDraft = () => {
    clearBuildDraft(vault.activeAddress);
    setEditingStrategyId(null);
    setHasDraft(false);
    setHistory([INITIAL_DRAFT]);
    setHistoryIdx(0);
  };

  // Execution Preview -> Confirm Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalFlow, setModalFlow] =
    useState<ExecutionFlowKind>("save-strategy");
  const [modalInitialAmount, setModalInitialAmount] = useState<
    number | undefined
  >(undefined);
  const [modalStrategySlot, setModalStrategySlot] = useState<
    number | undefined
  >(undefined);

  const openExecution = (
    flow: ExecutionFlowKind,
    initialAmount?: number,
    strategySlot?: number
  ) => {
    setModalFlow(flow);
    setModalInitialAmount(initialAmount);
    setModalStrategySlot(strategySlot);
    setModalOpen(true);
  };

  const handleSelectSection = (section: WorkspaceSection) => {
    setSelectedStrategy(null);
    setActiveSection(section);
  };

  const handleOpenStrategy = (strategy: PublishedStrategy) => {
    setReturnSection(activeSection);
    setSelectedStrategy(strategy);
  };

  const handleCustomizeStrategy = (strategy: PublishedStrategy) => {
    setEditingStrategyId(null);
    pushDraft(() => ({
      strategyName: strategy.name,
      assets: strategy.holdings.map((h) => ({ ...h })),
      weightingMode: strategy.weighting,
      cadence: strategy.cadence,
      driftBps: strategy.driftBps,
      spendOnlyProfits: strategy.spendOnlyProfits,
      principalFloorUsd: strategy.principalFloorUsd,
    }));
    setSelectedStrategy(null);
    setActiveSection("build");
    setBuildStage("canvas");
  };

  const handleDeployAndFundStrategy = (
    strategy: PublishedStrategy,
    amountUsd?: number
  ) => {
    setEditingStrategyId(null);
    pushDraft(() => ({
      strategyName: strategy.name,
      assets: strategy.holdings.map((h) => ({ ...h })),
      weightingMode: strategy.weighting,
      cadence: strategy.cadence,
      driftBps: strategy.driftBps,
      spendOnlyProfits: strategy.spendOnlyProfits,
      principalFloorUsd: strategy.principalFloorUsd,
    }));
    openExecution("save-strategy", amountUsd);
  };

  const handleSelectSectorFromHome = (sector: SectorPreset) => {
    setEditingStrategyId(null);
    const computed = computeWeightsForMode(
      sector.symbols,
      sector.defaultWeighting
    );
    pushDraft((prev) => ({
      ...prev,
      strategyName: sector.name,
      assets: computed,
      weightingMode: sector.defaultWeighting,
      cadence: sector.defaultCadence,
    }));
    setSelectedStrategy(null);
    setActiveSection("build");
    setBuildStage("canvas");
  };

  // Map current Build strategy assets to KovaVault's 3 on-chain encrypted buckets
  const draftBucketBps = useMemo(
    () => mapAssetsToBucketBps(currentDraft.assets),
    [currentDraft.assets]
  );

  // Resolve currently active saved strategy
  const activeStrategy = useMemo(() => {
    if (savedStrategies.length === 0) return null;
    if (activeStrategyId) {
      const match = savedStrategies.find((s) => s.id === activeStrategyId);
      if (match) return match;
    }
    return savedStrategies[0];
  }, [activeStrategyId, savedStrategies]);

  // Active strategy holdings for real historical chart computation on Home
  const activeStrategyAssets = useMemo(() => {
    if (activeStrategy && activeStrategy.assets.length > 0) {
      return activeStrategy.assets;
    }
    if (hasDraft && currentDraft.assets.length > 0) {
      return currentDraft.assets;
    }
    return undefined;
  }, [activeStrategy, currentDraft.assets, hasDraft]);

  const handleEditSavedStrategy = (saved: SavedUserStrategy) => {
    setEditingStrategyId(saved.id);
    let resolvedAssets = saved.assets.map((a) => ({ ...a }));
    if (resolvedAssets.length === 0 && typeof saved.slotId === "number") {
      const pos = vault.strategyPositions.find(
        (p) => p.strategyId === saved.slotId
      );
      const source = pos?.targetWeightsBps ?? pos?.buckets;
      if (source) {
        const sum = source[0] + source[1] + source[2];
        const syms: Array<"cUSDC" | "BNB" | "USDC"> = ["cUSDC", "BNB", "USDC"];
        if (sum > 0) {
          resolvedAssets = source
            .map((v, idx) => ({
              symbol: syms[idx],
              weightBps: Math.round((v / sum) * 10_000),
            }))
            .filter((item) => item.weightBps > 0);
        }
      }
    }
    if (resolvedAssets.length === 0) {
      resolvedAssets = [
        { symbol: "cUSDC", weightBps: 5000 },
        { symbol: "BNB", weightBps: 5000 },
      ];
    }
    pushDraft(() => ({
      strategyName: saved.name,
      assets: resolvedAssets,
      weightingMode: saved.weightingMode,
      cadence: saved.cadence,
      driftBps: saved.driftBps,
      spendOnlyProfits: saved.spendOnlyProfits,
      principalFloorUsd: saved.principalFloorUsd,
    }));
    setSelectedStrategy(null);
    setActiveSection("build");
    setBuildStage("canvas");
  };

  const handleActivateSavedStrategy = (saved: SavedUserStrategy) => {
    setEditingStrategyId(saved.id);
    pushDraft(() => ({
      strategyName: saved.name,
      assets: saved.assets.map((a) => ({ ...a })),
      weightingMode: saved.weightingMode,
      cadence: saved.cadence,
      driftBps: saved.driftBps,
      spendOnlyProfits: saved.spendOnlyProfits,
      principalFloorUsd: saved.principalFloorUsd,
    }));
    openExecution("save-strategy", undefined, saved.slotId);
  };

  const handleDeleteSavedStrategy = (strategyId: string) => {
    const next = removeSavedStrategy(vault.activeAddress, strategyId);
    setSavedStrategies(next);
    if (editingStrategyId === strategyId) {
      setEditingStrategyId(null);
    }
    if (activeStrategyId === strategyId) {
      const fallbackId = next[0]?.id ?? null;
      setActiveStrategyId(fallbackId);
      saveActiveStrategyId(vault.activeAddress, fallbackId);
    }
  };

  const handleSaveStrategyOnChain = async (
    options: SaveStrategyOptions
  ): Promise<SaveStrategyResult> => {
    const overrideMatch =
      typeof options.targetSlotOverride === "number"
        ? savedStrategies.find(
            (item) => item.slotId === options.targetSlotOverride
          )
        : undefined;

    const sourceAssets = overrideMatch
      ? overrideMatch.assets
      : currentDraft.assets;
    const sourceBucketBps = overrideMatch
      ? mapAssetsToBucketBps(overrideMatch.assets)
      : draftBucketBps;
    const nextSplit = bpsToPercentSplit(sourceBucketBps);
    const trimmedName = overrideMatch
      ? overrideMatch.name
      : currentDraft.strategyName.trim() || "My Confidential Strategy";
    const sourceDriftBps = overrideMatch
      ? overrideMatch.driftBps
      : currentDraft.driftBps;
    const sourceWeightingMode = overrideMatch
      ? overrideMatch.weightingMode
      : currentDraft.weightingMode;
    const sourceCadence = overrideMatch
      ? overrideMatch.cadence
      : currentDraft.cadence;
    const sourceSpendOnlyProfits = overrideMatch
      ? overrideMatch.spendOnlyProfits
      : currentDraft.spendOnlyProfits;
    const sourcePrincipalFloorUsd = overrideMatch
      ? overrideMatch.principalFloorUsd
      : currentDraft.principalFloorUsd;

    const editingMatch = editingStrategyId
      ? savedStrategies.find((item) => item.id === editingStrategyId)
      : undefined;
    const existingByName =
      overrideMatch ??
      editingMatch ??
      savedStrategies.find(
        (item) => item.name.toLowerCase() === trimmedName.toLowerCase()
      );

    // Honor explicit targetSlotOverride (e.g. Deploy & Fund on Slot #1 or #2),
    // otherwise reuse existing slotId when editing or allocate the next free slot (0..7).
    let targetSlotId: number | null =
      typeof options.targetSlotOverride === "number" &&
      options.targetSlotOverride >= 0 &&
      options.targetSlotOverride < 8
        ? options.targetSlotOverride
        : typeof existingByName?.slotId === "number" &&
            existingByName.slotId >= 0 &&
            existingByName.slotId < 8
          ? existingByName.slotId
          : null;

    if (targetSlotId === null) {
      const occupied = new Set<number>();
      for (const pos of vault.strategyPositions) {
        if (pos.active) occupied.add(pos.strategyId);
      }
      for (const s of savedStrategies) {
        if (typeof s.slotId === "number") occupied.add(s.slotId);
      }
      for (let slot = 0; slot < 8; slot++) {
        if (!occupied.has(slot)) {
          targetSlotId = slot;
          break;
        }
      }
    }

    if (targetSlotId === null) {
      return {
        ok: false,
        error:
          "All 8 on-chain strategy slots are occupied. Edit an existing strategy to update it.",
      };
    }

    const res = await vault.createOrUpdateStrategyOnChain(
      targetSlotId,
      nextSplit,
      sourceDriftBps,
      options.cadenceSeconds,
      options.autoRebalanceEnabled,
      options.permissionlessAutomation
    );
    if (!res.ok) {
      return res;
    }

    // If the user enabled a Conditional IF / ELSE Chainlink rule in Build (not an override deploy),
    // encrypt the trigger price + ELSE branch weights on KovaVault v4 right now.
    if (
      !overrideMatch &&
      currentDraft.condition?.enabled &&
      currentDraft.condition.thresholdUsd > 0
    ) {
      const elseSplit =
        currentDraft.condition.elsePreset === "stable"
          ? { savings: 90, investments: 5, spending: 5 }
          : currentDraft.condition.elsePreset === "balanced"
            ? { savings: 50, investments: 30, spending: 20 }
            : { savings: 80, investments: 10, spending: 10 };

      const condRes = await vault.setStrategyConditionOnChain(
        targetSlotId,
        currentDraft.condition.asset,
        currentDraft.condition.op,
        currentDraft.condition.thresholdUsd,
        elseSplit
      );
      if (!condRes.ok) {
        return {
          ok: false,
          error: `Strategy saved to Slot #${targetSlotId + 1}, but attaching IF / ELSE rule failed: ${condRes.error ?? "rejected"}`,
        };
      }
    }

    // Persist strategy with its on-chain slotId into wallet-scoped vaultStorage
    const savedRecord: SavedUserStrategy = {
      id: existingByName?.id ?? slugifyStrategyId(trimmedName),
      slotId: targetSlotId,
      name: trimmedName,
      assets: sourceAssets.map((a) => ({ ...a })),
      weightingMode: sourceWeightingMode,
      cadence: sourceCadence,
      driftBps: sourceDriftBps,
      spendOnlyProfits: sourceSpendOnlyProfits,
      principalFloorUsd: sourcePrincipalFloorUsd,
      savedAt: Date.now(),
      txHash: res.hash,
    };

    const nextSaved = upsertSavedStrategy(vault.activeAddress, savedRecord);
    setSavedStrategies(nextSaved);
    setActiveStrategyId(savedRecord.id);
    setEditingStrategyId(savedRecord.id);
    saveActiveStrategyId(vault.activeAddress, savedRecord.id);

    return { ok: true, hash: res.hash, slotId: targetSlotId };
  };

  return (
    <div className="min-h-screen bg-[#0F0F10] text-[#F5F5F7]">
      <VaultHeader
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onOpenStrategy={handleOpenStrategy}
        totalVaultUsd={vault.totalVaultUsd}
        cUsdcBalance={vault.cUsdcBalance}
        testUsdcBalance={vault.testUsdcBalance}
        bscTestnetBalances={vault.bscTestnetBalances}
      />

      <main className="mx-auto max-w-[1380px] space-y-5 px-4 py-6 sm:px-6">
        {/* Built-in BSC Testnet Gas Faucet Banner (shown when connected wallet < 0.001 tBNB) */}
        <GasFaucetBanner
          address={vault.activeAddress}
          isConnected={vault.isConnected}
          tbnbBalance={vault.bscTestnetBalances.tbnb}
          isBalanceLoading={vault.bscTestnetBalances.isLoading}
          onBalanceRefresh={vault.refreshOnchainState}
        />

        {/* Error Banner (Dismissible Coral) */}
        {vault.errorMessage && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#E5484D]/35 bg-[#E5484D]/10 px-4 py-3 text-xs text-[#FCA5A5]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5484D]" />
                <span>{vault.errorMessage}</span>
              </div>
              {(vault.errorMessage.toLowerCase().includes("tbnb") ||
                vault.errorMessage.toLowerCase().includes("gas")) && (
                <a
                  href={BNB_TESTNET_FAUCET_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5484D]/45 bg-[#E5484D]/15 px-2.5 py-0.5 font-medium text-[#FEE2E2] transition-colors hover:bg-[#E5484D]/25"
                >
                  <span>Get free tBNB (BSC Testnet Faucet)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={vault.clearFeedback}
              aria-label="Dismiss error banner"
              className="shrink-0 rounded-md p-0.5 text-[#FCA5A5]/80 transition-colors hover:bg-[#E5484D]/20 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Action Status Toast */}
        {vault.statusMessage && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#262629] bg-[#171718] px-4 py-3 text-xs text-[#F5F5F7]">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
              <span>{vault.statusMessage}</span>
            </div>
            <div className="flex items-center gap-3">
              {vault.lastTxHash && (
                <a
                  href={bscScanTxUrl(vault.lastTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
                >
                  <span>BscScan</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <button
                type="button"
                onClick={vault.clearFeedback}
                aria-label="Dismiss status message"
                className="rounded-md p-0.5 text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Strategy Detail View (opened from Home, Strategies, or Build) */}
        {selectedStrategy ? (
          (() => {
            const slotMatch = /^onchain-slot-(\d+)$/.exec(selectedStrategy.id);
            const parsedSlotId = slotMatch ? Number(slotMatch[1]) : undefined;
            const matchedSaved = savedStrategies.find(
              (s) =>
                s.id === selectedStrategy.id ||
                (parsedSlotId !== undefined && s.slotId === parsedSlotId) ||
                s.name.toLowerCase() === selectedStrategy.name.toLowerCase()
            );
            const deployedSlotId =
              typeof matchedSaved?.slotId === "number"
                ? matchedSaved.slotId
                : parsedSlotId !== undefined &&
                    vault.strategyPositions.some(
                      (p) => p.active && p.strategyId === parsedSlotId
                    )
                  ? parsedSlotId
                  : undefined;
            const matchedPos =
              deployedSlotId !== undefined
                ? vault.strategyPositions.find(
                    (p) => p.strategyId === deployedSlotId
                  )
                : undefined;
            const allocatedInStrategyUsd = matchedPos?.allocatedUsd ?? 0;

            let hydratedStrategy = selectedStrategy;
            if (selectedStrategy.holdings.length === 0 && matchedPos) {
              const source = matchedPos.targetWeightsBps ?? matchedPos.buckets;
              if (source) {
                const sum = source[0] + source[1] + source[2];
                const syms: Array<"cUSDC" | "BNB" | "USDC"> = [
                  "cUSDC",
                  "BNB",
                  "USDC",
                ];
                if (sum > 0) {
                  const derived = source
                    .map((v, idx) => ({
                      symbol: syms[idx],
                      weightBps: Math.round((v / sum) * 10_000),
                    }))
                    .filter((item) => item.weightBps > 0);
                  if (derived.length > 0) {
                    hydratedStrategy = {
                      ...selectedStrategy,
                      holdings: derived,
                    };
                  }
                }
              }
            }
            return (
              <StrategyDetailView
                strategy={hydratedStrategy}
                cUsdcBalance={vault.cUsdcBalance}
                unallocatedCash={vault.unallocatedCash}
                totalVaultUsd={vault.totalVaultUsd}
                deployedSlotId={deployedSlotId}
                allocatedInStrategyUsd={allocatedInStrategyUsd}
                hasDecryptedSession={vault.hasDecryptedSession}
                onDecryptBalances={vault.decryptVaultBalances}
                onBack={() => {
                  setSelectedStrategy(null);
                  setActiveSection(returnSection);
                }}
                onCustomizeInBuild={handleCustomizeStrategy}
                onDeployAndFund={handleDeployAndFundStrategy}
                onOpenExecution={openExecution}
              />
            );
          })()
        ) : (
          <>
            {/* HOME */}
            {activeSection === "home" && (
              <HomeDashboardView
                totalVaultUsd={vault.totalVaultUsd}
                unallocatedCash={vault.unallocatedCash}
                totalStrategyAllocated={vault.totalStrategyAllocated}
                strategyPositions={vault.strategyPositions}
                buckets={vault.buckets}
                splitWeights={vault.splitWeights}
                testUsdcBalance={vault.testUsdcBalance}
                cUsdcBalance={vault.cUsdcBalance}
                isConnected={vault.isConnected}
                bscTestnetBalances={vault.bscTestnetBalances}
                onchainHandles={vault.onchainHandles}
                hasDecryptedSession={vault.hasDecryptedSession}
                hasMinted={vault.hasMinted}
                hasWrapped={vault.hasWrapped}
                hasSavedStrategy={vault.hasSavedStrategy}
                gettingStartedDismissed={
                  vault.milestones.gettingStartedDismissed
                }
                savedStrategies={savedStrategies}
                activeStrategy={activeStrategy}
                vaultConfiguredOnchain={Boolean(
                  vault.vaultSummary?.splitConfigured ||
                    vault.vaultSummary?.rebalanceConfigured ||
                    vault.vaultSummary?.vaultConfigured ||
                    (vault.vaultSummary?.activeStrategyCount ?? 0) > 0
                )}
                activeStrategyAssets={activeStrategyAssets}
                driftThresholdBps={vault.driftThresholdBps}
                spendOnlyProfits={vault.spendOnlyProfits}
                autoPayRules={vault.autoPayRules}
                lastRebalanceAt={vault.lastRebalanceAt}
                busyAction={vault.busyAction}
                onMintFaucet={vault.mintFaucet}
                onDecryptBalances={vault.decryptVaultBalances}
                onDismissGettingStarted={() =>
                  vault.updateMilestones({ gettingStartedDismissed: true })
                }
                onOpenExecution={openExecution}
                onOpenAllocate={(slotId) =>
                  openExecution("allocate", undefined, slotId)
                }
                onOpenStrategy={handleOpenStrategy}
                onSelectSector={handleSelectSectorFromHome}
                onGoToStrategies={() => setActiveSection("strategies")}
                onGoToBuild={() => {
                  setEditingStrategyId(null);
                  setActiveSection("build");
                  setBuildStage("starter");
                }}
                onGoToExplore={() => {
                  setActiveSection("build");
                  setBuildStage("starter");
                }}
                onGoToAutoPay={() => setActiveSection("autopay")}
                onGoToAlerts={() => setActiveSection("alerts")}
              />
            )}

            {/* STRATEGIES */}
            {activeSection === "strategies" && (
              <StrategiesWorkspace
                isConnected={vault.isConnected}
                totalVaultUsd={vault.totalVaultUsd}
                unallocatedCash={vault.unallocatedCash}
                totalStrategyAllocated={vault.totalStrategyAllocated}
                strategyPositions={vault.strategyPositions}
                buckets={vault.buckets}
                splitWeights={vault.splitWeights}
                driftThresholdBps={vault.driftThresholdBps}
                rebalanceCadenceSeconds={vault.rebalanceCadenceSeconds}
                autoRebalanceEnabled={vault.autoRebalanceEnabled}
                permissionlessAutomation={vault.permissionlessAutomation}
                spendOnlyProfits={vault.spendOnlyProfits}
                principalFloorUsd={vault.principalFloorUsd}
                lastRebalanceAt={vault.lastRebalanceAt}
                vaultSummary={vault.vaultSummary}
                onchainHandles={vault.onchainHandles}
                hasDecryptedSession={vault.hasDecryptedSession}
                savedStrategies={savedStrategies}
                activeStrategyId={activeStrategyId}
                busyAction={vault.busyAction}
                onDecryptBalances={vault.decryptVaultBalances}
                onOpenExecution={openExecution}
                onOpenAllocate={(slotId) =>
                  openExecution("allocate", undefined, slotId)
                }
                onOpenDeallocate={(slotId) =>
                  openExecution("deallocate", undefined, slotId)
                }
                onRebalanceStrategy={(slotId) =>
                  openExecution("rebalance", undefined, slotId)
                }
                onActivateStrategy={handleActivateSavedStrategy}
                onEditStrategy={handleEditSavedStrategy}
                onInspectStrategy={(saved) =>
                  handleOpenStrategy(savedStrategyToPublished(saved))
                }
                onDeleteStrategy={handleDeleteSavedStrategy}
                onGoToBuild={() => {
                  setEditingStrategyId(null);
                  setActiveSection("build");
                  setBuildStage("starter");
                }}
                onGoToExplore={() => {
                  setActiveSection("build");
                  setBuildStage("starter");
                }}
              />
            )}

            {/* BUILD (Unified Build + Explore Hub) */}
            {activeSection === "build" && (
              <div className="space-y-8">
                <BuildWorkspace
                  stage={buildStage}
                  onStageChange={setBuildStage}
                  hasDraft={hasDraft}
                  onDiscardDraft={handleDiscardDraft}
                  draft={currentDraft}
                  onUpdateDraft={pushDraft}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onCheckout={() => openExecution("save-strategy")}
                />

                {buildStage === "starter" && (
                  <TemplatesView
                    embedded
                    activeStrategyName={currentDraft.strategyName}
                    savedStrategies={savedStrategies}
                    onOpenStrategy={handleOpenStrategy}
                    onCustomizeStrategy={handleCustomizeStrategy}
                    events={vault.events}
                    isLiveOnchain={vault.isLiveOnchain}
                  />
                )}
              </div>
            )}

            {/* AUTO-PAY */}
            {activeSection === "autopay" && (
              <AutoPayWorkspace
                isConnected={vault.isConnected}
                totalVaultUsd={vault.totalVaultUsd}
                buckets={vault.buckets}
                splitWeights={vault.splitWeights}
                rules={vault.autoPayRules}
                spendOnlyProfits={vault.spendOnlyProfits}
                principalFloorUsd={vault.principalFloorUsd}
                busyAction={vault.busyAction}
                onSaveWeights={vault.saveSplitWeights}
                onRunSplit={vault.executePrivateSplit}
                onAddRule={vault.addAutoPayRule}
                onExecuteRule={vault.runAutoPayRule}
                onUpdateSpendOnlyProfits={vault.updateSpendOnlyProfits}
              />
            )}

            {/* ALERTS */}
            {activeSection === "alerts" && (
              <AlertsWorkspace
                vaultHash={vault.vaultHash}
                walletAddress={vault.activeAddress}
                events={vault.events}
                isLiveOnchain={vault.isLiveOnchain}
                onRefreshEvents={vault.refreshOnchainState}
              />
            )}
          </>
        )}
      </main>

      {/* Two-Phase Preview -> Confirm Execution Modal */}
      <ExecutionPreviewModal
        open={modalOpen}
        flow={modalFlow}
        initialAmount={modalInitialAmount}
        onClose={() => setModalOpen(false)}
        strategyName={currentDraft.strategyName}
        onStrategyNameChange={(name) =>
          pushDraft((prev) => ({ ...prev, strategyName: name }))
        }
        draftWeightsBps={draftBucketBps}
        strategyAssets={currentDraft.assets}
        draftDriftBps={currentDraft.driftBps}
        draftCadence={currentDraft.cadence}
        draftSpendOnlyProfits={currentDraft.spendOnlyProfits}
        draftPrincipalFloorUsd={currentDraft.principalFloorUsd}
        keeperAddress={vault.keeperAddress}
        testUsdcBalance={vault.testUsdcBalance}
        cUsdcBalance={vault.cUsdcBalance}
        unallocatedCash={vault.unallocatedCash}
        strategyPositions={vault.strategyPositions}
        savedStrategies={savedStrategies}
        selectedStrategySlot={modalStrategySlot}
        isConnected={vault.isConnected}
        isVaultOperator={vault.isVaultOperator}
        onchainHandles={vault.onchainHandles}
        hasDecryptedSession={vault.hasDecryptedSession}
        onDecryptBalances={vault.decryptVaultBalances}
        bscTestnetBalances={vault.bscTestnetBalances}
        lastTxHash={vault.lastTxHash}
        buckets={vault.buckets}
        splitWeights={vault.splitWeights}
        autoRebalanceEnabled={
          vault.vaultSummary?.rebalanceConfigured
            ? vault.autoRebalanceEnabled
            : true
        }
        permissionlessAutomation={
          vault.vaultSummary?.rebalanceConfigured
            ? vault.permissionlessAutomation
            : true
        }
        spendOnlyProfitsOnchain={vault.spendOnlyProfits}
        totalVaultUsd={vault.totalVaultUsd}
        busyAction={vault.busyAction}
        statusMessage={vault.statusMessage}
        onPrewarmDeposit={vault.prewarmDepositProof}
        onMintFaucet={vault.mintFaucet}
        onWrap={vault.wrapToCUsdc}
        onWrapBnbToWbnb={vault.wrapBnbToWbnb}
        onDeposit={vault.depositToVault}
        onWithdraw={vault.withdrawFromVault}
        onAllocateToStrategy={async (slotId, amountUsd) => {
          const prevAlloc =
            vault.strategyPositions.find((p) => p.strategyId === slotId)
              ?.allocatedUsd ?? 0;
          const res = await vault.allocateToStrategy(slotId, amountUsd);
          if (res.ok && vault.activeAddress) {
            const matched = savedStrategies.find((s) => s.slotId === slotId);
            const assetsForSlot =
              matched?.assets && matched.assets.length > 0
                ? matched.assets
                : currentDraft.assets;
            recordStrategyEntrySnapshot(
              vault.activeAddress,
              slotId,
              assetsForSlot,
              liveMarketAssets,
              amountUsd,
              prevAlloc
            );
          }
          return res;
        }}
        onDeallocateFromStrategy={vault.deallocateFromStrategy}
        onRebalanceStrategy={vault.rebalanceStrategy}
        onFundAfterSave={(slotId) =>
          openExecution("allocate", undefined, slotId)
        }
        onQuoteSwap={vault.quotePancakeSwap}
        onSwap={vault.swapOnPancakeTestnet}
        onSaveStrategy={handleSaveStrategyOnChain}
        onTriggerRebalance={vault.triggerBlindRebalance}
        onExecuteSalarySplit={vault.executePrivateSplit}
      />
    </div>
  );
}
