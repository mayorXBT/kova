"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, Lock, Loader2 } from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";

interface BlindRebalanceCardProps {
  driftThresholdBps: number;
  keeperAddress: string;
  lastRebalanceAt: number | null;
  busyAction: string | null;
  onSaveConfig: (driftBps: number, keeper: string) => Promise<void>;
  onTriggerRebalance: () => Promise<void>;
}

export function BlindRebalanceCard({
  driftThresholdBps,
  keeperAddress,
  lastRebalanceAt,
  busyAction,
  onSaveConfig,
  onTriggerRebalance,
}: BlindRebalanceCardProps) {
  const { mode } = usePrivacyView();
  const [draftDriftBps, setDraftDriftBps] = useState(driftThresholdBps);
  const [draftKeeper, setDraftKeeper] = useState(keeperAddress);

  useEffect(() => {
    setDraftDriftBps(driftThresholdBps);
    setDraftKeeper(keeperAddress);
  }, [driftThresholdBps, keeperAddress]);

  return (
    <div className="rounded-2xl border border-[#232832] bg-[#14171D] p-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#232832] pb-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#2DD4BF]">
            Step 3 · Zero-MEV Autopilot
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
            Blind Rebalance
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Keepers check your encrypted drift threshold and realign buckets without
            learning your balances or target weights.
          </p>
        </div>

        <CipherValue
          value={`${(driftThresholdBps / 100).toFixed(1)}% (${driftThresholdBps} bps)`}
          cipherSeed={`drift-threshold-${driftThresholdBps}`}
          mode={mode}
          size="sm"
        />
      </div>

      {/* Drift Slider */}
      <div className="mt-5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#F8FAFC]">
            Encrypted Drift Threshold
          </span>
          <CipherValue
            value={`${(draftDriftBps / 100).toFixed(1)}%`}
            cipherSeed={`draft-drift-${draftDriftBps}`}
            mode={mode}
            size="sm"
            showBadge={false}
          />
        </div>
        <input
          type="range"
          min={100}
          max={1500}
          step={50}
          value={draftDriftBps}
          onChange={(e) => setDraftDriftBps(Number(e.target.value))}
          className="kova-slider w-full"
        />
        <div className="flex justify-between font-mono text-[10px] text-[#94A3B8]">
          <span>1.0% (100 bps)</span>
          <span>5.0% (500 bps)</span>
          <span>15.0% (1500 bps)</span>
        </div>
      </div>

      {/* Optional Keeper Address */}
      <div className="mt-4">
        <label className="block text-xs font-medium text-[#94A3B8]">
          Optional Authorized Keeper Address
        </label>
        <input
          type="text"
          value={draftKeeper}
          onChange={(e) => setDraftKeeper(e.target.value)}
          placeholder="0x0000000000000000000000000000000000000000"
          className="mt-1.5 w-full rounded-lg border border-[#232832] bg-[#0B0D10] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#2DD4BF] focus:outline-none"
        />
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onSaveConfig(draftDriftBps, draftKeeper)}
          disabled={busyAction !== null}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2DD4BF]/40 bg-[#2DD4BF]/10 px-4 py-2.5 text-xs font-semibold text-[#2DD4BF] transition-colors hover:bg-[#2DD4BF]/20 disabled:opacity-40 cursor-pointer"
        >
          {busyAction === "save-rebalance" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          <span>Save Encrypted Rule</span>
        </button>

        <button
          type="button"
          onClick={() => onTriggerRebalance()}
          disabled={busyAction !== null}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2DD4BF] px-4 py-2.5 text-xs font-semibold text-[#0B0D10] transition-colors hover:bg-[#5EEAD4] disabled:opacity-40 cursor-pointer"
        >
          {busyAction === "trigger-rebalance" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          <span>Trigger Blind Rebalance</span>
        </button>
      </div>

      {/* Anti-MEV explanation */}
      <div className="mt-5 rounded-xl border border-[#232832] bg-[#0B0D10]/70 p-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
          <div className="space-y-1 text-xs text-[#94A3B8]">
            <p className="font-medium text-[#F8FAFC]">Why this stops MEV</p>
            <p className="leading-relaxed">
              Standard vaults expose your exact portfolio size and rebalance delta in
              the mempool. Kova computes the drift comparison inside FHE ciphertext
              using <span className="font-mono text-[#F8FAFC]">FHE.select</span>, so
              neither the keeper nor block builders know whether funds moved or by how
              much.
            </p>
            {lastRebalanceAt && (
              <p className="pt-1 font-mono text-[11px] text-[#2DD4BF]">
                Last blind rebalance: {new Date(lastRebalanceAt * 1000).toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
