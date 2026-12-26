"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Fuel,
  Lock,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { ProtocolStatsPayload } from "@/app/api/stats/route";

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
      setError("Unable to reach BSC Testnet RPC right now. Try refreshing.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStats(false);
  }, [loadStats]);

  const breakdownRows = stats
    ? [
        { label: "Confidential Deposits", count: stats.breakdown.deposits },
        { label: "Confidential Withdrawals", count: stats.breakdown.withdrawals },
        { label: "Encrypted Strategies Saved", count: stats.breakdown.strategiesSaved },
        { label: "Strategy Fundings & Pulls", count: stats.breakdown.strategyFundings },
        { label: "Blind Rebalances", count: stats.breakdown.blindRebalances },
        { label: "Private Salary Splits", count: stats.breakdown.salarySplits },
        { label: "Auto-Pay Rules & Runs", count: stats.breakdown.autoPay },
        { label: "IF / ELSE Chainlink Rules", count: stats.breakdown.ifElseRules },
        { label: "Principal Floor Updates", count: stats.breakdown.principalFloor },
      ]
    : [];

  const maxBreakdown = Math.max(1, ...breakdownRows.map((r) => r.count));
  const maxDaily = Math.max(
    1,
    ...(stats?.dailyActivity.map((d) => d.count) ?? [1])
  );

  return (
    <main className="relative mx-auto max-w-[1200px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
      {/* Subtle Ambient Signal Orange Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[320px] w-[680px] max-w-full -translate-x-1/2 rounded-full opacity-20 blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, #FA7029 0%, rgba(250, 112, 41, 0) 70%)",
        }}
      />

      {/* Top Header */}
      <div className="border-b border-[#242428] pb-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[13px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Kova</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5 text-[12px] landing-mono text-[#8E8E93]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-3 py-1 text-[#34D399]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
              <span>BSC Testnet · Chain 97</span>
            </span>
            <button
              type="button"
              onClick={() => void loadStats(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#242428] bg-[#141414] px-3 py-1 text-[#F5F5F7] transition-colors hover:border-[#3A3A3F] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3 w-3 ${refreshing ? "animate-spin text-[#FA7029]" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="mt-8 max-w-[760px]">
          <p className="landing-mono text-[11px] uppercase tracking-[0.14em] text-[#FA7029]">
            Zero-Leak Protocol Analytics
          </p>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] text-[#F5F5F7] sm:text-[46px]">
            Live protocol activity,{" "}
            <span className="text-[#FA7029]">zero user exposure.</span>
          </h1>
          <p className="mt-4 text-[15.5px] leading-[1.65] text-[#8E8E93]">
            Aggregate on-chain telemetry from KovaVault v4 and ERC-7984 cUSDC on
            BNB Smart Chain Testnet. No individual wallet balances, trade
            amounts, or plaintext weights are ever tracked or stored.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-8 rounded-2xl border border-[#E5484D]/35 bg-[#E5484D]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <section className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Aggregate Shielded TVL */}
        <div className="min-w-0 rounded-2xl border border-[#242428] bg-[#141414] p-5">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Shielded TVL (Aggregate)</span>
            <Lock className="h-3.5 w-3.5 text-[#FA7029]" />
          </div>
          {loading ? (
            <div className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-[#232328]" />
          ) : (
            <p className="mt-2.5 landing-mono text-[28px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {formatUsdCompact(stats?.shieldedTvlUsd ?? 0)}
            </p>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            Total TestUSDC wrapped in cUSDC
          </p>
        </div>

        {/* 2. Connected Wallets */}
        <div className="min-w-0 rounded-2xl border border-[#242428] bg-[#141414] p-5">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Connected Wallets</span>
            <Users className="h-3.5 w-3.5 text-[#FA7029]" />
          </div>
          {loading ? (
            <div className="mt-3 h-8 w-20 animate-pulse rounded-lg bg-[#232328]" />
          ) : (
            <p className="mt-2.5 landing-mono text-[28px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {(stats?.uniqueConnectedWallets ?? 0).toLocaleString()}
            </p>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            {stats
              ? `${stats.activeVaultsOnchain} unique vaults active on-chain`
              : "Hashed via keccak256 only"}
          </p>
        </div>

        {/* 3. Encrypted Transactions */}
        <div className="min-w-0 rounded-2xl border border-[#242428] bg-[#141414] p-5">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Encrypted Actions</span>
            <Activity className="h-3.5 w-3.5 text-[#FA7029]" />
          </div>
          {loading ? (
            <div className="mt-3 h-8 w-20 animate-pulse rounded-lg bg-[#232328]" />
          ) : (
            <p className="mt-2.5 landing-mono text-[28px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
              {(stats?.totalEncryptedTxs ?? 0).toLocaleString()}
            </p>
          )}
          <p className="mt-1.5 text-[11.5px] text-[#6E6E73]">
            Verified KovaVault VaultEvents
          </p>
        </div>

        {/* 4. Telegram & Faucet Health */}
        <div className="min-w-0 rounded-2xl border border-[#242428] bg-[#141414] p-5">
          <div className="flex items-center justify-between text-xs text-[#8E8E93]">
            <span>Zero-Leak Alerts</span>
            <Bell className="h-3.5 w-3.5 text-[#FA7029]" />
          </div>
          {loading ? (
            <div className="mt-3 h-8 w-20 animate-pulse rounded-lg bg-[#232328]" />
          ) : (
            <p className="mt-2.5 landing-mono text-[28px] font-semibold tabular-nums tracking-tight text-[#F5F5F7]">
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

      {/* Main 2-Column Analytics Grid */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 7-Day Encrypted Activity Chart */}
        <section className="min-w-0 rounded-2xl border border-[#242428] bg-[#141414] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#F5F5F7]">
                7-Day Encrypted Activity
              </h2>
              <p className="mt-0.5 text-xs text-[#8E8E93]">
                Daily metadata-safe VaultEvents confirmed on BSC Testnet (UTC)
              </p>
            </div>
            <span className="landing-mono text-[11px] text-[#6E6E73]">
              KovaVault v4
            </span>
          </div>

          <div className="mt-8 grid h-48 grid-cols-7 items-end gap-2 sm:gap-3">
            {(stats?.dailyActivity ?? Array.from({ length: 7 })).map(
              (day, idx) => {
                const count =
                  day && typeof day === "object" && "count" in day
                    ? day.count
                    : 0;
                const label =
                  day && typeof day === "object" && "label" in day
                    ? day.label
                    : "";
                const pct =
                  count > 0 ? Math.max(10, Math.round((count / maxDaily) * 100)) : 4;
                return (
                  <div
                    key={label || idx}
                    className="group flex h-full flex-col items-center justify-end gap-2"
                  >
                    <span className="landing-mono text-[11px] tabular-nums text-[#8E8E93] transition-colors group-hover:text-[#FA7029]">
                      {loading ? "" : count}
                    </span>
                    <div className="flex w-full flex-1 items-end">
                      <div
                        style={{ height: `${loading ? 14 : pct}%` }}
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          count > 0
                            ? "bg-[#FA7029]/85 group-hover:bg-[#FA7029]"
                            : "bg-[#232328]"
                        }`}
                      />
                    </div>
                    <span className="landing-mono text-[10px] text-[#6E6E73]">
                      {label}
                    </span>
                  </div>
                );
              }
            )}
          </div>

          {/* Faucet & Contract Strip */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#232326] pt-4 text-xs text-[#8E8E93]">
            <div className="flex items-center gap-2">
              <Fuel className="h-3.5 w-3.5 text-[#FA7029]" />
              <span>
                Built-in Gas Faucet:{" "}
                <strong className="landing-mono font-medium text-[#F5F5F7]">
                  {stats?.faucetBalanceTbnb ?? "0.0000"} tBNB
                </strong>{" "}
                ({stats?.faucetClaimsLeft ?? 0} claims remaining)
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

        {/* Right: Action Breakdown */}
        <section className="min-w-0 rounded-2xl border border-[#242428] bg-[#141414] p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#F5F5F7]">
              Encrypted Action Breakdown
            </h2>
            <span className="landing-mono text-[11px] text-[#6E6E73]">
              All-time
            </span>
          </div>

          <div className="mt-5 space-y-3.5">
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-6 w-full animate-pulse rounded-lg bg-[#232328]"
                  />
                ))
              : breakdownRows.map((row) => {
                  const widthPct =
                    row.count > 0
                      ? Math.max(6, Math.round((row.count / maxBreakdown) * 100))
                      : 0;
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#D4D4D8]">{row.label}</span>
                        <span className="landing-mono tabular-nums text-[#F5F5F7]">
                          {row.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#232328]">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-[#FA7029] transition-all duration-300"
                        />
                      </div>
                    </div>
                  );
                })}
          </div>
        </section>
      </div>

      {/* Zero-Leak Privacy Guarantee Card */}
      <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-[#242428] bg-[#141414] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">
              Privacy-first analytics guarantee
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#8E8E93]">
              Kova tracks aggregate protocol health and cookie-free page traffic
              only. Connected wallet counts use one-way{" "}
              <code className="landing-mono text-[#D4D4D8]">
                keccak256(address)
              </code>{" "}
              hashes, and individual balances, weights, and transfers remain
              encrypted under Zama FHEVM.
            </p>
          </div>
        </div>
        {stats && (
          <a
            href={`https://testnet.bscscan.com/address/${stats.vaultAddress}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#242428] bg-[#0F0F10] px-3.5 py-2 landing-mono text-[11.5px] text-[#F5F5F7] transition-colors hover:border-[#3A3A3F]"
          >
            <span>Verify on BscScan</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#8E8E93]" />
          </a>
        )}
      </section>
    </main>
  );
}
