"use client";

import React from "react";
import { Shield, PiggyBank, TrendingUp, CreditCard } from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";
import type { SplitWeights } from "@/hooks/useKovaVault";

interface OverviewStripProps {
  totalVaultUsd: number;
  buckets: {
    savings: number;
    investments: number;
    spending: number;
  };
  splitWeights: SplitWeights;
}

function fmtUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function OverviewStrip({
  totalVaultUsd,
  buckets,
  splitWeights,
}: OverviewStripProps) {
  const { mode } = usePrivacyView();

  const cards = [
    {
      title: "Total Vault Balance",
      subtitle: "Encrypted cUSDC (ERC-7984)",
      amount: fmtUsd(totalVaultUsd),
      seed: `total-vault-${totalVaultUsd}`,
      weight: null as string | null,
      icon: Shield,
      featured: true,
    },
    {
      title: "Savings Bucket",
      subtitle: "Reserve & principal protection",
      amount: fmtUsd(buckets.savings),
      seed: `bucket-savings-${buckets.savings}`,
      weight: `${splitWeights.savings}%`,
      icon: PiggyBank,
      featured: false,
    },
    {
      title: "Investments Bucket",
      subtitle: "Blind-rebalanced allocation",
      amount: fmtUsd(buckets.investments),
      seed: `bucket-investments-${buckets.investments}`,
      weight: `${splitWeights.investments}%`,
      icon: TrendingUp,
      featured: false,
    },
    {
      title: "Spending Bucket",
      subtitle: "Auto-pay & recurring bills",
      amount: fmtUsd(buckets.spending),
      seed: `bucket-spending-${buckets.spending}`,
      weight: `${splitWeights.spending}%`,
      icon: CreditCard,
      featured: false,
    },
  ];

  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className={`rounded-2xl border p-5 transition-colors ${
              card.featured
                ? "border-[#2DD4BF]/30 bg-[#14171D] shadow-[0_0_32px_-16px_rgba(45,212,191,0.35)]"
                : "border-[#232832] bg-[#14171D]"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-[#94A3B8]">
                <Icon
                  className={`h-4 w-4 ${
                    card.featured ? "text-[#2DD4BF]" : "text-[#94A3B8]"
                  }`}
                />
                <span>{card.title}</span>
              </div>

              {card.weight && (
                <CipherValue
                  value={card.weight}
                  cipherSeed={`weight-${card.title}-${card.weight}`}
                  mode={mode}
                  size="sm"
                  showBadge={false}
                />
              )}
            </div>

            <div className="mt-3">
              <CipherValue
                value={card.amount}
                cipherSeed={card.seed}
                mode={mode}
                size="lg"
              />
            </div>

            <p className="mt-2 text-xs text-[#94A3B8]">{card.subtitle}</p>
          </div>
        );
      })}
    </section>
  );
}
