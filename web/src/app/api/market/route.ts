import { NextResponse } from "next/server";
import type { CryptoAssetSymbol } from "@/components/dashboard/AssetIcons";
import { CRYPTO_ASSETS } from "@/components/dashboard/kovaCatalog";
import {
  formatLivePriceLabel,
  type LiveAssetMarket,
  type LiveMarketResponse,
} from "@/lib/marketTypes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TICKER_TTL_MS = 30_000; // 30 seconds
const KLINE_TTL_MS = 300_000; // 5 minutes
const FETCH_TIMEOUT_MS = 8_000;

const BINANCE_BASES = [
  "https://api.binance.com",
  "https://data-api.binance.vision",
] as const;

const BINANCE_TICKER_SYMBOLS: Array<{
  symbol: CryptoAssetSymbol;
  pair: string;
  isStable: boolean;
}> = [
  { symbol: "BTC", pair: "BTCUSDT", isStable: false },
  { symbol: "ETH", pair: "ETHUSDT", isStable: false },
  { symbol: "BNB", pair: "BNBUSDT", isStable: false },
  { symbol: "SOL", pair: "SOLUSDT", isStable: false },
  { symbol: "LINK", pair: "LINKUSDT", isStable: false },
  { symbol: "AVAX", pair: "AVAXUSDT", isStable: false },
  { symbol: "ARB", pair: "ARBUSDT", isStable: false },
  { symbol: "CAKE", pair: "CAKEUSDT", isStable: false },
  { symbol: "USDC", pair: "USDCUSDT", isStable: true },
];

interface BinanceTicker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

type BinanceKlineRow = [
  number, // open time
  string, // open
  string, // high
  string, // low
  string, // close
  string, // volume
  ...unknown[],
];

interface TickerCacheEntry {
  fetchedAt: number;
  byPair: Record<string, BinanceTicker24h>;
}

interface KlineSeries {
  dailyCloses: number[];
  hourlyCloses: number[];
}

interface KlineCacheEntry {
  fetchedAt: number;
  byPair: Record<string, KlineSeries>;
}

let tickerCache: TickerCacheEntry | null = null;
let klineCache: KlineCacheEntry | null = null;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pctChange(from: number, to: number): number {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from <= 0) return 0;
  return round2(((to - from) / from) * 100);
}

function computeMaxDrawdownPct(closes: number[]): number {
  if (closes.length < 2) return 0;
  let peak = closes[0];
  let worst = 0;
  for (const close of closes) {
    if (close > peak) peak = close;
    if (peak > 0) {
      const dd = ((close - peak) / peak) * 100;
      if (dd < worst) worst = dd;
    }
  }
  return round2(worst);
}

function computeAnnualReturnPct(closes: number[]): number {
  if (closes.length < 2) return 0;
  const first = closes[0];
  const last = closes[closes.length - 1];
  if (first <= 0 || last <= 0) return 0;
  const days = Math.max(1, closes.length - 1);
  if (days >= 360) {
    return round2(((last - first) / first) * 100);
  }
  const cagr = (Math.pow(last / first, 365 / days) - 1) * 100;
  return Number.isFinite(cagr) ? round2(cagr) : 0;
}

async function fetchBinanceJson<T>(pathWithQuery: string): Promise<T> {
  let lastError: unknown = null;

  for (const base of BINANCE_BASES) {
    try {
      const response = await fetch(`${base}${pathWithQuery}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      });

      if (!response.ok) {
        lastError = new Error(
          `Binance endpoint ${base} returned HTTP ${response.status}`
        );
        continue;
      }

      return (await response.json()) as T;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to fetch live market data from Binance.");
}

async function getTickers24h(): Promise<Record<string, BinanceTicker24h>> {
  const now = Date.now();
  if (tickerCache && now - tickerCache.fetchedAt < TICKER_TTL_MS) {
    return tickerCache.byPair;
  }

  const pairs = BINANCE_TICKER_SYMBOLS.map((item) => item.pair);
  const query = encodeURIComponent(JSON.stringify(pairs));

  try {
    const rows = await fetchBinanceJson<BinanceTicker24h[]>(
      `/api/v3/ticker/24hr?symbols=${query}`
    );
    const byPair: Record<string, BinanceTicker24h> = {};
    for (const row of rows) {
      if (row && typeof row.symbol === "string") {
        byPair[row.symbol] = row;
      }
    }
    tickerCache = { fetchedAt: now, byPair };
    return byPair;
  } catch (err) {
    if (tickerCache) {
      return tickerCache.byPair;
    }
    throw err;
  }
}

async function fetchPairKlines(pair: string): Promise<KlineSeries> {
  const [dailyResult, hourlyResult] = await Promise.allSettled([
    fetchBinanceJson<BinanceKlineRow[]>(
      `/api/v3/klines?symbol=${pair}&interval=1d&limit=365`
    ),
    fetchBinanceJson<BinanceKlineRow[]>(
      `/api/v3/klines?symbol=${pair}&interval=1h&limit=24`
    ),
  ]);

  const dailyCloses =
    dailyResult.status === "fulfilled"
      ? dailyResult.value
          .map((row) => Number(row[4]))
          .filter((v) => Number.isFinite(v) && v > 0)
      : [];

  const hourlyRaw =
    hourlyResult.status === "fulfilled"
      ? hourlyResult.value
          .map((row) => Number(row[4]))
          .filter((v) => Number.isFinite(v) && v > 0)
      : [];

  // Downsample 24h hourly closes to 12 crisp points when available
  const hourlyCloses =
    hourlyRaw.length >= 12
      ? hourlyRaw.filter((_, idx) => idx % 2 === 0 || idx === hourlyRaw.length - 1).slice(-12)
      : hourlyRaw;

  return { dailyCloses, hourlyCloses };
}

async function getKlines(): Promise<Record<string, KlineSeries>> {
  const now = Date.now();
  if (klineCache && now - klineCache.fetchedAt < KLINE_TTL_MS) {
    return klineCache.byPair;
  }

  const nonStablePairs = BINANCE_TICKER_SYMBOLS.filter((item) => !item.isStable);

  const settled = await Promise.allSettled(
    nonStablePairs.map(async (item) => ({
      pair: item.pair,
      series: await fetchPairKlines(item.pair),
    }))
  );

  const byPair: Record<string, KlineSeries> = {
    ...(klineCache?.byPair ?? {}),
  };

  let fetchedAny = false;
  for (const res of settled) {
    if (res.status === "fulfilled" && res.value.series.dailyCloses.length > 0) {
      byPair[res.value.pair] = res.value.series;
      fetchedAny = true;
    }
  }

  if (fetchedAny || !klineCache) {
    klineCache = { fetchedAt: now, byPair };
  }

  return byPair;
}

function buildStableAsset(
  symbol: "USDT" | "USDC" | "cUSDC",
  price: number,
  change24h: number,
  high24h: number,
  low24h: number,
  quoteVolume24h: number,
  binanceSymbol: string | null
): LiveAssetMarket {
  const safePrice = Number.isFinite(price) && price > 0 ? price : 1.0;
  const flat12 = Array.from({ length: 12 }, () => safePrice);
  const flat7 = Array.from({ length: 7 }, () => safePrice);
  const flat30 = Array.from({ length: 30 }, () => safePrice);
  const flat90 = Array.from({ length: 90 }, () => safePrice);
  const flat365 = Array.from({ length: 365 }, () => safePrice);

  return {
    symbol,
    binanceSymbol,
    price: safePrice,
    priceLabel: formatLivePriceLabel(safePrice),
    change24h: round2(change24h),
    change1W: 0,
    change1M: 0,
    change3M: 0,
    annualReturnPct: 0,
    maxDrawdownPct: 0,
    high24h: Number.isFinite(high24h) && high24h > 0 ? high24h : safePrice,
    low24h: Number.isFinite(low24h) && low24h > 0 ? low24h : safePrice,
    quoteVolume24h: Number.isFinite(quoteVolume24h) ? quoteVolume24h : 0,
    sparkline1D: flat12,
    sparkline1W: flat7,
    sparkline1M: flat30,
    closes90D: flat90,
    closes1Y: flat365,
  };
}

function buildVolatileAsset(
  symbol: CryptoAssetSymbol,
  pair: string,
  ticker: BinanceTicker24h | undefined,
  kline: KlineSeries | undefined
): LiveAssetMarket {
  const fallback = CRYPTO_ASSETS[symbol];
  const daily = kline?.dailyCloses ?? [];
  const lastClose = daily.length > 0 ? daily[daily.length - 1] : fallback.price;
  const parsedPrice = ticker ? Number(ticker.lastPrice) : NaN;
  const price =
    Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : lastClose;

  const parsedChange24h = ticker ? Number(ticker.priceChangePercent) : NaN;
  const change24h = Number.isFinite(parsedChange24h)
    ? round2(parsedChange24h)
    : daily.length >= 2
      ? pctChange(daily[daily.length - 2], price)
      : fallback.change24h;

  // Ensure the final close reflects the live ticker price for consistent return math
  const closes1Y =
    daily.length > 0
      ? [...daily.slice(0, -1), price]
      : [...fallback.sparkline1M];

  const len = closes1Y.length;
  const sparkline1W = closes1Y.slice(-7);
  const sparkline1M = closes1Y.slice(-30);
  const closes90D = closes1Y.slice(-90);
  const sparkline1D =
    kline && kline.hourlyCloses.length >= 4
      ? [...kline.hourlyCloses.slice(0, -1), price]
      : closes1Y.slice(-14);

  const change1W =
    len >= 8 ? pctChange(closes1Y[len - 8], price) : pctChange(closes1Y[0], price);
  const change1M =
    len >= 31
      ? pctChange(closes1Y[len - 31], price)
      : pctChange(closes1Y[0], price);
  const change3M =
    len >= 91
      ? pctChange(closes1Y[len - 91], price)
      : pctChange(closes1Y[0], price);

  const annualReturnPct =
    len >= 2 ? computeAnnualReturnPct(closes1Y) : fallback.annualReturnPct;
  const maxDrawdownPct =
    len >= 2 ? computeMaxDrawdownPct(closes1Y) : fallback.maxDrawdownPct;

  const high24h = ticker ? Number(ticker.highPrice) : price;
  const low24h = ticker ? Number(ticker.lowPrice) : price;
  const quoteVolume24h = ticker ? Number(ticker.quoteVolume) : 0;

  return {
    symbol,
    binanceSymbol: pair,
    price,
    priceLabel: formatLivePriceLabel(price),
    change24h,
    change1W,
    change1M,
    change3M,
    annualReturnPct,
    maxDrawdownPct,
    high24h: Number.isFinite(high24h) && high24h > 0 ? high24h : price,
    low24h: Number.isFinite(low24h) && low24h > 0 ? low24h : price,
    quoteVolume24h: Number.isFinite(quoteVolume24h) ? quoteVolume24h : 0,
    sparkline1D,
    sparkline1W,
    sparkline1M,
    closes90D,
    closes1Y,
  };
}

export async function GET() {
  try {
    const [tickersResult, klinesResult] = await Promise.allSettled([
      getTickers24h(),
      getKlines(),
    ]);

    const tickers =
      tickersResult.status === "fulfilled"
        ? tickersResult.value
        : (tickerCache?.byPair ?? {});
    const klines =
      klinesResult.status === "fulfilled"
        ? klinesResult.value
        : (klineCache?.byPair ?? {});

    if (
      Object.keys(tickers).length === 0 &&
      Object.keys(klines).length === 0
    ) {
      return NextResponse.json(
        { error: "Unable to fetch live market data from Binance right now." },
        { status: 503 }
      );
    }

    const assets = {} as Record<CryptoAssetSymbol, LiveAssetMarket>;

    for (const item of BINANCE_TICKER_SYMBOLS) {
      if (item.symbol === "USDC") {
        const usdcTicker = tickers.USDCUSDT;
        const usdcPrice = usdcTicker ? Number(usdcTicker.lastPrice) : 1.0;
        const usdcChange = usdcTicker
          ? Number(usdcTicker.priceChangePercent)
          : 0;
        const usdcHigh = usdcTicker ? Number(usdcTicker.highPrice) : usdcPrice;
        const usdcLow = usdcTicker ? Number(usdcTicker.lowPrice) : usdcPrice;
        const usdcVol = usdcTicker ? Number(usdcTicker.quoteVolume) : 0;

        assets.USDC = buildStableAsset(
          "USDC",
          usdcPrice,
          usdcChange,
          usdcHigh,
          usdcLow,
          usdcVol,
          "USDCUSDT"
        );
        assets.cUSDC = buildStableAsset(
          "cUSDC",
          usdcPrice,
          usdcChange,
          usdcHigh,
          usdcLow,
          usdcVol,
          "USDCUSDT"
        );
        continue;
      }

      assets[item.symbol] = buildVolatileAsset(
        item.symbol,
        item.pair,
        tickers[item.pair],
        klines[item.pair]
      );
    }

    // Pegged USDT reference
    assets.USDT = buildStableAsset("USDT", 1.0, 0.0, 1.0, 1.0, 0, null);

    const payload: LiveMarketResponse = {
      updatedAt: Date.now(),
      source: "binance",
      assets,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load market data.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
