"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Check,
  ChevronDown,
  Coins,
  Cpu,
  HelpCircle,
  Layers,
  Lock,
  Minus,
  Plus,
  Redo2,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import {
  AssetIcon,
  AssetIconStack,
  MiniSparkline,
  type CryptoAssetSymbol,
} from "@/components/dashboard/AssetIcons";
import {
  ASSET_LIST_BY_CAP,
  CRYPTO_ASSETS,
  INDEX_PRESETS,
  SECTOR_PRESETS,
  computeWeightsForMode,
  distributeRemainingBps,
  type AssetCategory,
  type BacktestTimeframe,
  type IndexPreset,
  type SectorPreset,
  type StrategyAssetItem,
} from "@/components/dashboard/kovaCatalog";
import {
  CADENCE_LABELS,
  WEIGHTING_LABELS,
  type RebalanceCadence,
  type WeightingMode,
} from "@/components/dashboard/strategyTemplates";
import { useMarketData } from "@/hooks/useMarketData";
import { deriveCipherHandle, shortenHandle } from "@/hooks/useZamaClient";

export interface StrategyConditionDraft {
  enabled: boolean;
  asset: 1 | 2 | 3; // 1 = BNB/USD, 2 = BTC/USD, 3 = ETH/USD
  op: 0 | 1; // 0 = GT (>), 1 = LT (<)
  thresholdUsd: number;
  elsePreset: "defensive" | "stable" | "balanced";
}

export interface BuildStrategyDraft {
  strategyName: string;
  assets: StrategyAssetItem[];
  weightingMode: WeightingMode;
  cadence: RebalanceCadence;
  driftBps: number;
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  condition?: StrategyConditionDraft;
}

interface BuildWorkspaceProps {
  stage: "starter" | "canvas";
  onStageChange: (stage: "starter" | "canvas") => void;
  hasDraft: boolean;
  onDiscardDraft: () => void;
  draft: BuildStrategyDraft;
  onUpdateDraft: (updater: (prev: BuildStrategyDraft) => BuildStrategyDraft) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCheckout: () => void;
}

type SortField = "asset" | "weight" | "mcap" | "price" | "change";
type PickerModal = null | "sector" | "index" | "assets";

const CADENCE_OPTIONS: RebalanceCadence[] = [
  "hourly",
  "4h",
  "12h",
  "daily",
  "3d",
  "weekly",
  "monthly",
];

const WEIGHTING_OPTIONS: WeightingMode[] = ["equal", "market_cap", "custom"];

const DRIFT_OPTIONS: { bps: number; label: string }[] = [
  { bps: 100, label: "1.0%" },
  { bps: 250, label: "2.5%" },
  { bps: 500, label: "5.0%" },
  { bps: 1000, label: "10.0%" },
];

const ASSET_CATEGORIES: ("All" | AssetCategory)[] = [
  "All",
  "Confidential",
  "Layer 1",
  "DeFi",
  "Stablecoins",
];

export function BuildWorkspace({
  stage,
  onStageChange,
  hasDraft,
  onDiscardDraft,
  draft,
  onUpdateDraft,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onCheckout,
}: BuildWorkspaceProps) {
  const { mode } = usePrivacyView();
  const isPublic = mode === "public";
  const {
    assets: liveAssets,
    isLive: isMarketLive,
    computeRealBacktest,
  } = useMarketData();

  const [pickerModal, setPickerModal] = useState<PickerModal>(null);
  const [timeframe, setTimeframe] = useState<BacktestTimeframe>("1Y");
  const [sortField, setSortField] = useState<SortField>("weight");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [helpOpen, setHelpOpen] = useState(false);

  // Mad-Libs dropdown state
  const [openMenu, setOpenMenu] = useState<
    null | "weighting" | "cadence" | "drift"
  >(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Asset picker search/category state
  const [assetSearch, setAssetSearch] = useState("");
  const [assetCategory, setAssetCategory] = useState<"All" | AssetCategory>("All");

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Live backtest computation from Binance daily closes
  const backtest = useMemo(
    () => computeRealBacktest(draft.assets, timeframe),
    [computeRealBacktest, draft.assets, timeframe]
  );

  // Live sector & index preset returns computed from real Binance market data
  const liveSectorCards = useMemo(
    () =>
      SECTOR_PRESETS.map((sector) => {
        const weighted = computeWeightsForMode(
          sector.symbols,
          sector.defaultWeighting
        );
        const bt1M = computeRealBacktest(weighted, "1M");
        return {
          sector,
          return1M: bt1M.cumulativeReturnPct,
          sparkline1M: bt1M.series,
        };
      }),
    [computeRealBacktest]
  );

  const liveIndexCards = useMemo(
    () =>
      INDEX_PRESETS.map((idx) => {
        const bt1Y = computeRealBacktest(idx.assets, "1Y");
        return {
          idx,
          return1Y: bt1Y.cumulativeReturnPct,
        };
      }),
    [computeRealBacktest]
  );

  // Total bps check
  const totalBps = useMemo(
    () => draft.assets.reduce((acc, a) => acc + a.weightBps, 0),
    [draft.assets]
  );
  const totalPct = totalBps / 100;
  const isTotalValid = Math.abs(totalBps - 10000) <= 1;

  // Sorted rows for the table (preserve row order while editing custom weights)
  const sortedAssets = useMemo(() => {
    const list = [...draft.assets];
    if (draft.weightingMode === "custom" && sortField === "weight") {
      return list;
    }
    list.sort((a, b) => {
      const infoA = CRYPTO_ASSETS[a.symbol];
      const infoB = CRYPTO_ASSETS[b.symbol];
      const liveA = liveAssets[a.symbol];
      const liveB = liveAssets[b.symbol];
      let cmp = 0;
      switch (sortField) {
        case "asset":
          cmp = infoA.symbol.localeCompare(infoB.symbol);
          break;
        case "weight":
          cmp = a.weightBps - b.weightBps;
          break;
        case "mcap":
          cmp = infoA.marketCapB - infoB.marketCapB;
          break;
        case "price":
          cmp = (liveA?.price ?? infoA.price) - (liveB?.price ?? infoB.price);
          break;
        case "change":
          cmp =
            (liveA?.change24h ?? infoA.change24h) -
            (liveB?.change24h ?? infoB.change24h);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [draft.assets, draft.weightingMode, liveAssets, sortField, sortDir]);

  // Suggested unadded assets (up to 4)
  const suggestedAssets = useMemo(() => {
    const present = new Set(draft.assets.map((a) => a.symbol));
    return ASSET_LIST_BY_CAP.filter((a) => !present.has(a.symbol)).slice(0, 4);
  }, [draft.assets]);

  // Filtered assets for Asset Picker Modal
  const pickerAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return ASSET_LIST_BY_CAP.filter((a) => {
      const catOk = assetCategory === "All" || a.category === assetCategory;
      const qOk =
        !q ||
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [assetSearch, assetCategory]);

  // Chart SVG path calculation
  const chartSvg = useMemo(() => {
    const pts = backtest.series;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(0.01, max - min);
    const w = 680;
    const h = 196;
    const padTop = 14;
    const padBottom = 14;

    const coords = pts.map((v, i) => {
      const x = (i / Math.max(1, pts.length - 1)) * w;
      const y = h - padBottom - ((v - min) / span) * (h - padTop - padBottom);
      return { x, y };
    });

    const linePath = coords
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
    const last = coords[coords.length - 1] ?? { x: w, y: h / 2 };

    return { linePath, areaPath, last };
  }, [backtest.series]);

  // Starter actions
  const handlePickSector = (sector: SectorPreset) => {
    const computed = computeWeightsForMode(
      sector.symbols,
      sector.defaultWeighting
    );
    onUpdateDraft((prev) => ({
      ...prev,
      strategyName: sector.name,
      assets: computed,
      weightingMode: sector.defaultWeighting,
      cadence: sector.defaultCadence,
    }));
    setPickerModal(null);
    onStageChange("canvas");
  };

  const handlePickIndex = (index: IndexPreset) => {
    onUpdateDraft((prev) => ({
      ...prev,
      strategyName: index.name,
      assets: index.assets.map((a) => ({ ...a })),
      weightingMode: index.weighting,
      cadence: index.cadence,
      driftBps: index.driftBps,
    }));
    setPickerModal(null);
    onStageChange("canvas");
  };

  const handleStartBlank = () => {
    const computed = computeWeightsForMode(["cUSDC", "BNB"], "equal");
    onUpdateDraft((prev) => ({
      ...prev,
      strategyName: "Custom strategy",
      assets: computed,
      weightingMode: "equal",
      cadence: "daily",
      driftBps: 500,
    }));
    onStageChange("canvas");
  };

  // Strategy mutation helpers
  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const handleAddAsset = (symbol: CryptoAssetSymbol) => {
    if (draft.assets.some((a) => a.symbol === symbol)) return;
    onUpdateDraft((prev) => {
      const nextSymbols = [...prev.assets.map((a) => a.symbol), symbol];
      const nextAssets =
        prev.weightingMode === "custom"
          ? [...prev.assets, { symbol, weightBps: 0 }]
          : computeWeightsForMode(nextSymbols, prev.weightingMode, prev.assets);
      return { ...prev, assets: nextAssets };
    });
  };

  const handleRemoveAsset = (symbol: CryptoAssetSymbol) => {
    if (draft.assets.length <= 1) return;
    onUpdateDraft((prev) => {
      const remaining = prev.assets.filter((a) => a.symbol !== symbol);
      const nextAssets =
        prev.weightingMode === "custom"
          ? remaining
          : computeWeightsForMode(
              remaining.map((a) => a.symbol),
              prev.weightingMode,
              remaining
            );
      return { ...prev, assets: nextAssets };
    });
  };

  const handleAdjustAssetCount = (delta: 1 | -1) => {
    onUpdateDraft((prev) => {
      if (delta === -1) {
        if (prev.assets.length <= 1) return prev;
        // Trim lowest market-cap or last asset
        const sortedByCap = [...prev.assets].sort(
          (a, b) =>
            CRYPTO_ASSETS[b.symbol].marketCapB - CRYPTO_ASSETS[a.symbol].marketCapB
        );
        const trimmed = sortedByCap.slice(0, prev.assets.length - 1);
        const nextAssets =
          prev.weightingMode === "custom"
            ? distributeRemainingBps(trimmed)
            : computeWeightsForMode(
                trimmed.map((a) => a.symbol),
                prev.weightingMode,
                trimmed
              );
        return { ...prev, assets: nextAssets };
      } else {
        const present = new Set(prev.assets.map((a) => a.symbol));
        const nextTop = ASSET_LIST_BY_CAP.find((a) => !present.has(a.symbol));
        if (!nextTop) return prev;
        const nextSymbols = [...prev.assets.map((a) => a.symbol), nextTop.symbol];
        const nextAssets =
          prev.weightingMode === "custom"
            ? distributeRemainingBps([
                ...prev.assets,
                { symbol: nextTop.symbol, weightBps: 0 },
              ])
            : computeWeightsForMode(nextSymbols, prev.weightingMode, prev.assets);
        return { ...prev, assets: nextAssets };
      }
    });
  };

  const handleChangeWeightingMode = (nextMode: WeightingMode) => {
    setOpenMenu(null);
    onUpdateDraft((prev) => {
      const symbols = prev.assets.map((a) => a.symbol);
      const nextAssets =
        nextMode === "custom"
          ? prev.assets
          : computeWeightsForMode(symbols, nextMode, prev.assets);
      return { ...prev, weightingMode: nextMode, assets: nextAssets };
    });
  };

  const handleCustomWeightInput = (symbol: CryptoAssetSymbol, rawPctStr: string) => {
    if (rawPctStr.includes("-")) return;
    const trimmed = rawPctStr.trim();
    if (trimmed === "") {
      onUpdateDraft((prev) => ({
        ...prev,
        weightingMode: "custom",
        assets: prev.assets.map((a) =>
          a.symbol === symbol ? { ...a, weightBps: 0 } : a
        ),
      }));
      return;
    }
    const parsed = parseFloat(trimmed);
    if (Number.isNaN(parsed) || parsed < 0) return;
    const clampedPct = Math.max(0, Math.min(100, parsed));
    const bps = Math.round(clampedPct * 100);
    onUpdateDraft((prev) => ({
      ...prev,
      weightingMode: "custom",
      assets: prev.assets.map((a) =>
        a.symbol === symbol ? { ...a, weightBps: bps } : a
      ),
    }));
  };

  const handleDistributeRemaining = () => {
    onUpdateDraft((prev) => ({
      ...prev,
      assets: distributeRemainingBps(prev.assets),
    }));
  };

  const returnCipherHandle = shortenHandle(
    deriveCipherHandle(
      `kova-bt-${draft.strategyName}-${timeframe}-${backtest.cumulativeReturnPct}`
    )
  );

  // =========================================================================
  // STAGE 1: STARTER ENTRY SCREEN ("Create, Encrypt & Automate")
  // =========================================================================
  if (stage === "starter") {
    return (
      <div className="mx-auto max-w-[1160px] space-y-6 py-2">
        {/* Heading */}
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#F5F5F7]">
            Create, Encrypt &amp; Automate
          </h1>
          <p className="text-xs sm:text-sm text-[#8E8E93]">
            Build a confidential portfolio strategy on BNB Chain. Target weights
            stay encrypted via Zama FHE.
          </p>
        </div>

        {/* Continue Building Draft Banner */}
        {hasDraft && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#262629] bg-[#171718] px-5 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <AssetIconStack
                symbols={draft.assets.map((a) => a.symbol)}
                size={24}
                max={4}
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#8E8E93]">
                  Continue building
                </p>
                <p className="truncate text-sm font-semibold text-[#F5F5F7]">
                  {draft.strategyName}{" "}
                  <span className="font-normal text-[#8E8E93]">
                    · {draft.assets.length} assets ·{" "}
                    {CADENCE_LABELS[draft.cadence]}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onDiscardDraft}
                className="rounded-full border border-[#2E2E32] px-3.5 py-1.5 text-xs font-medium text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => onStageChange("canvas")}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 3 Equal-Width Starter Cards with Distinct Atmospheric Radial Glows */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Card 1: Start with a sector (Forest Emerald Glow) */}
          <button
            type="button"
            onClick={() => setPickerModal("sector")}
            className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] p-6 text-left transition-all duration-200 hover:border-[#34D399]/40 hover:bg-[#191A1B] cursor-pointer"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 85% 58% at 50% 0%, rgba(52, 211, 153, 0.22) 0%, rgba(52, 211, 153, 0.05) 45%, transparent 74%)",
            }}
          >
            {/* 5 Floating Minimal Icon Circles */}
            <div className="relative flex flex-1 items-center justify-center py-4">
              <div className="relative flex items-center justify-center gap-2.5">
                <span className="-translate-y-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2E3834] bg-[#141A17]/90 text-[#8E8E93] transition-transform duration-300 group-hover:-translate-y-5 group-hover:text-[#34D399]">
                  <Layers className="h-4 w-4" />
                </span>
                <span className="translate-y-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#2E3E37] bg-[#141E1A]/90 text-[#A7F3D0] transition-transform duration-300 group-hover:translate-y-2">
                  <Coins className="h-4 w-4" />
                </span>
                <span className="-translate-y-2 inline-flex h-13 w-13 items-center justify-center rounded-full border border-[#34D399]/35 bg-[#13261E] text-[#34D399] shadow-[0_0_24px_rgba(52,211,153,0.18)] transition-transform duration-300 group-hover:scale-105">
                  <Shield className="h-5 w-5" />
                </span>
                <span className="translate-y-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#2E3E37] bg-[#141E1A]/90 text-[#A7F3D0] transition-transform duration-300 group-hover:translate-y-2">
                  <Cpu className="h-4 w-4" />
                </span>
                <span className="-translate-y-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2E3834] bg-[#141A17]/90 text-[#8E8E93] transition-transform duration-300 group-hover:-translate-y-5 group-hover:text-[#34D399]">
                  <Lock className="h-4 w-4" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">
                Start with a sector
              </h2>
              <p className="text-xs leading-relaxed text-[#8E8E93]">
                Pick from 6 curated crypto sectors: BNB Ecosystem, Confidential
                Stablecoins, Layer 1s, or DeFi Yield.
              </p>
            </div>
          </button>

          {/* Card 2: Start with an index (Deep Indigo/Violet Glow) */}
          <button
            type="button"
            onClick={() => setPickerModal("index")}
            className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] p-6 text-left transition-all duration-200 hover:border-[#818CF8]/45 hover:bg-[#191A1B] cursor-pointer"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 85% 58% at 50% 0%, rgba(129, 140, 248, 0.24) 0%, rgba(99, 102, 241, 0.06) 45%, transparent 74%)",
            }}
          >
            {/* Floating Official Circular Crypto Logos */}
            <div className="relative flex flex-1 items-center justify-center py-4">
              <div className="relative flex items-center justify-center gap-2">
                <span className="-translate-y-4 rounded-full p-1 ring-1 ring-white/10 bg-[#181922] transition-transform duration-300 group-hover:-translate-y-5">
                  <AssetIcon symbol="SOL" size={32} />
                </span>
                <span className="translate-y-3 rounded-full p-1 ring-1 ring-white/10 bg-[#181922] transition-transform duration-300 group-hover:translate-y-2">
                  <AssetIcon symbol="ETH" size={34} />
                </span>
                <span className="-translate-y-2 rounded-full p-1.5 ring-1 ring-[#818CF8]/40 bg-[#1B1D2B] shadow-[0_0_24px_rgba(129,140,248,0.22)] transition-transform duration-300 group-hover:scale-105">
                  <AssetIcon symbol="BTC" size={38} />
                </span>
                <span className="translate-y-3 rounded-full p-1 ring-1 ring-white/10 bg-[#181922] transition-transform duration-300 group-hover:translate-y-2">
                  <AssetIcon symbol="BNB" size={34} />
                </span>
                <span className="-translate-y-4 rounded-full p-1 ring-1 ring-white/10 bg-[#181922] transition-transform duration-300 group-hover:-translate-y-5">
                  <AssetIcon symbol="USDC" size={32} />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">
                Start with an index
              </h2>
              <p className="text-xs leading-relaxed text-[#8E8E93]">
                Clone a proven encrypted index like Kova Core 50/30/20 or
                Confidential Top 5 and tune its cadence.
              </p>
            </div>
          </button>

          {/* Card 3: Start blank (Warm Bronze Glow) */}
          <button
            type="button"
            onClick={handleStartBlank}
            className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] p-6 text-left transition-all duration-200 hover:border-[#D97706]/45 hover:bg-[#191A1B] cursor-pointer"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 85% 58% at 50% 0%, rgba(217, 119, 6, 0.22) 0%, rgba(180, 83, 9, 0.06) 45%, transparent 74%)",
            }}
          >
            {/* Concentric Ring + Icon */}
            <div className="relative flex flex-1 items-center justify-center py-4">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-[#D97706]/15" />
                <span className="absolute inset-3.5 rounded-full border border-[#D97706]/25" />
                <span className="relative inline-flex h-13 w-13 items-center justify-center rounded-full border border-[#D97706]/40 bg-[#231B12] text-[#F5F5F7] shadow-[0_0_24px_rgba(217,119,6,0.18)] transition-transform duration-300 group-hover:scale-105">
                  <Plus className="h-5 w-5" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">
                Start blank
              </h2>
              <p className="text-xs leading-relaxed text-[#8E8E93]">
                Hand-pick your own confidential asset basket, weighting logic,
                and blind rebalance rules from scratch.
              </p>
            </div>
          </button>
        </div>

        {/* Ask Kova AI Bar */}
        <div className="flex items-center justify-between rounded-2xl border border-[#262629] bg-[#171718] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#2E2E32] bg-[#0F0F10] text-[#F5F5F7]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-[#F5F5F7]">Ask Kova AI</p>
              <p className="text-xs text-[#8E8E93]">
                Describe your risk profile and generate encrypted FHE portfolio
                weights in plain English.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-[#262629] bg-[#0F0F10] px-3 py-1 font-mono text-[11px] text-[#8E8E93]">
            Coming soon
          </span>
        </div>

        {/* Sector Picker Modal */}
        {pickerModal === "sector" && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose a crypto sector"
            onClick={() => setPickerModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#262629] px-6 py-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
                    Start with a sector
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Select a BNB &amp; multi-chain crypto sector to load into the
                    encrypted strategy builder.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerModal(null)}
                  className="rounded-lg p-1.5 text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid max-h-[70vh] gap-3 overflow-y-auto p-6 sm:grid-cols-2">
                {liveSectorCards.map(({ sector, return1M, sparkline1M }) => {
                  const isPos1M = return1M >= 0;
                  return (
                    <button
                      key={sector.id}
                      type="button"
                      onClick={() => handlePickSector(sector)}
                      className="flex flex-col justify-between rounded-2xl border border-[#262629] bg-[#0F0F10] p-4 text-left transition-colors hover:border-[#34D399]/45 hover:bg-[#141517] cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-semibold text-[#F5F5F7]">
                            {sector.name}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                            {sector.subtitle}
                          </p>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          <MiniSparkline
                            points={sparkline1M}
                            positive={isPos1M}
                            width={56}
                            height={20}
                          />
                          <span
                            className={`mt-1 font-mono text-[11px] tabular-nums ${
                              isPos1M ? "text-[#34D399]" : "text-[#E5484D]"
                            }`}
                          >
                            {isPos1M ? "+" : ""}
                            {return1M.toFixed(2)}% (1M)
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-[#8E8E93]">
                        {sector.description}
                      </p>

                      <div className="mt-4 flex items-center justify-between border-t border-[#262629]/80 pt-3">
                        <AssetIconStack
                          symbols={sector.symbols}
                          size={22}
                          max={5}
                        />
                        <span className="font-mono text-[11px] text-[#8E8E93]">
                          {sector.symbols.join(" · ")}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Index Picker Modal */}
        {pickerModal === "index" && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose a curated index"
            onClick={() => setPickerModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#262629] px-6 py-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
                    Start with an index
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Pre-weighted confidential indexes ready for Zama FHE
                    encryption.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerModal(null)}
                  className="rounded-lg p-1.5 text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-3 overflow-y-auto p-6">
                {liveIndexCards.map(({ idx, return1Y }) => {
                  const isPos1Y = return1Y >= 0;
                  return (
                    <button
                      key={idx.id}
                      type="button"
                      onClick={() => handlePickIndex(idx)}
                      className="flex w-full flex-col gap-3 rounded-2xl border border-[#262629] bg-[#0F0F10] p-4 text-left transition-colors hover:border-[#818CF8]/50 hover:bg-[#141517] cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-display text-sm font-semibold text-[#F5F5F7]">
                            {idx.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#8E8E93]">
                            {idx.description}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              isPos1Y ? "text-[#34D399]" : "text-[#E5484D]"
                            }`}
                          >
                            {isPos1Y ? "+" : ""}
                            {return1Y.toFixed(1)}%
                          </p>
                          <p className="text-[10px] text-[#8E8E93]">1Y return</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262629]/80 pt-3">
                        <div className="flex items-center gap-2.5">
                          <AssetIconStack
                            symbols={idx.assets.map((a) => a.symbol)}
                            size={22}
                          />
                          <span className="font-mono text-[11px] text-[#8E8E93]">
                            {idx.assets
                              .map(
                                (a) =>
                                  `${a.symbol} ${Math.round(a.weightBps / 100)}%`
                              )
                              .join(" · ")}
                          </span>
                        </div>
                        <span className="rounded-md bg-[#171718] px-2 py-0.5 font-mono text-[10px] text-[#8E8E93]">
                          {CADENCE_LABELS[idx.cadence]}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STAGE 2: INTERACTIVE DECLARATIVE MAD-LIBS BUILDER CANVAS
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Top Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onStageChange("starter")}
            title="Back to starting points"
            aria-label="Back to starting points"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#262629] bg-[#171718] text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#262629] bg-[#171718] text-[#8E8E93]">
            <Plus className="h-4 w-4" />
          </span>

          <input
            type="text"
            value={draft.strategyName}
            onChange={(e) =>
              onUpdateDraft((prev) => ({ ...prev, strategyName: e.target.value }))
            }
            aria-label="Strategy title"
            placeholder="Custom strategy"
            className="min-w-[180px] max-w-[340px] rounded-lg border border-transparent bg-transparent px-2 py-1 font-display text-lg sm:text-xl font-semibold tracking-tight text-[#F5F5F7] transition-colors hover:border-[#262629] focus:border-[#26543d] focus:bg-[#171718] focus:outline-none"
          />

          {/* Quick Help Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setHelpOpen((prev) => !prev)}
              aria-label="How Kova encrypted strategies work"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#262629] bg-[#171718] text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            {helpOpen && (
              <div className="absolute left-0 top-9 z-30 w-72 rounded-2xl border border-[#262629] bg-[#171718] p-4 text-xs shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F5F5F7]">
                    Confidential Strategy Engine
                  </span>
                  <button
                    type="button"
                    onClick={() => setHelpOpen(false)}
                    className="text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 leading-relaxed text-[#8E8E93]">
                  Weights sum to exactly{" "}
                  <span className="font-mono text-[#F5F5F7]">10,000 bps</span>{" "}
                  via Hamilton rounding and encrypt into{" "}
                  <span className="font-mono text-[#34D399]">euint64</span>{" "}
                  handles on BNB Chain. MEV bots never see your target weights
                  or drift triggers.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono text-[11px]">
          <span
            className={`rounded-full border px-2.5 py-1 tabular-nums ${
              isTotalValid
                ? "border-[#262629] bg-[#171718] text-[#8E8E93]"
                : "border-[#E5484D]/40 bg-[#E5484D]/10 text-[#E5484D]"
            }`}
          >
            {totalBps.toLocaleString()} / 10,000 bps
          </span>
        </div>
      </div>

      {/* Main 2-Column Builder Grid */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* LEFT MAIN COLUMN */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* Card 1: Your strategy with N assets */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                Your strategy with {draft.assets.length}{" "}
                {draft.assets.length === 1 ? "asset" : "assets"}
              </h2>

              <button
                type="button"
                onClick={() => setPickerModal("assets")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-[#3A3A3F] hover:bg-[#232326] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#8E8E93]" />
                <span>Add more assets</span>
              </button>
            </div>

            <div className="overflow-x-auto border-t border-[#262629]/80">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#262629]/70 text-[11px] font-medium text-[#8E8E93]">
                    <th className="px-5 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("asset")}
                        className="inline-flex items-center gap-1 hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <span>Asset</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("weight")}
                        className="inline-flex items-center gap-1 hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <span>Weight</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("mcap")}
                        className="inline-flex items-center gap-1 hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <span>Market cap</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("price")}
                        className="inline-flex items-center gap-1 hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <span>Price</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("change")}
                        className="inline-flex items-center gap-1 hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <span>24h</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    </th>
                    <th className="w-12 px-4 py-2.5 text-right" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262629]/60">
                  {sortedAssets.map((item) => {
                    const info = CRYPTO_ASSETS[item.symbol];
                    const live = liveAssets[item.symbol];
                    const priceLabel = live?.priceLabel ?? info.priceLabel;
                    const change24h = live?.change24h ?? info.change24h;
                    const isPos = change24h >= 0;
                    const pctValue = (item.weightBps / 100).toFixed(2);
                    return (
                      <tr
                        key={item.symbol}
                        className="transition-colors hover:bg-[#232326]/45"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <AssetIcon symbol={item.symbol} size={28} />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F5F5F7]">
                                {info.symbol}
                              </p>
                              <p className="truncate text-[11px] text-[#8E8E93]">
                                {info.name}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Weight Cell */}
                        <td className="px-3 py-3 text-right">
                          {draft.weightingMode === "custom" && !isPublic ? (
                            <div className="inline-flex items-center rounded-full border border-[#2E2E32] bg-[#0F0F10] px-2.5 py-1 focus-within:border-[#26543d]">
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                max="100"
                                value={Number(pctValue)}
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
                                onChange={(e) =>
                                  handleCustomWeightInput(
                                    item.symbol,
                                    e.target.value
                                  )
                                }
                                aria-label={`${info.symbol} custom weight percentage`}
                                className="w-14 bg-transparent text-right font-mono text-xs tabular-nums text-[#F5F5F7] focus:outline-none"
                              />
                              <span className="ml-1 font-mono text-[11px] text-[#8E8E93]">
                                %
                              </span>
                            </div>
                          ) : (
                            <CipherValue
                              value={`${pctValue}%`}
                              cipherSeed={`build-wt-${item.symbol}-${item.weightBps}`}
                              mode={mode}
                              size="sm"
                              showBadge={false}
                            />
                          )}
                        </td>

                        <td className="px-3 py-3 text-right font-mono tabular-nums text-[#8E8E93]">
                          {info.marketCapLabel}
                        </td>

                        <td className="px-3 py-3 text-right font-mono tabular-nums text-[#F5F5F7]">
                          {priceLabel}
                        </td>

                        <td
                          className={`px-3 py-3 text-right font-mono tabular-nums ${
                            change24h === 0
                              ? "text-[#8E8E93]"
                              : isPos
                                ? "text-[#34D399]"
                                : "text-[#E5484D]"
                          }`}
                        >
                          {change24h > 0 ? "+" : ""}
                          {change24h.toFixed(2)}%
                        </td>

                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveAsset(item.symbol)}
                            disabled={draft.assets.length <= 1}
                            title={`Remove ${info.symbol}`}
                            aria-label={`Remove ${info.symbol}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#E5484D] disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Custom Mode Footer Row: Distribute remaining + Total: 100% */}
            {draft.weightingMode === "custom" && (
              <div className="grid grid-cols-3 items-center border-t border-[#262629] bg-[#131314] px-5 py-3 text-xs">
                <div>
                  <button
                    type="button"
                    onClick={handleDistributeRemaining}
                    className="rounded-full border border-[#2E2E32] bg-[#1C1C1F] px-3 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#27272A] cursor-pointer"
                  >
                    Distribute remaining
                  </button>
                </div>
                <div className="text-center font-mono tabular-nums">
                  <span className="text-[#8E8E93]">Total: </span>
                  <span
                    className={
                      isTotalValid
                        ? "font-semibold text-[#34D399]"
                        : "font-semibold text-[#E5484D]"
                    }
                  >
                    {totalPct.toFixed(totalPct % 1 === 0 ? 0 : 2)}%
                  </span>
                </div>
                <div className="text-right font-mono text-[11px] text-[#8E8E93]">
                  {isTotalValid ? "10,000 bps ready" : "Must equal 100%"}
                </div>
              </div>
            )}
          </section>

          {/* Card 1.5: Conditional IF / ELSE Rule (Encrypted Chainlink + Zama FHE) */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
            {(() => {
              const cond: StrategyConditionDraft = draft.condition ?? {
                enabled: false,
                asset: 1,
                op: 0,
                thresholdUsd: 500,
                elsePreset: "defensive",
              };
              const updateCond = (patch: Partial<StrategyConditionDraft>) =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  condition: {
                    enabled: prev.condition?.enabled ?? false,
                    asset: prev.condition?.asset ?? 1,
                    op: prev.condition?.op ?? 0,
                    thresholdUsd: prev.condition?.thresholdUsd ?? 500,
                    elsePreset: prev.condition?.elsePreset ?? "defensive",
                    ...patch,
                  },
                }));
              const assetMeta =
                cond.asset === 1
                  ? { label: "BNB / USD", symbol: "BNB" as const, defaultPrice: 500 }
                  : cond.asset === 2
                    ? { label: "BTC / USD", symbol: "BTC" as const, defaultPrice: 65000 }
                    : { label: "ETH / USD", symbol: "ETH" as const, defaultPrice: 2500 };

              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                          Conditional IF / ELSE Rule
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#262629] bg-[#0F0F10] px-2 py-0.5 font-mono text-[10px] text-[#34D399]">
                          <Lock className="h-2.5 w-2.5" />
                          <span>Encrypted FHE</span>
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#8E8E93]">
                        Automatically rotate between your primary weights and a
                        fallback branch using live BSC Testnet Chainlink feeds
                        without revealing your trigger price.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={cond.enabled}
                      onClick={() => updateCond({ enabled: !cond.enabled })}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        cond.enabled ? "bg-[#34D399]" : "bg-[#27272A]"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#111112] transition-transform ${
                          cond.enabled ? "translate-x-[18px]" : "translate-x-[3px]"
                        }`}
                      />
                    </button>
                  </div>

                  {cond.enabled && (
                    <div className="space-y-3 border-t border-[#232326] pt-4 text-xs">
                      {/* IF Row */}
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-3">
                        <span className="rounded-md bg-[#232326] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F5F5F7]">
                          IF
                        </span>

                        <div className="inline-flex items-center gap-1 rounded-lg border border-[#262629] bg-[#171718] p-0.5">
                          {(
                            [
                              { id: 1, label: "BNB", sym: "BNB" as const, def: 500 },
                              { id: 2, label: "BTC", sym: "BTC" as const, def: 65000 },
                              { id: 3, label: "ETH", sym: "ETH" as const, def: 2500 },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                updateCond({
                                  asset: item.id,
                                  thresholdUsd: item.def,
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                cond.asset === item.id
                                  ? "bg-[#27272A] text-[#F5F5F7]"
                                  : "text-[#8E8E93] hover:text-[#F5F5F7]"
                              }`}
                            >
                              <AssetIcon symbol={item.sym} size={14} />
                              <span>{item.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-lg border border-[#262629] bg-[#171718] p-0.5">
                          <button
                            type="button"
                            onClick={() => updateCond({ op: 0 })}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              cond.op === 0
                                ? "bg-[#27272A] text-[#F5F5F7]"
                                : "text-[#8E8E93] hover:text-[#F5F5F7]"
                            }`}
                          >
                            is above (&gt;)
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCond({ op: 1 })}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              cond.op === 1
                                ? "bg-[#27272A] text-[#F5F5F7]"
                                : "text-[#8E8E93] hover:text-[#F5F5F7]"
                            }`}
                          >
                            is below (&lt;)
                          </button>
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-lg border border-[#262629] bg-[#171718] px-2.5 py-1">
                          <span className="font-mono text-[#8E8E93]">$</span>
                          <input
                            type="number"
                            min="1"
                            step="10"
                            aria-label="Encrypted trigger price USD"
                            value={cond.thresholdUsd}
                            onChange={(e) =>
                              updateCond({
                                thresholdUsd: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="w-24 bg-transparent font-mono font-semibold tabular-nums text-[#F5F5F7] focus:outline-none"
                          />
                        </div>

                        <span className="ml-auto font-mono text-[11px] text-[#71717A]">
                          Chainlink {assetMeta.label}
                        </span>
                      </div>

                      {/* THEN / ELSE Rows */}
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-3">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-[#34D399]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#34D399]">
                              THEN
                            </span>
                            <span className="font-medium text-[#F5F5F7]">
                              Primary Strategy Weights
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-[#8E8E93]">
                            Rebalance to your {draft.assets.length}-asset custom
                            target allocation above.
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-md bg-[#F59E0B]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F59E0B]">
                                ELSE
                              </span>
                              <span className="font-medium text-[#F5F5F7]">
                                Rotate to Fallback Branch
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(
                              [
                                { id: "defensive", label: "Defensive 80/10/10" },
                                { id: "stable", label: "Stable Shield 90/5/5" },
                                { id: "balanced", label: "Balanced 50/30/20" },
                              ] as const
                            ).map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() =>
                                  updateCond({ elsePreset: preset.id })
                                }
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                  cond.elsePreset === preset.id
                                    ? "border-[#52525B] bg-[#232326] text-[#F5F5F7]"
                                    : "border-[#262629] bg-[#171718] text-[#8E8E93] hover:text-[#F5F5F7]"
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </section>

          {/* Card 2: Historical performance */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#8E8E93]">
                    Historical performance
                  </p>
                  <div className="mt-1.5 flex items-baseline gap-2.5">
                    {isPublic ? (
                      <span className="inline-flex items-center gap-2 font-mono text-2xl font-semibold tabular-nums text-[#F59E0B]">
                        <Lock className="h-4 w-4" />
                        <span>{returnCipherHandle}</span>
                      </span>
                    ) : (
                      <span
                        className={`font-display text-3xl font-semibold tabular-nums tracking-tight ${
                          backtest.cumulativeReturnPct >= 0
                            ? "text-[#34D399]"
                            : "text-[#E5484D]"
                        }`}
                      >
                        {backtest.cumulativeReturnPct >= 0 ? "+" : ""}
                        {backtest.cumulativeReturnPct.toFixed(2)}%
                      </span>
                    )}
                    <span className="text-xs text-[#8E8E93]">
                      {backtest.periodLabel}
                    </span>
                  </div>
                </div>

                <span className="rounded-full border border-[#262629] bg-[#0F0F10] px-2.5 py-1 font-mono text-[11px] text-[#8E8E93]">
                  Rebalanced {CADENCE_LABELS[draft.cadence].toLowerCase()}
                </span>
              </div>

              {/* SVG Area Chart */}
              <div className="mt-5">
                {isPublic ? (
                  <div className="relative flex h-48 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-[#F59E0B]/20 bg-[#0F0F10]/70">
                    <svg
                      viewBox="0 0 680 196"
                      className="absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                      aria-label="Encrypted backtest curve"
                    >
                      <line
                        x1="0"
                        y1="98"
                        x2="680"
                        y2="98"
                        stroke="#F59E0B"
                        strokeWidth="1.75"
                        strokeDasharray="6 6"
                        strokeOpacity="0.65"
                      />
                    </svg>
                    <div className="relative z-10 inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/30 bg-[#171718]/95 px-3.5 py-1.5 font-mono text-[11px] text-[#F59E0B]">
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        Backtest curve encrypted · {returnCipherHandle}
                      </span>
                    </div>
                  </div>
                ) : (
                  <svg
                    viewBox="0 0 680 196"
                    className="h-48 w-full overflow-visible"
                    preserveAspectRatio="none"
                    aria-label="Strategy historical backtest chart"
                  >
                    <defs>
                      <linearGradient
                        id="kovaBuilderArea"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={
                            backtest.cumulativeReturnPct >= 0
                              ? "#34D399"
                              : "#E5484D"
                          }
                          stopOpacity="0.24"
                        />
                        <stop
                          offset="85%"
                          stopColor={
                            backtest.cumulativeReturnPct >= 0
                              ? "#34D399"
                              : "#E5484D"
                          }
                          stopOpacity="0.02"
                        />
                        <stop
                          offset="100%"
                          stopColor={
                            backtest.cumulativeReturnPct >= 0
                              ? "#34D399"
                              : "#E5484D"
                          }
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    <path d={chartSvg.areaPath} fill="url(#kovaBuilderArea)" />
                    <path
                      d={chartSvg.linePath}
                      fill="none"
                      stroke={
                        backtest.cumulativeReturnPct >= 0
                          ? "#34D399"
                          : "#E5484D"
                      }
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <circle
                      cx={chartSvg.last.x}
                      cy={chartSvg.last.y}
                      r="4"
                      fill={
                        backtest.cumulativeReturnPct >= 0
                          ? "#34D399"
                          : "#E5484D"
                      }
                    />
                  </svg>
                )}
              </div>

              {/* Bottom-left Timeframe Tabs */}
              <div className="mt-4 flex items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Backtest timeframe"
                  className="inline-flex items-center gap-1"
                >
                  {(
                    ["1D", "1W", "1M", "3M", "1Y", "5Y", "ALL"] as BacktestTimeframe[]
                  ).map((tf) => {
                    const active = timeframe === tf;
                    return (
                      <button
                        key={tf}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTimeframe(tf)}
                        className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-[#27272A] text-[#F5F5F7]"
                            : "text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7]"
                        }`}
                      >
                        {tf}
                      </button>
                    );
                  })}
                </div>
                <span className="hidden sm:inline font-mono text-[11px] text-[#8E8E93]">
                  {isMarketLive
                    ? "Live Binance daily closes"
                    : "Historical market closes"}
                </span>
              </div>
            </div>

            {/* 3-Column Divider Stat Row */}
            <div className="grid grid-cols-1 divide-y divide-[#262629] border-t border-[#262629] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-4">
                <p className="text-[11px] text-[#8E8E93]">
                  Average annual return
                </p>
                <div className="mt-1">
                  {isPublic ? (
                    <CipherValue
                      value={`${backtest.avgAnnualReturnPct >= 0 ? "+" : ""}${backtest.avgAnnualReturnPct.toFixed(1)}%`}
                      cipherSeed={`bt-ann-${backtest.avgAnnualReturnPct}`}
                      mode={mode}
                      size="md"
                      showBadge={false}
                    />
                  ) : (
                    <p
                      className={`font-mono text-lg font-semibold tabular-nums ${
                        backtest.avgAnnualReturnPct >= 0
                          ? "text-[#34D399]"
                          : "text-[#E5484D]"
                      }`}
                    >
                      {backtest.avgAnnualReturnPct >= 0 ? "+" : ""}
                      {backtest.avgAnnualReturnPct.toFixed(1)}%
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-4">
                <p className="text-[11px] text-[#8E8E93]">Worst decline</p>
                <div className="mt-1">
                  {isPublic ? (
                    <CipherValue
                      value={`${backtest.worstDeclinePct.toFixed(1)}%`}
                      cipherSeed={`bt-dd-${backtest.worstDeclinePct}`}
                      mode={mode}
                      size="md"
                      showBadge={false}
                    />
                  ) : (
                    <p className="font-mono text-lg font-semibold tabular-nums text-[#F5F5F7]">
                      {backtest.worstDeclinePct.toFixed(1)}%
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-4">
                <p className="text-[11px] text-[#8E8E93]">
                  Weighted market cap
                </p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F5F5F7]">
                  {backtest.weightedMarketCapLabel}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT STICKY INSPECTOR RAIL (340px) */}
        <aside className="w-full lg:sticky lg:top-20 lg:w-[340px] lg:shrink-0">
          <div
            ref={menuContainerRef}
            className="rounded-2xl border border-[#262629] bg-[#171718] p-5 space-y-5"
          >
            {/* 1. Prominent Full-Width White Pill Checkout CTA */}
            <button
              type="button"
              disabled={!isTotalValid || draft.assets.length === 0}
              onClick={onCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] px-5 py-3 text-sm font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
            >
              <span>Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {/* 2. Declarative Mad-Libs Dark-Emerald Pill Controls */}
            <div className="space-y-3 border-b border-[#262629] pb-5 text-[13px] text-[#8E8E93]">
              {/* Row A: Investing in [ - N + ] assets */}
              <div className="flex flex-wrap items-center gap-2">
                <span>Investing in</span>
                <div className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-1.5 py-0.5 text-[#F5F5F7]">
                  <button
                    type="button"
                    onClick={() => handleAdjustAssetCount(-1)}
                    disabled={draft.assets.length <= 1}
                    aria-label="Decrease asset count"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#A7F3D0] transition-colors hover:bg-[#1E352A] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="min-w-[22px] text-center font-mono text-xs font-semibold tabular-nums text-[#F5F5F7]">
                    {draft.assets.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdjustAssetCount(1)}
                    disabled={draft.assets.length >= ASSET_LIST_BY_CAP.length}
                    aria-label="Increase asset count"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#A7F3D0] transition-colors hover:bg-[#1E352A] disabled:opacity-35 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <span>{draft.assets.length === 1 ? "asset" : "assets"}</span>
              </div>

              {/* Row B: Weighting [ By market cap v ] */}
              <div className="relative flex flex-wrap items-center gap-2">
                <span>Weighting</span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu((m) => (m === "weighting" ? null : "weighting"))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#192D24] cursor-pointer"
                  >
                    <span>{WEIGHTING_LABELS[draft.weightingMode]}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#34D399]" />
                  </button>

                  {openMenu === "weighting" && (
                    <div className="absolute left-0 top-9 z-30 w-48 overflow-hidden rounded-xl border border-[#262629] bg-[#171718] p-1 shadow-2xl">
                      {WEIGHTING_OPTIONS.map((wm) => {
                        const selected = draft.weightingMode === wm;
                        return (
                          <button
                            key={wm}
                            type="button"
                            onClick={() => handleChangeWeightingMode(wm)}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                              selected
                                ? "bg-[#14231c] text-[#34D399]"
                                : "text-[#F5F5F7] hover:bg-[#232326]"
                            }`}
                          >
                            <span>{WEIGHTING_LABELS[wm]}</span>
                            {selected && <Check className="h-3.5 w-3.5" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row C: Rebalancing [ Daily v ] */}
              <div className="relative flex flex-wrap items-center gap-2">
                <span>Rebalancing</span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu((m) => (m === "cadence" ? null : "cadence"))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#192D24] cursor-pointer"
                  >
                    <span>{CADENCE_LABELS[draft.cadence]}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#34D399]" />
                  </button>

                  {openMenu === "cadence" && (
                    <div className="absolute left-0 top-9 z-30 w-48 overflow-hidden rounded-xl border border-[#262629] bg-[#171718] p-1 shadow-2xl">
                      {CADENCE_OPTIONS.map((cad) => {
                        const selected = draft.cadence === cad;
                        return (
                          <button
                            key={cad}
                            type="button"
                            onClick={() => {
                              setOpenMenu(null);
                              onUpdateDraft((prev) => ({
                                ...prev,
                                cadence: cad,
                              }));
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                              selected
                                ? "bg-[#14231c] text-[#34D399]"
                                : "text-[#F5F5F7] hover:bg-[#232326]"
                            }`}
                          >
                            <span>{CADENCE_LABELS[cad]}</span>
                            {selected && <Check className="h-3.5 w-3.5" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row D: Drift Guard [ 5.0% v ] */}
              <div className="relative flex flex-wrap items-center gap-2">
                <span>Drift Guard</span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu((m) => (m === "drift" ? null : "drift"))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 font-mono text-xs font-medium tabular-nums text-[#F5F5F7] transition-colors hover:bg-[#192D24] cursor-pointer"
                  >
                    <span>{(draft.driftBps / 100).toFixed(1)}%</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#34D399]" />
                  </button>

                  {openMenu === "drift" && (
                    <div className="absolute left-0 top-9 z-30 w-36 overflow-hidden rounded-xl border border-[#262629] bg-[#171718] p-1 shadow-2xl">
                      {DRIFT_OPTIONS.map((opt) => {
                        const selected = draft.driftBps === opt.bps;
                        return (
                          <button
                            key={opt.bps}
                            type="button"
                            onClick={() => {
                              setOpenMenu(null);
                              onUpdateDraft((prev) => ({
                                ...prev,
                                driftBps: opt.bps,
                              }));
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                              selected
                                ? "bg-[#14231c] text-[#34D399]"
                                : "text-[#F5F5F7] hover:bg-[#232326]"
                            }`}
                          >
                            <span>{opt.label}</span>
                            {selected && <Check className="h-3.5 w-3.5" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <span className="font-mono text-[11px] text-[#8E8E93]">FHE</span>
              </div>
            </div>

            {/* 3. Suggested Quick-Add Feed */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#F5F5F7]">
                  Suggested
                </h3>
                <button
                  type="button"
                  onClick={() => setPickerModal("assets")}
                  className="text-[11px] text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
                >
                  Browse all
                </button>
              </div>

              {suggestedAssets.length === 0 ? (
                <p className="rounded-xl border border-[#262629] bg-[#0F0F10] px-3 py-2.5 text-[11px] text-[#8E8E93]">
                  All supported BNB Chain &amp; confidential assets are in your
                  strategy.
                </p>
              ) : (
                <div className="space-y-2">
                  {suggestedAssets.map((asset) => (
                    <div
                      key={asset.symbol}
                      className="flex items-center justify-between gap-2 rounded-xl border border-transparent px-1 py-1 transition-colors hover:bg-[#232326]/45"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AssetIcon symbol={asset.symbol} size={28} />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F5F5F7]">
                            {asset.symbol}
                          </p>
                          <p className="truncate text-[11px] text-[#8E8E93]">
                            {asset.name}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddAsset(asset.symbol)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-2.5 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:border-[#3A3A3F] hover:bg-[#27272A] cursor-pointer"
                      >
                        <Plus className="h-3 w-3 text-[#8E8E93]" />
                        <span>Add</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Undo / Redo Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-[#262629] pt-4">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#262629] bg-[#0F0F10] py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#262629] bg-[#0F0F10] py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span>Redo</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Searchable Asset Picker Modal */}
      {pickerModal === "assets" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add assets to strategy"
          onClick={() => setPickerModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#262629] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
                Add assets
              </h2>
              <button
                type="button"
                onClick={() => setPickerModal(null)}
                className="rounded-lg p-1.5 text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 border-b border-[#262629] px-5 py-3.5">
              <div className="flex items-center gap-2.5 rounded-xl border border-[#262629] bg-[#0F0F10] px-3 py-2">
                <Search className="h-4 w-4 text-[#8E8E93]" />
                <input
                  type="text"
                  autoFocus
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Search by ticker or name..."
                  className="w-full bg-transparent text-xs text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {ASSET_CATEGORIES.map((cat) => {
                  const active = assetCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setAssetCategory(cat)}
                      className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#27272A] text-[#F5F5F7]"
                          : "border border-[#262629] bg-[#0F0F10] text-[#8E8E93] hover:text-[#F5F5F7]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[55vh] divide-y divide-[#262629]/60 overflow-y-auto px-5">
              {pickerAssets.map((asset) => {
                const added = draft.assets.some(
                  (a) => a.symbol === asset.symbol
                );
                const live = liveAssets[asset.symbol];
                const priceLabel = live?.priceLabel ?? asset.priceLabel;
                const change24h = live?.change24h ?? asset.change24h;
                const isPos = change24h >= 0;
                return (
                  <div
                    key={asset.symbol}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AssetIcon symbol={asset.symbol} size={28} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#F5F5F7]">
                            {asset.symbol}
                          </span>
                          <span className="rounded bg-[#0F0F10] px-1.5 py-0.5 text-[10px] text-[#8E8E93]">
                            {asset.category}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[#8E8E93]">
                          {asset.name} · {asset.marketCapLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono text-[11px] tabular-nums">
                        <p className="text-[#F5F5F7]">{priceLabel}</p>
                        <p
                          className={
                            change24h === 0
                              ? "text-[#8E8E93]"
                              : isPos
                                ? "text-[#34D399]"
                                : "text-[#E5484D]"
                          }
                        >
                          {change24h > 0 ? "+" : ""}
                          {change24h.toFixed(2)}%
                        </p>
                      </div>

                      {added ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveAsset(asset.symbol)}
                          disabled={draft.assets.length <= 1}
                          className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-[11px] font-medium text-[#34D399] hover:bg-[#1A2F26] disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          <span>Added</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddAsset(asset.symbol)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11px] font-semibold text-[#111112] hover:bg-white cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end border-t border-[#262629] bg-[#131314] px-5 py-3">
              <button
                type="button"
                onClick={() => setPickerModal(null)}
                className="rounded-full bg-[#F4F4F5] px-4 py-1.5 text-xs font-semibold text-[#111112] hover:bg-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
