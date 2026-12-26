import { NextRequest, NextResponse } from "next/server";
import { keccak256, toHex } from "viem";
import { CONTRACT_ADDRESSES, VAULT_EVENT_LABELS } from "@/lib/contracts";

export const dynamic = "force-dynamic";

// BSC Testnet RPC endpoints (fastest first, with automatic failover)
const RPC_URLS = [
  "https://bsc-testnet-rpc.publicnode.com",
  "https://bsc-prebsc-dataseed.bnbchain.org",
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
];
// Exact block where KovaVault v4 (0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5) was deployed
const KOVA_VAULT_DEPLOY_BLOCK = 148962138;
const FAST_RECENT_WINDOW = 3_000;
const CHUNK_SIZE = 9500;
const CONCURRENCY = 12;
const CACHE_TTL_MS = 15_000;
const STALE_TTL_MS = 120_000;

const VAULT_EVENT_TOPIC0 = keccak256(
  toHex("VaultEvent(bytes32,uint8,uint64)")
);

interface RawRpcLog {
  blockNumber: string;
  transactionHash: string;
  logIndex: string;
  topics: string[];
  data: string;
}

interface ParsedVaultEvent {
  id: string;
  vaultHash: string;
  eventType: number;
  eventLabel: string;
  timestamp: number;
  txHash: string;
  blockNumber: string;
  txMode: "live";
}

interface CacheEntry {
  fetchedAt: number;
  latestBlock: number;
  events: ParsedVaultEvent[];
}

const cache = new Map<string, CacheEntry>();
const inFlightScans = new Map<string, Promise<CacheEntry>>();

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  let lastError: Error = new Error("RPC request failed");
  for (const url of RPC_URLS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = new Error(`RPC HTTP ${res.status}`);
        continue;
      }
      const json = (await res.json()) as {
        result?: T;
        error?: { code?: number; message?: string };
      };
      if (json.error) {
        lastError = new Error(json.error.message || "RPC error");
        continue;
      }
      return json.result as T;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError;
}

function decodeVaultEventLog(
  log: RawRpcLog,
  fallbackVaultHash: string
): ParsedVaultEvent | null {
  try {
    const cleanData = log.data.startsWith("0x") ? log.data.slice(2) : log.data;
    if (cleanData.length < 128) return null;
    const eventType = Number(BigInt("0x" + cleanData.slice(0, 64)));
    const timestamp = Number(BigInt("0x" + cleanData.slice(64, 128)));
    const blockNum = BigInt(log.blockNumber).toString();
    const logIdx = Number(BigInt(log.logIndex || "0x0"));
    const topicVaultHash = log.topics[1] ?? fallbackVaultHash;

    return {
      id: `${log.transactionHash}-${logIdx}`,
      vaultHash: topicVaultHash,
      eventType,
      eventLabel: VAULT_EVENT_LABELS[eventType] ?? `EVENT_${eventType}`,
      timestamp,
      txHash: log.transactionHash,
      blockNumber: blockNum,
      txMode: "live",
    };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const vaultHash = (searchParams.get("vaultHash") ?? "").trim().toLowerCase();
  const force = searchParams.get("force") === "1";

  if (!/^0x[0-9a-f]{64}$/.test(vaultHash)) {
    return NextResponse.json(
      { error: "Valid 32-byte vaultHash query parameter is required." },
      { status: 400 }
    );
  }

  const cached = cache.get(vaultHash);
  const ageMs = cached ? Date.now() - cached.fetchedAt : Infinity;

  if (!force && cached && ageMs < CACHE_TTL_MS) {
    return NextResponse.json({
      events: cached.events,
      latestBlock: cached.latestBlock,
      cached: true,
    });
  }

  const runScan = async (): Promise<CacheEntry> => {
    const existing = inFlightScans.get(vaultHash);
    if (existing) return existing;

    const promise = (async () => {
      const latestHex = await rpcCall<string>("eth_blockNumber", []);
      const latestBlock = Number(BigInt(latestHex));

      const prev = cache.get(vaultHash);
      const recentFloor = Math.max(
        KOVA_VAULT_DEPLOY_BLOCK,
        latestBlock - FAST_RECENT_WINDOW
      );
      const startBlock =
        prev && prev.latestBlock >= KOVA_VAULT_DEPLOY_BLOCK
          ? Math.min(prev.latestBlock + 1, latestBlock)
          : force
            ? recentFloor
            : KOVA_VAULT_DEPLOY_BLOCK;

      const ranges: Array<[number, number]> = [];
      for (let from = startBlock; from <= latestBlock; from += CHUNK_SIZE) {
        ranges.push([from, Math.min(from + CHUNK_SIZE - 1, latestBlock)]);
      }

      const newlyFetched: ParsedVaultEvent[] = [];

      for (let i = 0; i < ranges.length; i += CONCURRENCY) {
        const slice = ranges.slice(i, i + CONCURRENCY);
        const settled = await Promise.allSettled(
          slice.map(([from, to]) =>
            rpcCall<RawRpcLog[]>("eth_getLogs", [
              {
                address: CONTRACT_ADDRESSES.kovaVault,
                topics: [VAULT_EVENT_TOPIC0, vaultHash],
                fromBlock: "0x" + from.toString(16),
                toBlock: "0x" + to.toString(16),
              },
            ])
          )
        );

        for (const res of settled) {
          if (res.status !== "fulfilled" || !Array.isArray(res.value)) continue;
          for (const raw of res.value) {
            const decoded = decodeVaultEventLog(raw, vaultHash);
            if (decoded) newlyFetched.push(decoded);
          }
        }
      }

      const byKey = new Map<string, ParsedVaultEvent>();
      for (const item of [...newlyFetched, ...(prev?.events ?? [])]) {
        const key = `${item.txHash.toLowerCase()}:${item.eventType}`;
        if (!byKey.has(key)) {
          byKey.set(key, item);
        }
      }

      const merged = Array.from(byKey.values()).sort((a, b) => {
        if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
        return BigInt(b.blockNumber) > BigInt(a.blockNumber) ? 1 : -1;
      });

      const entry: CacheEntry = {
        fetchedAt: Date.now(),
        latestBlock,
        events: merged,
      };
      cache.set(vaultHash, entry);
      return entry;
    })().finally(() => {
      inFlightScans.delete(vaultHash);
    });

    inFlightScans.set(vaultHash, promise);
    return promise;
  };

  // Stale-While-Revalidate: return cached history in <1ms while updating incrementally in background
  if (!force && cached && ageMs < STALE_TTL_MS) {
    void runScan().catch(() => {});
    return NextResponse.json({
      events: cached.events,
      latestBlock: cached.latestBlock,
      cached: true,
      revalidating: true,
    });
  }

  try {
    const fresh = await runScan();
    return NextResponse.json({
      events: fresh.events,
      latestBlock: fresh.latestBlock,
      cached: false,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch on-chain logs";
    return NextResponse.json(
      { error: message, events: cached?.events ?? [] },
      { status: 502 }
    );
  }
}
