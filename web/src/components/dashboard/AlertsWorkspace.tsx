"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Send,
  Shield,
  Split,
  Wallet,
} from "lucide-react";
import type { Address, Hex } from "viem";
import { TELEGRAM_BOT_HANDLE } from "@/lib/contracts";
import { bscScanTxUrl } from "@/lib/bscTestnetAssets";
import { loadAlertsPrefs, saveAlertsPrefs } from "@/lib/vaultStorage";
import type { MetadataSafeEvent } from "@/hooks/useKovaVault";

interface AlertsWorkspaceProps {
  vaultHash: Hex | null;
  walletAddress?: Address | null;
  events: MetadataSafeEvent[];
  isLiveOnchain?: boolean;
  onRefreshEvents?: () => Promise<void> | void;
}

type EventFilter = "all" | "deposits" | "splits" | "rebalances" | "autopay";

interface TriggerOption {
  id: string;
  title: string;
  preview: string;
  icon: "deposit" | "split" | "rebalance" | "autopay" | "guard";
}

const ALERT_TRIGGERS: TriggerOption[] = [
  {
    id: "deposits",
    title: "Confidential Deposits",
    preview: "Confidential deposit confirmed in your Kova vault.",
    icon: "deposit",
  },
  {
    id: "splits",
    title: "Private Salary Splits",
    preview: "Your private salary split was executed.",
    icon: "split",
  },
  {
    id: "rebalances",
    title: "Blind Rebalances",
    preview: "Blind rebalance completed. Zero amounts exposed.",
    icon: "rebalance",
  },
  {
    id: "autopay",
    title: "Scheduled Auto-Pays",
    preview: "Scheduled confidential Auto-Pay transfer completed.",
    icon: "autopay",
  },
  {
    id: "guard",
    title: "Principal Floor Guard",
    preview: "Spend-Only-Profits floor updated or guarded a payout.",
    icon: "guard",
  },
];

const DEFAULT_ENABLED_TRIGGERS: Record<string, boolean> = {
  deposits: true,
  splits: true,
  rebalances: true,
  autopay: true,
  guard: true,
};

const EVENT_DISPLAY: Record<
  number,
  {
    title: string;
    category: Exclude<EventFilter, "all">;
    icon: TriggerOption["icon"] | "withdraw";
  }
> = {
  1: { title: "Confidential Deposit", category: "deposits", icon: "deposit" },
  2: { title: "Confidential Withdrawal", category: "deposits", icon: "withdraw" },
  3: { title: "Split Weights Encrypted", category: "splits", icon: "split" },
  4: { title: "Private Salary Split", category: "splits", icon: "split" },
  5: {
    title: "Drift Threshold Configured",
    category: "rebalances",
    icon: "rebalance",
  },
  6: {
    title: "Blind Rebalance Executed",
    category: "rebalances",
    icon: "rebalance",
  },
  7: { title: "Auto-Pay Rule Encrypted", category: "autopay", icon: "autopay" },
  8: { title: "Auto-Pay Executed", category: "autopay", icon: "autopay" },
  9: {
    title: "Principal Floor Updated",
    category: "autopay",
    icon: "guard",
  },
  10: {
    title: "Encrypted Strategy Saved",
    category: "splits",
    icon: "split",
  },
  11: {
    title: "Strategy Funded from Vault",
    category: "deposits",
    icon: "deposit",
  },
  12: {
    title: "Strategy Deallocated to Vault",
    category: "deposits",
    icon: "withdraw",
  },
  13: {
    title: "Blind Strategy Rebalance",
    category: "rebalances",
    icon: "rebalance",
  },
  14: {
    title: "IF / ELSE Rule Encrypted",
    category: "rebalances",
    icon: "rebalance",
  },
  101: {
    title: "Wrapped TestUSDC to cUSDC",
    category: "deposits",
    icon: "deposit",
  },
  102: {
    title: "Unwrapped cUSDC to TestUSDC",
    category: "deposits",
    icon: "withdraw",
  },
  103: {
    title: "Minted TestUSDC Faucet",
    category: "deposits",
    icon: "deposit",
  },
  104: {
    title: "Wrapped tBNB to WBNB",
    category: "deposits",
    icon: "deposit",
  },
  105: {
    title: "PancakeSwap V2 Swap",
    category: "rebalances",
    icon: "rebalance",
  },
};

function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}...${hash.slice(-6)}`;
}

function formatRelativeTime(timestampSec: number, nowSec: number): string {
  const diff = Math.max(0, nowSec - timestampSec);
  if (diff < 60) return "Just now";
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function EventIcon({ kind }: { kind: TriggerOption["icon"] | "withdraw" }) {
  switch (kind) {
    case "deposit":
      return <ArrowDownLeft className="h-3.5 w-3.5" />;
    case "withdraw":
      return <ArrowUpRight className="h-3.5 w-3.5" />;
    case "split":
      return <Split className="h-3.5 w-3.5" />;
    case "rebalance":
      return <RefreshCw className="h-3.5 w-3.5" />;
    case "autopay":
      return <CalendarClock className="h-3.5 w-3.5" />;
    case "guard":
      return <Shield className="h-3.5 w-3.5" />;
  }
}

export function AlertsWorkspace({
  vaultHash,
  walletAddress,
  events,
  isLiveOnchain = true,
  onRefreshEvents,
}: AlertsWorkspaceProps) {
  const [filter, setFilter] = useState<EventFilter>("all");
  const [copiedCommand, setCopiedCommand] = useState(false);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [hasLinkedStep, setHasLinkedStep] = useState(false);
  const [syncingLogs, setSyncingLogs] = useState(false);
  const [nowSec, setNowSec] = useState<number>(() =>
    Math.floor(Date.now() / 1000)
  );

  const [enabledTriggers, setEnabledTriggers] = useState<
    Record<string, boolean>
  >(() => ({ ...DEFAULT_ENABLED_TRIGGERS }));

  const prefsOwner = walletAddress ?? vaultHash ?? null;

  // Hydrate persisted Telegram setup & trigger preferences per wallet
  useEffect(() => {
    if (!prefsOwner) {
      setHasLinkedStep(false);
      setEnabledTriggers({ ...DEFAULT_ENABLED_TRIGGERS });
      return;
    }
    const stored = loadAlertsPrefs(prefsOwner);
    setHasLinkedStep(stored.hasLinkedStep);
    setEnabledTriggers({
      ...DEFAULT_ENABLED_TRIGGERS,
      ...stored.enabledTriggers,
    });
  }, [prefsOwner]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const linkCommand = vaultHash ? `/link ${vaultHash}` : null;

  const handleCopyCommand = async () => {
    if (!linkCommand) return;
    try {
      await navigator.clipboard.writeText(linkCommand);
      setCopiedCommand(true);
      setHasLinkedStep(true);
      if (prefsOwner) {
        saveAlertsPrefs(prefsOwner, {
          hasLinkedStep: true,
          enabledTriggers,
        });
      }
      setTimeout(() => setCopiedCommand(false), 2000);
    } catch {
      setCopiedCommand(false);
    }
  };

  const handleCopyHandle = async () => {
    try {
      await navigator.clipboard.writeText(TELEGRAM_BOT_HANDLE);
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      setCopiedHandle(false);
    }
  };

  const toggleTrigger = (id: string) => {
    setEnabledTriggers((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (prefsOwner) {
        saveAlertsPrefs(prefsOwner, {
          hasLinkedStep,
          enabledTriggers: next,
        });
      }
      return next;
    });
  };

  const filteredEvents = useMemo(() => {
    if (filter === "all") return events;
    return events.filter((evt) => {
      const meta = EVENT_DISPLAY[evt.eventType];
      return meta?.category === filter;
    });
  }, [events, filter]);

  const stepLabel = !vaultHash
    ? "Step 1 of 3"
    : hasLinkedStep
      ? "Step 3 of 3"
      : "Step 2 of 3";

  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F5F5F7]">
            Alerts
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#8E8E93]">
            Zero-leak Telegram notifications driven by metadata-safe VaultEvent
            logs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyCommand}
          disabled={!linkCommand}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
        >
          {copiedCommand ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>
                {linkCommand ? "Copy /link command" : "Connect wallet to link"}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* LEFT MAIN COLUMN */}
        <div className="min-w-0 flex-1 space-y-6">
          {/* 1. Metadata-Safe Event Stream Card */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                  On-chain VaultEvent log
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
                  {filteredEvents.length}{" "}
                  {filteredEvents.length === 1 ? "event" : "events"}
                </span>
                {onRefreshEvents && (
                  <button
                    type="button"
                    disabled={syncingLogs}
                    onClick={async () => {
                      setSyncingLogs(true);
                      try {
                        await onRefreshEvents();
                      } finally {
                        setSyncingLogs(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#262629] bg-[#0F0F10] px-2 py-0.5 text-[11px] text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:text-[#F5F5F7] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${syncingLogs ? "animate-spin" : ""}`}
                    />
                    <span>{syncingLogs ? "Syncing" : "Sync"}</span>
                  </button>
                )}
              </div>

              <div
                role="tablist"
                aria-label="Filter on-chain vault events"
                className="flex flex-wrap items-center gap-1"
              >
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "deposits", label: "Deposits" },
                    { id: "splits", label: "Splits" },
                    { id: "rebalances", label: "Rebalances" },
                    { id: "autopay", label: "Auto-Pay" },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#27272A] text-[#F5F5F7]"
                          : "text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto border-t border-[#262629]/80">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#262629]/70 text-[11px] font-medium text-[#8E8E93]">
                    <th className="px-5 py-2.5 font-medium sm:px-6">Event</th>
                    <th className="px-3 py-2.5 font-medium">Vault hash</th>
                    <th className="px-3 py-2.5 font-medium">Transaction</th>
                    <th className="px-5 py-2.5 text-right font-medium sm:px-6">
                      Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262629]/70">
                  {events.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-xs text-[#8E8E93] sm:px-6"
                      >
                        <p className="font-medium text-[#F5F5F7]/90">
                          No on-chain vault events yet
                        </p>
                        <p className="mt-1 text-[11px] text-[#8E8E93]">
                          {vaultHash
                            ? "Deposit, rebalance, or run an Auto-Pay transfer on BSC Testnet to populate verified VaultEvent logs."
                            : "Connect your wallet on BSC Testnet to stream verified VaultEvent logs for your vault."}
                        </p>
                      </td>
                    </tr>
                  ) : filteredEvents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-8 text-center text-xs text-[#8E8E93] sm:px-6"
                      >
                        No metadata-safe events recorded for this category yet.
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((evt) => {
                      const display = EVENT_DISPLAY[evt.eventType] ?? {
                        title: evt.eventLabel,
                        category: "deposits" as const,
                        icon: "deposit" as const,
                      };
                      return (
                        <tr
                          key={evt.id}
                          className="transition-colors hover:bg-[#232326]/45"
                        >
                          <td className="px-5 py-3.5 sm:px-6">
                            <div className="flex items-center gap-3">
                              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#262629] bg-[#0F0F10] text-[#8E8E93]">
                                <EventIcon kind={display.icon} />
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium text-[#F5F5F7]">
                                  {display.title}
                                </p>
                                <p className="font-mono text-[11px] text-[#8E8E93]">
                                  type:{evt.eventType} · 0 leaked bytes
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3.5 font-mono text-[11px] tabular-nums text-[#8E8E93]">
                            {shortHash(evt.vaultHash)}
                          </td>

                          <td className="px-3 py-3.5 font-mono text-[11px]">
                            {evt.txHash ? (
                              <a
                                href={bscScanTxUrl(evt.txHash)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#34D399] transition-colors hover:text-[#6EE7B7]"
                              >
                                <span>BscScan ↗</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-[#8E8E93]">
                                {isLiveOnchain ? "Confirmed" : evt.txMode}
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-right font-mono text-[11px] tabular-nums text-[#8E8E93] sm:px-6">
                            {formatRelativeTime(evt.timestamp, nowSec)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Notification Triggers Card */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="border-b border-[#262629]/80 px-5 py-4 sm:px-6">
              <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                Alert triggers
              </h2>
              <p className="mt-0.5 text-xs text-[#8E8E93]">
                Choose which metadata-safe events ping your Telegram.
              </p>
            </div>

            <div className="divide-y divide-[#262629]/70">
              {ALERT_TRIGGERS.map((trigger) => {
                const enabled = Boolean(enabledTriggers[trigger.id]);
                return (
                  <div
                    key={trigger.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#232326]/35 sm:px-6"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#262629] bg-[#0F0F10] text-[#8E8E93]">
                        <EventIcon kind={trigger.icon} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F5F7]">
                          {trigger.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#8E8E93]">
                          &ldquo;{trigger.preview}&rdquo;
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Toggle ${trigger.title} alerts`}
                      onClick={() => toggleTrigger(trigger.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        enabled ? "bg-[#F4F4F5]" : "bg-[#27272A]"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                          enabled
                            ? "translate-x-[18px] bg-[#111112]"
                            : "translate-x-1 bg-[#8E8E93]"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT STICKY CONTROL RAIL */}
        <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-20 lg:w-[340px]">
          {/* 1. Connect Telegram Stepper Card (with subtle emerald top-right ambient radial glow) */}
          <section
            className="relative overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] p-5"
            style={{
              backgroundImage:
                "radial-gradient(210px 140px at 96% 4%, rgba(52, 211, 153, 0.16) 0%, transparent 72%)",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
                Connect Telegram
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
                {stepLabel}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {/* Step 1: Open @KovaZAMAbot */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
                    <Check className="h-3 w-3" />
                  </span>
                  <a
                    href={`https://t.me/${TELEGRAM_BOT_HANDLE.replace(/^@/, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
                  >
                    1. Open {TELEGRAM_BOT_HANDLE}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={handleCopyHandle}
                  className="shrink-0 font-mono text-[10px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
                >
                  {copiedHandle ? "Copied" : "Copy handle"}
                </button>
              </div>

              {/* Step 2: Send your /link command (or prompt to connect wallet) */}
              <div className="rounded-xl border border-[#2E2E32] bg-[#1E1E21]/90 p-3">
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      vaultHash
                        ? "border-[#34D399] text-[#34D399]"
                        : "border-[#F59E0B] text-[#F59E0B]"
                    }`}
                  >
                    {vaultHash ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    ) : (
                      <Wallet className="h-2.5 w-2.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#F5F5F7]">
                      2. Send your /link command
                    </p>
                    {linkCommand ? (
                      <>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E93]">
                          Paste this hashed vault key in chat. Your wallet
                          address never leaves your device.
                        </p>

                        <div className="mt-2.5 overflow-x-auto rounded-lg border border-[#262629] bg-[#111112] px-2.5 py-2 font-mono text-[11px] text-[#F5F5F7]">
                          {linkCommand}
                        </div>

                        <button
                          type="button"
                          onClick={handleCopyCommand}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11px] font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                        >
                          {copiedCommand ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Copied command</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy command</span>
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <p className="mt-1.5 rounded-lg border border-[#262629] bg-[#111112] px-2.5 py-2 text-[11px] leading-relaxed text-[#8E8E93]">
                        Connect your wallet to generate your zero-leak vault
                        hash for {TELEGRAM_BOT_HANDLE}.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 3: Receive zero-leak pings */}
              <div className="space-y-2.5 pt-0.5">
                <div className="flex items-center gap-2.5 text-xs text-[#F5F5F7]">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      hasLinkedStep && vaultHash
                        ? "border border-[#34D399] text-[#34D399]"
                        : "border border-[#3A3A3F]"
                    }`}
                  >
                    {hasLinkedStep && vaultHash && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    )}
                  </span>
                  <span className="font-medium">
                    3. Receive zero-leak pings
                  </span>
                </div>

                {/* Telegram Notification Format Illustration */}
                <div className="ml-7 rounded-xl border border-[#262629] bg-[#0F0F10] p-3">
                  <div className="flex items-center justify-between text-[10px] text-[#8E8E93]">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[#F5F5F7]">
                      <Send className="h-2.5 w-2.5 text-[#8E8E93]" />
                      <span>{TELEGRAM_BOT_HANDLE}</span>
                    </span>
                    <span className="font-mono">format</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E8E93]">
                    Kova Vault · Blind rebalance completed. Zero amounts
                    exposed.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Zero-Leak Spec Card (matching StrategyDetailView metadata card) */}
          <section className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
            <div className="flex items-center gap-2">
              <Bell className="h-3.5 w-3.5 text-[#8E8E93]" />
              <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
                Zero-leak specification
              </h2>
            </div>

            <dl className="mt-3.5 divide-y divide-[#262629]/70 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                <dt className="text-[#8E8E93]">Event signature</dt>
                <dd className="font-mono text-[11px] text-[#F5F5F7]">
                  VaultEvent(hash, type, ts)
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#8E8E93]">Bot storage</dt>
                <dd className="font-mono text-[11px] text-[#F5F5F7]">
                  vaultHash -&gt; chatId only
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#8E8E93]">Network</dt>
                <dd className="font-mono text-[11px] text-[#F5F5F7]">
                  BNB Smart Chain Testnet
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                <dt className="text-[#8E8E93]">Leaked balances</dt>
                <dd className="font-mono text-[11px] font-medium tabular-nums text-[#34D399]">
                  0 bytes
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
