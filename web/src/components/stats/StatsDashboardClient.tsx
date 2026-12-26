"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import type { ProtocolStatsPayload } from "@/app/api/stats/route";
import {
  AnimatedOrangeShieldIcon,
  HoverActivityIcon,
  HoverBellIcon,
  HoverFuelIcon,
  HoverLockIcon,
  HoverUsersIcon,
} from "@/components/stats/AnimatedAnalyticsIcons";

type ChartWindow = "7D" | "30D" | "1M";
type BreakdownUnit = "pct" | "count";

const ACTION_SLICE_COLORS = [
  "#FA7029", // Signal Orange (primary)
  "#10B981", // Emerald
  "#A38E52", // Muted Gold
  "#9E431E", // Burnt Sienna
  "#60A5FA", // Sky
  "#9333EA", // Purple
  "#4F46E5", // Indigo
  "#0284C7", // Ocean
  "#71717A", // Slate
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildPieSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function formatUsdCompact(val: number): string {
  if (!Number.isFinite(val)) return "$0";
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function DeltaPill({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const tone =
    value > 0
      ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]"
      : value < 0
        ? "border-[#E5484D]/30 bg-[#E5484D]/10 text-[#FCA5A5]"
        : "border-[#262629] bg-[#1A1A1E] text-[#8E8E93]";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 landing-mono text-[10.5px] font-medium tabular-nums ${tone}`}
    >
      {label}
    </span>
  );
}

export function StatsDashboardClient() {
  const [stats, setStats] = useState<ProtocolStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartWindow, setChartWindow] = useState<ChartWindow>("7D");
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [breakdownUnit, setBreakdownUnit] = useState<BreakdownUnit>("pct");
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const barsContainerRef = useRef<HTMLDivElement | null>(null);

  const loadStats = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load stats");
      const data = (await res.json()) as ProtocolStatsPayload;
      setStats(data);
    } catch {
      setError("Unable to reach RPC right now. Try refreshing.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStats(false);
  }, [loadStats]);

  // Subtle staggered card entrance on initial data load
  useEffect(() => {
    if (loading || !rootRef.current) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".kova-stat-card",
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          stagger: 0.05,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, rootRef);

    return () => ctx.revert();
  }, [loading]);

  const activeSeries = useMemo(() => {
    if (!stats) return [];
    return stats.activitySeries?.[chartWindow] ?? stats.dailyActivity ?? [];
  }, [stats, chartWindow]);

  const windowTotal = useMemo(
    () => activeSeries.reduce((sum, item) => sum + item.count, 0),
    [activeSeries]
  );

  const maxDaily = useMemo(
    () => Math.max(1, ...activeSeries.map((d) => d.count)),
    [activeSeries]
  );

  // Smooth bar grow animation whenever timeframe changes
  useEffect(() => {
    if (loading || !barsContainerRef.current) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".kova-bar-fill",
        { scaleY: 0, transformOrigin: "bottom center" },
        {
          scaleY: 1,
          duration: 0.42,
          stagger: chartWindow === "7D" ? 0.035 : 0.012,
          ease: "power3.out",
        }
      );
    }, barsContainerRef);

    return () => ctx.revert();
  }, [chartWindow, loading, activeSeries.length]);

  const breakdownRows = useMemo(() => {
    if (!stats) return [];
    const raw = [
      { key: "deposits", label: "DEPOSITS", count: stats.breakdown.deposits },
      { key: "withdrawals", label: "WITHDRAWALS", count: stats.breakdown.withdrawals },
      { key: "strategiesSaved", label: "STRATEGIES", count: stats.breakdown.strategiesSaved },
      { key: "strategyFundings", label: "ALLOCATIONS", count: stats.breakdown.strategyFundings },
      { key: "blindRebalances", label: "REBALANCES", count: stats.breakdown.blindRebalances },
      { key: "salarySplits", label: "SALARY SPLITS", count: stats.breakdown.salarySplits },
      { key: "autoPay", label: "AUTO-PAY", count: stats.breakdown.autoPay },
      { key: "ifElseRules", label: "IF / ELSE RULES", count: stats.breakdown.ifElseRules },
      { key: "principalFloor", label: "PROFIT FLOOR", count: stats.breakdown.principalFloor },
    ].sort((a, b) => b.count - a.count);

    const total = raw.reduce((sum, item) => sum + item.count, 0);
    return raw.map((item, idx) => ({
      ...item,
      color: ACTION_SLICE_COLORS[idx % ACTION_SLICE_COLORS.length],
      pct: total > 0 ? Math.round((item.count / total) * 100) : 0,
      exactShare: total > 0 ? item.count / total : 0,
    }));
  }, [stats]);

  const pieSlices = useMemo(() => {
    const active = breakdownRows.filter((r) => r.count > 0);
    if (active.length === 0) return [];
    let angle = 0;
    return active.map((row) => {
      const sweep = row.exactShare * 360;
      const startAngle = angle;
      const endAngle = angle + sweep;
      angle = endAngle;
      return {
        ...row,
        startAngle,
        endAngle,
        isFullCircle: active.length === 1,
      };
    });
  }, [breakdownRows]);

  const hoveredPoint =
    hoveredBarIdx !== null ? activeSeries[hoveredBarIdx] : null;
  const hoveredSlice =
    hoveredSliceKey !== null
      ? breakdownRows.find((r) => r.key === hoveredSliceKey) ?? null
      : null;

  return (
    <main
      ref={rootRef}
      className="relative mx-auto max-w-[1200px] px-5 pb-24 pt-5 sm:px-8 sm:pt-7"
    >
      {/* Subtle Ambient Signal Orange Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[300px] w-[680px] max-w-full -translate-x-1/2 rounded-full opacity-[0.16] blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, #FA7029 0%, rgba(250, 112, 41, 0) 70%)",
        }}
      />

      {/* Clean Minimal Top Bar: Kova Analytics on Left, Refresh on Right */}
      <div className="flex items-center justify-between gap-4 border-b border-[#232326] pb-7">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] text-[#F5F5F7] sm:text-[36px]">
            Kova <span className="text-[#FA7029]">Analytics</span>
          </h1>
          <p className="mt-1.5 text-[13.5px] text-[#8E8E93]">
            Aggregate confidential vault activity, zero individual exposure.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStats(true)}
          disabled={refreshing || loading}
          className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-[#262629] bg-[#141416] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-all hover:border-[#FA7029]/45 hover:bg-[#1A1A1E] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#8E8E93] transition-transform duration-300 group-hover:rotate-90 group-hover:text-[#FA7029] ${
              refreshing ? "animate-spin text-[#FA7029]" : ""
            }`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-2xl border border-[#E5484D]/35 bg-[#E5484D]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Top 4 Bento KPI Cards */}
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Shielded TVL */}
        <div className="kova-stat-card group min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-5 transition-colors hover:border-[#34343B]">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Shielded TVL</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#232326] bg-[#17171A] text-[#FA7029] transition-colors group-hover:border-[#FA7029]/40">
              <HoverLockIcon size={15} />
            </span>
          </div>
          {loading ? (
            <div className="mt-4 h-9 w-28 animate-pulse rounded-lg bg-[#202024]" />
          ) : (
            <div className="mt-3 flex flex-wrap items-baseline gap-2">
              <p className="landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                {formatUsdCompact(stats?.shieldedTvlUsd ?? 0)}
              </p>
              <DeltaPill
                value={stats?.deltas?.tvl24hPct ?? 0}
                label={`${(stats?.deltas?.tvl24hPct ?? 0) > 0 ? "+" : ""}${(stats?.deltas?.tvl24hPct ?? 0).toFixed(1)}% 24h`}
              />
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            Aggregate cUSDC shielded pool
          </p>
        </div>

        {/* 2. Connected Wallets */}
        <div className="kova-stat-card group min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-5 transition-colors hover:border-[#34343B]">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Connected Wallets</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#232326] bg-[#17171A] text-[#FA7029] transition-colors group-hover:border-[#FA7029]/40">
              <HoverUsersIcon size={15} />
            </span>
          </div>
          {loading ? (
            <div className="mt-4 h-9 w-20 animate-pulse rounded-lg bg-[#202024]" />
          ) : (
            <div className="mt-3 flex flex-wrap items-baseline gap-2">
              <p className="landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                {(stats?.uniqueConnectedWallets ?? 0).toLocaleString()}
              </p>
              <DeltaPill
                value={stats?.deltas?.wallets24h ?? 0}
                label={`+${(stats?.deltas?.wallets24h ?? 0).toLocaleString()} today`}
              />
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            {stats
              ? `${stats.activeVaultsOnchain} unique vaults on-chain`
              : "Tracked via one-way vaultHash"}
          </p>
        </div>

        {/* 3. Encrypted Actions */}
        <div className="kova-stat-card group min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-5 transition-colors hover:border-[#34343B]">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Encrypted Actions</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#232326] bg-[#17171A] text-[#FA7029] transition-colors group-hover:border-[#FA7029]/40">
              <HoverActivityIcon size={15} />
            </span>
          </div>
          {loading ? (
            <div className="mt-4 h-9 w-20 animate-pulse rounded-lg bg-[#202024]" />
          ) : (
            <div className="mt-3 flex flex-wrap items-baseline gap-2">
              <p className="landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                {(stats?.totalEncryptedTxs ?? 0).toLocaleString()}
              </p>
              <DeltaPill
                value={
                  stats?.deltas?.actionsDeltaPct !== null &&
                  stats?.deltas?.actionsDeltaPct !== undefined
                    ? stats.deltas.actionsDeltaPct
                    : (stats?.deltas?.actions24h ?? 0)
                }
                label={
                  stats?.deltas?.actionsDeltaPct !== null &&
                  stats?.deltas?.actionsDeltaPct !== undefined
                    ? `${stats.deltas.actionsDeltaPct > 0 ? "+" : ""}${stats.deltas.actionsDeltaPct.toFixed(1)}% 24h`
                    : `+${(stats?.deltas?.actions24h ?? 0).toLocaleString()} today`
                }
              />
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            Confirmed FHE vault operations
          </p>
        </div>

        {/* 4. Linked Alerts */}
        <div className="kova-stat-card group min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-5 transition-colors hover:border-[#34343B]">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Instant Alerts</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#232326] bg-[#17171A] text-[#FA7029] transition-colors group-hover:border-[#FA7029]/40">
              <HoverBellIcon size={15} />
            </span>
          </div>
          {loading ? (
            <div className="mt-4 h-9 w-20 animate-pulse rounded-lg bg-[#202024]" />
          ) : (
            <div className="mt-3 flex flex-wrap items-baseline gap-2">
              <p className="landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
                {(stats?.linkedTelegramVaults ?? 0).toLocaleString()}
              </p>
              <DeltaPill
                value={stats?.deltas?.alerts24h ?? 0}
                label={`+${(stats?.deltas?.alerts24h ?? 0).toLocaleString()} today`}
              />
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            Linked Telegram vaults ·{" "}
            <span className="text-[#A1A1AA]">
              {stats?.faucetClaimsLeft ?? 0} gas claims left
            </span>
          </p>
        </div>
      </section>

      {/* Main 2-Column Bento Analytics Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive Encrypted Activity Chart (7D / 30D / 1M) */}
        <section className="kova-stat-card min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-6 lg:col-span-7 flex flex-col">
          <div className="flex flex-1 flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#F5F5F7]">
                  Encrypted Activity
                </h2>
                <p className="mt-1 text-xs text-[#8E8E93]">
                  {hoveredPoint ? (
                    <span>
                      <strong className="landing-mono font-medium text-[#FA7029]">
                        {hoveredPoint.count}
                      </strong>{" "}
                      {hoveredPoint.count === 1 ? "action" : "actions"} on{" "}
                      <span className="text-[#F5F5F7]">
                        {hoveredPoint.label}
                      </span>
                    </span>
                  ) : (
                    <span>
                      <strong className="landing-mono font-medium text-[#F5F5F7]">
                        {windowTotal.toLocaleString()}
                      </strong>{" "}
                      actions in{" "}
                      {chartWindow === "7D"
                        ? "the past 7 days"
                        : chartWindow === "30D"
                          ? "the past 30 days"
                          : "this month"}
                    </span>
                  )}
                </p>
              </div>

              {/* Clean Segmented Timeframe Selector: 7D / 30D / 1M */}
              <div
                role="tablist"
                aria-label="Activity timeframe"
                className="inline-flex items-center rounded-full border border-[#232326] bg-[#0B0B0C] p-0.5"
              >
                {(["7D", "30D", "1M"] as ChartWindow[]).map((tf) => {
                  const active = chartWindow === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setHoveredBarIdx(null);
                        setChartWindow(tf);
                      }}
                      className={`rounded-full px-3 py-1 landing-mono text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#FA7029] text-[#0A0A0A]"
                          : "text-[#8E8E93] hover:text-[#F5F5F7]"
                      }`}
                    >
                      {tf}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dune-Style Bar Chart with Horizontal Gridlines, Crosshair, Floating Tooltip & Side Legend */}
            <div className="mt-6 flex flex-1 flex-col gap-5 sm:flex-row sm:items-stretch">
              {/* Chart Canvas */}
              <div className="relative flex min-h-[260px] min-w-0 flex-1 flex-col justify-end sm:min-h-[300px]">
                {/* Horizontal Subtle Gridlines */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between"
                >
                  <div className="border-t border-[#232326]/90" />
                  <div className="border-t border-[#232326]/70" />
                  <div className="border-t border-[#232326]/50" />
                  <div className="border-t border-[#D4D4D8]/45" />
                </div>

                {/* Floating Dark Tooltip Card (appears on bar hover) */}
                {hoveredPoint && hoveredBarIdx !== null && !loading && (
                  <div
                    className="pointer-events-none absolute bottom-10 z-20 w-[238px] rounded-xl border border-[#2E2E34] bg-[#0B0B0D]/95 p-2.5 shadow-2xl backdrop-blur-md transition-all duration-150"
                    style={{
                      left:
                        hoveredBarIdx > activeSeries.length * 0.55
                          ? "auto"
                          : `${Math.min(52, Math.max(2, (hoveredBarIdx / Math.max(1, activeSeries.length)) * 100))}%`,
                      right:
                        hoveredBarIdx > activeSeries.length * 0.55
                          ? "4px"
                          : "auto",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2">
                      <span className="text-[12px] font-semibold text-[#F5F5F7]">
                        {hoveredPoint.label}{" "}
                        <span className="font-normal text-[#A1A1AA]">
                          (
                          {windowTotal > 0
                            ? `${((hoveredPoint.count / windowTotal) * 100).toFixed(1)}%`
                            : "0.0%"}
                          )
                        </span>
                      </span>
                      <span className="rounded-full bg-[#1C1C21] px-2 py-0.5 landing-mono text-[10px] text-[#8E8E93]">
                        {hoveredBarIdx + 1}/{activeSeries.length}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11.5px]">
                      <div className="flex items-center justify-between gap-2 rounded-md bg-[#1C1C21] px-2 py-1">
                        <span className="flex items-center gap-1.5 text-[#F5F5F7]">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#FA7029]" />
                          <span>Encrypted actions</span>
                        </span>
                        <span className="landing-mono font-semibold tabular-nums text-[#F5F5F7]">
                          {hoveredPoint.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-2 py-0.5">
                        <span className="flex items-center gap-1.5 text-[#A1A1AA]">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#5B5EA6]" />
                          <span>Active vaults</span>
                        </span>
                        <span className="landing-mono tabular-nums text-[#A1A1AA]">
                          {(hoveredPoint.uniqueVaults ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bars + X-Axis Labels */}
                <div
                  ref={barsContainerRef}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  className="relative z-10 flex h-full min-h-[260px] flex-1 items-end gap-1.5 sm:min-h-[300px] sm:gap-2.5"
                >
                  {(loading
                    ? Array.from({ length: 7 }).map((_, i) => ({
                        date: String(i),
                        label: "",
                        count: 0,
                        uniqueVaults: 0,
                      }))
                    : activeSeries
                  ).map((day, idx) => {
                    const pct =
                      day.count > 0
                        ? Math.max(8, Math.round((day.count / maxDaily) * 100))
                        : 0;
                    const vaultPct =
                      day.uniqueVaults > 0
                        ? Math.max(
                            3,
                            Math.min(
                              pct,
                              Math.round((day.uniqueVaults / maxDaily) * 100)
                            )
                          )
                        : 0;
                    const isHovered = hoveredBarIdx === idx;
                    const showLabel =
                      chartWindow === "7D" ||
                      idx === 0 ||
                      idx === activeSeries.length - 1 ||
                      idx % 6 === 0;

                    return (
                      <div
                        key={`${chartWindow}-${day.date || idx}`}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                      >
                        {/* Vertical Crosshair Guide on Hover */}
                        {isHovered && !loading && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 bottom-6 w-px -translate-x-1/2 bg-white/25"
                          />
                        )}

                        <div className="flex w-full flex-1 items-end justify-center pb-0">
                          <div
                            style={{
                              height: `${loading ? 16 : pct}%`,
                            }}
                            className={`kova-bar-fill relative flex w-full max-w-[38px] flex-col justify-end overflow-hidden rounded-t-[3px] transition-opacity duration-150 ${
                              day.count > 0
                                ? isHovered
                                  ? "bg-[#FA7029] opacity-100"
                                  : "bg-[#FA7029]/85 opacity-95"
                                : "bg-transparent"
                            }`}
                          >
                            {day.uniqueVaults > 0 && !loading && (
                              <div
                                style={{
                                  height: `${Math.min(35, Math.max(8, Math.round((vaultPct / Math.max(1, pct)) * 100)))}%`,
                                }}
                                className="w-full bg-[#5B5EA6]/85"
                              />
                            )}
                          </div>
                        </div>

                        <span
                          className={`mt-2 h-4 truncate landing-mono text-[10px] transition-colors ${
                            isHovered ? "text-[#F5F5F7]" : "text-[#6E6E73]"
                          }`}
                        >
                          {showLabel ? day.label : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right-Side Compact Series Legend */}
              <div className="flex shrink-0 flex-row gap-4 border-t border-[#232326] pt-3 text-[11px] text-[#8E8E93] sm:flex-col sm:items-end sm:justify-center sm:gap-2.5 sm:border-t-0 sm:pt-0">
                <div className="flex items-center gap-2">
                  <span>
                    Active vaults ({stats?.activeVaultsOnchain ?? 0})
                  </span>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#5B5EA6]" />
                </div>
                <div className="flex items-center gap-2">
                  <span>
                    Encrypted actions ({windowTotal.toLocaleString()})
                  </span>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#FA7029]" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Utility Strip: Gas Faucet + Vault App CTA */}
          <div className="group mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#232326] pt-4 text-xs text-[#8E8E93]">
            <div className="flex items-center gap-2">
              <HoverFuelIcon className="text-[#FA7029]" size={15} />
              <span>
                Gas Faucet Pool:{" "}
                <strong className="landing-mono font-medium text-[#F5F5F7]">
                  {stats?.faucetBalanceTbnb ?? "0.0000"} tBNB
                </strong>{" "}
                ({stats?.faucetClaimsLeft ?? 0} claims left)
              </span>
            </div>
            <Link
              href="/app"
              className="inline-flex items-center gap-1 font-medium text-[#F5F5F7] transition-colors hover:text-[#FA7029]"
            >
              <span>Open Vault App</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* Right: Encrypted Action Breakdown (Pie Chart + %/# Toggle + 2-Column Legend) */}
        <section className="kova-stat-card min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5F5F7]">
                Action Breakdown
              </h2>
              <p className="mt-1 text-xs text-[#8E8E93]">
                {hoveredSlice ? (
                  <span>
                    <strong
                      className="landing-mono font-semibold"
                      style={{ color: hoveredSlice.color }}
                    >
                      {hoveredSlice.label}
                    </strong>{" "}
                    · {hoveredSlice.pct}% ({hoveredSlice.count.toLocaleString()}{" "}
                    {hoveredSlice.count === 1 ? "tx" : "txs"})
                  </span>
                ) : (
                  "Current KovaVault distribution by encrypted action"
                )}
              </p>
            </div>

            {/* Centered SVG Pie Chart */}
            <div className="mt-6 flex items-center justify-center">
              {loading ? (
                <div className="h-[196px] w-[196px] animate-pulse rounded-full bg-[#1E1E22]" />
              ) : pieSlices.length === 0 ? (
                <div className="flex h-[196px] w-[196px] items-center justify-center rounded-full border border-[#232326] bg-[#17171A] text-xs text-[#6E6E73]">
                  No actions yet
                </div>
              ) : (
                <svg
                  viewBox="0 0 220 220"
                  className="h-[196px] w-[196px] overflow-visible"
                  role="img"
                  aria-label="Encrypted action distribution pie chart"
                  onMouseLeave={() => setHoveredSliceKey(null)}
                >
                  {pieSlices.map((slice) => {
                    const isHovered = hoveredSliceKey === slice.key;
                    const isDimmed =
                      hoveredSliceKey !== null && hoveredSliceKey !== slice.key;
                    if (slice.isFullCircle) {
                      return (
                        <circle
                          key={slice.key}
                          cx={110}
                          cy={110}
                          r={96}
                          fill={slice.color}
                          stroke="#121214"
                          strokeWidth="2.5"
                          onMouseEnter={() => setHoveredSliceKey(slice.key)}
                          className="cursor-pointer transition-opacity duration-200"
                          style={{ opacity: isDimmed ? 0.35 : 1 }}
                        />
                      );
                    }
                    return (
                      <path
                        key={slice.key}
                        d={buildPieSlicePath(
                          110,
                          110,
                          isHovered ? 100 : 96,
                          slice.startAngle,
                          slice.endAngle
                        )}
                        fill={slice.color}
                        stroke="#121214"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        onMouseEnter={() => setHoveredSliceKey(slice.key)}
                        className="cursor-pointer transition-all duration-200"
                        style={{ opacity: isDimmed ? 0.35 : 1 }}
                      />
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Right-Aligned % / # Unit Toggle */}
            <div className="mt-4 flex justify-end">
              <div
                role="tablist"
                aria-label="Breakdown display unit"
                className="inline-flex items-center rounded-full border border-[#262629] bg-[#1A1A1E] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={breakdownUnit === "pct"}
                  onClick={() => setBreakdownUnit("pct")}
                  className={`rounded-full px-2.5 py-0.5 landing-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                    breakdownUnit === "pct"
                      ? "bg-[#FA7029] text-[#0A0A0A]"
                      : "text-[#8E8E93] hover:text-[#F5F5F7]"
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={breakdownUnit === "count"}
                  onClick={() => setBreakdownUnit("count")}
                  className={`rounded-full px-2.5 py-0.5 landing-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                    breakdownUnit === "count"
                      ? "bg-[#FA7029] text-[#0A0A0A]"
                      : "text-[#8E8E93] hover:text-[#F5F5F7]"
                  }`}
                >
                  #
                </button>
              </div>
            </div>

            {/* 2-Column Compact Legend Grid */}
            <div
              className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2"
              onMouseLeave={() => setHoveredSliceKey(null)}
            >
              {loading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-4 w-full animate-pulse rounded bg-[#202024]"
                    />
                  ))
                : breakdownRows.map((row) => {
                    const isActive = hoveredSliceKey === row.key;
                    const isDimmed =
                      hoveredSliceKey !== null && hoveredSliceKey !== row.key;
                    return (
                      <div
                        key={row.key}
                        onMouseEnter={() => setHoveredSliceKey(row.key)}
                        className="flex min-w-0 items-center justify-between gap-2 rounded-md py-0.5 text-[11.5px] transition-opacity duration-150 cursor-pointer"
                        style={{ opacity: isDimmed ? 0.45 : 1 }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: row.color }}
                          />
                          <span
                            className={`truncate font-medium tracking-[0.02em] ${
                              isActive ? "text-white" : "text-[#D4D4D8]"
                            }`}
                          >
                            {row.label}
                          </span>
                        </div>
                        <span className="shrink-0 landing-mono font-semibold tabular-nums text-[#F5F5F7]">
                          {breakdownUnit === "pct"
                            ? `${row.pct}%`
                            : row.count.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
            </div>
          </div>
        </section>
      </div>

      {/* Privacy-First Analytics Guarantee (with Signal Orange Animated Icon) */}
      <section className="kova-stat-card group mt-6 flex flex-col gap-4 rounded-2xl border border-[#232326] bg-[#121214] p-6 transition-colors hover:border-[#FA7029]/35 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <AnimatedOrangeShieldIcon />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">
              Privacy-first analytics guarantee
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#8E8E93]">
              Kova tracks aggregate protocol health and cookie-free page traffic
              only. Connected wallet counts use one-way{" "}
              <code className="landing-mono text-[#FA7029]/90">
                keccak256(address)
              </code>{" "}
              hashes, while individual balances, weights, and transfers remain
              encrypted under Zama FHEVM.
            </p>
          </div>
        </div>
        {stats && (
          <a
            href={`https://testnet.bscscan.com/address/${stats.vaultAddress}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#262629] bg-[#0B0B0C] px-4 py-2 landing-mono text-[11.5px] text-[#F5F5F7] transition-colors hover:border-[#FA7029]/45 hover:text-[#FA7029]"
          >
            <span>Verify on BscScan</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
      </section>
    </main>
  );
}
