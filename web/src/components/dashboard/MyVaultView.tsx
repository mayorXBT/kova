"use client";

import React from "react";
import { ArrowRight, Coins, RefreshCw, Split } from "lucide-react";
import { OverviewStrip } from "@/components/dashboard/OverviewStrip";
import { WrapDepositCard } from "@/components/dashboard/WrapDepositCard";
import { BlindRebalanceCard } from "@/components/dashboard/BlindRebalanceCard";
import type { SplitWeights } from "@/hooks/useKovaVault";
import type { ExecutionFlowKind } from "@/components/dashboard/ExecutionPreviewModal";

interface MyVaultViewProps {
  totalVaultUsd: number;
  buckets: {
    savings: number;
    investments: number;
    spending: number;
  };
  splitWeights: SplitWeights;
  testUsdcBalance: number;
  cUsdcBalance: number;
  driftThresholdBps: number;
  keeperAddress: string;
  lastRebalanceAt: number | null;
  busyAction: string | null;
  onMintFaucet: (amountUsd: number) => Promise<void>;
  onWrap: (amountUsd: number) => Promise<void>;
  onDeposit: (amountUsd: number) => Promise<void>;
  onSaveRebalanceConfig: (driftBps: number, keeper: string) => Promise<void>;
  onTriggerRebalance: () => Promise<void>;
  onOpenExecution: (flow: ExecutionFlowKind) => void;
  onGoToBuilder: () => void;
}

export function MyVaultView({
  totalVaultUsd,
  buckets,
  splitWeights,
  testUsdcBalance,
  cUsdcBalance,
  driftThresholdBps,
  keeperAddress,
  lastRebalanceAt,
  busyAction,
  onMintFaucet,
  onWrap,
  onDeposit,
  onSaveRebalanceConfig,
  onTriggerRebalance,
  onOpenExecution,
  onGoToBuilder,
}: MyVaultViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            My Confidential Vault
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Monitor your encrypted ERC-7984 buckets, wrap TestUSDC into cUSDC, and
            trigger blind rebalances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenExecution("salary-split")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#232832] bg-[#14171D] px-3.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#2DD4BF]/40 cursor-pointer"
          >
            <Split className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span>Private Salary Split</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenExecution("rebalance")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#232832] bg-[#14171D] px-3.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#2DD4BF]/40 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Blind Rebalance</span>
          </button>
          <button
            type="button"
            onClick={onGoToBuilder}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2DD4BF] px-4 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#5EEAD4] cursor-pointer"
          >
            <Coins className="h-3.5 w-3.5" />
            <span>Edit in Builder</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Overview Strip: Total Equity + 3 Encrypted Buckets */}
      <OverviewStrip
        totalVaultUsd={totalVaultUsd}
        buckets={buckets}
        splitWeights={splitWeights}
      />

      {/* Wrap & Deposit + Blind Rebalance */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <WrapDepositCard
            testUsdcBalance={testUsdcBalance}
            cUsdcBalance={cUsdcBalance}
            busyAction={busyAction}
            onMintFaucet={onMintFaucet}
            onWrap={onWrap}
            onDeposit={onDeposit}
          />
        </div>
        <div className="lg:col-span-6">
          <BlindRebalanceCard
            driftThresholdBps={driftThresholdBps}
            keeperAddress={keeperAddress}
            lastRebalanceAt={lastRebalanceAt}
            busyAction={busyAction}
            onSaveConfig={onSaveRebalanceConfig}
            onTriggerRebalance={onTriggerRebalance}
          />
        </div>
      </div>
    </div>
  );
}
