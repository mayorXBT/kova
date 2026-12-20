import type { CryptoAssetSymbol } from "@/components/dashboard/AssetIcons";

export interface LiveAssetMarket {
  symbol: CryptoAssetSymbol;
  binanceSymbol: string | null;
  price: number;
  priceLabel: string;
  change24h: number;
  change1W: number;
  change1M: number;
  change3M: number;
  annualReturnPct: number;
  maxDrawdownPct: number;
  high24h: number;
  low24h: number;
  quoteVolume24h: number;
  sparkline1D: number[];
  sparkline1W: number[];
  sparkline1M: number[];
  closes90D: number[];
  closes1Y: number[];
}

export interface LiveMarketResponse {
  updatedAt: number;
  source: "binance";
  assets: Record<CryptoAssetSymbol, LiveAssetMarket>;
}

export function formatLivePriceLabel(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return "$0.00";
  if (price >= 10_000) {
    return `$${price.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }
  if (price >= 1) {
    return `$${price.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `$${price.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })}`;
}
