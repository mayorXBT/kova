"use client";

import React, { useMemo } from "react";
import {
  ArrowRight,
  BookmarkCheck,
  ExternalLink,
  Radio,
  SlidersHorizontal,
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
  CRYPTO_ASSETS,
  PUBLISHED_STRATEGIES,
  type PublishedStrategy,
} from "@/components/dashboard/kovaCatalog";
import { CADENCE_LABELS } from "@/components/dashboard/strategyTemplates";
import type { MetadataSafeEvent } from "@/hooks/useKovaVault";
import { useMarketData } from "@/hooks/useMarketData";
import { bscScanTxUrl } from "@/lib/bscTestnetAssets";
import type { SavedUserStrategy } from "@/lib/vaultStorage";

interface TemplatesViewProps {
  activeStrategyName: string;
  savedStrategies?: SavedUserStrategy[];
  embedded?: boolean;
  onOpenStrategy: (strategy: PublishedStrategy) => void;
  onCustomizeStrategy: (strategy: PublishedStrategy) => void;
  events: MetadataSafeEvent[];
  isLiveOnchain: boolean;
}

const MARKETS_TODAY: CryptoAssetSymbol[] = ["BNB", "BTC", "ETH", "SOL"];

function formatSavedDate(timestampMs: number): string {
  try {
    return new Date(timestampMs).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Saved";
  }
}

function savedToPublishedStrategy(
  saved: SavedUserStrategy,
  return1Y: number,
  sparkline: number[]
): PublishedStrategy {
  const symbolsSummary = saved.assets
    .map((a) => `${a.symbol} ${Math.round(a.weightBps / 100)}%`)
    .join(" · ");
  return {
    id: saved.id,
    name: saved.name,
    creator: "Your Vault",
    category: "Saved Strategy",
    tagline: symbolsSummary || "Custom encrypted FHE strategy on BSC Testnet.",
    about: `Saved to your Kova vault on ${formatSavedDate(saved.savedAt)}. Target weights encrypt to euint64 ciphertexts on BNB Smart Chain Testnet with ${(saved.driftBps / 100).toFixed(1)}% drift guard and ${CADENCE_LABELS[saved.cadence].toLowerCase()} rebalance cadence.`,
    vaultsCount: 0,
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

export function TemplatesView({
  activeStrategyName,
  savedStrategies = [],
  embedded = false,
  onOpenStrategy,
  onCustomizeStrategy,
  events,
  isLiveOnchain,
}: TemplatesViewProps) {
  const { mode } = usePrivacyView();
  const {
    assets: liveAssets,
    isLive: isMarketLive,
    computeRealBacktest,
  } = useMarketData();

  const liveBlueprintMetrics = useMemo(() => {
    return PUBLISHED_STRATEGIES.map((strat) => {
      const bt1Y = computeRealBacktest(strat.holdings, "1Y");
      const bt1M = computeRealBacktest(strat.holdings, "1M");
      return {
        strat,
        return1Y: bt1Y.cumulativeReturnPct,
        sparkline1M: bt1M.series,
        isPositive1M: bt1M.cumulativeReturnPct >= 0,
      };
    });
  }, [computeRealBacktest]);

  const savedStrategyItems = useMemo(() => {
    return savedStrategies.map((saved) => {
      const bt1Y = computeRealBacktest(saved.assets, "1Y");
      const bt1M = computeRealBacktest(saved.assets, "1M");
      return {
        saved,
        return1Y: bt1Y.cumulativeReturnPct,
        sparkline1M: bt1M.series,
        isPositive1M: bt1M.cumulativeReturnPct >= 0,
        asPublished: savedToPublishedStrategy(
          saved,
          bt1Y.cumulativeReturnPct,
          bt1M.series
        ),
      };
    });
  }, [savedStrategies, computeRealBacktest]);

  return (
    <div id="kova-explore-section" className="space-y-6">
      {embedded ? (
        <div className="border-t border-[#262629] pt-8">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#F5F5F7]">
            Explore strategies
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#8E8E93]">
            Browse curated confidential blueprints and your saved strategies.
            Inspect live performance or fork any setup directly into Build.
          </p>
        </div>
      ) : (
        /* Header Banner with Subtle Emerald Geometric Wireframe Diamond Accent */
        <div className="relative overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] px-6 py-5">
          <svg
            viewBox="0 0 220 120"
            className="pointer-events-none absolute right-2 top-0 h-full w-56 opacity-75"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="kovaExploreGlow" cx="72%" cy="35%" r="60%">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="220" height="120" fill="url(#kovaExploreGlow)" />
            <g stroke="#34D399" strokeOpacity="0.32" strokeWidth="1">
              <polygon points="154,10 198,60 154,110 110,60" />
              <polygon
                points="154,26 184,60 154,94 124,60"
                strokeOpacity="0.48"
              />
              <line x1="154" y1="10" x2="154" y2="110" strokeOpacity="0.22" />
              <line x1="110" y1="60" x2="198" y2="60" strokeOpacity="0.22" />
            </g>
          </svg>

          <div className="relative z-10 max-w-xl">
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#F5F5F7]">
              Explore
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#8E8E93]">
              Discover confidential FHE strategies built for BNB Chain. Inspect
              encrypted allocations, compare 3-month benchmarks, or fork any
              blueprint in Build.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* LEFT MAIN COLUMN */}
        <div className="min-w-0 flex-1 space-y-6">
          {/* Your Saved Strategies (shown when wallet has saved on-chain strategies) */}
          {savedStrategyItems.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                  Your saved strategies
                </h2>
                <span className="font-mono text-[11px] text-[#8E8E93]">
                  {savedStrategyItems.length}{" "}
                  {savedStrategyItems.length === 1 ? "strategy" : "strategies"}{" "}
                  · BSC Testnet
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {savedStrategyItems.map(
                  ({ saved, return1Y, sparkline1M, isPositive1M, asPublished }) => {
                    const isCurrent = activeStrategyName === saved.name;
                    const isPos1Y = return1Y >= 0;
                    return (
                      <div
                        key={saved.id}
                        onClick={() => onOpenStrategy(asPublished)}
                        className={`flex flex-col justify-between rounded-2xl border bg-[#171718] p-4 transition-colors cursor-pointer ${
                          isCurrent
                            ? "border-[#26543d] ring-1 ring-[#34D399]/15"
                            : "border-[#262629] hover:border-[#3A3A3F]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate font-display text-sm font-semibold text-[#F5F5F7]">
                              {saved.name}
                            </h3>
                            <p className="mt-1 font-mono text-[11px] text-[#8E8E93]">
                              {saved.assets.length}{" "}
                              {saved.assets.length === 1 ? "asset" : "assets"} ·{" "}
                              {CADENCE_LABELS[saved.cadence]}
                            </p>
                          </div>

                          <div className="flex flex-col items-end shrink-0">
                            <CipherValue
                              value={`${isPos1Y ? "+" : ""}${return1Y.toFixed(1)}%`}
                              cipherSeed={`saved-ret-${saved.id}`}
                              mode={mode}
                              size="sm"
                              showBadge={false}
                              className={
                                mode === "owner"
                                  ? isPos1Y
                                    ? "!text-[#34D399]"
                                    : "!text-[#E5484D]"
                                  : ""
                              }
                            />
                          </div>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between border-t border-[#262629] pt-3">
                          <AssetIconStack
                            symbols={saved.assets.map((a) => a.symbol)}
                            size={22}
                            max={4}
                          />

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onCustomizeStrategy(asPublished);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
                            >
                              <SlidersHorizontal className="h-3 w-3 text-[#8E8E93]" />
                              <span>Build</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenStrategy(asPublished);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11px] font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                            >
                              <span>View</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </section>
          )}

          {/* Curated Vault Blueprints Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                Curated vault blueprints
              </h2>
              <span className="font-mono text-[11px] text-[#8E8E93]">
                Click to inspect or customize
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {liveBlueprintMetrics.map(
                ({ strat, return1Y, sparkline1M, isPositive1M }) => {
                  const isCurrent = activeStrategyName === strat.name;
                  const isPos1Y = return1Y >= 0;
                  return (
                    <div
                      key={strat.id}
                      onClick={() => onOpenStrategy(strat)}
                      className={`flex flex-col justify-between rounded-2xl border bg-[#171718] p-5 transition-colors cursor-pointer ${
                        isCurrent
                          ? "border-[#52525B] ring-1 ring-white/5"
                          : "border-[#262629] hover:border-[#3A3A3F]"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-display text-sm font-semibold text-[#F5F5F7]">
                              {strat.name}
                            </h3>
                            <p className="mt-0.5 font-mono text-[11px] text-[#8E8E93]">
                              {strat.holdings.length} assets ·{" "}
                              {CADENCE_LABELS[strat.cadence]}
                            </p>
                          </div>

                          <div className="flex flex-col items-end shrink-0">
                            <MiniSparkline
                              points={sparkline1M}
                              positive={isPositive1M}
                              width={56}
                              height={20}
                            />
                            <div className="mt-1">
                              <CipherValue
                                value={`${isPos1Y ? "+" : ""}${return1Y.toFixed(1)}%`}
                                cipherSeed={`bp-ret-${strat.id}`}
                                mode={mode}
                                size="sm"
                                showBadge={false}
                                className={
                                  mode === "owner"
                                    ? isPos1Y
                                      ? "!text-[#34D399]"
                                      : "!text-[#E5484D]"
                                    : ""
                                }
                              />
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#8E8E93]">
                          {strat.tagline}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#262629] pt-3.5">
                        <AssetIconStack
                          symbols={strat.holdings.map((h) => h.symbol)}
                          size={22}
                          max={4}
                        />

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCustomizeStrategy(strat);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-3 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326] cursor-pointer"
                          >
                            <SlidersHorizontal className="h-3 w-3 text-[#8E8E93]" />
                            <span>Build</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenStrategy(strat);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F5] px-3.5 py-1.5 text-[11px] font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                          >
                            <span>View</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR (340px) */}
        <aside className="w-full space-y-4 lg:w-[340px] lg:shrink-0">
          {/* Markets Today (BNB, BTC, ETH, SOL) */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
                Markets today
              </h2>
              <span className="font-mono text-[10px] text-[#8E8E93]">
                {isMarketLive ? "Binance · 24h" : "24h"}
              </span>
            </div>

            <div className="divide-y divide-[#262629]/60">
              {MARKETS_TODAY.map((sym) => {
                const meta = CRYPTO_ASSETS[sym];
                const live = liveAssets[sym];
                const change24h = live?.change24h ?? 0;
                const priceLabel = live?.priceLabel ?? "$0.00";
                const sparkline =
                  live?.sparkline1D && live.sparkline1D.length >= 2
                    ? live.sparkline1D
                    : live?.sparkline1M ?? [1, 1];
                const isPos = change24h >= 0;
                return (
                  <div
                    key={sym}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AssetIcon symbol={sym} size={28} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F5F7]">
                          {meta.symbol}
                        </p>
                        <p className="truncate text-[11px] text-[#8E8E93]">
                          {meta.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <MiniSparkline
                        points={sparkline}
                        positive={isPos}
                        width={52}
                        height={20}
                      />
                      <div className="w-[72px] text-right font-mono tabular-nums">
                        <p className="text-xs font-medium text-[#F5F5F7]">
                          {priceLabel}
                        </p>
                        <p
                          className={`text-[11px] ${
                            change24h === 0
                              ? "text-[#8E8E93]"
                              : isPos
                                ? "text-[#34D399]"
                                : "text-[#E5484D]"
                          }`}
                        >
                          {change24h > 0 ? "+" : ""}
                          {change24h.toFixed(2)}%
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Zero-Leak Events */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F5F7]">
                <Radio className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Recent Zero-Leak Events</span>
              </span>
              <span className="font-mono text-[10px] text-[#8E8E93]">
                {isLiveOnchain ? "BSC Testnet" : "0 amounts"}
              </span>
            </div>

            {events.length === 0 ? (
              <div className="rounded-xl border border-[#262629]/80 bg-[#0F0F10] px-3.5 py-5 text-center">
                <p className="text-xs font-medium text-[#8E8E93]">
                  No on-chain vault events yet
                </p>
                <p className="mt-1 text-[11px] text-[#8E8E93]/75">
                  Deposit, split, rebalance, or run Auto-Pay to emit metadata-safe
                  VaultEvent logs.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#262629]/60">
                {events.slice(0, 5).map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] font-medium text-[#F5F5F7]">
                        {evt.eventLabel}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-[#8E8E93]">
                        <span>
                          type:{evt.eventType} · {evt.txMode}
                        </span>
                        {evt.txHash && (
                          <>
                            <span>·</span>
                            <a
                              href={bscScanTxUrl(evt.txHash)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-[#34D399] transition-colors hover:text-[#6EE7B7]"
                            >
                              <span>BscScan</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#8E8E93]">
                      {new Date(evt.timestamp * 1000).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
