"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CryptoAssetSymbol } from "@/components/dashboard/AssetIcons";
import {
  CRYPTO_ASSETS,
  TIMEFRAME_RETURN_LABEL,
  formatMarketCapB,
  type BacktestResult,
  type BacktestTimeframe,
  type StrategyAssetItem,
} from "@/components/dashboard/kovaCatalog";
import {
  formatLivePriceLabel,
  type LiveAssetMarket,
  type LiveMarketResponse,
} from "@/lib/marketTypes";

export interface RealComparison3MResult {
  strategySeries: number[];
  bnbSeries: number[];
  btcSeries: number[];
  strategyDelta: number;
  bnbDelta: number;
  btcDelta: number;
}

export interface UseMarketDataResult {
  assets: Record<CryptoAssetSymbol, LiveAssetMarket>;
  prices: Record<CryptoAssetSymbol, number>;
  isLoading: boolean;
  isError: boolean;
  isLive: boolean;
  updatedAt: number | null;
  getAssetPrice: (symbol: CryptoAssetSymbol) => number;
  computeRealBacktest: (
    holdings: StrategyAssetItem[],
    timeframe: BacktestTimeframe
  ) => BacktestResult;
  computeRealComparison3M: (
    holdings: StrategyAssetItem[]
  ) => RealComparison3MResult;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function buildBaselineAssets(): Record<CryptoAssetSymbol, LiveAssetMarket> {
  const out = {} as Record<CryptoAssetSymbol, LiveAssetMarket>;
  const symbols = Object.keys(CRYPTO_ASSETS) as CryptoAssetSymbol[];

  for (const symbol of symbols) {
    const base = CRYPTO_ASSETS[symbol];
    const closes = base.sparkline1M.length >= 2 ? base.sparkline1M : [base.price, base.price];
    out[symbol] = {
      symbol,
      binanceSymbol: symbol === "USDT" ? null : `${symbol === "cUSDC" ? "USDC" : symbol}USDT`,
      price: base.price,
      priceLabel: formatLivePriceLabel(base.price),
      change24h: base.change24h,
      change1W: base.change24h,
      change1M: 0,
      change3M: 0,
      annualReturnPct: base.annualReturnPct,
      maxDrawdownPct: base.maxDrawdownPct,
      high24h: base.price,
      low24h: base.price,
      quoteVolume24h: 0,
      sparkline1D: closes,
      sparkline1W: closes,
      sparkline1M: closes,
      closes90D: closes,
      closes1Y: closes,
    };
  }

  return out;
}

const BASELINE_ASSETS = buildBaselineAssets();

function downsampleSeries(values: number[], maxPoints: number): number[] {
  if (values.length <= maxPoints) {
    return values.map(round2);
  }
  const result: number[] = [];
  const lastIdx = values.length - 1;
  for (let i = 0; i < maxPoints; i++) {
    const idx =
      i === maxPoints - 1 ? lastIdx : Math.round((i / (maxPoints - 1)) * lastIdx);
    result.push(round2(values[idx]));
  }
  return result;
}

function sliceClosesForTimeframe(
  asset: LiveAssetMarket,
  timeframe: BacktestTimeframe
): number[] {
  const closes = asset.closes1Y.length >= 2 ? asset.closes1Y : asset.sparkline1M;
  if (closes.length < 2) return [asset.price, asset.price];

  switch (timeframe) {
    case "1D": {
      if (asset.sparkline1D && asset.sparkline1D.length >= 2) {
        return asset.sparkline1D;
      }
      const prev =
        asset.change24h !== -100
          ? asset.price / (1 + asset.change24h / 100)
          : asset.price;
      return [prev, asset.price];
    }
    case "1W":
      return closes.slice(-8);
    case "1M":
      return closes.slice(-31);
    case "3M":
      return closes.slice(-91);
    case "1Y":
    case "5Y":
    case "ALL":
      return closes;
  }
}

function buildWeightedEquityCurve(
  holdings: StrategyAssetItem[],
  assets: Record<CryptoAssetSymbol, LiveAssetMarket>,
  timeframe: BacktestTimeframe
): number[] {
  const validHoldings = holdings.filter(
    (item) => item.weightBps > 0 && Boolean(assets[item.symbol])
  );
  if (validHoldings.length === 0) return [100, 100];

  const totalWeight = validHoldings.reduce((acc, item) => acc + item.weightBps, 0);
  if (totalWeight <= 0) return [100, 100];

  const slices = validHoldings.map((item) => ({
    weight: item.weightBps / totalWeight,
    closes: sliceClosesForTimeframe(assets[item.symbol], timeframe),
  }));

  const commonLength = Math.min(...slices.map((s) => s.closes.length));
  if (commonLength < 2) return [100, 100];

  const aligned = slices.map((s) => ({
    weight: s.weight,
    closes: s.closes.slice(-commonLength),
  }));

  // Daily rebalanced portfolio equity indexed to 100 using real Binance daily closes
  const curve: number[] = [100];
  for (let t = 1; t < commonLength; t++) {
    let dailyFactor = 0;
    for (const leg of aligned) {
      const prev = leg.closes[t - 1];
      const curr = leg.closes[t];
      const ratio = prev > 0 && curr > 0 ? curr / prev : 1;
      dailyFactor += leg.weight * ratio;
    }
    const nextVal = curve[t - 1] * (dailyFactor > 0 ? dailyFactor : 1);
    curve.push(nextVal);
  }

  return curve;
}

function computeCurveMaxDrawdown(curve: number[]): number {
  if (curve.length < 2) return 0;
  let peak = curve[0];
  let worst = 0;
  for (const value of curve) {
    if (value > peak) peak = value;
    if (peak > 0) {
      const dd = ((value - peak) / peak) * 100;
      if (dd < worst) worst = dd;
    }
  }
  return round1(worst);
}

function toRelativePctSeries(closes: number[], points: number): number[] {
  if (closes.length < 2 || closes[0] <= 0) {
    return Array.from({ length: points }, () => 0);
  }
  const start = closes[0];
  const pct = closes.map((val) => ((val - start) / start) * 100);
  return downsampleSeries(pct, points);
}

async function fetchLiveMarket(): Promise<LiveMarketResponse> {
  const response = await fetch("/api/market", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Market API returned HTTP ${response.status}`);
  }
  return (await response.json()) as LiveMarketResponse;
}

export function useMarketData(): UseMarketDataResult {
  const query = useQuery<LiveMarketResponse, Error>({
    queryKey: ["kova-live-market"],
    queryFn: fetchLiveMarket,
    refetchInterval: 30_000,
    staleTime: 25_000,
    retry: 2,
  });

  const assets = useMemo<Record<CryptoAssetSymbol, LiveAssetMarket>>(() => {
    return query.data?.assets ?? BASELINE_ASSETS;
  }, [query.data]);

  const prices = useMemo<Record<CryptoAssetSymbol, number>>(() => {
    const out = {} as Record<CryptoAssetSymbol, number>;
    const symbols = Object.keys(assets) as CryptoAssetSymbol[];
    for (const symbol of symbols) {
      out[symbol] = assets[symbol].price;
    }
    return out;
  }, [assets]);

  const getAssetPrice = useCallback(
    (symbol: CryptoAssetSymbol): number => {
      return assets[symbol]?.price ?? CRYPTO_ASSETS[symbol]?.price ?? 0;
    },
    [assets]
  );

  const computeRealBacktest = useCallback(
    (
      holdings: StrategyAssetItem[],
      timeframe: BacktestTimeframe
    ): BacktestResult => {
      if (holdings.length === 0) {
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

      const totalWeight = Math.max(
        1,
        holdings.reduce((acc, item) => acc + Math.max(0, item.weightBps), 0)
      );

      let weightedCapB = 0;
      for (const item of holdings) {
        const w = Math.max(0, item.weightBps) / totalWeight;
        const catalogInfo = CRYPTO_ASSETS[item.symbol];
        if (catalogInfo) {
          weightedCapB += w * catalogInfo.marketCapB;
        }
      }

      const curve = buildWeightedEquityCurve(holdings, assets, timeframe);
      const endVal = curve[curve.length - 1] ?? 100;
      const cumulativeReturnPct = round2(endVal - 100);
      const worstDeclinePct = computeCurveMaxDrawdown(curve);

      // Compute true trailing annualized return from full available 1Y Binance daily closes
      const curve1Y =
        timeframe === "1Y" || timeframe === "5Y" || timeframe === "ALL"
          ? curve
          : buildWeightedEquityCurve(holdings, assets, "1Y");
      const end1Y = curve1Y[curve1Y.length - 1] ?? 100;
      const days1Y = Math.max(1, curve1Y.length - 1);
      const rawAnnual =
        end1Y > 0
          ? days1Y >= 360
            ? end1Y - 100
            : (Math.pow(end1Y / 100, 365 / days1Y) - 1) * 100
          : 0;
      const avgAnnualReturnPct = Number.isFinite(rawAnnual)
        ? round1(rawAnnual)
        : 0;

      const series = downsampleSeries(curve, 36);

      return {
        cumulativeReturnPct,
        avgAnnualReturnPct,
        worstDeclinePct,
        weightedMarketCapB: weightedCapB,
        weightedMarketCapLabel: formatMarketCapB(weightedCapB),
        series,
        periodLabel: TIMEFRAME_RETURN_LABEL[timeframe],
      };
    },
    [assets]
  );

  const computeRealComparison3M = useCallback(
    (holdings: StrategyAssetItem[]): RealComparison3MResult => {
      const points = 24;
      const strategyCurve = buildWeightedEquityCurve(holdings, assets, "3M");
      const strategySeries = downsampleSeries(
        strategyCurve.map((val) => val - 100),
        points
      );

      const bnbCloses =
        assets.BNB?.closes90D.length >= 2
          ? assets.BNB.closes90D
          : assets.BNB?.closes1Y.slice(-90) ?? [1, 1];
      const btcCloses =
        assets.BTC?.closes90D.length >= 2
          ? assets.BTC.closes90D
          : assets.BTC?.closes1Y.slice(-90) ?? [1, 1];

      const bnbSeries = toRelativePctSeries(bnbCloses, points);
      const btcSeries = toRelativePctSeries(btcCloses, points);

      return {
        strategySeries,
        bnbSeries,
        btcSeries,
        strategyDelta: strategySeries[strategySeries.length - 1] ?? 0,
        bnbDelta: bnbSeries[bnbSeries.length - 1] ?? 0,
        btcDelta: btcSeries[btcSeries.length - 1] ?? 0,
      };
    },
    [assets]
  );

  return {
    assets,
    prices,
    isLoading: query.isLoading,
    isError: query.isError,
    isLive: Boolean(query.data),
    updatedAt: query.data?.updatedAt ?? null,
    getAssetPrice,
    computeRealBacktest,
    computeRealComparison3M,
  };
}
