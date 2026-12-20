"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import {
  ArrowLeft,
  Check,
  Lock,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import { AssetIcon } from "@/components/dashboard/AssetIcons";
import {
  CRYPTO_ASSETS,
  type BacktestTimeframe,
  type PublishedStrategy,
} from "@/components/dashboard/kovaCatalog";
import { CADENCE_LABELS } from "@/components/dashboard/strategyTemplates";
import type { ExecutionFlowKind } from "@/components/dashboard/ExecutionPreviewModal";
import { useMarketData } from "@/hooks/useMarketData";
import { deriveCipherHandle, shortenHandle } from "@/hooks/useZamaClient";
import {
  computeStrategyLivePnl,
  loadStrategyEntrySnapshots,
  recordStrategyEntrySnapshot,
  type StrategyEntrySnapshot,
} from "@/lib/vaultStorage";

interface StrategyDetailViewProps {
  strategy: PublishedStrategy;
  cUsdcBalance: number;
  unallocatedCash: number;
  totalVaultUsd: number;
  deployedSlotId?: number;
  allocatedInStrategyUsd?: number;
  hasDecryptedSession?: boolean;
  onDecryptBalances?: () => Promise<unknown>;
  onBack: () => void;
  onCustomizeInBuild: (strategy: PublishedStrategy) => void;
  onDeployAndFund: (strategy: PublishedStrategy, amountUsd?: number) => void;
  onOpenExecution: (
    flow: ExecutionFlowKind,
    initialAmount?: number,
    strategySlot?: number
  ) => void;
}

export function StrategyDetailView({
  strategy,
  cUsdcBalance,
  unallocatedCash,
  totalVaultUsd,
  deployedSlotId,
  allocatedInStrategyUsd = 0,
  hasDecryptedSession = false,
  onDecryptBalances,
  onBack,
  onCustomizeInBuild,
  onDeployAndFund,
  onOpenExecution,
}: StrategyDetailViewProps) {
  const { mode } = usePrivacyView();
  const isPublic = mode === "public";
  const { address: walletAddress } = useAccount();
  const {
    assets: liveAssets,
    isLive: isMarketLive,
    computeRealBacktest,
    computeRealComparison3M,
  } = useMarketData();

  const [entrySnapshot, setEntrySnapshot] = useState<
    StrategyEntrySnapshot | undefined
  >(() =>
    deployedSlotId !== undefined
      ? loadStrategyEntrySnapshots(walletAddress)[deployedSlotId]
      : undefined
  );

  useEffect(() => {
    if (deployedSlotId === undefined || !walletAddress) {
      setEntrySnapshot(undefined);
      return;
    }
    const existing = loadStrategyEntrySnapshots(walletAddress)[deployedSlotId];
    if (existing) {
      setEntrySnapshot(existing);
      return;
    }
    if (allocatedInStrategyUsd > 0 && Object.keys(liveAssets).length > 0) {
      const updated = recordStrategyEntrySnapshot(
        walletAddress,
        deployedSlotId,
        strategy.holdings,
        liveAssets
      );
      setEntrySnapshot(updated[deployedSlotId]);
    }
  }, [
    walletAddress,
    deployedSlotId,
    allocatedInStrategyUsd,
    liveAssets,
    strategy.holdings,
  ]);

  const livePnl = useMemo(() => {
    if (deployedSlotId === undefined || allocatedInStrategyUsd <= 0) {
      return null;
    }
    return computeStrategyLivePnl(
      allocatedInStrategyUsd,
      strategy.holdings,
      entrySnapshot,
      liveAssets
    );
  }, [
    deployedSlotId,
    allocatedInStrategyUsd,
    strategy.holdings,
    entrySnapshot,
    liveAssets,
  ]);

  const [timeframe, setTimeframe] = useState<BacktestTimeframe>("1Y");
  const [ticketTab, setTicketTab] = useState<"fund" | "withdraw" | "deposit">(
    "fund"
  );
  const [amountInput, setAmountInput] = useState(() =>
    unallocatedCash > 0 ? String(Math.floor(unallocatedCash * 0.5)) : "500"
  );
  const [copiedShare, setCopiedShare] = useState(false);

  const backtest = useMemo(
    () => computeRealBacktest(strategy.holdings, timeframe),
    [computeRealBacktest, strategy.holdings, timeframe]
  );

  const backtest1Y = useMemo(
    () => computeRealBacktest(strategy.holdings, "1Y"),
    [computeRealBacktest, strategy.holdings]
  );

  const comparison = useMemo(
    () => computeRealComparison3M(strategy.holdings),
    [computeRealComparison3M, strategy.holdings]
  );

  const isReturnPos = backtest.cumulativeReturnPct >= 0;
  const chartStroke = isReturnPos ? "#34D399" : "#E5484D";

  // Main performance SVG path
  const mainChart = useMemo(() => {
    const pts = backtest.series;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(0.01, max - min);
    const w = 680;
    const h = 200;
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

  const TIMEFRAME_RETURN_LABEL: Record<BacktestTimeframe, string> = {
    "1D": "1-day return",
    "1W": "1-week return",
    "1M": "1-month return",
    "3M": "3-month return",
    "1Y": "1-year return",
    "5Y": "5-year return",
    ALL: "All-time return",
  };

  // Active timeframe mini sparkline path for the right-sidebar return card
  const sparkPathActive = useMemo(() => {
    const pts = backtest.series;
    if (pts.length < 2) return "";
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(0.01, max - min);
    const w = 290;
    const h = 38;
    const pad = 3;
    return pts
      .map((v, i) => {
        const x = (i / Math.max(1, pts.length - 1)) * w;
        const y = h - pad - ((v - min) / span) * (h - pad * 2);
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [backtest.series]);
  const activeReturnLabel = TIMEFRAME_RETURN_LABEL[timeframe];

  // 3-month comparison multi-line SVG paths
  const comparisonSvg = useMemo(() => {
    const allVals = [
      ...comparison.strategySeries,
      ...comparison.bnbSeries,
      ...comparison.btcSeries,
      0,
    ];
    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    const span = Math.max(1, max - min);
    const w = 680;
    const h = 172;
    const padTop = 14;
    const padBottom = 14;

    const buildPath = (series: number[]) =>
      series
        .map((v, i) => {
          const x = (i / Math.max(1, series.length - 1)) * w;
          const y =
            h - padBottom - ((v - min) / span) * (h - padTop - padBottom);
          return `${i === 0 ? "M" : "L"} ${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");

    const zeroY =
      h - padBottom - ((0 - min) / span) * (h - padTop - padBottom);

    return {
      strategyPath: buildPath(comparison.strategySeries),
      bnbPath: buildPath(comparison.bnbSeries),
      btcPath: buildPath(comparison.btcSeries),
      zeroY,
    };
  }, [comparison]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/app?strategy=${strategy.id}`
      );
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      setCopiedShare(false);
    }
  };

  const isDeployed = typeof deployedSlotId === "number";

  const handleTicketSubmit = () => {
    const parsed = Math.max(0, Number(amountInput) || 0);
    const amountArg = parsed > 0 ? parsed : undefined;
    if (ticketTab === "fund") {
      if (isDeployed) {
        onOpenExecution("allocate", amountArg, deployedSlotId);
      } else {
        onDeployAndFund(strategy, amountArg);
      }
    } else if (ticketTab === "withdraw") {
      if (isDeployed) {
        onOpenExecution("deallocate", amountArg, deployedSlotId);
      } else {
        onOpenExecution("withdraw", amountArg);
      }
    } else {
      onOpenExecution("deposit", amountArg);
    }
  };

  const returnCipherHandle = shortenHandle(
    deriveCipherHandle(`detail-ret-${strategy.id}-${timeframe}`)
  );

  return (
    <div className="space-y-5">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[#262629] bg-[#171718] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-[#3A3A3F] hover:bg-[#232326] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#8E8E93]" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCustomizeInBuild(strategy)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#1A2F26] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#34D399]" />
            <span>Customize in Build</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#262629] bg-[#171718] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
          >
            {copiedShare ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-[#8E8E93]" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* LEFT COLUMN */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* Strategy Header + Performance Chart Card */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="p-5 sm:p-6">
              {/* Title + Metadata Strip */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#262629]/80 pb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-[#262629] bg-[#0F0F10] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      {strategy.category}
                    </span>
                    <span className="rounded-md border border-[#26543d]/60 bg-[#14231c] px-2 py-0.5 font-mono text-[10px] text-[#34D399]">
                      BSC Testnet
                    </span>
                  </div>
                  <h1 className="mt-2 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#F5F5F7]">
                    {strategy.name}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div>
                    <p className="text-[11px] text-[#8E8E93]">Type</p>
                    <p className="mt-0.5 font-medium text-[#F5F5F7]">
                      {strategy.creator === "Your Vault"
                        ? "Saved Strategy"
                        : "Curated Blueprint"}
                    </p>
                  </div>
                  <div className="h-7 w-px bg-[#262629]" />
                  <div>
                    <p className="text-[11px] text-[#8E8E93]">Assets</p>
                    <p className="mt-0.5 font-mono font-medium tabular-nums text-[#F5F5F7]">
                      {strategy.holdings.length}
                    </p>
                  </div>
                  <div className="h-7 w-px bg-[#262629]" />
                  <div>
                    <p className="text-[11px] text-[#8E8E93]">Cadence</p>
                    <p className="mt-0.5 font-mono font-medium text-[#F5F5F7]">
                      {CADENCE_LABELS[strategy.cadence]}
                    </p>
                  </div>
                </div>
              </div>

              {/* Return Headline */}
              <div className="mt-5 flex items-baseline gap-2.5">
                {isPublic ? (
                  <span className="inline-flex items-center gap-2 font-mono text-2xl font-semibold tabular-nums text-[#F59E0B]">
                    <Lock className="h-4 w-4" />
                    <span>{returnCipherHandle}</span>
                  </span>
                ) : (
                  <span
                    className={`font-display text-3xl font-semibold tabular-nums tracking-tight ${
                      isReturnPos ? "text-[#34D399]" : "text-[#E5484D]"
                    }`}
                  >
                    {isReturnPos ? "+" : ""}
                    {backtest.cumulativeReturnPct.toFixed(2)}%
                  </span>
                )}
                <span className="text-xs text-[#8E8E93]">
                  {backtest.periodLabel}
                </span>
              </div>

              {/* Big Area Chart */}
              <div className="mt-4">
                {isPublic ? (
                  <div className="relative flex h-52 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-[#F59E0B]/20 bg-[#0F0F10]/70">
                    <svg
                      viewBox="0 0 680 200"
                      className="absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <line
                        x1="0"
                        y1="100"
                        x2="680"
                        y2="100"
                        stroke="#F59E0B"
                        strokeWidth="1.75"
                        strokeDasharray="6 6"
                        strokeOpacity="0.65"
                      />
                    </svg>
                    <div className="relative z-10 inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/30 bg-[#171718]/95 px-3.5 py-1.5 font-mono text-[11px] text-[#F59E0B]">
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        Vault return curve encrypted · {returnCipherHandle}
                      </span>
                    </div>
                  </div>
                ) : (
                  <svg
                    viewBox="0 0 680 200"
                    className="h-52 w-full overflow-visible"
                    preserveAspectRatio="none"
                    aria-label={`${strategy.name} performance chart`}
                  >
                    <defs>
                      <linearGradient
                        id={`kovaDetailArea-${strategy.id}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={chartStroke}
                          stopOpacity="0.24"
                        />
                        <stop
                          offset="85%"
                          stopColor={chartStroke}
                          stopOpacity="0.02"
                        />
                        <stop
                          offset="100%"
                          stopColor={chartStroke}
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d={mainChart.areaPath}
                      fill={`url(#kovaDetailArea-${strategy.id})`}
                    />
                    <path
                      d={mainChart.linePath}
                      fill="none"
                      stroke={chartStroke}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <circle
                      cx={mainChart.last.x}
                      cy={mainChart.last.y}
                      r="4"
                      fill={chartStroke}
                    />
                  </svg>
                )}
              </div>

              {/* Timeframe Tabs */}
              <div className="mt-4 flex items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Strategy chart timeframe"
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

            {/* 3-Column Real Backtest Metrics Row (1Y Return, CAGR, Max Drawdown) */}
            <div className="grid grid-cols-1 divide-y divide-[#262629] border-t border-[#262629] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-4 sm:px-6">
                <p className="text-[11px] text-[#8E8E93]">1-year return</p>
                <div className="mt-1">
                  {isPublic ? (
                    <CipherValue
                      value={`${backtest1Y.cumulativeReturnPct >= 0 ? "+" : ""}${backtest1Y.cumulativeReturnPct.toFixed(1)}%`}
                      cipherSeed={`detail-1y-${strategy.id}`}
                      mode={mode}
                      size="md"
                      showBadge={false}
                    />
                  ) : (
                    <p
                      className={`font-mono text-lg font-semibold tabular-nums ${
                        backtest1Y.cumulativeReturnPct >= 0
                          ? "text-[#34D399]"
                          : "text-[#E5484D]"
                      }`}
                    >
                      {backtest1Y.cumulativeReturnPct >= 0 ? "+" : ""}
                      {backtest1Y.cumulativeReturnPct.toFixed(1)}%
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-4 sm:px-6">
                <p className="text-[11px] text-[#8E8E93]">Annualized (CAGR)</p>
                <div className="mt-1">
                  {isPublic ? (
                    <CipherValue
                      value={`${backtest.avgAnnualReturnPct >= 0 ? "+" : ""}${backtest.avgAnnualReturnPct.toFixed(1)}%`}
                      cipherSeed={`detail-cagr-${strategy.id}`}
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

              <div className="px-5 py-4 sm:px-6">
                <p className="text-[11px] text-[#8E8E93]">Max drawdown</p>
                <div className="mt-1">
                  {isPublic ? (
                    <CipherValue
                      value={`${backtest.worstDeclinePct.toFixed(1)}%`}
                      cipherSeed={`detail-dd-${strategy.id}`}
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
            </div>
          </section>

          {/* About This Strategy */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5 sm:p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
              About this strategy
            </h2>
            <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-[#8E8E93]">
              {strategy.about}
            </p>
          </section>

          {/* Target Allocation Card (10px multi-segment bar + Holdings Table) */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="px-5 pt-5 pb-4 sm:px-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                  Target allocation
                </h2>
                <span className="font-mono text-[11px] text-[#8E8E93]">
                  {strategy.holdings.length > 0
                    ? `${strategy.holdings.length} ${strategy.holdings.length === 1 ? "asset" : "assets"} · 10,000 bps`
                    : "Encrypted · euint64"}
                </span>
              </div>

              {/* 10px Multi-Segment Colored Allocation Bar */}
              {strategy.holdings.length > 0 ? (
                <div className="mt-4 flex h-2.5 w-full gap-0.5 overflow-hidden">
                  {strategy.holdings.map((h) => {
                    const info = CRYPTO_ASSETS[h.symbol];
                    const pct = h.weightBps / 100;
                    return (
                      <div
                        key={h.symbol}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: info.color,
                        }}
                        className="h-full rounded-[3px] transition-all duration-300"
                        title={`${info.symbol}: ${pct.toFixed(1)}%`}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-3 text-xs">
                  <div className="flex items-center gap-2 text-[#A1A1AA]">
                    <Lock className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>
                      Target weights are encrypted on-chain (
                      <span className="font-mono">euint64 · ••••</span>).
                      {hasDecryptedSession
                        ? " Fund this slot or edit in Build to view per-asset weights."
                        : " Sign EIP-712 decrypt to reveal your slot weights."}
                    </span>
                  </div>
                  {!hasDecryptedSession && onDecryptBalances && (
                    <button
                      type="button"
                      onClick={() => void onDecryptBalances()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11px] font-semibold text-[#111112] hover:bg-white cursor-pointer"
                    >
                      <span>Decrypt weights</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Clean Holdings Table */}
            {strategy.holdings.length > 0 && (
              <div className="overflow-x-auto border-t border-[#262629]/80">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#262629]/70 text-[11px] font-medium text-[#8E8E93]">
                    <th className="px-5 py-2.5 font-medium sm:px-6">Holding</th>
                    <th className="px-3 py-2.5 text-right font-medium">Price</th>
                    <th className="px-3 py-2.5 text-right font-medium">24h</th>
                    <th className="px-5 py-2.5 text-right font-medium sm:px-6">
                      Weight
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262629]/60">
                  {strategy.holdings.map((h) => {
                    const info = CRYPTO_ASSETS[h.symbol];
                    const live = liveAssets[h.symbol];
                    const priceLabel = live?.priceLabel ?? info.priceLabel;
                    const change24h = live?.change24h ?? info.change24h;
                    const isPos = change24h >= 0;
                    const pct = (h.weightBps / 100).toFixed(2);
                    return (
                      <tr
                        key={h.symbol}
                        className="transition-colors hover:bg-[#232326]/45"
                      >
                        <td className="px-5 py-3 sm:px-6">
                          <div className="flex items-center gap-3">
                            <AssetIcon symbol={h.symbol} size={28} />
                            <div>
                              <p className="font-semibold text-[#F5F5F7]">
                                {info.symbol}
                              </p>
                              <p className="text-[11px] text-[#8E8E93]">
                                {info.name}
                              </p>
                            </div>
                          </div>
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
                        <td className="px-5 py-3 text-right sm:px-6">
                          <div className="inline-flex items-center justify-end gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: info.color }}
                            />
                            <CipherValue
                              value={`${pct}%`}
                              cipherSeed={`detail-wt-${strategy.id}-${h.symbol}`}
                              mode={mode}
                              size="sm"
                              showBadge={false}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
          </section>

          {/* Strategy Comparisons Card */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                  Strategy Comparisons
                </h2>
                <p className="mt-0.5 text-xs text-[#8E8E93]">
                  How it compares against BNB &amp; Bitcoin over the last 3
                  months
                </p>
              </div>
              {isMarketLive && (
                <span className="shrink-0 font-mono text-[10px] text-[#8E8E93]">
                  Binance 90D
                </span>
              )}
            </div>

            {/* Multi-Line Comparison Chart */}
            <div className="mt-5">
              <svg
                viewBox="0 0 680 172"
                className="h-44 w-full overflow-visible"
                preserveAspectRatio="none"
                aria-label="3-month strategy comparison chart"
              >
                {/* Baseline 0% */}
                <line
                  x1="0"
                  y1={comparisonSvg.zeroY}
                  x2="680"
                  y2={comparisonSvg.zeroY}
                  stroke="#262629"
                  strokeWidth="1"
                />
                {/* Bitcoin (Gray Dashed) */}
                <path
                  d={comparisonSvg.btcPath}
                  fill="none"
                  stroke="#8E8E93"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                  vectorEffect="non-scaling-stroke"
                />
                {/* BNB (Emerald Dashed) */}
                <path
                  d={comparisonSvg.bnbPath}
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="1.6"
                  strokeDasharray="5 4"
                  vectorEffect="non-scaling-stroke"
                />
                {/* Strategy (Crisp White Solid) */}
                <path
                  d={comparisonSvg.strategyPath}
                  fill="none"
                  stroke="#F5F5F7"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            {/* Comparison Legend */}
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#262629] pt-4 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs text-[#F5F5F7]">
                  <span className="h-0.5 w-4 rounded-full bg-[#F5F5F7]" />
                  <span>Strategy</span>
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    comparison.strategyDelta >= 0
                      ? "text-[#34D399]"
                      : "text-[#E5484D]"
                  }`}
                >
                  {comparison.strategyDelta >= 0 ? "+" : ""}
                  {comparison.strategyDelta.toFixed(2)}%
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs text-[#8E8E93]">
                  <span className="w-4 border-t-2 border-dashed border-[#34D399]" />
                  <span>BNB</span>
                </span>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    comparison.bnbDelta >= 0
                      ? "text-[#34D399]"
                      : "text-[#E5484D]"
                  }`}
                >
                  {comparison.bnbDelta >= 0 ? "+" : ""}
                  {comparison.bnbDelta.toFixed(2)}%
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs text-[#8E8E93]">
                  <span className="w-4 border-t-2 border-dashed border-[#8E8E93]" />
                  <span>Bitcoin</span>
                </span>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    comparison.btcDelta >= 0
                      ? "text-[#34D399]"
                      : "text-[#E5484D]"
                  }`}
                >
                  {comparison.btcDelta >= 0 ? "+" : ""}
                  {comparison.btcDelta.toFixed(2)}%
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* STICKY RIGHT SIDEBAR (340px) */}
        <aside className="w-full space-y-4 lg:sticky lg:top-20 lg:w-[340px] lg:shrink-0">
          {/* Performance + Rebalance Details Card */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            {/* Top Tinted Return & Mini Sparkline Panel (synced with selected timeframe) */}
            <div
              className={`p-5 ${
                isPublic
                  ? "bg-gradient-to-b from-[#F59E0B]/[0.07] to-transparent"
                  : isReturnPos
                    ? "bg-gradient-to-b from-[#34D399]/[0.11] to-transparent"
                    : "bg-gradient-to-b from-[#E5484D]/[0.09] to-transparent"
              }`}
            >
              <p className="text-xs font-medium text-[#8E8E93]">
                {activeReturnLabel}
              </p>

              {isPublic ? (
                <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xl font-semibold text-[#F59E0B]">
                  <Lock className="h-4 w-4" />
                  <span>{returnCipherHandle}</span>
                </p>
              ) : (
                <p
                  className={`mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums ${
                    isReturnPos ? "text-[#34D399]" : "text-[#E5484D]"
                  }`}
                >
                  {isReturnPos ? "+" : ""}
                  {backtest.cumulativeReturnPct.toFixed(2)}%
                </p>
              )}

              {!isPublic && sparkPathActive && (
                <svg
                  viewBox="0 0 290 38"
                  className="mt-3 h-9 w-full overflow-visible"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d={sparkPathActive}
                    fill="none"
                    stroke={isReturnPos ? "#34D399" : "#E5484D"}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}

              {/* 2-Column Compact Stat Row */}
              <div className="mt-4 grid grid-cols-2 divide-x divide-[#262629] border-t border-[#262629]/70 pt-3.5">
                <div className="pr-3">
                  <p className="text-[11px] text-[#8E8E93]">
                    {isDeployed ? "Your invested" : "Vault Cash"}
                  </p>
                  <div className="mt-1">
                    <CipherValue
                      value={`$${(isDeployed
                        ? allocatedInStrategyUsd
                        : unallocatedCash
                      ).toLocaleString("en-US", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2,
                      })}`}
                      cipherSeed={`card-inv-${strategy.id}-${allocatedInStrategyUsd}-${unallocatedCash}`}
                      mode={mode}
                      size="sm"
                      showBadge={false}
                    />
                  </div>
                </div>
                <div className="pl-3.5">
                  <p className="text-[11px] text-[#8E8E93]">On-chain slot</p>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#F5F5F7]">
                    {isDeployed ? `Slot #${deployedSlotId + 1}` : "Blueprint"}
                  </p>
                </div>
              </div>

              {/* Live Since-Entry Value & Unrealized P&L */}
              {livePnl && (
                <div className="mt-3 grid grid-cols-2 divide-x divide-[#262629] border-t border-[#262629]/70 pt-3">
                  <div className="pr-3">
                    <p className="text-[11px] text-[#8E8E93]">Current value</p>
                    <div className="mt-1">
                      <CipherValue
                        value={`$${livePnl.currentValueUsd.toLocaleString(
                          "en-US",
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }
                        )}`}
                        cipherSeed={`card-cur-${strategy.id}-${livePnl.currentValueUsd.toFixed(2)}`}
                        mode={mode}
                        size="sm"
                        showBadge={false}
                      />
                    </div>
                  </div>
                  <div className="pl-3.5">
                    <p className="text-[11px] text-[#8E8E93]">
                      Since entry P&amp;L
                    </p>
                    {isPublic ? (
                      <p className="mt-1 font-mono text-xs font-semibold text-[#F59E0B]">
                        euint64
                      </p>
                    ) : (
                      <p
                        className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                          Math.abs(livePnl.pnlUsd) < 0.005
                            ? "text-[#A1A1AA]"
                            : livePnl.pnlUsd > 0
                              ? "text-[#34D399]"
                              : "text-[#E5484D]"
                        }`}
                      >
                        {Math.abs(livePnl.pnlUsd) < 0.005
                          ? "$0.00 (0.00%)"
                          : `${livePnl.pnlUsd > 0 ? "+" : "-"}$${Math.abs(
                              livePnl.pnlUsd
                            ).toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })} (${livePnl.pnlUsd > 0 ? "+" : ""}${livePnl.pnlPct.toFixed(
                              2
                            )}%)`}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clean 3-Row Rebalance & Privacy Details */}
            <dl className="divide-y divide-[#262629]/70 border-t border-[#262629] px-5 py-1 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#8E8E93]">Rebalance</dt>
                <dd className="font-medium text-[#F5F5F7]">
                  {CADENCE_LABELS[strategy.cadence]} ·{" "}
                  {(strategy.driftBps / 100).toFixed(1)}% drift
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#8E8E93]">Automation</dt>
                <dd className="font-medium text-[#F5F5F7]">
                  Blind FHE + IF / ELSE
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#8E8E93]">Privacy</dt>
                <dd className="font-medium text-[#34D399]">
                  Zama FHEVM · Zero MEV
                </dd>
              </div>
            </dl>
          </section>

          {/* Fund | Withdraw | Deposit Tabbed Ticket */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
            <div className="flex items-center gap-5 border-b border-[#262629]">
              <button
                type="button"
                onClick={() => setTicketTab("fund")}
                className={`pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  ticketTab === "fund"
                    ? "border-b-2 border-[#F5F5F7] text-[#F5F5F7]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Fund
              </button>
              <button
                type="button"
                onClick={() => setTicketTab("withdraw")}
                className={`pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  ticketTab === "withdraw"
                    ? "border-b-2 border-[#F5F5F7] text-[#F5F5F7]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Withdraw
              </button>
              <button
                type="button"
                onClick={() => setTicketTab("deposit")}
                className={`pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  ticketTab === "deposit"
                    ? "border-b-2 border-[#F5F5F7] text-[#F5F5F7]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                Deposit
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-[#262629] bg-[#0F0F10] px-3.5 py-3">
                <div className="flex items-center justify-between text-[11px] text-[#8E8E93]">
                  <span>
                    {ticketTab === "fund"
                      ? "Fund from Vault Cash"
                      : ticketTab === "withdraw"
                        ? isDeployed
                          ? "Deallocate to Vault Cash"
                          : "Withdraw from Vault"
                        : "Deposit to Vault Cash"}
                  </span>
                  <span className="font-mono">cUSDC</span>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="font-mono text-xl text-[#8E8E93]">$</span>
                  <input
                    type="number"
                    min="0"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    aria-label="Strategy ticket USD amount"
                    className="w-full bg-transparent font-mono text-2xl font-semibold tabular-nums text-[#F5F5F7] focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick-Amount Pills */}
              {ticketTab === "fund" && unallocatedCash > 0 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: "25%", pct: 0.25 },
                    { label: "50%", pct: 0.5 },
                    { label: "75%", pct: 0.75 },
                    { label: "Max", pct: 1 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        setAmountInput(
                          String(
                            Math.floor(unallocatedCash * item.pct * 100) / 100
                          )
                        )
                      }
                      className="rounded-lg border border-[#262629] bg-[#0F0F10] py-1.5 font-mono text-[11px] tabular-nums text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-1.5">
                  {[50, 100, 500, 1000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountInput(String(amt))}
                      className="rounded-lg border border-[#262629] bg-[#0F0F10] py-1.5 font-mono text-[11px] tabular-nums text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      ${amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleTicketSubmit}
                className="w-full rounded-full bg-[#F4F4F5] py-2.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
              >
                {ticketTab === "fund"
                  ? isDeployed
                    ? "Fund from Vault"
                    : "Deploy & Fund from Vault"
                  : ticketTab === "withdraw"
                    ? isDeployed
                      ? "Move to Vault Cash"
                      : "Withdraw"
                    : "Deposit to Vault"}
              </button>

              {/* Footer: live contextual balance */}
              <div className="space-y-1.5 border-t border-[#262629]/80 pt-3 text-[11px] text-[#8E8E93]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <AssetIcon symbol="cUSDC" size={16} />
                    <span>
                      {ticketTab === "fund"
                        ? "Vault Cash available"
                        : ticketTab === "withdraw"
                          ? isDeployed
                            ? "Invested in strategy"
                            : "Vault balance"
                          : "Wallet cUSDC"}
                    </span>
                  </span>
                  <CipherValue
                    value={`$${(ticketTab === "fund"
                      ? unallocatedCash
                      : ticketTab === "withdraw"
                        ? isDeployed
                          ? allocatedInStrategyUsd
                          : totalVaultUsd
                        : cUsdcBalance
                    ).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`}
                    cipherSeed={`detail-bal-${ticketTab}-${unallocatedCash}-${allocatedInStrategyUsd}-${cUsdcBalance}`}
                    mode={mode}
                    size="sm"
                    showBadge={false}
                  />
                </div>
                {isDeployed && ticketTab === "fund" && (
                  <div className="flex items-center justify-between text-[11px] text-[#6E6E73]">
                    <span>Currently in strategy</span>
                    <CipherValue
                      value={`$${allocatedInStrategyUsd.toLocaleString(
                        "en-US",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }
                      )}`}
                      cipherSeed={`detail-alloc-${deployedSlotId}-${allocatedInStrategyUsd}`}
                      mode={mode}
                      size="sm"
                      showBadge={false}
                    />
                  </div>
                )}
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
