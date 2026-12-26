import { NextResponse } from "next/server";
import { createPublicClient, formatEther, formatUnits, http, keccak256, toHex, type Address } from "viem";
import { bscTestnet } from "viem/chains";
import { CONTRACT_ADDRESSES, TEST_USDC_ABI } from "@/lib/contracts";

export const dynamic = "force-dynamic";

const RPC_URLS = [
  "https://bsc-testnet-rpc.publicnode.com",
  "https://bsc-prebsc-dataseed.bnbchain.org",
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
];

const FAUCET_ADDRESS: Address = "0xc4CD508B0a0C75beaf80f238a73F460e2Ee54357";
const FAUCET_CLAIM_WEI = 3_000_000_000_000_000n; // 0.003 tBNB
const KOVA_VAULT_DEPLOY_BLOCK = 148962138;
const CHUNK_SIZE = 9_500;
const CONCURRENCY = 20;
const CACHE_TTL_MS = 30_000;
const STALE_TTL_MS = 300_000;

const VAULT_EVENT_TOPIC0 = keccak256(toHex("VaultEvent(bytes32,uint8,uint64)"));

const ANALYTICS_SUMMARY_URL =
  process.env.NEXT_PUBLIC_BOT_ANALYTICS_URL ||
  "https://kova-bot.mayorstudiohub.workers.dev/analytics/summary";

interface RawRpcLog {
  blockNumber: string;
  transactionHash: string;
  logIndex: string;
  topics: string[];
  data: string;
}

export interface ProtocolStatsPayload {
  updatedAt: number;
  chainId: number;
  vaultAddress: Address;
  cUsdcAddress: Address;
  shieldedTvlUsd: number;
  uniqueConnectedWallets: number;
  activeVaultsOnchain: number;
  linkedTelegramVaults: number;
  totalEncryptedTxs: number;
  faucetBalanceTbnb: string;
  faucetClaimsLeft: number;
  breakdown: {
    deposits: number;
    withdrawals: number;
    strategiesSaved: number;
    strategyFundings: number;
    blindRebalances: number;
    salarySplits: number;
    autoPay: number;
    principalFloor: number;
    ifElseRules: number;
  };
  dailyActivity: Array<{
    date: string;
    label: string;
    count: number;
    uniqueVaults: number;
  }>;
  activitySeries: {
    "7D": Array<{ date: string; label: string; count: number; uniqueVaults: number }>;
    "30D": Array<{ date: string; label: string; count: number; uniqueVaults: number }>;
    "1M": Array<{ date: string; label: string; count: number; uniqueVaults: number }>;
  };
  funnel: {
    walletConnected: number;
    gasClaimed: number;
    firstDeposit: number;
    strategySaved: number;
    rebalanceTriggered: number;
  };
  deltas: {
    tvl24hPct: number;
    wallets24h: number;
    actions24h: number;
    actionsDeltaPct: number | null;
    alerts24h: number;
  };
}

interface StatsCache {
  fetchedAt: number;
  latestBlock: number;
  seenKeys: Set<string>;
  vaultHashes: Set<string>;
  eventTimestamps: Array<{ eventType: number; timestamp: number; vaultHash?: string }>;
  payload: ProtocolStatsPayload;
}

let statsCache: StatsCache | null = null;
let inFlightStats: Promise<StatsCache> | null = null;

async function rpcCallSingle<T>(url: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const json = (await res.json()) as {
    result?: T;
    error?: { message?: string };
  };
  if (json.error) throw new Error(json.error.message || "RPC error");
  return json.result as T;
}

async function rpcCall<T>(method: string, params: unknown[], preferredUrl?: string): Promise<T> {
  const ordered = preferredUrl
    ? [preferredUrl, ...RPC_URLS.filter((u) => u !== preferredUrl)]
    : RPC_URLS;
  let lastError: Error = new Error("RPC failed");
  for (const url of ordered) {
    try {
      return await rpcCallSingle<T>(url, method, params);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError;
}

async function raceFastestBlockNumber(): Promise<{ url: string; latestHex: string }> {
  return Promise.any(
    RPC_URLS.map(async (url) => {
      const latestHex = await rpcCallSingle<string>(url, "eth_blockNumber", []);
      return { url, latestHex };
    })
  );
}

async function readOnchainBalances(): Promise<{
  shieldedTvlUsd: number;
  faucetBalanceTbnb: string;
  faucetClaimsLeft: number;
}> {
  for (const url of RPC_URLS) {
    try {
      const client = createPublicClient({
        chain: bscTestnet,
        transport: http(url, { timeout: 12_000 }),
      });
      const [wrappedRaw, faucetWei] = await Promise.all([
        client.readContract({
          address: CONTRACT_ADDRESSES.testUsdc,
          abi: TEST_USDC_ABI,
          functionName: "balanceOf",
          args: [CONTRACT_ADDRESSES.cUsdc],
        }),
        client.getBalance({ address: FAUCET_ADDRESS }),
      ]);
      const tvl = Number(formatUnits(wrappedRaw as bigint, 6));
      const claimsLeft = Number(faucetWei / FAUCET_CLAIM_WEI);
      return {
        shieldedTvlUsd: Number.isFinite(tvl) ? Math.round(tvl * 100) / 100 : 0,
        faucetBalanceTbnb: Number(formatEther(faucetWei)).toFixed(4),
        faucetClaimsLeft: claimsLeft,
      };
    } catch {
      // failover
    }
  }
  return {
    shieldedTvlUsd: 0,
    faucetBalanceTbnb: "0.0000",
    faucetClaimsLeft: 0,
  };
}

async function fetchWorkerAnalytics(currentTvlUsd: number): Promise<{
  uniqueConnectedWallets: number;
  connectedWallets24h: number;
  linkedTelegramVaults: number;
  linkedAlerts24h: number;
  tvl24hDeltaPct: number;
  funnel: Record<string, number>;
}> {
  try {
    const sep = ANALYTICS_SUMMARY_URL.includes("?") ? "&" : "?";
    const res = await fetch(
      `${ANALYTICS_SUMMARY_URL}${sep}tvl=${encodeURIComponent(String(currentTvlUsd))}`,
      { cache: "no-store" }
    );
    if (!res.ok) throw new Error("summary failed");
    const data = (await res.json()) as {
      uniqueConnectedWallets?: number;
      connectedWallets24h?: number;
      linkedTelegramVaults?: number;
      linkedAlerts24h?: number;
      tvl24hDeltaPct?: number;
      funnel?: Record<string, number>;
    };
    return {
      uniqueConnectedWallets: Number(data.uniqueConnectedWallets ?? 0),
      connectedWallets24h: Number(data.connectedWallets24h ?? 0),
      linkedTelegramVaults: Number(data.linkedTelegramVaults ?? 0),
      linkedAlerts24h: Number(data.linkedAlerts24h ?? 0),
      tvl24hDeltaPct: Number(data.tvl24hDeltaPct ?? 0),
      funnel: data.funnel ?? {},
    };
  } catch {
    return {
      uniqueConnectedWallets: 0,
      connectedWallets24h: 0,
      linkedTelegramVaults: 0,
      linkedAlerts24h: 0,
      tvl24hDeltaPct: 0,
      funnel: {},
    };
  }
}

function buildDailySeries(
  events: Array<{ eventType: number; timestamp: number; vaultHash?: string }>,
  numDays = 7
): Array<{ date: string; label: string; count: number; uniqueVaults: number }> {
  const days: Array<{ date: string; label: string; count: number; uniqueVaults: number }> = [];
  const byDate = new Map<string, number>();
  const vaultsByDate = new Map<string, Set<string>>();
  const now = new Date();

  for (let i = numDays - 1; i >= 0; i--) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)
    );
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    days.push({ date: iso, label, count: 0, uniqueVaults: 0 });
    byDate.set(iso, 0);
    vaultsByDate.set(iso, new Set());
  }

  for (const ev of events) {
    if (!ev.timestamp) continue;
    const iso = new Date(ev.timestamp * 1000).toISOString().slice(0, 10);
    if (byDate.has(iso)) {
      byDate.set(iso, (byDate.get(iso) ?? 0) + 1);
      if (ev.vaultHash) vaultsByDate.get(iso)?.add(ev.vaultHash);
    }
  }

  return days.map((d) => ({
    ...d,
    count: byDate.get(d.date) ?? 0,
    uniqueVaults: vaultsByDate.get(d.date)?.size ?? 0,
  }));
}

function buildCurrentMonthSeries(
  events: Array<{ eventType: number; timestamp: number; vaultHash?: string }>
): Array<{ date: string; label: string; count: number; uniqueVaults: number }> {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const todayDate = now.getUTCDate();
  const days: Array<{ date: string; label: string; count: number; uniqueVaults: number }> = [];
  const byDate = new Map<string, number>();
  const vaultsByDate = new Map<string, Set<string>>();

  for (let day = 1; day <= todayDate; day++) {
    const d = new Date(Date.UTC(year, month, day));
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    days.push({ date: iso, label, count: 0, uniqueVaults: 0 });
    byDate.set(iso, 0);
    vaultsByDate.set(iso, new Set());
  }

  for (const ev of events) {
    if (!ev.timestamp) continue;
    const iso = new Date(ev.timestamp * 1000).toISOString().slice(0, 10);
    if (byDate.has(iso)) {
      byDate.set(iso, (byDate.get(iso) ?? 0) + 1);
      if (ev.vaultHash) vaultsByDate.get(iso)?.add(ev.vaultHash);
    }
  }

  return days.map((d) => ({
    ...d,
    count: byDate.get(d.date) ?? 0,
    uniqueVaults: vaultsByDate.get(d.date)?.size ?? 0,
  }));
}

async function computeFreshStats(): Promise<StatsCache> {
  if (inFlightStats) return inFlightStats;

  const promise = (async () => {
    const [{ url: fastestRpc, latestHex }, balances] = await Promise.all([
      raceFastestBlockNumber(),
      readOnchainBalances(),
    ]);
    const workerPromise = fetchWorkerAnalytics(balances.shieldedTvlUsd);

    const latestBlock = Number(BigInt(latestHex));
    const prev = statsCache;

    const seenKeys = new Set<string>(prev?.seenKeys ?? []);
    const vaultHashes = new Set<string>(prev?.vaultHashes ?? []);
    const eventTimestamps = [...(prev?.eventTimestamps ?? [])];

    const startBlock =
      prev && prev.latestBlock >= KOVA_VAULT_DEPLOY_BLOCK
        ? Math.min(prev.latestBlock + 1, latestBlock)
        : KOVA_VAULT_DEPLOY_BLOCK;

    const ranges: Array<[number, number]> = [];
    for (let from = startBlock; from <= latestBlock; from += CHUNK_SIZE) {
      ranges.push([from, Math.min(from + CHUNK_SIZE - 1, latestBlock)]);
    }

    for (let i = 0; i < ranges.length; i += CONCURRENCY) {
      const slice = ranges.slice(i, i + CONCURRENCY);
      const settled = await Promise.allSettled(
        slice.map(([from, to]) =>
          rpcCall<RawRpcLog[]>(
            "eth_getLogs",
            [
              {
                address: CONTRACT_ADDRESSES.kovaVault,
                topics: [VAULT_EVENT_TOPIC0],
                fromBlock: "0x" + from.toString(16),
                toBlock: "0x" + to.toString(16),
              },
            ],
            fastestRpc
          )
        )
      );

      for (const res of settled) {
        if (res.status !== "fulfilled" || !Array.isArray(res.value)) continue;
        for (const raw of res.value) {
          const cleanData = raw.data.startsWith("0x")
            ? raw.data.slice(2)
            : raw.data;
          if (cleanData.length < 128) continue;
          const key = `${raw.transactionHash.toLowerCase()}:${raw.logIndex}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);

          const vaultHash = raw.topics[1]?.toLowerCase();
          if (vaultHash) vaultHashes.add(vaultHash);

          const eventType = Number(BigInt("0x" + cleanData.slice(0, 64)));
          const timestamp = Number(BigInt("0x" + cleanData.slice(64, 128)));
          eventTimestamps.push({ eventType, timestamp, vaultHash });
        }
      }
    }

    const breakdown = {
      deposits: 0,
      withdrawals: 0,
      strategiesSaved: 0,
      strategyFundings: 0,
      blindRebalances: 0,
      salarySplits: 0,
      autoPay: 0,
      principalFloor: 0,
      ifElseRules: 0,
    };

    for (const ev of eventTimestamps) {
      switch (ev.eventType) {
        case 1:
          breakdown.deposits += 1;
          break;
        case 2:
          breakdown.withdrawals += 1;
          break;
        case 3:
        case 4:
          breakdown.salarySplits += 1;
          break;
        case 5:
        case 6:
        case 13:
          breakdown.blindRebalances += 1;
          break;
        case 7:
        case 8:
          breakdown.autoPay += 1;
          break;
        case 9:
          breakdown.principalFloor += 1;
          break;
        case 10:
          breakdown.strategiesSaved += 1;
          break;
        case 11:
        case 12:
          breakdown.strategyFundings += 1;
          break;
        case 14:
          breakdown.ifElseRules += 1;
          break;
      }
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const cutoff24h = nowSec - 86_400;
    const cutoff48h = nowSec - 172_800;

    let actions24h = 0;
    let actionsPrev24h = 0;
    const firstSeenByVault = new Map<string, number>();

    for (const ev of eventTimestamps) {
      if (ev.timestamp >= cutoff24h) actions24h += 1;
      else if (ev.timestamp >= cutoff48h) actionsPrev24h += 1;
      if (ev.vaultHash) {
        const prevTs = firstSeenByVault.get(ev.vaultHash);
        if (prevTs === undefined || ev.timestamp < prevTs) {
          firstSeenByVault.set(ev.vaultHash, ev.timestamp);
        }
      }
    }

    let newOnchainVaults24h = 0;
    for (const firstTs of firstSeenByVault.values()) {
      if (firstTs >= cutoff24h) newOnchainVaults24h += 1;
    }

    const actionsDeltaPct =
      actionsPrev24h > 0
        ? Math.round(((actions24h - actionsPrev24h) / actionsPrev24h) * 1000) /
          10
        : null;

    const worker = await workerPromise;
    const activeVaultsOnchain = vaultHashes.size;
    const payload: ProtocolStatsPayload = {
      updatedAt: Date.now(),
      chainId: bscTestnet.id,
      vaultAddress: CONTRACT_ADDRESSES.kovaVault,
      cUsdcAddress: CONTRACT_ADDRESSES.cUsdc,
      shieldedTvlUsd: balances.shieldedTvlUsd,
      uniqueConnectedWallets: Math.max(
        worker.uniqueConnectedWallets,
        activeVaultsOnchain
      ),
      activeVaultsOnchain,
      linkedTelegramVaults: worker.linkedTelegramVaults,
      totalEncryptedTxs: eventTimestamps.length,
      faucetBalanceTbnb: balances.faucetBalanceTbnb,
      faucetClaimsLeft: balances.faucetClaimsLeft,
      breakdown,
      dailyActivity: buildDailySeries(eventTimestamps, 7),
      activitySeries: {
        "7D": buildDailySeries(eventTimestamps, 7),
        "30D": buildDailySeries(eventTimestamps, 30),
        "1M": buildCurrentMonthSeries(eventTimestamps),
      },
      funnel: {
        walletConnected: Number(worker.funnel.wallet_connected ?? 0),
        gasClaimed: Number(worker.funnel.gas_claimed ?? 0),
        firstDeposit: Number(worker.funnel.first_deposit ?? 0),
        strategySaved: Number(worker.funnel.strategy_saved ?? 0),
        rebalanceTriggered: Number(worker.funnel.rebalance_triggered ?? 0),
      },
      deltas: {
        tvl24hPct: worker.tvl24hDeltaPct,
        wallets24h: Math.max(worker.connectedWallets24h, newOnchainVaults24h),
        actions24h,
        actionsDeltaPct,
        alerts24h: worker.linkedAlerts24h,
      },
    };

    const nextCache: StatsCache = {
      fetchedAt: Date.now(),
      latestBlock,
      seenKeys,
      vaultHashes,
      eventTimestamps,
      payload,
    };
    statsCache = nextCache;
    return nextCache;
  })().finally(() => {
    inFlightStats = null;
  });

  inFlightStats = promise;
  return promise;
}

export async function GET() {
  const ageMs = statsCache ? Date.now() - statsCache.fetchedAt : Infinity;

  if (statsCache && ageMs < CACHE_TTL_MS) {
    return NextResponse.json(statsCache.payload, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" },
    });
  }

  if (statsCache && ageMs < STALE_TTL_MS) {
    void computeFreshStats().catch(() => {});
    return NextResponse.json(statsCache.payload, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" },
    });
  }

  try {
    const fresh = await computeFreshStats();
    return NextResponse.json(fresh.payload, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" },
    });
  } catch {
    if (statsCache) {
      return NextResponse.json(statsCache.payload);
    }
    return NextResponse.json(
      { error: "Unable to load live protocol stats from BSC Testnet." },
      { status: 502 }
    );
  }
}
