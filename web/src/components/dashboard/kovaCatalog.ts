import type { CryptoAssetSymbol } from "@/components/dashboard/AssetIcons";
import {
  hamiltonRoundBps,
  type BucketBps,
  type BucketKey,
  type RebalanceCadence,
  type WeightingMode,
} from "@/components/dashboard/strategyTemplates";

export type AssetCategory = "Confidential" | "Layer 1" | "DeFi" | "Stablecoins";
export type BacktestTimeframe = "1D" | "1W" | "1M" | "3M" | "1Y" | "5Y" | "ALL";

export interface CryptoAssetInfo {
  symbol: CryptoAssetSymbol;
  name: string;
  category: AssetCategory;
  price: number;
  priceLabel: string;
  marketCapB: number; // in billions USD
  marketCapLabel: string;
  change24h: number;
  annualReturnPct: number;
  maxDrawdownPct: number;
  color: string;
  bucketRole: BucketKey;
  sparkline1M: number[];
}

export interface StrategyAssetItem {
  symbol: CryptoAssetSymbol;
  weightBps: number; // sums to 10,000 when normalized
}

export interface SectorPreset {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  return1M: number;
  sparkline1M: number[];
  symbols: CryptoAssetSymbol[];
  defaultWeighting: WeightingMode;
  defaultCadence: RebalanceCadence;
  pattern: "dots" | "grid" | "waves" | "rings" | "mesh" | "bars";
}

export interface IndexPreset {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  return1Y: number;
  assets: StrategyAssetItem[];
  weighting: WeightingMode;
  cadence: RebalanceCadence;
  driftBps: number;
}

export interface PublishedStrategy {
  id: string;
  name: string;
  creator: string;
  category: string;
  tagline: string;
  about: string;
  vaultsCount: number;
  encryptedTvlUsd: number;
  cadence: RebalanceCadence;
  driftBps: number;
  weighting: WeightingMode;
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  holdings: StrategyAssetItem[];
  return1Y: number;
  sparkline: number[];
}

export const CRYPTO_ASSETS: Record<CryptoAssetSymbol, CryptoAssetInfo> = {
  BTC: {
    symbol: "BTC",
    name: "Bitcoin",
    category: "Layer 1",
    price: 94210.0,
    priceLabel: "$94,210",
    marketCapB: 1865.4,
    marketCapLabel: "$1.87T",
    change24h: 2.15,
    annualReturnPct: 54.2,
    maxDrawdownPct: -28.4,
    color: "#F7931A",
    bucketRole: "investments",
    sparkline1M: [86150, 87900, 88500, 90200, 91800, 93100, 94210],
  },
  ETH: {
    symbol: "ETH",
    name: "Ethereum",
    category: "Layer 1",
    price: 3184.5,
    priceLabel: "$3,184.50",
    marketCapB: 383.8,
    marketCapLabel: "$383.8B",
    change24h: -1.18,
    annualReturnPct: 38.6,
    maxDrawdownPct: -34.2,
    color: "#627EEA",
    bucketRole: "investments",
    sparkline1M: [3026, 3070, 3110, 3095, 3140, 3165, 3184.5],
  },
  USDT: {
    symbol: "USDT",
    name: "Tether USD",
    category: "Stablecoins",
    price: 1.0,
    priceLabel: "$1.00",
    marketCapB: 141.2,
    marketCapLabel: "$141.2B",
    change24h: 0.01,
    annualReturnPct: 4.8,
    maxDrawdownPct: -0.4,
    color: "#26A17B",
    bucketRole: "spending",
    sparkline1M: [0.9999, 1.0, 1.0, 1.0001, 1.0, 1.0, 1.0],
  },
  BNB: {
    symbol: "BNB",
    name: "BNB Chain",
    category: "Layer 1",
    price: 642.8,
    priceLabel: "$642.80",
    marketCapB: 93.4,
    marketCapLabel: "$93.4B",
    change24h: 3.42,
    annualReturnPct: 49.5,
    maxDrawdownPct: -24.8,
    color: "#F3BA2F",
    bucketRole: "investments",
    sparkline1M: [577, 588, 594, 608, 619, 631, 642.8],
  },
  SOL: {
    symbol: "SOL",
    name: "Solana",
    category: "Layer 1",
    price: 186.4,
    priceLabel: "$186.40",
    marketCapB: 89.2,
    marketCapLabel: "$89.2B",
    change24h: 4.12,
    annualReturnPct: 68.4,
    maxDrawdownPct: -38.5,
    color: "#9945FF",
    bucketRole: "investments",
    sparkline1M: [162, 168, 165, 173, 179, 182, 186.4],
  },
  USDC: {
    symbol: "USDC",
    name: "USD Coin",
    category: "Stablecoins",
    price: 1.0,
    priceLabel: "$1.00",
    marketCapB: 58.6,
    marketCapLabel: "$58.6B",
    change24h: 0.0,
    annualReturnPct: 5.1,
    maxDrawdownPct: -0.2,
    color: "#2775CA",
    bucketRole: "spending",
    sparkline1M: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
  },
  cUSDC: {
    symbol: "cUSDC",
    name: "Confidential USDC",
    category: "Confidential",
    price: 1.0,
    priceLabel: "$1.00",
    marketCapB: 12.4,
    marketCapLabel: "$12.4B",
    change24h: 0.02,
    annualReturnPct: 6.4,
    maxDrawdownPct: -0.1,
    color: "#34D399",
    bucketRole: "savings",
    sparkline1M: [1.0, 1.0003, 1.0005, 1.0007, 1.0009, 1.0011, 1.0014],
  },
  LINK: {
    symbol: "LINK",
    name: "Chainlink",
    category: "DeFi",
    price: 21.85,
    priceLabel: "$21.85",
    marketCapB: 13.9,
    marketCapLabel: "$13.9B",
    change24h: 2.86,
    annualReturnPct: 41.2,
    maxDrawdownPct: -35.6,
    color: "#3B82F6",
    bucketRole: "investments",
    sparkline1M: [19.4, 19.9, 20.1, 20.8, 21.2, 21.5, 21.85],
  },
  AVAX: {
    symbol: "AVAX",
    name: "Avalanche",
    category: "Layer 1",
    price: 36.7,
    priceLabel: "$36.70",
    marketCapB: 15.1,
    marketCapLabel: "$15.1B",
    change24h: -0.94,
    annualReturnPct: 31.8,
    maxDrawdownPct: -41.0,
    color: "#E84142",
    bucketRole: "investments",
    sparkline1M: [38.2, 37.9, 37.5, 37.8, 37.1, 36.9, 36.7],
  },
  ARB: {
    symbol: "ARB",
    name: "Arbitrum",
    category: "DeFi",
    price: 0.94,
    priceLabel: "$0.94",
    marketCapB: 3.9,
    marketCapLabel: "$3.9B",
    change24h: 1.62,
    annualReturnPct: 27.4,
    maxDrawdownPct: -44.2,
    color: "#38BDF8",
    bucketRole: "investments",
    sparkline1M: [0.85, 0.87, 0.86, 0.89, 0.91, 0.92, 0.94],
  },
  CAKE: {
    symbol: "CAKE",
    name: "PancakeSwap",
    category: "DeFi",
    price: 2.68,
    priceLabel: "$2.68",
    marketCapB: 0.82,
    marketCapLabel: "$820M",
    change24h: 5.14,
    annualReturnPct: 35.9,
    maxDrawdownPct: -39.4,
    color: "#D1884F",
    bucketRole: "investments",
    sparkline1M: [2.24, 2.31, 2.38, 2.45, 2.52, 2.61, 2.68],
  },
};

export const ASSET_LIST_BY_CAP: CryptoAssetInfo[] = Object.values(
  CRYPTO_ASSETS
).sort((a, b) => b.marketCapB - a.marketCapB);

export const SECTOR_PRESETS: SectorPreset[] = [
  {
    id: "bnb-ecosystem",
    name: "BNB Ecosystem",
    subtitle: "Native BSC liquidity & yield",
    description:
      "Core BNB Chain assets paired with confidential cUSDC reserves for private rebalancing.",
    return1M: 12.84,
    sparkline1M: [100, 102.1, 103.5, 106.2, 108.4, 110.9, 112.84],
    symbols: ["BNB", "CAKE", "cUSDC", "USDT"],
    defaultWeighting: "market_cap",
    defaultCadence: "daily",
    pattern: "dots",
  },
  {
    id: "confidential-stablecoins",
    name: "Confidential Stablecoins",
    subtitle: "Principal-protected ERC-7984 yield",
    description:
      "Dollar-pegged liquidity shielded through cUSDC for zero-leak salary routing and auto-pay.",
    return1M: 0.54,
    sparkline1M: [100, 100.08, 100.16, 100.24, 100.34, 100.44, 100.54],
    symbols: ["cUSDC", "USDC", "USDT"],
    defaultWeighting: "equal",
    defaultCadence: "weekly",
    pattern: "rings",
  },
  {
    id: "blue-chip-l1",
    name: "Blue-Chip Layer 1s",
    subtitle: "High-conviction base layer index",
    description:
      "Market-cap weighted exposure across BTC, ETH, BNB, SOL, and AVAX with blind drift protection.",
    return1M: 9.42,
    sparkline1M: [100, 101.8, 101.2, 104.5, 106.1, 107.8, 109.42],
    symbols: ["BTC", "ETH", "BNB", "SOL", "AVAX"],
    defaultWeighting: "market_cap",
    defaultCadence: "daily",
    pattern: "grid",
  },
  {
    id: "defi-yield",
    name: "DeFi Yield",
    subtitle: "Protocol revenue & oracle leaders",
    description:
      "Captures decentralized exchange, oracle, and rollup growth cushioned by cUSDC savings.",
    return1M: 14.15,
    sparkline1M: [100, 102.6, 104.0, 107.8, 110.2, 112.6, 114.15],
    symbols: ["ETH", "LINK", "CAKE", "ARB", "cUSDC"],
    defaultWeighting: "equal",
    defaultCadence: "3d",
    pattern: "waves",
  },
  {
    id: "ai-infra",
    name: "AI & Infra",
    subtitle: "Compute, data & high-throughput chains",
    description:
      "High-beta smart contract execution and decentralized oracle infrastructure with anti-MEV guards.",
    return1M: 11.76,
    sparkline1M: [100, 101.5, 104.2, 103.8, 107.9, 109.8, 111.76],
    symbols: ["ETH", "SOL", "LINK", "ARB"],
    defaultWeighting: "equal",
    defaultCadence: "daily",
    pattern: "mesh",
  },
  {
    id: "privacy-core",
    name: "Privacy Core",
    subtitle: "Zama FHE treasury & blue chips",
    description:
      "Balanced confidential portfolio anchoring ERC-7984 cUSDC alongside BTC, ETH, and BNB.",
    return1M: 7.95,
    sparkline1M: [100, 101.2, 102.5, 104.0, 105.1, 106.6, 107.95],
    symbols: ["cUSDC", "BTC", "ETH", "BNB"],
    defaultWeighting: "equal",
    defaultCadence: "weekly",
    pattern: "bars",
  },
];

export const INDEX_PRESETS: IndexPreset[] = [
  {
    id: "kova-core-50-30-20",
    name: "Kova Core 50/30/20",
    subtitle: "Flagship confidential salary & savings blueprint",
    description:
      "50% cUSDC Savings, 20% BNB + 10% BTC Investments, and 20% USDC Auto-Pay liquidity, rebalanced blindly every week.",
    return1Y: 24.6,
    assets: [
      { symbol: "cUSDC", weightBps: 5000 },
      { symbol: "BNB", weightBps: 2000 },
      { symbol: "USDC", weightBps: 2000 },
      { symbol: "BTC", weightBps: 1000 },
    ],
    weighting: "custom",
    cadence: "weekly",
    driftBps: 500,
  },
  {
    id: "confidential-top-5",
    name: "Confidential Top 5",
    subtitle: "Leading digital assets shielded by Zama FHE",
    description:
      "Tracks BTC, ETH, BNB, SOL, and cUSDC with daily automated drift checks and zero public weight disclosure.",
    return1Y: 46.8,
    assets: [
      { symbol: "BTC", weightBps: 3500 },
      { symbol: "ETH", weightBps: 2500 },
      { symbol: "BNB", weightBps: 1500 },
      { symbol: "SOL", weightBps: 1500 },
      { symbol: "cUSDC", weightBps: 1000 },
    ],
    weighting: "custom",
    cadence: "daily",
    driftBps: 500,
  },
  {
    id: "bnb-chain-leaders",
    name: "BNB Chain Leaders",
    subtitle: "High-liquidity BSC native treasury",
    description:
      "Focuses on BNB, PancakeSwap, BTC, and confidential stablecoin liquidity settled natively on BNB Smart Chain.",
    return1Y: 39.4,
    assets: [
      { symbol: "BNB", weightBps: 4000 },
      { symbol: "cUSDC", weightBps: 2500 },
      { symbol: "BTC", weightBps: 1500 },
      { symbol: "CAKE", weightBps: 1000 },
      { symbol: "USDT", weightBps: 1000 },
    ],
    weighting: "custom",
    cadence: "daily",
    driftBps: 500,
  },
  {
    id: "stablecoin-salary-reserve",
    name: "Stablecoin Salary Reserve",
    subtitle: "Low-volatility payroll & bill-pay vault",
    description:
      "100% dollar-denominated confidential stablecoin basket built for Spend-Only-Profits auto-pay schedules.",
    return1Y: 6.1,
    assets: [
      { symbol: "cUSDC", weightBps: 6000 },
      { symbol: "USDC", weightBps: 2500 },
      { symbol: "USDT", weightBps: 1500 },
    ],
    weighting: "custom",
    cadence: "monthly",
    driftBps: 250,
  },
];

export const PUBLISHED_STRATEGIES: PublishedStrategy[] = [
  {
    id: "kova-core-50-30-20",
    name: "Kova Core 50/30/20",
    creator: "Kova",
    category: "Salary & Savings",
    tagline: "50% cUSDC reserve, 30% shielded crypto growth, 20% auto-pay rail.",
    about:
      "Built for automated private payroll and long-term compounding on BNB Chain. Half of every confidential deposit stays anchored in ERC-7984 cUSDC, while 30% captures blue-chip BNB and BTC upside and 20% remains ready for encrypted recurring bills.",
    vaultsCount: 1482,
    encryptedTvlUsd: 4820400,
    cadence: "weekly",
    driftBps: 500,
    weighting: "custom",
    spendOnlyProfits: true,
    principalFloorUsd: 10000,
    holdings: [
      { symbol: "cUSDC", weightBps: 5000 },
      { symbol: "BNB", weightBps: 2000 },
      { symbol: "USDC", weightBps: 2000 },
      { symbol: "BTC", weightBps: 1000 },
    ],
    return1Y: 24.62,
    sparkline: [100, 103.2, 105.1, 108.4, 111.0, 114.8, 117.5, 121.3, 124.62],
  },
  {
    id: "confidential-top-5",
    name: "Confidential Top 5",
    creator: "Kova",
    category: "Core Index",
    tagline: "Zero-MEV exposure to BTC, ETH, BNB, SOL, and cUSDC.",
    about:
      "Maintains target weights across the top Layer 1 networks alongside a 10% confidential cUSDC buffer. All target weights and drift triggers are stored as Zama FHE euint64 ciphertexts so bots cannot front-run rebalances.",
    vaultsCount: 2190,
    encryptedTvlUsd: 9340150,
    cadence: "daily",
    driftBps: 500,
    weighting: "custom",
    spendOnlyProfits: false,
    principalFloorUsd: 8000,
    holdings: [
      { symbol: "BTC", weightBps: 3500 },
      { symbol: "ETH", weightBps: 2500 },
      { symbol: "BNB", weightBps: 1500 },
      { symbol: "SOL", weightBps: 1500 },
      { symbol: "cUSDC", weightBps: 1000 },
    ],
    return1Y: 48.35,
    sparkline: [100, 106, 104, 115, 122, 129, 136, 143, 148.35],
  },
  {
    id: "bnb-chain-leaders",
    name: "BNB Chain Leaders",
    creator: "Kova",
    category: "Ecosystem",
    tagline: "BNB + PancakeSwap momentum cushioned by cUSDC reserves.",
    about:
      "Concentrates on the deepest liquidity primitives on BNB Smart Chain while protecting treasury stability with a 35% encrypted stablecoin sleeve and automated daily drift checks.",
    vaultsCount: 964,
    encryptedTvlUsd: 3185900,
    cadence: "daily",
    driftBps: 500,
    weighting: "custom",
    spendOnlyProfits: true,
    principalFloorUsd: 11000,
    holdings: [
      { symbol: "BNB", weightBps: 4000 },
      { symbol: "cUSDC", weightBps: 2500 },
      { symbol: "BTC", weightBps: 1500 },
      { symbol: "CAKE", weightBps: 1000 },
      { symbol: "USDT", weightBps: 1000 },
    ],
    return1Y: 39.48,
    sparkline: [100, 104, 108, 111, 119, 125, 131, 135, 139.48],
  },
  {
    id: "blind-anti-mev-alpha",
    name: "Blind Anti-MEV Alpha",
    creator: "Kova",
    category: "High Growth",
    tagline: "High-conviction SOL, BTC, ETH, and LINK with hidden rebalances.",
    about:
      "Designed for active portfolio compounding without signaling trade sizes on-chain. Rebalances every 12 hours when encrypted drift exceeds 2.5%.",
    vaultsCount: 738,
    encryptedTvlUsd: 2642000,
    cadence: "12h",
    driftBps: 250,
    weighting: "equal",
    spendOnlyProfits: false,
    principalFloorUsd: 6000,
    holdings: [
      { symbol: "SOL", weightBps: 2500 },
      { symbol: "BTC", weightBps: 2500 },
      { symbol: "ETH", weightBps: 2500 },
      { symbol: "LINK", weightBps: 2500 },
    ],
    return1Y: 53.18,
    sparkline: [100, 107, 103, 116, 124, 131, 140, 147, 153.18],
  },
  {
    id: "defi-protocol-shield",
    name: "DeFi Protocol Shield",
    creator: "Kova",
    category: "DeFi Yield",
    tagline: "ETH, LINK, CAKE, ARB & cUSDC balanced via Hamilton bps.",
    about:
      "Pairs decentralized infrastructure leaders with an encrypted cUSDC liquidity sleeve, automatically harvesting volatility back into stable reserves.",
    vaultsCount: 615,
    encryptedTvlUsd: 1895400,
    cadence: "3d",
    driftBps: 500,
    weighting: "equal",
    spendOnlyProfits: true,
    principalFloorUsd: 9000,
    holdings: [
      { symbol: "ETH", weightBps: 2000 },
      { symbol: "LINK", weightBps: 2000 },
      { symbol: "CAKE", weightBps: 2000 },
      { symbol: "ARB", weightBps: 2000 },
      { symbol: "cUSDC", weightBps: 2000 },
    ],
    return1Y: 31.74,
    sparkline: [100, 103, 105, 109, 114, 119, 124, 128, 131.74],
  },
  {
    id: "stablecoin-salary-reserve",
    name: "Stablecoin Salary Reserve",
    creator: "Kova",
    category: "Treasury",
    tagline: "Principal-first cUSDC, USDC, and USDT treasury for private bills.",
    about:
      "Built for founders, DAOs, and earners who want zero price volatility with complete ERC-7984 balance confidentiality and Spend-Only-Profits auto-pay protection.",
    vaultsCount: 1120,
    encryptedTvlUsd: 6410800,
    cadence: "monthly",
    driftBps: 250,
    weighting: "custom",
    spendOnlyProfits: true,
    principalFloorUsd: 12000,
    holdings: [
      { symbol: "cUSDC", weightBps: 6000 },
      { symbol: "USDC", weightBps: 2500 },
      { symbol: "USDT", weightBps: 1500 },
    ],
    return1Y: 6.14,
    sparkline: [100, 100.7, 101.4, 102.2, 103.0, 103.8, 104.6, 105.4, 106.14],
  },
];

/**
 * Exact 10,000 bps Hamilton (largest-remainder) rounding for any array of weights.
 */
export function hamiltonRoundList(rawValues: number[]): number[] {
  const n = rawValues.length;
  if (n === 0) return [];
  const clamped = rawValues.map((v) => Math.max(0, v));
  const total = clamped.reduce((acc, v) => acc + v, 0);

  if (total <= 0) {
    const base = Math.floor(10000 / n);
    const rem = 10000 - base * n;
    return rawValues.map((_, i) => base + (i < rem ? 1 : 0));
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

  return floors;
}

export function computeWeightsForMode(
  symbols: CryptoAssetSymbol[],
  mode: WeightingMode,
  existing?: StrategyAssetItem[]
): StrategyAssetItem[] {
  if (symbols.length === 0) return [];

  if (mode === "equal") {
    const bpsList = hamiltonRoundList(symbols.map(() => 1));
    return symbols.map((symbol, idx) => ({ symbol, weightBps: bpsList[idx] }));
  }

  if (mode === "market_cap") {
    const bpsList = hamiltonRoundList(
      symbols.map((s) => CRYPTO_ASSETS[s].marketCapB)
    );
    return symbols.map((symbol, idx) => ({ symbol, weightBps: bpsList[idx] }));
  }

  // Custom mode: preserve existing weights where present, distribute remainder to new items
  const existingMap = new Map((existing ?? []).map((x) => [x.symbol, x.weightBps]));
  const raw = symbols.map((s) => existingMap.get(s) ?? 0);
  const sum = raw.reduce((a, b) => a + b, 0);
  if (sum === 0) {
    const bpsList = hamiltonRoundList(symbols.map(() => 1));
    return symbols.map((symbol, idx) => ({ symbol, weightBps: bpsList[idx] }));
  }
  return symbols.map((symbol, idx) => ({ symbol, weightBps: raw[idx] }));
}

export function distributeRemainingBps(
  items: StrategyAssetItem[]
): StrategyAssetItem[] {
  if (items.length === 0) return [];
  const total = items.reduce((a, b) => a + b.weightBps, 0);
  const diff = 10000 - total;
  if (diff === 0) return items;

  const zeroIndices = items
    .map((it, i) => (it.weightBps === 0 ? i : -1))
    .filter((i) => i >= 0);

  // If there are zero-weight rows and positive remaining, fill those first
  if (diff > 0 && zeroIndices.length > 0) {
    const share = Math.floor(diff / zeroIndices.length);
    let rem = diff - share * zeroIndices.length;
    return items.map((it, idx) => {
      if (!zeroIndices.includes(idx)) return it;
      const add = share + (rem > 0 ? 1 : 0);
      if (rem > 0) rem -= 1;
      return { ...it, weightBps: it.weightBps + add };
    });
  }

  // Otherwise proportionally re-normalize to 10,000 bps
  const rounded = hamiltonRoundList(items.map((it) => Math.max(0, it.weightBps)));
  return items.map((it, idx) => ({ ...it, weightBps: rounded[idx] }));
}

/**
 * Map arbitrary N-asset strategy into KovaVault's 3 on-chain encrypted buckets
 * (Savings / Investments / Spending) summing to exact 10,000 bps.
 */
export function mapAssetsToBucketBps(items: StrategyAssetItem[]): BucketBps {
  if (items.length === 0) {
    return { savings: 5000, investments: 3000, spending: 2000 };
  }
  const raw: BucketBps = { savings: 0, investments: 0, spending: 0 };
  for (const item of items) {
    const role = CRYPTO_ASSETS[item.symbol].bucketRole;
    raw[role] += Math.max(0, item.weightBps);
  }
  return hamiltonRoundBps(raw);
}

const TIMEFRAME_YEARS: Record<BacktestTimeframe, number> = {
  "1D": 1 / 365,
  "1W": 1 / 52,
  "1M": 1 / 12,
  "3M": 0.25,
  "1Y": 1,
  "5Y": 5,
  ALL: 6.5,
};

export const TIMEFRAME_RETURN_LABEL: Record<BacktestTimeframe, string> = {
  "1D": "1-day return",
  "1W": "1-week return",
  "1M": "1-month return",
  "3M": "3-month return",
  "1Y": "1-year return",
  "5Y": "5-year return",
  ALL: "All-time return",
};

const CADENCE_BOOST: Record<RebalanceCadence, number> = {
  hourly: 1.06,
  "4h": 1.05,
  "12h": 1.04,
  daily: 1.03,
  "3d": 1.015,
  weekly: 1.0,
  monthly: 0.98,
};

export interface BacktestResult {
  cumulativeReturnPct: number;
  avgAnnualReturnPct: number;
  worstDeclinePct: number;
  weightedMarketCapB: number;
  weightedMarketCapLabel: string;
  series: number[];
  periodLabel: string;
}

export function formatMarketCapB(billions: number): string {
  if (billions >= 1000) return `$${(billions / 1000).toFixed(2)}T`;
  if (billions >= 1) return `$${billions.toFixed(1)}B`;
  return `$${Math.round(billions * 1000)}M`;
}

/**
 * Deterministic live backtest calculator reacting to asset mix, weights, cadence, and timeframe.
 */
export function computeStrategyBacktest(
  items: StrategyAssetItem[],
  timeframe: BacktestTimeframe,
  cadence: RebalanceCadence
): BacktestResult {
  if (items.length === 0) {
    return {
      cumulativeReturnPct: 0,
      avgAnnualReturnPct: 0,
      worstDeclinePct: 0,
      weightedMarketCapB: 0,
      weightedMarketCapLabel: "$0",
      series: [100, 100, 100, 100, 100, 100, 100, 100],
      periodLabel: TIMEFRAME_RETURN_LABEL[timeframe],
    };
  }

  const totalW = Math.max(
    1,
    items.reduce((acc, it) => acc + Math.max(0, it.weightBps), 0)
  );

  let weightedAnnual = 0;
  let weightedDrawdown = 0;
  let weightedCap = 0;
  let seed = 17;

  items.forEach((it, idx) => {
    const w = Math.max(0, it.weightBps) / totalW;
    const info = CRYPTO_ASSETS[it.symbol];
    weightedAnnual += w * info.annualReturnPct;
    weightedDrawdown += w * info.maxDrawdownPct;
    weightedCap += w * info.marketCapB;
    seed += (idx + 1) * Math.round(w * 1000) + it.symbol.charCodeAt(0) * 13;
  });

  // Diversification slightly reduces drawdown
  const divFactor = Math.max(0.76, 1 - (items.length - 1) * 0.04);
  const boost = CADENCE_BOOST[cadence];
  const avgAnnualReturnPct = Math.round(weightedAnnual * boost * 10) / 10;
  const worstDeclinePct = Math.round(weightedDrawdown * divFactor * 10) / 10;

  const years = TIMEFRAME_YEARS[timeframe];
  const compounded = (Math.pow(1 + avgAnnualReturnPct / 100, years) - 1) * 100;
  const cumulativeReturnPct = Math.round(compounded * 100) / 100;

  // Build deterministic realistic 24-point equity curve ending at 100 + cumulativeReturnPct
  const pointsCount = 24;
  const endVal = 100 + cumulativeReturnPct;
  const volatilityAmp = Math.max(0.4, Math.abs(worstDeclinePct) * 0.14 * Math.min(1.6, Math.sqrt(years)));

  const series: number[] = [];
  for (let i = 0; i < pointsCount; i++) {
    const t = i / (pointsCount - 1);
    const smoothCurve = 100 + (endVal - 100) * Math.pow(t, 1.12);
    const wave1 = Math.sin(t * Math.PI * 3.5 + (seed % 11)) * volatilityAmp * t * (1 - t * 0.35);
    const wave2 = Math.cos(t * Math.PI * 7.2 + (seed % 7)) * (volatilityAmp * 0.45) * Math.sin(t * Math.PI);
    const val = i === 0 ? 100 : i === pointsCount - 1 ? endVal : Math.max(40, smoothCurve + wave1 + wave2);
    series.push(Math.round(val * 100) / 100);
  }

  return {
    cumulativeReturnPct,
    avgAnnualReturnPct,
    worstDeclinePct,
    weightedMarketCapB: weightedCap,
    weightedMarketCapLabel: formatMarketCapB(weightedCap),
    series,
    periodLabel: TIMEFRAME_RETURN_LABEL[timeframe],
  };
}

/**
 * 3-month benchmark comparison series for StrategyDetailView.
 */
export function computeComparison3M(
  items: StrategyAssetItem[],
  cadence: RebalanceCadence
) {
  const strat = computeStrategyBacktest(items, "3M", cadence);
  const stratPct = strat.cumulativeReturnPct;
  const bnbPct = 11.42;
  const btcPct = 12.85;

  const n = 20;
  const strategySeries: number[] = [];
  const bnbSeries: number[] = [];
  const btcSeries: number[] = [];

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const idx = Math.min(
      strat.series.length - 1,
      Math.round(t * (strat.series.length - 1))
    );
    strategySeries.push(Math.round((strat.series[idx] - 100) * 100) / 100);

    const bnbVal =
      i === 0
        ? 0
        : i === n - 1
          ? bnbPct
          : bnbPct * t + Math.sin(t * Math.PI * 3.2) * 2.1 - Math.cos(t * Math.PI * 5.4) * 0.9;
    bnbSeries.push(Math.round(bnbVal * 100) / 100);

    const btcVal =
      i === 0
        ? 0
        : i === n - 1
          ? btcPct
          : btcPct * t + Math.cos(t * Math.PI * 2.8) * 1.8 - Math.sin(t * Math.PI * 6.1) * 0.8;
    btcSeries.push(Math.round(btcVal * 100) / 100);
  }

  return {
    strategySeries,
    bnbSeries,
    btcSeries,
    strategyDelta: stratPct,
    bnbDelta: bnbPct,
    btcDelta: btcPct,
  };
}
