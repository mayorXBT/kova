import {
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  keccak256,
  toFunctionSelector,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { KOVA_VAULT_ABI } from "./abi.js";

const DEFAULT_KEEPER_POLL_INTERVAL_MS = 15_000;
const MIN_KEEPER_POLL_INTERVAL_MS = 2_000;
const VAULT_DISCOVERY_PAGE_SIZE = 50n;
const MAX_STRATEGIES = 8;
const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 15 * 60_000;

const REBALANCE_SELECTOR = toFunctionSelector("executeBlindRebalance(address)");
const AUTOPAY_SELECTOR = toFunctionSelector("executeAutoPay(address,uint8)");
const STRATEGY_REBALANCE_SELECTOR = toFunctionSelector("executeStrategyRebalance(address,uint8)");

interface ActionBackoffState {
  failures: number;
  nextRetryAt: number;
}

export interface KeeperRunnerOptions {
  vaultAddress: Address;
  rpcUrl: string;
  privateKey?: string;
  pollIntervalMs?: number;
  watchedVaultsRaw?: string;
}

function parsePollInterval(raw: string | number | undefined): number {
  const parsed = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(parsed) || parsed < MIN_KEEPER_POLL_INTERVAL_MS) {
    return DEFAULT_KEEPER_POLL_INTERVAL_MS;
  }
  return Math.floor(parsed);
}

function normalizePrivateKey(raw: string | undefined): Hex | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const prefixed = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    return null;
  }
  return prefixed as Hex;
}

function parseWatchedVaults(raw: string | undefined): Address[] {
  if (!raw) return [];
  const results: Address[] = [];
  for (const part of raw.split(",")) {
    const candidate = part.trim();
    if (isAddress(candidate)) {
      results.push(candidate);
    }
  }
  return results;
}

function formatZeroLeakTag(owner: Address): string {
  const digest = keccak256(owner);
  return `${digest.slice(0, 10)}...${digest.slice(-6)}`;
}

function classifyAction(execPayload: Hex): string {
  const selector = execPayload.slice(0, 10).toLowerCase();
  if (selector === REBALANCE_SELECTOR.toLowerCase()) {
    return "blind-rebalance";
  }
  if (selector === AUTOPAY_SELECTOR.toLowerCase()) {
    return "auto-pay";
  }
  if (selector === STRATEGY_REBALANCE_SELECTOR.toLowerCase()) {
    return "strategy-rebalance";
  }
  return `action(${selector})`;
}

function summarizeError(err: unknown): string {
  if (err instanceof Error) {
    const firstLine = err.message.split("\n")[0] ?? err.message;
    return firstLine.slice(0, 180);
  }
  return String(err).slice(0, 180);
}

export function startKeeperRunner(options: KeeperRunnerOptions): () => void {
  const rawKey = options.privateKey ?? process.env.KEEPER_PRIVATE_KEY;
  if (!rawKey || !rawKey.trim()) {
    console.log("[kova-keeper] KEEPER_PRIVATE_KEY is unset; automated keeper runner is disabled.");
    return () => {};
  }

  const normalizedKey = normalizePrivateKey(rawKey);
  if (!normalizedKey) {
    console.error("[kova-keeper] KEEPER_PRIVATE_KEY is invalid (expected 32-byte hex); keeper runner disabled.");
    return () => {};
  }

  const pollIntervalMs = parsePollInterval(
    options.pollIntervalMs ?? process.env.KEEPER_POLL_INTERVAL_MS
  );
  const staticVaults = parseWatchedVaults(
    options.watchedVaultsRaw ?? process.env.KEEPER_WATCHED_VAULTS
  );

  const account = privateKeyToAccount(normalizedKey);
  const transport = http(options.rpcUrl);

  const publicClient = createPublicClient({
    chain: bscTestnet,
    transport,
  });

  const walletClient = createWalletClient({
    account,
    chain: bscTestnet,
    transport,
  });

  const backoffMap = new Map<string, ActionBackoffState>();
  let runningCycle = false;
  let stopped = false;

  async function discoverVaults(): Promise<Address[]> {
    const discovered = new Map<string, Address>();

    for (const addr of staticVaults) {
      discovered.set(addr.toLowerCase(), addr);
    }

    const totalCount = await publicClient.readContract({
      address: options.vaultAddress,
      abi: KOVA_VAULT_ABI,
      functionName: "getAutomatedVaultCount",
    });

    for (let offset = 0n; offset < totalCount; offset += VAULT_DISCOVERY_PAGE_SIZE) {
      const page = await publicClient.readContract({
        address: options.vaultAddress,
        abi: KOVA_VAULT_ABI,
        functionName: "getAutomatedVaults",
        args: [offset, VAULT_DISCOVERY_PAGE_SIZE],
      });
      for (const owner of page) {
        if (isAddress(owner)) {
          discovered.set(owner.toLowerCase(), owner);
        }
      }
    }

    return Array.from(discovered.values());
  }

  function recordFailure(actionKey: string): { failures: number; backoffSeconds: number } {
    const prev = backoffMap.get(actionKey);
    const failures = (prev?.failures ?? 0) + 1;
    const backoffMs = Math.min(BASE_BACKOFF_MS * 2 ** (failures - 1), MAX_BACKOFF_MS);
    backoffMap.set(actionKey, {
      failures,
      nextRetryAt: Date.now() + backoffMs,
    });
    return { failures, backoffSeconds: Math.round(backoffMs / 1_000) };
  }

  async function executePayload(
    owner: Address,
    execPayload: Hex
  ): Promise<"executed" | "backedOff" | "failed"> {
    const actionKey = execPayload.toLowerCase();
    const backoff = backoffMap.get(actionKey);
    if (backoff && Date.now() < backoff.nextRetryAt) {
      return "backedOff";
    }

    const vaultTag = formatZeroLeakTag(owner);
    const actionLabel = classifyAction(execPayload);

    try {
      await publicClient.call({
        account: account.address,
        to: options.vaultAddress,
        data: execPayload,
      });

      const estimatedGas = await publicClient.estimateGas({
        account: account.address,
        to: options.vaultAddress,
        data: execPayload,
      });

      const gasLimit = (estimatedGas * 120n) / 100n;

      const txHash = await walletClient.sendTransaction({
        account,
        to: options.vaultAddress,
        data: execPayload,
        gas: gasLimit,
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
      });

      if (receipt.status === "success") {
        backoffMap.delete(actionKey);
        console.log(
          `[kova-keeper] Executed ${actionLabel} vault=${vaultTag} tx=${txHash} block=${receipt.blockNumber}`
        );
        return "executed";
      }

      const { failures, backoffSeconds } = recordFailure(actionKey);
      console.error(
        `[kova-keeper] Reverted ${actionLabel} vault=${vaultTag} tx=${txHash} failures=${failures} retryIn=${backoffSeconds}s`
      );
      return "failed";
    } catch (err) {
      const { failures, backoffSeconds } = recordFailure(actionKey);
      console.error(
        `[kova-keeper] Deferred ${actionLabel} vault=${vaultTag} failures=${failures} retryIn=${backoffSeconds}s reason=${summarizeError(err)}`
      );
      return "failed";
    }
  }

  async function runCycle(): Promise<void> {
    if (stopped || runningCycle) {
      return;
    }

    runningCycle = true;
    try {
      const vaults = await discoverVaults();
      if (vaults.length === 0) {
        return;
      }

      let executedCount = 0;
      let skippedBackoff = 0;

      for (const owner of vaults) {
        if (stopped) {
          break;
        }

        // 1. Check vault-level automation (legacy blind rebalance & Auto-Pay)
        const [canExec, execPayload] = await publicClient.readContract({
          address: options.vaultAddress,
          abi: KOVA_VAULT_ABI,
          functionName: "checkVaultAutomation",
          args: [owner],
        });

        if (canExec && execPayload && execPayload !== "0x") {
          const outcome = await executePayload(owner, execPayload);
          if (outcome === "executed") executedCount += 1;
          if (outcome === "backedOff") skippedBackoff += 1;
        }

        if (stopped) {
          break;
        }

        // 2. Check all multi-strategy positions via bitmask and execute due strategies sequentially
        const dueMask = await publicClient.readContract({
          address: options.vaultAddress,
          abi: KOVA_VAULT_ABI,
          functionName: "checkAllStrategies",
          args: [owner],
        });

        if (dueMask > 0) {
          for (let strategyId = 0; strategyId < MAX_STRATEGIES; strategyId++) {
            if (stopped) {
              break;
            }
            if ((dueMask & (1 << strategyId)) === 0) {
              continue;
            }

            const [stratCanExec, stratPayload] = await publicClient.readContract({
              address: options.vaultAddress,
              abi: KOVA_VAULT_ABI,
              functionName: "checkStrategyRebalance",
              args: [owner, strategyId],
            });

            if (!stratCanExec || !stratPayload || stratPayload === "0x") {
              continue;
            }

            const outcome = await executePayload(owner, stratPayload);
            if (outcome === "executed") executedCount += 1;
            if (outcome === "backedOff") skippedBackoff += 1;
          }
        }
      }

      if (executedCount > 0 || skippedBackoff > 0) {
        console.log(
          `[kova-keeper] Cycle summary: scanned=${vaults.length} executed=${executedCount} backedOff=${skippedBackoff}`
        );
      }
    } catch (err) {
      console.error(`[kova-keeper] Poll cycle error: ${summarizeError(err)}`);
    } finally {
      runningCycle = false;
    }
  }

  console.log(
    `[kova-keeper] Automated keeper active for vault=${options.vaultAddress} poll=${pollIntervalMs}ms staticWatched=${staticVaults.length}`
  );

  void runCycle();
  const timer = setInterval(() => {
    void runCycle();
  }, pollIntervalMs);

  return () => {
    stopped = true;
    clearInterval(timer);
    console.log("[kova-keeper] Automated keeper stopped.");
  };
}
