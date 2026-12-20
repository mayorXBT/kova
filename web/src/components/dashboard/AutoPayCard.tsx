"use client";

import React, { useEffect, useState } from "react";
import { CalendarClock, Plus, Send, ShieldCheck, Loader2 } from "lucide-react";
import type { Address } from "viem";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import { AssetIcon } from "@/components/dashboard/AssetIcons";
import type { AutoPayRule } from "@/hooks/useKovaVault";

interface AutoPayCardProps {
  rules: AutoPayRule[];
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  busyAction: string | null;
  onAddRule: (
    label: string,
    recipient: Address,
    amountUsd: number,
    intervalDays: number
  ) => Promise<void>;
  onExecuteRule: (ruleId: number) => Promise<void>;
  onUpdateSpendOnlyProfits: (enabled: boolean, floorUsd: number) => Promise<void>;
}

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function AutoPayCard({
  rules,
  spendOnlyProfits,
  principalFloorUsd,
  busyAction,
  onAddRule,
  onExecuteRule,
  onUpdateSpendOnlyProfits,
}: AutoPayCardProps) {
  const { mode } = usePrivacyView();

  const [label, setLabel] = useState("");
  const [recipient, setRecipient] = useState(
    "0xAb8483F64d9C6d1EcF9b849Ae677dD3315835cb2"
  );
  const [amount, setAmount] = useState("350");
  const [intervalDays, setIntervalDays] = useState("30");

  const [floorDraft, setFloorDraft] = useState(String(principalFloorUsd));
  useEffect(() => {
    setFloorDraft(String(principalFloorUsd));
  }, [principalFloorUsd]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !recipient.startsWith("0x") || recipient.length !== 42)
      return;
    await onAddRule(
      label,
      recipient as Address,
      Number(amount) || 0,
      Number(intervalDays) || 30
    );
    setLabel("");
  };

  return (
    <div className="rounded-2xl border border-[#262629] bg-[#171718] p-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#262629] pb-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#34D399]">
            Private Bills &amp; Principal Guard
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F5F5F7]">
            Auto-Pay &amp; Spend-Only-Profits
          </h2>
          <p className="mt-1 text-xs text-[#8E8E93]">
            Execute recurring ERC-7984 payments with encrypted amounts,
            optionally guarded by a confidential principal floor.
          </p>
        </div>
        <AssetIcon symbol="cUSDC" size={28} />
      </div>

      {/* Spend-Only-Profits Toggle */}
      <div className="mt-5 rounded-xl border border-[#262629] bg-[#0F0F10] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                spendOnlyProfits ? "text-[#34D399]" : "text-[#8E8E93]"
              }`}
            />
            <div>
              <p className="text-xs font-semibold text-[#F5F5F7]">
                Spend Only Profits Guard
              </p>
              <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                Auto-pay transfers execute only when vault balance stays above
                your encrypted principal floor.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={spendOnlyProfits}
            onClick={() =>
              onUpdateSpendOnlyProfits(!spendOnlyProfits, Number(floorDraft) || 0)
            }
            disabled={busyAction !== null}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              spendOnlyProfits ? "bg-[#34D399]" : "bg-[#27272A]"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-[#111112] transition-transform ${
                spendOnlyProfits ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#262629]/80 pt-3">
          <span className="text-[11px] text-[#8E8E93]">
            Encrypted Principal Floor:
          </span>
          <CipherValue
            value={`$${principalFloorUsd.toLocaleString()}`}
            cipherSeed={`principal-floor-${principalFloorUsd}`}
            mode={mode}
            size="sm"
          />
          <div className="ml-auto flex items-center gap-2">
            <input
              type="number"
              min="0"
              step="500"
              value={floorDraft}
              onChange={(e) => setFloorDraft(e.target.value)}
              className="w-28 rounded-lg border border-[#262629] bg-[#171718] px-2.5 py-1 font-mono text-xs tabular-nums text-[#F5F5F7] focus:border-[#34D399] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const nextFloor = Math.max(0, Number(floorDraft) || 0);
                onUpdateSpendOnlyProfits(
                  nextFloor > 0 ? true : spendOnlyProfits,
                  nextFloor
                );
              }}
              disabled={busyAction !== null}
              className="rounded-full border border-[#2E2E32] bg-[#27272A] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] hover:bg-[#323236] cursor-pointer"
            >
              Update Floor
            </button>
          </div>
        </div>
      </div>

      {/* Existing Rules */}
      <div className="mt-5 divide-y divide-[#262629]/60 rounded-xl border border-[#262629] bg-[#0F0F10]">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#8E8E93]" />
              <div>
                <p className="text-xs font-semibold text-[#F5F5F7]">
                  {rule.label}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#8E8E93]">
                  To {shortAddr(rule.recipient)} · Every {rule.intervalDays}d
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <CipherValue
                value={`$${rule.amountUsd.toLocaleString()}`}
                cipherSeed={`autopay-${rule.id}-${rule.amountUsd}`}
                mode={mode}
                size="sm"
              />
              <button
                type="button"
                onClick={() => onExecuteRule(rule.id)}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#27272A] px-3.5 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236] disabled:opacity-40 cursor-pointer"
              >
                {busyAction === `run-autopay-${rule.id}` ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Send className="h-3 w-3 text-[#34D399]" />
                )}
                <span>Pay Now</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Rule Form */}
      <form
        onSubmit={handleAdd}
        className="mt-5 space-y-3 rounded-xl border border-[#262629] bg-[#0F0F10] p-4"
      >
        <p className="text-xs font-medium text-[#F5F5F7]">
          Add Recurring Payment
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. Studio Rent)"
            className="rounded-lg border border-[#262629] bg-[#171718] px-3 py-2 text-xs text-[#F5F5F7] placeholder:text-[#8E8E93] focus:border-[#34D399] focus:outline-none"
          />
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Recipient 0x..."
            className="rounded-lg border border-[#262629] bg-[#171718] px-3 py-2 font-mono text-xs text-[#F5F5F7] placeholder:text-[#8E8E93] focus:border-[#34D399] focus:outline-none"
          />
          <input
            type="number"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (USD)"
            className="rounded-lg border border-[#262629] bg-[#171718] px-3 py-2 font-mono text-xs tabular-nums text-[#F5F5F7] placeholder:text-[#8E8E93] focus:border-[#34D399] focus:outline-none"
          />
          <input
            type="number"
            min="1"
            value={intervalDays}
            onChange={(e) => setIntervalDays(e.target.value)}
            placeholder="Interval (days)"
            className="rounded-lg border border-[#262629] bg-[#171718] px-3 py-2 font-mono text-xs tabular-nums text-[#F5F5F7] placeholder:text-[#8E8E93] focus:border-[#34D399] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={busyAction !== null || !label.trim()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
        >
          {busyAction === "add-autopay" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          <span>Encrypt &amp; Add Rule</span>
        </button>
      </form>
    </div>
  );
}
