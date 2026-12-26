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

function formatUsdCompact(val: number): string {
  if (!Number.isFinite(val)) return "$0";
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function StatsDashboardClient() {
  const [stats, setStats] = useState<ProtocolStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartWindow, setChartWindow] = useState<ChartWindow>("7D");
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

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
    return [
      { label: "Confidential Deposits", count: stats.breakdown.deposits },
      { label: "Confidential Withdrawals", count: stats.breakdown.withdrawals },
      { label: "Strategies Saved", count: stats.breakdown.strategiesSaved },
      { label: "Strategy Fundings & Pulls", count: stats.breakdown.strategyFundings },
      { label: "Blind Rebalances", count: stats.breakdown.blindRebalances },
      { label: "Private Salary Splits", count: stats.breakdown.salarySplits },
      { label: "Auto-Pay Rules & Runs", count: stats.breakdown.autoPay },
      { label: "IF / ELSE Rules", count: stats.breakdown.ifElseRules },
      { label: "Principal Floor Updates", count: stats.breakdown.principalFloor },
    ].sort((a, b) => b.count - a.count);
  }, [stats]);

  const maxBreakdown = Math.max(1, ...breakdownRows.map((r) => r.count));
  const hoveredPoint =
    hoveredBarIdx !== null ? activeSeries[hoveredBarIdx] : null;

  return (
    <main
      ref={rootRef}
      className="relative mx-auto max-w-[1200px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14"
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
            <p className="mt-3 landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {formatUsdCompact(stats?.shieldedTvlUsd ?? 0)}
            </p>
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
            <p className="mt-3 landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {(stats?.uniqueConnectedWallets ?? 0).toLocaleString()}
            </p>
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
            <p className="mt-3 landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {(stats?.totalEncryptedTxs ?? 0).toLocaleString()}
            </p>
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
            <p className="mt-3 landing-mono text-[30px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {(stats?.linkedTelegramVaults ?? 0).toLocaleString()}
            </p>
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
        <section className="kova-stat-card min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-6 lg:col-span-7 flex flex-col justify-between">
          <div>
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

            {/* Bar Chart Area */}
            <div
              ref={barsContainerRef}
              onMouseLeave={() => setHoveredBarIdx(null)}
              className="mt-8 flex h-52 items-end gap-1 sm:gap-2"
            >
              {(loading
                ? Array.from({ length: 7 }).map((_, i) => ({
                    date: String(i),
                    label: "",
                    count: 0,
                  }))
                : activeSeries
              ).map((day, idx) => {
                const pct =
                  day.count > 0
                    ? Math.max(10, Math.round((day.count / maxDaily) * 100))
                    : 4;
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
                    className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  >
                    {chartWindow === "7D" && (
                      <span
                        className={`landing-mono text-[11px] tabular-nums transition-colors ${
                          isHovered ? "text-[#FA7029]" : "text-[#8E8E93]"
                        }`}
                      >
                        {loading ? "" : day.count}
                      </span>
                    )}
                    <div className="flex w-full flex-1 items-end">
                      <div
                        style={{ height: `${loading ? 14 : pct}%` }}
                        className={`kova-bar-fill w-full rounded-t-md transition-colors duration-200 ${
                          day.count > 0
                            ? isHovered
                              ? "bg-[#FA7029]"
                              : "bg-[#FA7029]/75"
                            : isHovered
                              ? "bg-[#34343B]"
                              : "bg-[#202024]"
                        }`}
                      />
                    </div>
                    <span className="h-3.5 truncate landing-mono text-[10px] text-[#6E6E73]">
                      {showLabel ? day.label : ""}
                    </span>
                  </div>
                );
              })}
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

        {/* Right: Encrypted Action Breakdown */}
        <section className="kova-stat-card min-w-0 rounded-2xl border border-[#232326] bg-[#121214] p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#F5F5F7]">
              Action Breakdown
            </h2>
            <span className="landing-mono text-[11px] text-[#6E6E73]">
              All-time
            </span>
          </div>

          <div className="mt-5 space-y-3.5">
            {loading
              ? Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-6 w-full animate-pulse rounded-lg bg-[#202024]"
                  />
                ))
              : breakdownRows.map((row) => {
                  const widthPct =
                    row.count > 0
                      ? Math.max(6, Math.round((row.count / maxBreakdown) * 100))
                      : 0;
                  return (
                    <div key={row.label} className="group space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#D4D4D8] transition-colors group-hover:text-white">
                          {row.label}
                        </span>
                        <span className="landing-mono tabular-nums text-[#F5F5F7]">
                          {row.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E1E22]">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-[#FA7029]/85 transition-all duration-300 group-hover:bg-[#FA7029]"
                        />
                      </div>
                    </div>
                  );
                })}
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
