"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Repeat,
  ShieldCheck,
  X,
} from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import {
  BNB_TESTNET_FAUCET_URL,
  bscScanTxUrl,
} from "@/lib/bscTestnetAssets";
import {
  AssetIcon,
  AssetIconStack,
  MiniSparkline,
  type CryptoAssetSymbol,
} from "@/components/dashboard/AssetIcons";
import { OdometerNumber } from "@/components/dashboard/OdometerNumber";
import type { ExecutionFlowKind } from "@/components/dashboard/ExecutionPreviewModal";
import type {
  AutoPayRule,
  LiveBscTestnetBalances,
  OnchainStrategyPosition,
  OnchainVaultHandles,
  SplitWeights,
  TxActionResult,
} from "@/hooks/useKovaVault";
import { useMarketData } from "@/hooks/useMarketData";
import type { SavedUserStrategy } from "@/lib/vaultStorage";
import {
  BUCKET_META,
  CADENCE_LABELS,
  type BucketKey,
} from "@/components/dashboard/strategyTemplates";
import {
  CRYPTO_ASSETS,
  PUBLISHED_STRATEGIES,
  SECTOR_PRESETS,
  computeWeightsForMode,
  type BacktestTimeframe,
  type PublishedStrategy,
  type SectorPreset,
  type StrategyAssetItem,
} from "@/components/dashboard/kovaCatalog";
import { shortenHandle } from "@/hooks/useZamaClient";

type TimeframeKey = BacktestTimeframe;
type WatchlistWindow = "1D" | "1W" | "1M";

const WATCHLIST_SYMBOLS: CryptoAssetSymbol[] = [
  "BNB",
  "BTC",
  "ETH",
  "SOL",
  "CAKE",
  "USDC",
];

const TIMEFRAME_PERIOD_TEXT: Record<TimeframeKey, string> = {
  "1D": "Past 24 hours",
  "1W": "Past week",
  "1M": "Past month",
  "3M": "Past 3 months",
  "1Y": "Past year",
  "5Y": "Past 5 years",
  ALL: "All time",
};

interface HomeDashboardViewProps {
  totalVaultUsd: number;
  unallocatedCash?: number;
  totalStrategyAllocated?: number;
  strategyPositions?: OnchainStrategyPosition[];
  buckets: Record<BucketKey, number>;
  splitWeights: SplitWeights;
  testUsdcBalance: number;
  cUsdcBalance: number;
  isConnected?: boolean;
  bscTestnetBalances?: LiveBscTestnetBalances;
  onchainHandles?: OnchainVaultHandles;
  hasDecryptedSession?: boolean;
  hasMinted?: boolean;
  hasWrapped?: boolean;
  hasSavedStrategy?: boolean;
  gettingStartedDismissed?: boolean;
  savedStrategies?: SavedUserStrategy[];
  activeStrategy?: SavedUserStrategy | null;
  vaultConfiguredOnchain?: boolean;
  activeStrategyAssets?: StrategyAssetItem[];
  driftThresholdBps: number;
  spendOnlyProfits: boolean;
  autoPayRules: AutoPayRule[];
  lastRebalanceAt: number | null;
  busyAction: string | null;
  onMintFaucet: (amountUsd: number) => Promise<TxActionResult>;
  onDecryptBalances?: () => Promise<TxActionResult>;
  onDismissGettingStarted?: () => void;
  onOpenExecution: (
    flow: ExecutionFlowKind,
    initialAmount?: number,
    strategySlot?: number
  ) => void;
  onOpenAllocate?: (slotId?: number) => void;
  onOpenStrategy: (strategy: PublishedStrategy) => void;
  onSelectSector: (sector: SectorPreset) => void;
  onGoToStrategies: () => void;
  onGoToBuild: () => void;
  onGoToExplore: () => void;
  onGoToAutoPay: () => void;
  onGoToAlerts: () => void;
}

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function savedToPublishedStrategy(
  saved: SavedUserStrategy,
  return1Y: number,
  sparkline: number[]
): PublishedStrategy {
  return {
    id: saved.id,
    name: saved.name,
    creator: "Your Vault",
    category: "Saved Strategy",
    tagline: `${CADENCE_LABELS[saved.cadence]} blind rebalance · ${(
      saved.driftBps / 100
    ).toFixed(1)}% drift threshold.`,
    about: `Your custom encrypted vault blueprint saved on BNB Smart Chain Testnet with ${saved.assets.length} assets and ${
      saved.spendOnlyProfits
        ? `a $${saved.principalFloorUsd.toLocaleString()} Spend-Only-Profits principal floor`
        : "flexible spending withdrawals"
    }.`,
    vaultsCount: 1,
    encryptedTvlUsd: 0,
    cadence: saved.cadence,
    driftBps: saved.driftBps,
    weighting: saved.weightingMode,
    spendOnlyProfits: saved.spendOnlyProfits,
    principalFloorUsd: saved.principalFloorUsd,
    holdings: saved.assets,
    return1Y,
    sparkline,
  };
}

/** Monochrome halftone-style SVG texture accent for the 6 sector cards */
function HalftonePattern({
  kind,
}: {
  kind: SectorPreset["pattern"];
}) {
  return (
    <svg
      viewBox="0 0 120 72"
      className="pointer-events-none absolute right-0 top-0 h-20 w-32 opacity-35 transition-opacity group-hover:opacity-60"
      aria-hidden="true"
    >
      {kind === "dots" &&
        Array.from({ length: 24 }).map((_, i) => {
          const col = i % 6;
          const row = Math.floor(i / 6);
          const r = Math.max(0.8, 2.4 - row * 0.4 + col * 0.15);
          return (
            <circle
              key={i}
              cx={34 + col * 14}
              cy={12 + row * 14}
              r={r}
              fill="#F5F5F7"
              fillOpacity={0.18 + col * 0.08}
            />
          );
        })}
      {kind === "rings" && (
        <>
          <circle
            cx="96"
            cy="18"
            r="14"
            stroke="#F5F5F7"
            strokeOpacity="0.22"
            fill="none"
          />
          <circle
            cx="96"
            cy="18"
            r="26"
            stroke="#F5F5F7"
            strokeOpacity="0.16"
            strokeDasharray="3 3"
            fill="none"
          />
          <circle
            cx="96"
            cy="18"
            r="38"
            stroke="#F5F5F7"
            strokeOpacity="0.1"
            fill="none"
          />
        </>
      )}
      {kind === "grid" && (
        <g stroke="#F5F5F7" strokeOpacity="0.16" strokeWidth="1">
          {[32, 48, 64, 80, 96, 112].map((x) => (
            <line key={x} x1={x} y1="4" x2={x} y2="60" />
          ))}
          {[12, 26, 40, 54].map((y) => (
            <line key={y} x1="28" y1={y} x2="116" y2={y} />
          ))}
        </g>
      )}
      {kind === "waves" && (
        <g stroke="#F5F5F7" strokeOpacity="0.2" fill="none" strokeWidth="1.2">
          <path d="M24 22 Q48 8 72 22 T118 22" />
          <path d="M24 36 Q48 22 72 36 T118 36" />
          <path d="M24 50 Q48 36 72 50 T118 50" />
        </g>
      )}
      {kind === "mesh" && (
        <g stroke="#F5F5F7" strokeOpacity="0.18" fill="none" strokeWidth="1">
          <polygon points="84,8 112,24 112,50 84,66 56,50 56,24" />
          <polygon points="84,18 102,28 102,46 84,56 66,46 66,28" />
        </g>
      )}
      {kind === "bars" &&
        [18, 28, 38, 24, 46, 54].map((h, i) => (
          <rect
            key={i}
            x={46 + i * 11}
            y={64 - h}
            width="5"
            height={h}
            rx="2"
            fill="#F5F5F7"
            fillOpacity={0.14 + i * 0.06}
          />
        ))}
    </svg>
  );
}

export function HomeDashboardView({
  totalVaultUsd,
  unallocatedCash = 0,
  totalStrategyAllocated = 0,
  strategyPositions = [],
  buckets,
  splitWeights,
  testUsdcBalance,
  cUsdcBalance,
  isConnected = false,
  bscTestnetBalances,
  onchainHandles,
  hasDecryptedSession = false,
  hasMinted = false,
  hasWrapped = false,
  hasSavedStrategy = false,
  gettingStartedDismissed = false,
  savedStrategies = [],
  activeStrategy = null,
  vaultConfiguredOnchain = false,
  activeStrategyAssets,
  lastRebalanceAt,
  busyAction,
  onMintFaucet,
  onDecryptBalances,
  onDismissGettingStarted,
  onOpenExecution,
  onOpenAllocate,
  onOpenStrategy,
  onSelectSector,
  onGoToStrategies,
  onGoToBuild,
  onGoToExplore,
}: HomeDashboardViewProps) {
  const { mode } = usePrivacyView();
  const isPublic = mode === "public";
  const { assets: liveAssets, prices, computeRealBacktest } = useMarketData();

  const [greeting, setGreeting] = useState("Welcome back");
  const [timeframe, setTimeframe] = useState<TimeframeKey>("1Y");
  const [watchlistWindow, setWatchlistWindow] = useState<WatchlistWindow>("1D");
  const [balancesTab, setBalancesTab] = useState<"wallet" | "vault">("wallet");
  const [activeStep, setActiveStep] = useState<number>(1);
  const gettingStartedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const computeLocalGreeting = () => {
      let hr = new Date().getHours();
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) {
          const parts = new Intl.DateTimeFormat("en-US", {
            hour: "numeric",
            hour12: false,
            timeZone: tz,
          }).formatToParts(new Date());
          const hourPart = parts.find((p) => p.type === "hour")?.value;
          const parsed = hourPart ? Number.parseInt(hourPart, 10) : NaN;
          if (!Number.isNaN(parsed)) {
            hr = parsed === 24 ? 0 : parsed;
          }
        }
      } catch {
        // Fallback to local Date().getHours()
      }
      if (hr >= 5 && hr < 12) return "Good morning";
      if (hr >= 12 && hr < 17) return "Good afternoon";
      return "Good evening";
    };

    const syncGreeting = () => setGreeting(computeLocalGreeting());
    syncGreeting();
    const timer = window.setInterval(syncGreeting, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeOnchainSlots = useMemo(
    () => strategyPositions.filter((pos) => pos.active),
    [strategyPositions]
  );

  const hasEncryptedHandles = Boolean(
    onchainHandles?.unallocatedCash ||
      onchainHandles?.totalStrategyAllocated ||
      onchainHandles?.savings ||
      onchainHandles?.investments ||
      onchainHandles?.spending ||
      onchainHandles?.cUsdc ||
      activeOnchainSlots.some((s) => Boolean(s.allocatedHandle))
  );

  const primaryHandle =
    onchainHandles?.unallocatedCash ??
    onchainHandles?.totalStrategyAllocated ??
    onchainHandles?.savings ??
    onchainHandles?.investments ??
    onchainHandles?.spending ??
    onchainHandles?.cUsdc ??
    null;

  const heroCipherHandle = primaryHandle
    ? shortenHandle(primaryHandle)
    : "0x0000...0000";

  // Unified funded/active strategy rows for Assets table & quick navigation
  const fundedStrategyRows = useMemo(() => {
    const savedBySlot = new Map<number, SavedUserStrategy>();
    for (const s of savedStrategies) {
      if (typeof s.slotId === "number") {
        savedBySlot.set(s.slotId, s);
      }
    }

    return activeOnchainSlots
      .filter((pos) => pos.allocatedUsd > 0 || Boolean(pos.allocatedHandle))
      .map((pos) => {
        const matched = savedBySlot.get(pos.strategyId);
        return {
          slotId: pos.strategyId,
          name: matched?.name ?? `On-Chain Strategy #${pos.strategyId + 1}`,
          assets: matched?.assets ?? [],
          allocatedUsd: pos.allocatedUsd,
          handle: pos.allocatedHandle
            ? shortenHandle(pos.allocatedHandle)
            : "Uninitialized",
          sharePct:
            totalVaultUsd > 0 ? (pos.allocatedUsd / totalVaultUsd) * 100 : 0,
        };
      });
  }, [activeOnchainSlots, savedStrategies, totalVaultUsd]);

  const activeStrategiesCount = useMemo(() => {
    const slotIds = new Set<number>();
    for (const pos of activeOnchainSlots) slotIds.add(pos.strategyId);
    for (const s of savedStrategies) {
      if (typeof s.slotId === "number") slotIds.add(s.slotId);
    }
    return Math.max(slotIds.size, savedStrategies.length);
  }, [activeOnchainSlots, savedStrategies]);

  const hasFundableStrategy =
    activeOnchainSlots.length > 0 ||
    savedStrategies.some((s) => typeof s.slotId === "number");

  const handleFundStrategyAction = () => {
    if (hasFundableStrategy) {
      const firstSlot =
        activeOnchainSlots[0]?.strategyId ??
        savedStrategies.find((s) => typeof s.slotId === "number")?.slotId;
      if (onOpenAllocate) {
        onOpenAllocate(firstSlot);
      } else {
        onOpenExecution("allocate", undefined, firstSlot);
      }
      return;
    }
    onGoToStrategies();
  };

  const handleDismissGettingStarted = () => {
    const card = gettingStartedRef.current;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!card || reduced) {
      onDismissGettingStarted?.();
      return;
    }
    gsap.to(card, {
      opacity: 0,
      height: 0,
      paddingTop: 0,
      paddingBottom: 0,
      marginBottom: 0,
      borderWidth: 0,
      duration: 0.28,
      ease: "power2.inOut",
      onComplete: () => onDismissGettingStarted?.(),
    });
  };

  // True dollar-weighted aggregate holdings across ALL funded strategies + Vault Cash
  const chartHoldings: StrategyAssetItem[] = useMemo(() => {
    const usdBySymbol = new Map<CryptoAssetSymbol, number>();
    let totalWeightedUsd = 0;

    for (const strat of fundedStrategyRows) {
      if (strat.allocatedUsd <= 0 || strat.assets.length === 0) continue;
      const wSum = Math.max(
        1,
        strat.assets.reduce((acc, a) => acc + Math.max(0, a.weightBps), 0)
      );
      for (const item of strat.assets) {
        const shareUsd = strat.allocatedUsd * (Math.max(0, item.weightBps) / wSum);
        if (shareUsd <= 0) continue;
        usdBySymbol.set(
          item.symbol,
          (usdBySymbol.get(item.symbol) ?? 0) + shareUsd
        );
        totalWeightedUsd += shareUsd;
      }
    }

    if (totalWeightedUsd > 0) {
      if (unallocatedCash > 0) {
        usdBySymbol.set(
          "cUSDC",
          (usdBySymbol.get("cUSDC") ?? 0) + unallocatedCash
        );
        totalWeightedUsd += unallocatedCash;
      }
      const items: StrategyAssetItem[] = [];
      for (const [symbol, usd] of usdBySymbol.entries()) {
        const weightBps = Math.max(
          1,
          Math.round((usd / totalWeightedUsd) * 10_000)
        );
        items.push({ symbol, weightBps });
      }
      if (items.length > 0) return items;
    }

    if (activeStrategyAssets && activeStrategyAssets.length > 0) {
      return activeStrategyAssets;
    }
    return [
      { symbol: "cUSDC", weightBps: splitWeights.savings * 100 },
      { symbol: "BNB", weightBps: splitWeights.investments * 100 },
      { symbol: "USDC", weightBps: splitWeights.spending * 100 },
    ];
  }, [fundedStrategyRows, unallocatedCash, activeStrategyAssets, splitWeights]);

  const chart = useMemo(() => {
    const w = 680;
    const h = 176;
    const padTop = 14;
    const padBottom = 16;

    if (totalVaultUsd <= 0) {
      const midY = h - 42;
      return {
        isEmpty: true,
        label: TIMEFRAME_PERIOD_TEXT[timeframe],
        returnPct: 0,
        dollarGain: 0,
        linePath: `M 0,${midY} L ${w},${midY}`,
        areaPath: `M 0,${midY} L ${w},${midY} L ${w},${h} L 0,${h} Z`,
        last: { x: w, y: midY },
        positive: true,
      };
    }

    // Fresh Vault Cash deposit (100% cUSDC, no funded strategies yet):
    // show $0.00 (0.00%) flat line instead of a simulated volatile backtest.
    if (totalStrategyAllocated <= 0 && unallocatedCash > 0) {
      const midY = h - 52;
      return {
        isEmpty: false,
        label: "Vault Cash (cUSDC · no strategy funded yet)",
        returnPct: 0,
        dollarGain: 0,
        linePath: `M 0,${midY} L ${w},${midY}`,
        areaPath: `M 0,${midY} L ${w},${midY} L ${w},${h} L 0,${h} Z`,
        last: { x: w, y: midY },
        positive: true,
      };
    }

    const backtest = computeRealBacktest(chartHoldings, timeframe);
    const pts =
      backtest.series.length >= 2 ? backtest.series : [100, 100];
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(0.01, max - min);

    const coords = pts.map((v, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - padBottom - ((v - min) / span) * (h - padTop - padBottom);
      return { x, y };
    });

    const linePath = coords
      .map(
        (p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
      )
      .join(" ");
    const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
    const last = coords[coords.length - 1];
    const returnPct = backtest.cumulativeReturnPct;
    const denom = 100 + returnPct;
    const dollarGain = denom > 0 ? (totalVaultUsd * returnPct) / denom : 0;

    return {
      isEmpty: false,
      label: `Simulated ${TIMEFRAME_PERIOD_TEXT[timeframe].toLowerCase()} backtest`,
      returnPct,
      dollarGain,
      linePath,
      areaPath,
      last,
      positive: returnPct >= 0,
    };
  }, [
    chartHoldings,
    computeRealBacktest,
    timeframe,
    totalStrategyAllocated,
    totalVaultUsd,
    unallocatedCash,
  ]);

  // Real 3 encrypted vault buckets (NO fabricated sub-token splits)
  const vaultBucketRows = useMemo(() => {
    const cUsdcMarket = liveAssets.cUSDC;
    const rows: Array<{
      id: BucketKey;
      symbol: CryptoAssetSymbol;
      name: string;
      sub: string;
      bucketColor: string;
      priceLabel: string;
      change24h: number;
      targetPct: number;
      actualPct: number;
      balanceUsd: number;
      handle: string;
    }> = [
      {
        id: "savings",
        symbol: "cUSDC",
        name: BUCKET_META.savings.name,
        sub: "cSAV · ERC-7984 Reserve",
        bucketColor: BUCKET_META.savings.color,
        priceLabel: cUsdcMarket?.priceLabel ?? "$1.00",
        change24h: cUsdcMarket?.change24h ?? 0,
        targetPct: splitWeights.savings,
        actualPct:
          totalVaultUsd > 0 ? (buckets.savings / totalVaultUsd) * 100 : 0,
        balanceUsd: buckets.savings,
        handle: onchainHandles?.savings
          ? shortenHandle(onchainHandles.savings)
          : "Uninitialized",
      },
      {
        id: "investments",
        symbol: "cUSDC",
        name: BUCKET_META.investments.name,
        sub: "cINV · FHE-Shielded Yield",
        bucketColor: BUCKET_META.investments.color,
        priceLabel: cUsdcMarket?.priceLabel ?? "$1.00",
        change24h: cUsdcMarket?.change24h ?? 0,
        targetPct: splitWeights.investments,
        actualPct:
          totalVaultUsd > 0 ? (buckets.investments / totalVaultUsd) * 100 : 0,
        balanceUsd: buckets.investments,
        handle: onchainHandles?.investments
          ? shortenHandle(onchainHandles.investments)
          : "Uninitialized",
      },
      {
        id: "spending",
        symbol: "cUSDC",
        name: BUCKET_META.spending.name,
        sub: "cSPD · Auto-Pay Rail",
        bucketColor: BUCKET_META.spending.color,
        priceLabel: cUsdcMarket?.priceLabel ?? "$1.00",
        change24h: cUsdcMarket?.change24h ?? 0,
        targetPct: splitWeights.spending,
        actualPct:
          totalVaultUsd > 0 ? (buckets.spending / totalVaultUsd) * 100 : 0,
        balanceUsd: buckets.spending,
        handle: onchainHandles?.spending
          ? shortenHandle(onchainHandles.spending)
          : "Uninitialized",
      },
    ];
    return rows;
  }, [buckets, liveAssets.cUSDC, onchainHandles, splitWeights, totalVaultUsd]);

  // Live Watchlist powered 100% by useMarketData()
  const watchlistItems = useMemo(() => {
    return WATCHLIST_SYMBOLS.map((symbol) => {
      const m = liveAssets[symbol];
      const info = CRYPTO_ASSETS[symbol];
      const change =
        watchlistWindow === "1D"
          ? (m?.change24h ?? 0)
          : watchlistWindow === "1W"
            ? (m?.change1W ?? 0)
            : (m?.change1M ?? 0);
      const points =
        watchlistWindow === "1D"
          ? (m?.sparkline1D ?? [1, 1])
          : watchlistWindow === "1W"
            ? (m?.sparkline1W ?? [1, 1])
            : (m?.sparkline1M ?? [1, 1]);
      return {
        symbol,
        name: info?.name ?? symbol,
        priceLabel: m?.priceLabel ?? "$0.00",
        change,
        points,
      };
    });
  }, [liveAssets, watchlistWindow]);

  // Real 4-step Getting Started progress (ZERO hardcoded Step 1 completion)
  const completedSteps = useMemo(() => {
    let count = 0;
    if (hasMinted) count += 1;
    if (hasWrapped) count += 1;
    if (hasSavedStrategy) count += 1;
    if (lastRebalanceAt !== null) count += 1;
    return count;
  }, [hasMinted, hasWrapped, hasSavedStrategy, lastRebalanceAt]);

  useEffect(() => {
    if (!hasMinted) setActiveStep(1);
    else if (!hasWrapped) setActiveStep(2);
    else if (!hasSavedStrategy) setActiveStep(3);
    else if (lastRebalanceAt === null) setActiveStep(4);
  }, [hasMinted, hasWrapped, hasSavedStrategy, lastRebalanceAt]);

  const cycleWatchlistWindow = () => {
    setWatchlistWindow((prev) =>
      prev === "1D" ? "1W" : prev === "1W" ? "1M" : "1D"
    );
  };

  const bnbPrice = prices.BNB ?? 0;
  const tbnbBal = bscTestnetBalances?.tbnb ?? 0;
  const wbnbBal = bscTestnetBalances?.wbnb ?? 0;
  const usdtBal = bscTestnetBalances?.usdt ?? 0;
  const busdBal = bscTestnetBalances?.busd ?? 0;
  const usdcBal = bscTestnetBalances?.usdc ?? 0;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* LEFT MAIN COLUMN (~2/3 width) */}
      <div className="min-w-0 flex-1 space-y-5">
        {/* 1. Greeting & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F5F5F7]">
            {greeting}
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenExecution("deposit")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>Deposit</span>
            </button>

            <button
              type="button"
              onClick={handleFundStrategyAction}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#171718] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-[#8E8E93]" />
              <span>Fund Strategy</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenExecution("swap")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#171718] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
            >
              <Repeat className="h-3.5 w-3.5 text-[#8E8E93]" />
              <span>Swap</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenExecution("rebalance")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#171718] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#8E8E93]" />
              <span>Rebalance</span>
            </button>
          </div>
        </div>

        {/* 2. Portfolio Performance Chart Card */}
        <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#8E8E93]">
                <span>Total confidential equity</span>
                {isPublic && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[10px] text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/25">
                    <Lock className="h-2.5 w-2.5" />
                    <span>euint64</span>
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                {isPublic ? (
                  <div className="inline-flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/30">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight text-[#F59E0B]">
                      {heroCipherHandle}
                    </span>
                  </div>
                ) : !hasDecryptedSession &&
                  totalVaultUsd === 0 &&
                  hasEncryptedHandles ? (
                  <div className="inline-flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#34D399]/15 text-[#34D399] ring-1 ring-inset ring-[#34D399]/30">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F5F7]">
                      Encrypted · ••••
                    </span>
                  </div>
                ) : (
                  <p className="font-display text-3xl sm:text-[34px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                    <OdometerNumber
                      value={totalVaultUsd}
                      formatter={formatUsd}
                    />
                  </p>
                )}

                {isConnected &&
                  totalVaultUsd === 0 &&
                  hasEncryptedHandles &&
                  onDecryptBalances && (
                    <button
                      type="button"
                      onClick={() => void onDecryptBalances()}
                      disabled={busyAction !== null}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#3A3A3F] bg-[#232326] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#2E2E32] disabled:opacity-50 cursor-pointer"
                    >
                      {busyAction === "decrypt" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <KeyRound className="h-3.5 w-3.5 text-[#34D399]" />
                      )}
                      <span>Decrypt balances</span>
                    </button>
                  )}
              </div>

              {/* Crisp 2-Layer Portfolio Breakdown Row */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span className="text-[#8E8E93]">
                  Vault Cash:{" "}
                  <strong className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                    {isPublic ||
                    (!hasDecryptedSession &&
                      unallocatedCash === 0 &&
                      Boolean(onchainHandles?.unallocatedCash))
                      ? "Encrypted"
                      : formatUsd(unallocatedCash)}
                  </strong>
                </span>
                <span className="text-[#3A3A3F]">·</span>
                <span className="text-[#8E8E93]">
                  In Strategies:{" "}
                  <strong className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                    {isPublic ||
                    (!hasDecryptedSession &&
                      totalStrategyAllocated === 0 &&
                      (Boolean(onchainHandles?.totalStrategyAllocated) ||
                        activeOnchainSlots.some((s) =>
                          Boolean(s.allocatedHandle)
                        )))
                      ? "Encrypted"
                      : formatUsd(totalStrategyAllocated)}
                  </strong>
                </span>
                <span className="text-[#3A3A3F]">·</span>
                <button
                  type="button"
                  onClick={onGoToStrategies}
                  className="inline-flex items-center gap-0.5 font-medium text-[#F5F5F7] transition-colors hover:text-white cursor-pointer"
                >
                  <span>Manage</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                {chart.isEmpty ? (
                  <span className="text-[#8E8E93]">
                    {hasEncryptedHandles
                      ? "Encrypted on-chain handles detected. Sign EIP-712 to decrypt your real vault balances."
                      : "Deposit cUSDC to start tracking encrypted vault performance"}
                  </span>
                ) : isPublic ? (
                  <>
                    <CipherValue
                      value={`${chart.returnPct >= 0 ? "+" : ""}${chart.returnPct.toFixed(2)}%`}
                      cipherSeed={`hero-ret-${timeframe}`}
                      mode={mode}
                      size="sm"
                      showBadge={false}
                    />
                    <span className="text-[#8E8E93]">{chart.label}</span>
                  </>
                ) : (
                  <>
                    <span
                      className={`font-mono font-medium tabular-nums ${
                        chart.positive ? "text-[#34D399]" : "text-[#E5484D]"
                      }`}
                    >
                      {chart.dollarGain >= 0 ? "+" : "-"}
                      {formatUsd(Math.abs(chart.dollarGain))} (
                      {chart.returnPct >= 0 ? "+" : ""}
                      {chart.returnPct.toFixed(2)}%)
                    </span>
                    <span className="text-[#8E8E93]">{chart.label}</span>
                  </>
                )}
              </div>
            </div>

            {isConnected &&
              totalVaultUsd > 0 &&
              hasEncryptedHandles &&
              onDecryptBalances && (
                <button
                  type="button"
                  onClick={() => void onDecryptBalances()}
                  disabled={busyAction !== null}
                  title="Re-decrypt live FHE balances via EIP-712"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#262629] bg-[#0F0F10] px-3 py-1.5 text-[11px] font-medium text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] disabled:opacity-50 cursor-pointer"
                >
                  {busyAction === "decrypt" ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <KeyRound className="h-3 w-3" />
                  )}
                  <span>Sync FHE</span>
                </button>
              )}
          </div>

          <div className="mt-5">
            {isPublic ? (
              <div className="relative flex h-44 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-[#F59E0B]/20 bg-[#0F0F10]/70">
                <svg
                  viewBox="0 0 680 176"
                  className="absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                  aria-label="Encrypted ciphertext band"
                >
                  <line
                    x1="0"
                    y1="88"
                    x2="680"
                    y2="88"
                    stroke="#F59E0B"
                    strokeWidth="1.75"
                    strokeDasharray="6 6"
                    strokeOpacity="0.65"
                  />
                </svg>
                <div className="relative z-10 flex items-center gap-2 rounded-full border border-[#F59E0B]/30 bg-[#171718]/95 px-3.5 py-1.5 font-mono text-[11px] text-[#F59E0B]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Historical curve shielded · {heroCipherHandle}</span>
                </div>
              </div>
            ) : chart.isEmpty ? (
              <div className="relative flex h-44 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-[#232326] bg-[#0F0F10]/60">
                <svg
                  viewBox="0 0 680 176"
                  className="absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                  aria-label="Zero baseline chart"
                >
                  <line
                    x1="0"
                    y1="134"
                    x2="680"
                    y2="134"
                    stroke="#3A3A3F"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                </svg>
                <p className="relative z-10 text-xs text-[#8E8E93]">
                  Deposit cUSDC to start tracking encrypted vault performance
                </p>
              </div>
            ) : (
              <svg
                viewBox="0 0 680 176"
                className="h-44 w-full overflow-visible"
                preserveAspectRatio="none"
                aria-label="Confidential vault performance chart"
              >
                <defs>
                  <linearGradient
                    id="kovaHomeArea"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={chart.positive ? "#34D399" : "#E5484D"}
                      stopOpacity="0.24"
                    />
                    <stop
                      offset="85%"
                      stopColor={chart.positive ? "#34D399" : "#E5484D"}
                      stopOpacity="0.02"
                    />
                    <stop
                      offset="100%"
                      stopColor={chart.positive ? "#34D399" : "#E5484D"}
                      stopOpacity="0"
                    />
                  </linearGradient>
                </defs>
                <path d={chart.areaPath} fill="url(#kovaHomeArea)" />
                <path
                  d={chart.linePath}
                  fill="none"
                  stroke={chart.positive ? "#34D399" : "#E5484D"}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={chart.last.x}
                  cy={chart.last.y}
                  r="4"
                  fill={chart.positive ? "#34D399" : "#E5484D"}
                />
              </svg>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Chart timeframe"
              className="inline-flex items-center gap-1"
            >
              {(["1D", "1W", "1M", "3M", "1Y", "5Y", "ALL"] as TimeframeKey[]).map(
                (tf) => {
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
                }
              )}
            </div>
          </div>
        </section>

        {/* 2b. Active Strategies & Vault Cash Strip */}
        {(activeStrategiesCount > 0 ||
          activeStrategy ||
          vaultConfiguredOnchain ||
          unallocatedCash > 0) && (
          <button
            type="button"
            onClick={onGoToStrategies}
            className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#262629] bg-[#171718] px-5 py-3.5 text-left transition-colors hover:border-[#3A3A3F] hover:bg-[#1A1A1D] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#34D399]" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F5F5F7]">
                  <span className="font-mono tabular-nums">
                    {activeStrategiesCount}
                  </span>{" "}
                  active{" "}
                  {activeStrategiesCount === 1 ? "strategy" : "strategies"}
                  <span className="mx-2 text-[#3A3A3F]">·</span>
                  <span className="font-mono tabular-nums text-[#F5F5F7]">
                    {isPublic
                      ? "Encrypted"
                      : !hasDecryptedSession &&
                          totalStrategyAllocated === 0 &&
                          (Boolean(onchainHandles?.totalStrategyAllocated) ||
                            activeOnchainSlots.some((s) =>
                              Boolean(s.allocatedHandle)
                            ))
                        ? "Encrypted · •••• invested"
                        : `${formatUsd(totalStrategyAllocated)} invested`}
                  </span>
                  <span className="mx-2 text-[#3A3A3F]">·</span>
                  <span className="font-mono tabular-nums text-[#8E8E93]">
                    {isPublic
                      ? "Vault Cash shielded"
                      : !hasDecryptedSession &&
                          unallocatedCash === 0 &&
                          Boolean(onchainHandles?.unallocatedCash)
                        ? "Encrypted · •••• Vault Cash"
                        : `${formatUsd(unallocatedCash)} Vault Cash available`}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {chartHoldings.length > 0 && (
                <AssetIconStack
                  symbols={chartHoldings.map((h) => h.symbol)}
                  size={20}
                  max={4}
                />
              )}
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8E8E93]" />
            </div>
          </button>
        )}

        {/* 3. Strategies Section (Unified Saved + Featured Blueprints) */}
        <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                Strategies
              </h2>
              <p className="mt-0.5 text-xs text-[#8E8E93]">
                Inspect a confidential vault blueprint or create your own
                encrypted portfolio.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onGoToExplore}
                className="text-xs font-medium text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
              >
                Explore all
              </button>
              <button
                type="button"
                onClick={onGoToBuild}
                className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#232326] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#2E2E32] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create your own</span>
              </button>
            </div>
          </div>

          {/* Unified Grid: Saved Strategies + Curated Blueprints */}
          <div className="grid gap-3 sm:grid-cols-2">
            {savedStrategies.map((saved) => {
              const bt = computeRealBacktest(saved.assets, "1Y");
              const isPos = bt.cumulativeReturnPct >= 0;
              const published = savedToPublishedStrategy(
                saved,
                bt.cumulativeReturnPct,
                bt.series
              );
              return (
                <div
                  key={saved.id}
                  onClick={() => onOpenStrategy(published)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenStrategy(published);
                    }
                  }}
                  className="group flex flex-col justify-between rounded-xl border border-[#2E2E32] bg-[#0F0F10] p-4 text-left transition-colors hover:border-[#3A3A3F] hover:bg-[#141416] cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-display text-sm font-semibold text-[#F5F5F7] group-hover:text-white">
                          {saved.name}
                        </p>
                        <span className="shrink-0 rounded-full bg-[#34D399]/10 px-2 py-0.5 font-mono text-[10px] text-[#34D399]">
                          Saved
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                        {CADENCE_LABELS[saved.cadence]} ·{" "}
                        {saved.assets.length} assets
                      </p>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <MiniSparkline
                        points={bt.series}
                        positive={isPos}
                        width={52}
                        height={18}
                      />
                      <span
                        className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                          isPos ? "text-[#34D399]" : "text-[#E5484D]"
                        }`}
                      >
                        {isPos ? "+" : ""}
                        {bt.cumulativeReturnPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between border-t border-[#262629]/70 pt-3">
                    <AssetIconStack
                      symbols={saved.assets.map((h) => h.symbol)}
                      size={22}
                      max={4}
                    />
                    <div className="flex items-center gap-2.5">
                      {saved.txHash && (
                        <a
                          href={bscScanTxUrl(saved.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-mono text-[10px] text-[#8E8E93] hover:text-[#F5F5F7]"
                        >
                          <span>Tx</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] group-hover:text-[#F5F5F7]">
                        <span>View</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {PUBLISHED_STRATEGIES.filter(
              (strat) =>
                !savedStrategies.some(
                  (s) => s.name.toLowerCase() === strat.name.toLowerCase()
                )
            )
              .slice(0, 4)
              .map((strat) => {
                const liveBt = computeRealBacktest(strat.holdings, "1Y");
                const isPos = liveBt.cumulativeReturnPct >= 0;
                return (
                  <button
                    key={strat.id}
                    type="button"
                    onClick={() => onOpenStrategy(strat)}
                    className="group flex flex-col justify-between rounded-xl border border-[#262629] bg-[#0F0F10] p-4 text-left transition-colors hover:border-[#3A3A3F] hover:bg-[#141416] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold text-[#F5F5F7] group-hover:text-white">
                          {strat.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                          {CADENCE_LABELS[strat.cadence]} ·{" "}
                          {strat.holdings.length} assets
                        </p>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <MiniSparkline
                          points={liveBt.series}
                          positive={isPos}
                          width={52}
                          height={18}
                        />
                        <span
                          className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                            isPos ? "text-[#34D399]" : "text-[#E5484D]"
                          }`}
                        >
                          {isPos ? "+" : ""}
                          {liveBt.cumulativeReturnPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between border-t border-[#262629]/70 pt-3">
                      <AssetIconStack
                        symbols={strat.holdings.map((h) => h.symbol)}
                        size={22}
                        max={4}
                      />
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] group-hover:text-[#F5F5F7]">
                        <span>View</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
          </div>
        </section>

        {/* 5. 6 Monochrome Halftone-Style Vault Sector Cards (live 1M returns) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
              Browse vault sectors
            </h2>
            <span className="text-xs text-[#8E8E93]">
              Launch straight into Build
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {SECTOR_PRESETS.map((sector) => {
              const sectorHoldings = computeWeightsForMode(
                sector.symbols,
                sector.defaultWeighting
              );
              const live1M = computeRealBacktest(
                sectorHoldings,
                "1M"
              ).cumulativeReturnPct;
              const isPos = live1M >= 0;
              return (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => onSelectSector(sector)}
                  className="group relative flex min-h-[118px] flex-col justify-between overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] p-4 text-left transition-colors hover:border-[#3A3A3F] hover:bg-[#1A1A1C] cursor-pointer"
                >
                  <HalftonePattern kind={sector.pattern} />
                  <div className="relative z-10">
                    <p className="font-display text-sm font-semibold text-[#F5F5F7]">
                      {sector.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                      {sector.subtitle}
                    </p>
                  </div>

                  <div className="relative z-10 mt-3 flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#8E8E93]">
                      {sector.symbols.length} assets
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isPos ? "text-[#34D399]" : "text-[#E5484D]"
                      }`}
                    >
                      {isPos ? "+" : ""}
                      {live1M.toFixed(1)}% 1M
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT SIDEBAR (340px fixed on desktop) */}
      <aside className="w-full space-y-4 lg:w-[340px] lg:shrink-0">
        {/* 1. Getting Started (Wallet-scoped, persists across refreshes, zero fake step 1) */}
        {!gettingStartedDismissed && (
          <section
            ref={gettingStartedRef}
            className="relative overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] p-5"
            style={{
              backgroundImage:
                "radial-gradient(210px 140px at 96% 4%, rgba(52, 211, 153, 0.16) 0%, transparent 72%)",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
                Getting started
              </h2>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
                  {completedSteps} of 4
                </span>
                <button
                  type="button"
                  onClick={handleDismissGettingStarted}
                  aria-label="Dismiss getting started"
                  title="Dismiss getting started"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-[#27272A] hover:text-[#F5F5F7] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {/* Gas Prerequisite Banner when connected with 0 tBNB */}
              {isConnected && tbnbBal <= 0 && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FA7029]/35 bg-[#FA7029]/10 px-3 py-2 text-[11px]">
                  <span className="text-[#FED7AA]">
                    0 tBNB for gas on BSC Testnet
                  </span>
                  <a
                    href={BNB_TESTNET_FAUCET_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#FA7029] hover:underline"
                  >
                    <span>Get tBNB</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {/* Step 1: Mint TestUSDC (Real on-chain state, unchecked on fresh wallet) */}
              {hasMinted ? (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
                      <Check className="h-3 w-3" />
                    </span>
                    <span className="text-[#8E8E93] line-through decoration-[#8E8E93]/60">
                      Mint TestUSDC
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onMintFaucet(2500)}
                    disabled={!isConnected || busyAction !== null}
                    className="font-mono text-[10px] text-[#8E8E93] hover:text-[#F5F5F7] disabled:opacity-40 cursor-pointer"
                  >
                    +Faucet
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => setActiveStep(1)}
                  className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                    activeStep === 1
                      ? "border-[#2E2E32] bg-[#1E1E21]/90"
                      : "border-transparent hover:bg-[#232326]/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#34D399] text-[#34D399]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                      </span>
                      <div>
                        <p className="text-xs font-medium text-[#F5F5F7]">
                          Mint TestUSDC
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E93]">
                          Claim free BSC Testnet TestUSDC to fund your vault.
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onMintFaucet(2500);
                          }}
                          disabled={!isConnected || busyAction !== null}
                          className="mt-2.5 rounded-full bg-[#27272A] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] disabled:opacity-45 cursor-pointer"
                        >
                          {busyAction === "faucet"
                            ? "Minting..."
                            : isConnected
                              ? "Mint $2,500 TestUSDC"
                              : "Connect wallet first"}
                        </button>
                      </div>
                    </div>
                    <AssetIcon symbol="USDC" size={30} />
                  </div>
                </div>
              )}

              {/* Step 2: Wrap to cUSDC */}
              {hasWrapped ? (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
                      <Check className="h-3 w-3" />
                    </span>
                    <span className="text-[#8E8E93] line-through decoration-[#8E8E93]/60">
                      Wrap to cUSDC (ERC-7984)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenExecution("deposit")}
                    className="font-mono text-[10px] text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    Deposit
                  </button>
                </div>
              ) : activeStep === 2 ? (
                <div className="rounded-xl border border-[#2E2E32] bg-[#1E1E21]/90 p-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#34D399] text-[#34D399]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                      </span>
                      <div>
                        <p className="text-xs font-medium text-[#F5F5F7]">
                          Wrap to cUSDC (ERC-7984)
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E93]">
                          Shield your balance for encrypted vault deposits.
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenExecution("wrap")}
                          className="mt-2.5 rounded-full bg-[#27272A] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] cursor-pointer"
                        >
                          Wrap now
                        </button>
                      </div>
                    </div>
                    <AssetIcon symbol="cUSDC" size={32} />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-xs text-[#F5F5F7] transition-colors hover:bg-[#232326]/60 cursor-pointer"
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#3A3A3F]" />
                  <span>Wrap to cUSDC (ERC-7984)</span>
                </button>
              )}

              {/* Step 3: Build Encrypted Strategy */}
              {hasSavedStrategy ? (
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
                    <Check className="h-3 w-3" />
                  </span>
                  <span className="text-[#8E8E93] line-through decoration-[#8E8E93]/60">
                    Build encrypted strategy
                  </span>
                </div>
              ) : activeStep === 3 ? (
                <div className="rounded-xl border border-[#2E2E32] bg-[#1E1E21]/90 p-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#34D399] text-[#34D399]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    </span>
                    <div>
                      <p className="text-xs font-medium text-[#F5F5F7]">
                        Build encrypted strategy
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E93]">
                        Set private weights and rebalance rules in Build.
                      </p>
                      <button
                        type="button"
                        onClick={onGoToBuild}
                        className="mt-2.5 rounded-full bg-[#27272A] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] cursor-pointer"
                      >
                        Open Build
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onGoToBuild}
                  className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-xs text-[#F5F5F7] transition-colors hover:bg-[#232326]/60 cursor-pointer"
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#3A3A3F]" />
                  <span>Build encrypted strategy</span>
                </button>
              )}

              {/* Step 4: Trigger Blind Rebalance */}
              <button
                type="button"
                onClick={() => onOpenExecution("rebalance")}
                className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-xs text-[#F5F5F7] transition-colors hover:bg-[#232326]/60 cursor-pointer"
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    lastRebalanceAt !== null
                      ? "bg-[#34D399]/15 text-[#34D399]"
                      : "border border-[#3A3A3F]"
                  }`}
                >
                  {lastRebalanceAt !== null && <Check className="h-3 w-3" />}
                </span>
                <span
                  className={
                    lastRebalanceAt !== null
                      ? "text-[#8E8E93] line-through decoration-[#8E8E93]/60"
                      : ""
                  }
                >
                  Trigger Blind Rebalance
                </span>
              </button>
            </div>
          </section>
        )}

        {/* 1b. Wallet & Confidential Vault Balances (Compact Tabbed Card) */}
        <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="inline-flex items-center rounded-lg border border-[#262629] bg-[#0F0F10] p-0.5">
              <button
                type="button"
                onClick={() => setBalancesTab("wallet")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  balancesTab === "wallet"
                    ? "bg-[#232326] text-[#F5F5F7]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Wallet
              </button>
              <button
                type="button"
                onClick={() => setBalancesTab("vault")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  balancesTab === "vault"
                    ? "bg-[#232326] text-[#F5F5F7]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Vault
              </button>
            </div>

            {balancesTab === "wallet" ? (
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#8E8E93]">
                <button
                  type="button"
                  onClick={() => onOpenExecution("wrap")}
                  className="transition-colors hover:text-[#F5F5F7] cursor-pointer"
                >
                  Wrap
                </button>
                <span className="text-[#3A3A3F]">/</span>
                <button
                  type="button"
                  onClick={() => onOpenExecution("swap")}
                  className="transition-colors hover:text-[#F5F5F7] cursor-pointer"
                >
                  Swap
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onGoToStrategies}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
              >
                <span>Strategies</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {balancesTab === "vault" ? (
            <div className="space-y-3">
              <div className="divide-y divide-[#232326]">
                <div className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-2.5">
                    <AssetIcon symbol="cUSDC" size={24} />
                    <div>
                      <p className="text-xs font-medium text-[#F5F5F7]">
                        Vault Cash
                      </p>
                      <p className="text-[11px] text-[#8E8E93]">
                        Unallocated cUSDC
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    {isPublic ? (
                      <span className="font-mono text-xs tabular-nums text-[#F59E0B]">
                        {onchainHandles?.unallocatedCash
                          ? shortenHandle(onchainHandles.unallocatedCash)
                          : "euint64"}
                      </span>
                    ) : !hasDecryptedSession &&
                      unallocatedCash === 0 &&
                      Boolean(onchainHandles?.unallocatedCash) ? (
                      <button
                        type="button"
                        onClick={() => void onDecryptBalances?.()}
                        disabled={busyAction !== null}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#34D399] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        <Lock className="h-3 w-3" />
                        <span>•••• · Decrypt</span>
                      </button>
                    ) : (
                      <p className="font-mono text-xs font-semibold tabular-nums text-[#F5F5F7]">
                        {formatUsd(unallocatedCash)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">
                      In Strategies
                    </p>
                    <p className="text-[11px] text-[#8E8E93]">
                      {fundedStrategyRows.filter((s) => s.allocatedUsd > 0).length}{" "}
                      funded{" "}
                      {fundedStrategyRows.filter((s) => s.allocatedUsd > 0)
                        .length === 1
                        ? "slot"
                        : "slots"}
                    </p>
                  </div>
                  <div className="text-right">
                    {isPublic ? (
                      <span className="font-mono text-xs tabular-nums text-[#F59E0B]">
                        euint64
                      </span>
                    ) : !hasDecryptedSession &&
                      totalStrategyAllocated === 0 &&
                      (Boolean(onchainHandles?.totalStrategyAllocated) ||
                        activeOnchainSlots.some((s) =>
                          Boolean(s.allocatedHandle)
                        )) ? (
                      <button
                        type="button"
                        onClick={() => void onDecryptBalances?.()}
                        disabled={busyAction !== null}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#34D399] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        <Lock className="h-3 w-3" />
                        <span>•••• · Decrypt</span>
                      </button>
                    ) : (
                      <p className="font-mono text-xs font-semibold tabular-nums text-[#F5F5F7]">
                        {formatUsd(totalStrategyAllocated)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleFundStrategyAction}
                  className="flex-1 rounded-full bg-[#F4F4F5] px-3 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                >
                  Fund Strategy
                </button>
                <button
                  type="button"
                  onClick={() => onOpenExecution("withdraw")}
                  className="rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
                >
                  Withdraw
                </button>
              </div>
            </div>
          ) : (
          <div className="divide-y divide-[#232326]">
            {/* Shielded cUSDC */}
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <AssetIcon symbol="cUSDC" size={24} />
                <div>
                  <p className="text-xs font-medium text-[#F5F5F7]">cUSDC</p>
                  <p className="text-[11px] text-[#8E8E93]">
                    {onchainHandles?.cUsdc ? "Shielded · On-chain" : "ERC-7984"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                {isPublic ? (
                  <span className="font-mono text-xs tabular-nums text-[#F59E0B]">
                    {onchainHandles?.cUsdc
                      ? shortenHandle(onchainHandles.cUsdc)
                      : "0x0000...0000"}
                  </span>
                ) : !hasDecryptedSession &&
                  cUsdcBalance === 0 &&
                  Boolean(onchainHandles?.cUsdc) ? (
                  <button
                    type="button"
                    onClick={() => void onDecryptBalances?.()}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#34D399] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <Lock className="h-3 w-3" />
                    <span>•••• · Decrypt</span>
                  </button>
                ) : (
                  <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                    {formatUsd(cUsdcBalance)}
                  </p>
                )}
              </div>
            </div>

            {/* TestUSDC */}
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <AssetIcon symbol="USDC" size={24} />
                <div>
                  <p className="text-xs font-medium text-[#F5F5F7]">TestUSDC</p>
                  <p className="text-[11px] text-[#8E8E93]">Unshielded</p>
                </div>
              </div>
              <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                {formatUsd(testUsdcBalance)}
              </p>
            </div>

            {/* Live BSC Testnet tBNB */}
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <AssetIcon symbol="BNB" size={24} />
                <div>
                  <p className="text-xs font-medium text-[#F5F5F7]">tBNB</p>
                  <p className="text-[11px] text-[#8E8E93]">BSC Testnet (97)</p>
                </div>
              </div>
              <div className="text-right">
                {isConnected ? (
                  <>
                    <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                      {tbnbBal.toFixed(4)}
                    </p>
                    <p className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                      {formatUsd(tbnbBal * bnbPrice)}
                    </p>
                  </>
                ) : (
                  <span className="text-[11px] text-[#71717A]">Connect</span>
                )}
              </div>
            </div>

            {/* Live BSC Testnet WBNB */}
            {isConnected && (
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <AssetIcon symbol="BNB" size={24} />
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">WBNB</p>
                    <p className="text-[11px] text-[#8E8E93]">0xae13...a7cd</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                    {wbnbBal.toFixed(4)}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                    {formatUsd(wbnbBal * bnbPrice)}
                  </p>
                </div>
              </div>
            )}

            {/* Live BSC Testnet USDT */}
            {isConnected && usdtBal > 0 && (
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <AssetIcon symbol="USDT" size={24} />
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">USDT</p>
                    <p className="text-[11px] text-[#8E8E93]">BSC Testnet</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                    {usdtBal.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                    {formatUsd(usdtBal * (prices.USDT || 1))}
                  </p>
                </div>
              </div>
            )}

            {/* Live BSC Testnet BUSD */}
            {isConnected && busdBal > 0 && (
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0B90B] font-mono text-[11px] font-bold text-[#111112]">
                    B
                  </span>
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">BUSD</p>
                    <p className="text-[11px] text-[#8E8E93]">BSC Testnet</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                    {busdBal.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                    {formatUsd(busdBal)}
                  </p>
                </div>
              </div>
            )}

            {/* Live BSC Testnet USDC */}
            {isConnected && usdcBal > 0 && (
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <AssetIcon symbol="USDC" size={24} />
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">USDC</p>
                    <p className="text-[11px] text-[#8E8E93]">BSC Testnet</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                    {usdcBal.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                    {formatUsd(usdcBal * (prices.USDC || 1))}
                  </p>
                </div>
              </div>
            )}
          </div>
          )}

          {balancesTab === "wallet" && isConnected && tbnbBal === 0 && (
            <div className="mt-2 flex items-center justify-between border-t border-[#232326] pt-2.5 text-[11px]">
              <span className="text-[#8E8E93]">Need testnet gas?</span>
              <a
                href={BNB_TESTNET_FAUCET_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#F5F5F7] hover:underline"
              >
                <span>BNB Faucet</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </section>

        {/* 2. Live Watchlist powered by Binance market data */}
        <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
              Watchlist
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={cycleWatchlistWindow}
                className="inline-flex items-center gap-1 rounded-lg bg-[#232326] px-2 py-1 font-mono text-[11px] text-[#F5F5F7] hover:bg-[#27272A] cursor-pointer"
              >
                <span>{watchlistWindow}</span>
                <ChevronDown className="h-3 w-3 text-[#8E8E93]" />
              </button>
              <button
                type="button"
                onClick={onGoToBuild}
                aria-label="Add asset to strategy"
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#232326] text-[#8E8E93] hover:bg-[#27272A] hover:text-[#F5F5F7] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#262629]/60">
            {watchlistItems.map((item) => {
              const positive = item.change >= 0;
              return (
                <div
                  key={item.symbol}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AssetIcon symbol={item.symbol} size={28} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F5F7]">
                        {item.symbol}
                      </p>
                      <p className="truncate text-[11px] text-[#8E8E93]">
                        {item.name}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <MiniSparkline
                      points={item.points}
                      positive={positive}
                      width={56}
                      height={22}
                    />
                    <div className="w-[72px] text-right">
                      <p className="font-mono text-xs font-medium tabular-nums text-[#F5F5F7]">
                        {item.priceLabel}
                      </p>
                      <p
                        className={`font-mono text-[11px] tabular-nums ${
                          item.change === 0
                            ? "text-[#8E8E93]"
                            : positive
                              ? "text-[#34D399]"
                              : "text-[#E5484D]"
                        }`}
                      >
                        {item.change > 0 ? "+" : ""}
                        {item.change.toFixed(2)}%
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </aside>
    </div>
  );
}
