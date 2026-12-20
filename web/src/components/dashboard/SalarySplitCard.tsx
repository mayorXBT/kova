"use client";

import React, { useEffect, useState } from "react";
import { Split, Lock, Play, Loader2 } from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import type { SplitWeights } from "@/hooks/useKovaVault";

interface SalarySplitCardProps {
  splitWeights: SplitWeights;
  busyAction: string | null;
  onSaveWeights: (next: SplitWeights) => Promise<void>;
  onRunSplit: (paycheckUsd: number) => Promise<void>;
}

export function SalarySplitCard({
  splitWeights,
  busyAction,
  onSaveWeights,
  onRunSplit,
}: SalarySplitCardProps) {
  const { mode } = usePrivacyView();
  const [draft, setDraft] = useState<SplitWeights>(splitWeights);
  const [paycheckAmount, setPaycheckAmount] = useState("4000");

  useEffect(() => {
    setDraft(splitWeights);
  }, [splitWeights]);

  const totalPct = draft.savings + draft.investments + draft.spending;
  const totalBps = totalPct * 100;
  const isValid = totalPct === 100;

  const updateBucket = (key: keyof SplitWeights, rawVal: number) => {
    const val = Math.max(0, Math.min(100, rawVal));
    const others = (["savings", "investments", "spending"] as const).filter(
      (k) => k !== key
    );
    const remaining = 100 - val;
    const otherSum = draft[others[0]] + draft[others[1]];

    if (otherSum === 0) {
      const first = Math.floor(remaining / 2);
      setDraft({
        ...draft,
        [key]: val,
        [others[0]]: first,
        [others[1]]: remaining - first,
      });
      return;
    }

    const first = Math.round((draft[others[0]] / otherSum) * remaining);
    const second = remaining - first;
    setDraft({
      ...draft,
      [key]: val,
      [others[0]]: first,
      [others[1]]: second,
    });
  };

  return (
    <div className="rounded-2xl border border-[#262629] bg-[#171718] p-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#262629] pb-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#34D399]">
            Encrypted Payroll Routing
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F5F5F7]">
            Private Salary Splitter
          </h2>
          <p className="mt-1 text-xs text-[#8E8E93]">
            Allocate incoming paychecks across Savings, Investments, and
            Spending using encrypted basis points summing to 10,000 bps.
          </p>
        </div>

        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] tabular-nums ${
            isValid
              ? "border-[#26543d] bg-[#14231c] text-[#34D399]"
              : "border-[#E5484D]/40 bg-[#E5484D]/10 text-[#E5484D]"
          }`}
        >
          {totalBps.toLocaleString()} / 10,000 bps
        </span>
      </div>

      {/* Sliders */}
      <div className="mt-5 space-y-4">
        {(
          [
            { key: "savings", label: "Savings Bucket", color: "#34D399" },
            { key: "investments", label: "Investments Bucket", color: "#60A5FA" },
            { key: "spending", label: "Spending Bucket", color: "#A78BFA" },
          ] as const
        ).map((item) => (
          <div key={item.key} className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-[#F5F5F7]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
              </span>
              <CipherValue
                value={`${draft[item.key]}% (${(draft[item.key] * 100).toLocaleString()} bps)`}
                cipherSeed={`draft-split-${item.key}-${draft[item.key]}`}
                mode={mode}
                size="sm"
                showBadge={false}
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={draft[item.key]}
              onChange={(e) => updateBucket(item.key, Number(e.target.value))}
              className="kova-slider w-full accent-[#34D399]"
            />
          </div>
        ))}
      </div>

      {/* Save Encrypted Weights */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onSaveWeights(draft)}
          disabled={!isValid || busyAction !== null}
          className="inline-flex items-center gap-2 rounded-full border border-[#26543d] bg-[#14231c] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#1A2F26] disabled:opacity-40 cursor-pointer"
        >
          {busyAction === "save-split" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34D399]" />
          ) : (
            <Lock className="h-3.5 w-3.5 text-[#34D399]" />
          )}
          <span>Encrypt &amp; Save Weights</span>
        </button>
      </div>

      {/* Run Private Split */}
      <div className="mt-5 rounded-xl border border-[#262629] bg-[#0F0F10] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-[#8E8E93]">
              Incoming Paycheck / Deposit (cUSDC)
            </label>
            <input
              type="number"
              min="1"
              step="100"
              value={paycheckAmount}
              onChange={(e) => setPaycheckAmount(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#262629] bg-[#171718] px-3 py-2 font-mono text-sm tabular-nums text-[#F5F5F7] focus:border-[#34D399] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => onRunSplit(Number(paycheckAmount) || 0)}
            disabled={busyAction !== null || (Number(paycheckAmount) || 0) <= 0}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#F4F4F5] px-5 py-2.5 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            {busyAction === "run-split" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>Run Private Split</span>
          </button>
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#8E8E93]">
          <Split className="h-3.5 w-3.5 text-[#34D399]" />
          <span>
            Homomorphic multiplication splits your deposit on-chain without
            revealing your salary or bucket ratios.
          </span>
        </p>
      </div>
    </div>
  );
}
