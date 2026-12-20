"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Play,
  Plus,
  Send,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import { isAddress, zeroAddress, type Address } from "viem";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import {
  AssetIcon,
  type CryptoAssetSymbol,
} from "@/components/dashboard/AssetIcons";
import type { BucketKey } from "@/components/dashboard/strategyTemplates";
import type {
  AutoPayRule,
  SplitWeights,
  TxActionResult,
} from "@/hooks/useKovaVault";

interface AutoPayWorkspaceProps {
  isConnected?: boolean;
  totalVaultUsd: number;
  buckets: Record<BucketKey, number>;
  splitWeights: SplitWeights;
  rules: AutoPayRule[];
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  busyAction: string | null;
  onSaveWeights: (next: SplitWeights) => Promise<TxActionResult>;
  onRunSplit: () => Promise<TxActionResult>;
  onAddRule: (
    label: string,
    recipient: Address,
    amountUsd: number,
    intervalDays: number
  ) => Promise<TxActionResult>;
  onExecuteRule: (ruleId: number) => Promise<TxActionResult>;
  onUpdateSpendOnlyProfits: (
    enabled: boolean,
    floorUsd: number
  ) => Promise<TxActionResult>;
}

type RuleFilter = "all" | "ready" | "paid";

const CADENCE_CHOICES = [
  { days: 7, label: "7 days" },
  { days: 14, label: "14 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

const RULE_PRESETS: {
  id: string;
  label: string;
  subtitle: string;
  amountUsd: number;
  intervalDays: number;
}[] = [
  {
    id: "rent",
    label: "Rent",
    subtitle: "$1,850 · 30d",
    amountUsd: 1850,
    intervalDays: 30,
  },
  {
    id: "allowance",
    label: "Allowance",
    subtitle: "$450 · 14d",
    amountUsd: 450,
    intervalDays: 14,
  },
  {
    id: "infra",
    label: "Infra",
    subtitle: "$120 · 30d",
    amountUsd: 120,
    intervalDays: 30,
  },
];

const BUCKET_META: {
  key: BucketKey;
  name: string;
  assetSymbol: CryptoAssetSymbol;
  assetName: string;
  color: string;
}[] = [
  {
    key: "savings",
    name: "Savings",
    assetSymbol: "cUSDC",
    assetName: "Confidential USDC",
    color: "#34D399",
  },
  {
    key: "investments",
    name: "Investments",
    assetSymbol: "BNB",
    assetName: "BNB Chain · cINV",
    color: "#60A5FA",
  },
  {
    key: "spending",
    name: "Spending",
    assetSymbol: "USDC",
    assetName: "USD Coin · Auto-Pay Rail",
    color: "#A78BFA",
  },
];

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function distributeSplitRemainder(weights: SplitWeights): SplitWeights {
  const keys: BucketKey[] = ["savings", "investments", "spending"];
  const sum = weights.savings + weights.investments + weights.spending;
  const diff = 100 - sum;
  if (diff === 0) return weights;

  if (sum === 0) {
    return { savings: 50, investments: 30, spending: 20 };
  }

  const raw = keys.map((k) => {
    const scaled = (weights[k] / sum) * 100;
    return { key: k, floor: Math.floor(scaled), frac: scaled - Math.floor(scaled) };
  });

  let remaining = 100 - raw.reduce((acc, r) => acc + r.floor, 0);
  const byFrac = [...raw].sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remaining; i++) {
    byFrac[i % byFrac.length].floor += 1;
  }

  const next: SplitWeights = { savings: 0, investments: 0, spending: 0 };
  for (const item of raw) {
    next[item.key] = item.floor;
  }
  return next;
}

export function AutoPayWorkspace({
  isConnected = false,
  totalVaultUsd,
  buckets,
  splitWeights,
  rules,
  spendOnlyProfits,
  principalFloorUsd,
  busyAction,
  onSaveWeights,
  onRunSplit,
  onAddRule,
  onExecuteRule,
  onUpdateSpendOnlyProfits,
}: AutoPayWorkspaceProps) {
  const { mode } = usePrivacyView();
  const isPublic = mode === "public";

  // Paycheck split state
  const [editingWeights, setEditingWeights] = useState(false);
  const [draftWeights, setDraftWeights] = useState<SplitWeights>(splitWeights);

  useEffect(() => {
    setDraftWeights(splitWeights);
  }, [splitWeights]);

  const activeWeights = editingWeights ? draftWeights : splitWeights;
  const draftTotalPct =
    draftWeights.savings + draftWeights.investments + draftWeights.spending;
  const isSplitValid = draftTotalPct === 100;

  // Scheduled rules filter
  const [ruleFilter, setRuleFilter] = useState<RuleFilter>("all");
  const filteredRules = useMemo(() => {
    if (ruleFilter === "ready") return rules.filter((r) => r.lastPaidAt === null);
    if (ruleFilter === "paid") return rules.filter((r) => r.lastPaidAt !== null);
    return rules;
  }, [rules, ruleFilter]);

  // Mad-Libs Rule Creator state
  const labelInputRef = useRef<HTMLInputElement>(null);
  const recipientInputRef = useRef<HTMLInputElement>(null);
  const cadenceMenuRef = useRef<HTMLDivElement>(null);
  const [cadenceOpen, setCadenceOpen] = useState(false);

  const [ruleAmount, setRuleAmount] = useState("250");
  const [ruleIntervalDays, setRuleIntervalDays] = useState<number>(30);
  const [ruleLabel, setRuleLabel] = useState("");
  const [ruleRecipient, setRuleRecipient] = useState("");
  const [recipientPrompted, setRecipientPrompted] = useState(false);

  // Spend-Only-Profits state
  const [floorDraft, setFloorDraft] = useState(String(principalFloorUsd));
  useEffect(() => {
    setFloorDraft(String(principalFloorUsd));
  }, [principalFloorUsd]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        cadenceMenuRef.current &&
        !cadenceMenuRef.current.contains(e.target as Node)
      ) {
        setCadenceOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const parsedRuleAmount = Number(ruleAmount) || 0;
  const trimmedRecipient = ruleRecipient.trim();
  const isRecipientValid =
    isAddress(trimmedRecipient) &&
    trimmedRecipient.toLowerCase() !== zeroAddress;
  const canSubmitRule =
    isConnected &&
    ruleLabel.trim().length > 0 &&
    isRecipientValid &&
    parsedRuleAmount > 0 &&
    busyAction === null;

  const handleWeightChange = (key: BucketKey, rawStr: string) => {
    const parsed = parseInt(rawStr, 10);
    const clamped = Number.isNaN(parsed)
      ? 0
      : Math.max(0, Math.min(100, parsed));
    setDraftWeights((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleSaveSplit = async () => {
    if (!isConnected || !isSplitValid) return;
    const result = await onSaveWeights(draftWeights);
    if (result.ok) {
      setEditingWeights(false);
    }
  };

  const handleAddRuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitRule) return;
    const result = await onAddRule(
      ruleLabel.trim(),
      trimmedRecipient as Address,
      parsedRuleAmount,
      ruleIntervalDays
    );
    if (result.ok) {
      setRuleLabel("");
      setRuleRecipient("");
      setRecipientPrompted(false);
    }
  };

  const handleFillPreset = (preset: (typeof RULE_PRESETS)[number]) => {
    setRuleLabel(preset.label);
    setRuleAmount(String(preset.amountUsd));
    setRuleIntervalDays(preset.intervalDays);
    if (!ruleRecipient.trim()) {
      setRecipientPrompted(true);
      recipientInputRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      recipientInputRef.current?.focus();
    } else {
      setRecipientPrompted(false);
      labelInputRef.current?.focus();
    }
  };

  const focusRuleCreator = () => {
    labelInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    labelInputRef.current?.focus();
  };

  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F5F5F7]">
            Auto-Pay
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#8E8E93]">
            Recurring private bills and paycheck splits executed directly from
            your encrypted vault.
          </p>
          {!isConnected && (
            <p className="mt-1.5 font-mono text-[11px] text-[#F59E0B]">
              Connect wallet on BSC Testnet to sign
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onRunSplit()}
            disabled={!isConnected || busyAction !== null}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#27272A] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] disabled:opacity-40 cursor-pointer"
          >
            {busyAction === "run-split" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34D399]" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#34D399]" />
            )}
            <span>Run On-Chain Private Split</span>
          </button>

          <button
            type="button"
            onClick={focusRuleCreator}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add rule</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* LEFT MAIN COLUMN */}
        <div className="min-w-0 flex-1 space-y-6">
          {/* 1. Private Salary Split Card */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="px-5 pt-5 pb-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                    Paycheck split
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Homomorphic routing across encrypted Savings, Investments,
                    and Spending buckets.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
                      {(
                        (activeWeights.savings +
                          activeWeights.investments +
                          activeWeights.spending) *
                        100
                      ).toLocaleString()}{" "}
                      bps
                    </span>
                    <span className="text-[#2E2E32]">·</span>
                    <CipherValue
                      value={formatUsd(totalVaultUsd)}
                      cipherSeed={`autopay-total-${totalVaultUsd}`}
                      mode={mode}
                      size="sm"
                      showBadge={false}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (editingWeights) {
                        setDraftWeights(splitWeights);
                      }
                      setEditingWeights((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      editingWeights
                        ? "border border-[#26543d] bg-[#14231c] text-[#F5F5F7]"
                        : "bg-[#27272A] text-[#F5F5F7] hover:bg-[#323236]"
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3 text-[#8E8E93]" />
                    <span>{editingWeights ? "Cancel" : "Edit weights"}</span>
                  </button>
                </div>
              </div>

              {/* 10px 3-Segment Allocation Bar */}
              <div className="mt-4 flex h-2.5 w-full gap-0.5 overflow-hidden">
                {BUCKET_META.map((item) => {
                  const pct = activeWeights[item.key];
                  return (
                    <div
                      key={item.key}
                      style={{
                        width: `${Math.max(0, pct)}%`,
                        backgroundColor: item.color,
                      }}
                      className="h-full rounded-[3px] transition-all duration-300"
                      title={`${item.name}: ${pct}%`}
                    />
                  );
                })}
              </div>
            </div>

            {/* 3-Row Bucket Table */}
            <div className="overflow-x-auto border-t border-[#262629]/80">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#262629]/70 text-[11px] font-medium text-[#8E8E93]">
                    <th className="px-5 py-2.5 font-medium sm:px-6">Bucket</th>
                    <th className="px-3 py-2.5 font-medium">Asset</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Allocation
                    </th>
                    <th className="px-5 py-2.5 text-right font-medium sm:px-6">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262629]/70">
                  {BUCKET_META.map((item) => {
                    const pct = activeWeights[item.key];
                    const bal = buckets[item.key];
                    return (
                      <tr
                        key={item.key}
                        className="transition-colors hover:bg-[#232326]/45"
                      >
                        <td className="px-5 py-3 sm:px-6">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="font-medium text-[#F5F5F7]">
                              {item.name}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <AssetIcon symbol={item.assetSymbol} size={28} />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F5F5F7]">
                                {item.assetSymbol}
                              </p>
                              <p className="truncate text-[11px] text-[#8E8E93]">
                                {item.assetName}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right">
                          {editingWeights && !isPublic ? (
                            <div className="inline-flex items-center rounded-full border border-[#2E2E32] bg-[#0F0F10] px-2.5 py-1 focus-within:border-[#26543d]">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step={1}
                                value={draftWeights[item.key]}
                                onChange={(e) =>
                                  handleWeightChange(item.key, e.target.value)
                                }
                                aria-label={`${item.name} allocation percentage`}
                                className="w-12 bg-transparent text-right font-mono text-xs tabular-nums text-[#F5F5F7] focus:outline-none"
                              />
                              <span className="ml-1 font-mono text-[11px] text-[#8E8E93]">
                                %
                              </span>
                            </div>
                          ) : (
                            <CipherValue
                              value={`${pct}%`}
                              cipherSeed={`split-wt-${item.key}-${pct}`}
                              mode={mode}
                              size="sm"
                              showBadge={false}
                            />
                          )}
                        </td>

                        <td className="px-5 py-3 text-right sm:px-6">
                          <CipherValue
                            value={formatUsd(bal)}
                            cipherSeed={`split-bal-${item.key}-${bal}`}
                            mode={mode}
                            size="sm"
                            showBadge={false}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Inline Weight Editor Footer */}
            {editingWeights && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262629] bg-[#131314] px-5 py-3 text-xs sm:px-6">
                <button
                  type="button"
                  onClick={() =>
                    setDraftWeights((prev) => distributeSplitRemainder(prev))
                  }
                  className="rounded-full border border-[#2E2E32] bg-[#1C1C1F] px-3 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#27272A] cursor-pointer"
                >
                  Distribute remaining
                </button>

                <div className="font-mono tabular-nums">
                  <span className="text-[#8E8E93]">Total: </span>
                  <span
                    className={
                      isSplitValid
                        ? "font-semibold text-[#34D399]"
                        : "font-semibold text-[#E5484D]"
                    }
                  >
                    {draftTotalPct}%
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSaveSplit}
                  disabled={!isConnected || !isSplitValid || busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-1.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
                >
                  {busyAction === "save-split" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Save encrypted split</span>
                </button>
              </div>
            )}

            {/* Inline On-Chain Private Split Runner Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262629]/80 px-5 py-3.5 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F5F5F7]">
                  Redistribute encrypted vault balance
                </p>
                <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                  Calls{" "}
                  <span className="font-mono text-[#F5F5F7]">
                    KovaVault.executePrivateSplit()
                  </span>{" "}
                  across your saved {splitWeights.savings}% /{" "}
                  {splitWeights.investments}% / {splitWeights.spending}% weights.
                </p>
              </div>

              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={() => void onRunSplit()}
                  disabled={!isConnected || busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#27272A] px-4 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] disabled:opacity-40 cursor-pointer"
                >
                  {busyAction === "run-split" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34D399]" />
                  ) : (
                    <Play className="h-3 w-3 text-[#34D399]" />
                  )}
                  <span>Run On-Chain Private Split</span>
                </button>
                {!isConnected && (
                  <span className="font-mono text-[10px] text-[#8E8E93]">
                    Connect wallet on BSC Testnet to sign
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* 2. Scheduled Private Transfers Card */}
          <section className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-display text-[15px] font-semibold text-[#F5F5F7]">
                  Scheduled payments
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
                  {rules.length} {rules.length === 1 ? "rule" : "rules"}
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Filter scheduled payments"
                className="inline-flex items-center gap-1"
              >
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "ready", label: "Ready" },
                    { id: "paid", label: "Paid" },
                  ] as const
                ).map((tab) => {
                  const active = ruleFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setRuleFilter(tab.id)}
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
                    <th className="px-5 py-2.5 font-medium sm:px-6">Rule</th>
                    <th className="px-3 py-2.5 font-medium">Token</th>
                    <th className="px-3 py-2.5 font-medium">Cadence</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Amount
                    </th>
                    <th className="px-5 py-2.5 text-right font-medium sm:px-6">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262629]/70">
                  {rules.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-xs text-[#8E8E93] sm:px-6"
                      >
                        No on-chain Auto-Pay rules yet. Create your first
                        encrypted recurring rule on the right.
                      </td>
                    </tr>
                  ) : filteredRules.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-xs text-[#8E8E93] sm:px-6"
                      >
                        No scheduled payments in this view.
                      </td>
                    </tr>
                  ) : (
                    filteredRules.map((rule) => {
                      const isRunning = busyAction === `run-autopay-${rule.id}`;
                      return (
                        <tr
                          key={rule.id}
                          className="transition-colors hover:bg-[#232326]/45"
                        >
                          <td className="px-5 py-3.5 sm:px-6">
                            <div className="flex items-center gap-3">
                              <AssetIcon symbol="cUSDC" size={28} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="truncate font-semibold text-[#F5F5F7]">
                                    {rule.label}
                                  </p>
                                  {rule.lastPaidAt !== null && (
                                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" />
                                  )}
                                </div>
                                <p className="font-mono text-[11px] text-[#8E8E93]">
                                  {shortAddr(rule.recipient)}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3.5 font-mono text-[#8E8E93]">
                            cUSDC
                          </td>

                          <td className="px-3 py-3.5 text-[#8E8E93]">
                            Every {rule.intervalDays} days
                          </td>

                          <td className="px-3 py-3.5 text-right">
                            <CipherValue
                              value={formatUsd(rule.amountUsd)}
                              cipherSeed={`autopay-rule-${rule.id}-${rule.amountUsd}`}
                              mode={mode}
                              size="sm"
                              showBadge={false}
                            />
                          </td>

                          <td className="px-5 py-3.5 text-right sm:px-6">
                            <button
                              type="button"
                              onClick={() => void onExecuteRule(rule.id)}
                              disabled={!isConnected || busyAction !== null}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#27272A] px-3.5 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] disabled:opacity-40 cursor-pointer"
                            >
                              {isRunning ? (
                                <Loader2 className="h-3 w-3 animate-spin text-[#34D399]" />
                              ) : (
                                <Send className="h-3 w-3 text-[#8E8E93]" />
                              )}
                              <span>Pay now</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* RIGHT STICKY CONTROL RAIL */}
        <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-20 lg:w-[340px]">
          {/* 1. Declarative Mad-Libs Rule Creator Card */}
          <form
            onSubmit={handleAddRuleSubmit}
            className="space-y-5 rounded-2xl border border-[#262629] bg-[#171718] p-5"
          >
            {/* Full-Width Primary Off-White Pill CTA */}
            <div className="space-y-1.5">
              <button
                type="submit"
                disabled={!canSubmitRule}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] px-5 py-3 text-sm font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                {busyAction === "add-autopay" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>Encrypt &amp; Add Rule</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {!isConnected && (
                <p className="text-center font-mono text-[10px] text-[#8E8E93]">
                  Connect wallet on BSC Testnet to sign
                </p>
              )}
            </div>

            {/* Dark-Emerald Mad-Libs Controls */}
            <div
              ref={cadenceMenuRef}
              className="space-y-3 border-b border-[#262629] pb-5 text-[13px] text-[#8E8E93]"
            >
              {/* Row 1: Pay [ $ 250 ] in cUSDC */}
              <div className="flex flex-wrap items-center gap-2">
                <span>Pay</span>
                <label className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-[#F5F5F7] focus-within:border-[#34D399]/60">
                  <span className="font-mono text-xs text-[#34D399]">$</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={ruleAmount}
                    onChange={(e) => setRuleAmount(e.target.value)}
                    aria-label="Recurring payment amount in USD"
                    className="w-16 bg-transparent font-mono text-xs font-semibold tabular-nums text-[#F5F5F7] focus:outline-none"
                  />
                </label>
                <span>in cUSDC</span>
              </div>

              {/* Row 2: Every [ 30 days v ] */}
              <div className="relative flex flex-wrap items-center gap-2">
                <span>Every</span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setCadenceOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#192D24] cursor-pointer"
                  >
                    <span className="font-mono tabular-nums">
                      {ruleIntervalDays} days
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#34D399]" />
                  </button>

                  {cadenceOpen && (
                    <div className="absolute left-0 top-9 z-30 w-40 overflow-hidden rounded-xl border border-[#262629] bg-[#171718] p-1 shadow-2xl">
                      {CADENCE_CHOICES.map((opt) => {
                        const selected = ruleIntervalDays === opt.days;
                        return (
                          <button
                            key={opt.days}
                            type="button"
                            onClick={() => {
                              setRuleIntervalDays(opt.days);
                              setCadenceOpen(false);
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
              </div>
            </div>

            {/* Label & Recipient Inputs */}
            <div className="space-y-3 border-b border-[#262629] pb-5">
              <div>
                <label
                  htmlFor="autopay-rule-label"
                  className="block text-[11px] font-medium text-[#8E8E93]"
                >
                  Label
                </label>
                <input
                  ref={labelInputRef}
                  id="autopay-rule-label"
                  type="text"
                  value={ruleLabel}
                  onChange={(e) => setRuleLabel(e.target.value)}
                  placeholder="Rent"
                  className="mt-1.5 w-full rounded-xl border border-[#262629] bg-[#111112] px-3 py-2 text-xs text-[#F5F5F7] placeholder:text-[#8E8E93]/70 focus:border-[#26543d] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="autopay-rule-recipient"
                    className="block text-[11px] font-medium text-[#8E8E93]"
                  >
                    Recipient
                  </label>
                  {recipientPrompted && !ruleRecipient.trim() && (
                    <span className="text-[10.5px] font-medium text-[#FA7029]">
                      Required
                    </span>
                  )}
                </div>
                <input
                  ref={recipientInputRef}
                  id="autopay-rule-recipient"
                  type="text"
                  value={ruleRecipient}
                  onChange={(e) => {
                    setRuleRecipient(e.target.value);
                    if (e.target.value.trim()) setRecipientPrompted(false);
                  }}
                  placeholder="0x... recipient address"
                  className={`mt-1.5 w-full rounded-xl border bg-[#111112] px-3 py-2 font-mono text-xs text-[#F5F5F7] placeholder:text-[#8E8E93]/70 focus:outline-none transition-colors ${
                    recipientPrompted && !ruleRecipient.trim()
                      ? "border-[#FA7029] ring-1 ring-[#FA7029]/40"
                      : "border-[#262629] focus:border-[#26543d]"
                  }`}
                />
                {recipientPrompted && !ruleRecipient.trim() && (
                  <p className="mt-1.5 text-[11px] text-[#FA7029]">
                    Enter a 0x recipient address to enable Encrypt &amp; Add Rule.
                  </p>
                )}
              </div>
            </div>

            {/* Quick Presets (matching BuildWorkspace's Suggested feed) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#F5F5F7]">
                  Quick presets
                </h3>
                <span className="font-mono text-[11px] text-[#8E8E93]">
                  ERC-7984
                </span>
              </div>

              <div className="space-y-2">
                {RULE_PRESETS.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 rounded-xl px-1 py-1 transition-colors hover:bg-[#232326]/45"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AssetIcon symbol="cUSDC" size={28} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F5F7]">
                          {preset.label}
                        </p>
                        <p className="truncate font-mono text-[11px] tabular-nums text-[#8E8E93]">
                          {preset.subtitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFillPreset(preset)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#2E2E32] bg-[#0F0F10] px-2.5 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:border-[#3A3A3F] hover:bg-[#27272A] cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-[#8E8E93]" />
                      <span>Fill</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </form>

          {/* 2. Principal Protection Card (Spend-Only-Profits) */}
          <section className="space-y-4 rounded-2xl border border-[#262629] bg-[#171718] p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#8E8E93]" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
                    Spend-Only-Profits
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#8E8E93]">
                    Pauses payouts whenever execution would cross below your
                    encrypted principal floor.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={spendOnlyProfits}
                aria-label="Toggle Spend-Only-Profits guard"
                onClick={() =>
                  void onUpdateSpendOnlyProfits(
                    !spendOnlyProfits,
                    Number(floorDraft) || 0
                  )
                }
                disabled={!isConnected || busyAction !== null}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 cursor-pointer ${
                  spendOnlyProfits ? "bg-[#F4F4F5]" : "bg-[#27272A]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                    spendOnlyProfits
                      ? "translate-x-[18px] bg-[#111112]"
                      : "translate-x-1 bg-[#8E8E93]"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-[#262629]/80 pt-3.5 text-xs">
              <span className="text-[#8E8E93]">Encrypted Principal Floor</span>
              <CipherValue
                value={formatUsd(principalFloorUsd)}
                cipherSeed={`principal-floor-${principalFloorUsd}`}
                mode={mode}
                size="sm"
                showBadge={false}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 rounded-xl border border-[#262629] bg-[#111112] px-3 py-2 focus-within:border-[#26543d]">
                <span className="font-mono text-xs text-[#8E8E93]">$</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={floorDraft}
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
                  onChange={(e) => {
                    if (e.target.value.includes("-")) return;
                    setFloorDraft(e.target.value);
                  }}
                  aria-label="Encrypted principal floor in USD"
                  className="w-full bg-transparent font-mono text-sm font-medium tabular-nums text-[#F5F5F7] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: "$5k", value: 5000 },
                  { label: "$10k", value: 10000 },
                  { label: "$25k", value: 25000 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFloorDraft(String(opt.value))}
                    className="rounded-lg border border-[#262629] bg-[#0F0F10] py-1.5 font-mono text-[11px] tabular-nums text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextFloor = Math.max(0, Number(floorDraft) || 0);
                  void onUpdateSpendOnlyProfits(
                    nextFloor > 0 ? true : spendOnlyProfits,
                    nextFloor
                  );
                }}
                disabled={!isConnected || busyAction !== null}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#27272A] py-2.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] disabled:opacity-40 cursor-pointer"
              >
                {busyAction === "spend-only-profits" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34D399]" />
                )}
                <span>Update encrypted floor</span>
              </button>
              {!isConnected && (
                <p className="text-center font-mono text-[10px] text-[#8E8E93]">
                  Connect wallet on BSC Testnet to sign
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
