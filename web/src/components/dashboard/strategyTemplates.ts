import type { SplitWeights } from "@/hooks/useKovaVault";

export type BucketKey = "savings" | "investments" | "spending";

export type WeightingMode = "market_cap" | "equal" | "custom";

export type RebalanceCadence =
  | "hourly"
  | "4h"
  | "12h"
  | "daily"
  | "3d"
  | "weekly"
  | "monthly";

export interface BucketBps {
  savings: number;
  investments: number;
  spending: number;
}

export interface StrategyTemplate {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: "Salary" | "Yield" | "Growth" | "Guardrail" | "Treasury";
  weightsBps: BucketBps;
  driftThresholdBps: number;
  cadence: RebalanceCadence;
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  projectedAnnualReturn: string;
  positiveReturn: boolean;
  sparkline: number[];
}

export const BUCKET_META: Record<
  BucketKey,
  {
    symbol: string;
    name: string;
    subtitle: string;
    color: string;
    bgTint: string;
    estimatedApy: number;
  }
> = {
  savings: {
    symbol: "cSAV",
    name: "Savings Vault",
    subtitle: "ERC-7984 cUSDC · Principal-protected reserve",
    color: "#34D399",
    bgTint: "rgba(52, 211, 153, 0.14)",
    estimatedApy: 5.4,
  },
  investments: {
    symbol: "cINV",
    name: "Investments Engine",
    subtitle: "FHE-shielded yield & anti-MEV compounding",
    color: "#60A5FA",
    bgTint: "rgba(96, 165, 250, 0.14)",
    estimatedApy: 14.8,
  },
  spending: {
    symbol: "cSPD",
    name: "Spending Reserve",
    subtitle: "Liquid cUSDC rail for recurring Auto-Pay",
    color: "#A78BFA",
    bgTint: "rgba(167, 139, 250, 0.14)",
    estimatedApy: 1.8,
  },
};

export const CADENCE_LABELS: Record<RebalanceCadence, string> = {
  hourly: "Every hour",
  "4h": "Every 4 hours",
  "12h": "Every 12 hours",
  daily: "Daily",
  "3d": "Every 3 days",
  weekly: "Weekly",
  monthly: "Monthly",
};

export const WEIGHTING_LABELS: Record<WeightingMode, string> = {
  equal: "By equal weight",
  market_cap: "By market cap",
  custom: "Custom",
};

/**
 * Largest-remainder (Hamilton) rounding to guarantee exact 10,000 bps sum.
 */
export function hamiltonRoundBps(raw: BucketBps): BucketBps {
  const keys: BucketKey[] = ["savings", "investments", "spending"];
  const clamped = keys.map((k) => Math.max(0, raw[k]));
  const total = clamped.reduce((acc, v) => acc + v, 0);

  if (total <= 0) {
    return { savings: 3334, investments: 3333, spending: 3333 };
  }

  const exact = clamped.map((v) => (v / total) * 10000);
  const floors = exact.map((v) => Math.floor(v));
  const remainder = 10000 - floors.reduce((acc, v) => acc + v, 0);

  const ranked = exact
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floors[ranked[i % ranked.length].idx] += 1;
  }

  return {
    savings: floors[0],
    investments: floors[1],
    spending: floors[2],
  };
}

/**
 * Convert 10,000-bps weights into integer percentage weights summing to 100
 * for KovaVault contract persistence.
 */
export function bpsToPercentSplit(bps: BucketBps): SplitWeights {
  const keys: BucketKey[] = ["savings", "investments", "spending"];
  const exact = keys.map((k) => (bps[k] / 10000) * 100);
  const floors = exact.map((v) => Math.floor(v));
  const remainder = 100 - floors.reduce((acc, v) => acc + v, 0);

  const ranked = exact
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floors[ranked[i % ranked.length].idx] += 1;
  }

  return {
    savings: floors[0],
    investments: floors[1],
    spending: floors[2],
  };
}

export function percentSplitToBps(split: SplitWeights): BucketBps {
  return hamiltonRoundBps({
    savings: split.savings * 100,
    investments: split.investments * 100,
    spending: split.spending * 100,
  });
}

export function formatBpsPercent(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

export const STRATEGY_TEMPLATES: StrategyTemplate[] = [
  {
    id: "private-salary-50-30-20",
    name: "Kova Core 50/30/20",
    tagline: "Automated paycheck routing with zero-leak FHE accounting.",
    description:
      "Routes every confidential cUSDC deposit into 50% principal-protected Savings, 30% Investments, and 20% liquid Spending with a 5.0% blind drift guard.",
    category: "Salary",
    weightsBps: { savings: 5000, investments: 3000, spending: 2000 },
    driftThresholdBps: 500,
    cadence: "weekly",
    spendOnlyProfits: true,
    principalFloorUsd: 10000,
    projectedAnnualReturn: "+24.6%",
    positiveReturn: true,
    sparkline: [100, 102.4, 104.1, 107.2, 110.5, 114.2, 118.4, 121.8, 124.6],
  },
  {
    id: "conservative-yield-vault",
    name: "Stablecoin Salary Reserve",
    tagline: "Capital preservation first, shielded yield second.",
    description:
      "Holds principal-protected cUSDC, USDC, and USDT liquidity with tight 2.5% drift control and Spend-Only-Profits auto-pay guardrails.",
    category: "Yield",
    weightsBps: { savings: 7000, investments: 2000, spending: 1000 },
    driftThresholdBps: 250,
    cadence: "monthly",
    spendOnlyProfits: true,
    principalFloorUsd: 12000,
    projectedAnnualReturn: "+8.92%",
    positiveReturn: true,
    sparkline: [100, 100.8, 101.6, 102.5, 103.6, 104.9, 106.2, 107.6, 108.92],
  },
  {
    id: "blind-anti-mev-growth",
    name: "Confidential Top 5",
    tagline: "Blue-chip multi-asset allocation with opaque on-chain rebalance thresholds.",
    description:
      "Allocates across BTC, ETH, BNB, SOL, and cUSDC while keeping rebalance triggers and bucket weights encrypted under Zama FHE so MEV bots cannot front-run.",
    category: "Growth",
    weightsBps: { savings: 2000, investments: 6500, spending: 1500 },
    driftThresholdBps: 500,
    cadence: "daily",
    spendOnlyProfits: false,
    principalFloorUsd: 8000,
    projectedAnnualReturn: "+58.4%",
    positiveReturn: true,
    sparkline: [100, 108, 105, 118, 126, 134, 141, 150, 158.4],
  },
  {
    id: "profit-only-spending",
    name: "BNB Chain Leaders",
    tagline: "BNB ecosystem growth paired with principal-protected cUSDC reserves.",
    description:
      "Captures BNB and PancakeSwap upside alongside confidential stablecoin buffers with automated blind rebalancing on BNB Smart Chain.",
    category: "Guardrail",
    weightsBps: { savings: 4500, investments: 4500, spending: 1000 },
    driftThresholdBps: 500,
    cadence: "daily",
    spendOnlyProfits: true,
    principalFloorUsd: 11000,
    projectedAnnualReturn: "+44.2%",
    positiveReturn: true,
    sparkline: [100, 104, 109, 113, 121, 127, 133, 139, 144.2],
  },
];
