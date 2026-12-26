import {
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  keccak256,
  parseEventLogs,
  toFunctionSelector,
  type Address,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { KOVA_VAULT_ABI } from "./abi.js";
import { formatVaultNotification } from "./messages.js";

interface Env {
  DB: D1Database;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  KEEPER_PRIVATE_KEY?: string;
  KOVA_VAULT_ADDRESS?: string;
  BSC_TESTNET_RPC_URL?: string;
  KEEPER_WATCHED_VAULTS?: string;
}

const DEFAULT_RPC = "https://bsc-testnet-rpc.publicnode.com";
const FALLBACK_RPCS = ["https://bsc-prebsc-dataseed.bnbchain.org", "https://data-seed-prebsc-1-s1.bnbchain.org:8545"];
const VAULT_EVENT = {
  type: "event",
  name: "VaultEvent",
  inputs: [
    { indexed: true, name: "vaultHash", type: "bytes32" },
    { indexed: false, name: "eventType", type: "uint8" },
    { indexed: false, name: "timestamp", type: "uint64" },
  ],
} as const;

const VAULT_HASH_REGEX = /^0x[0-9a-fA-F]{64}$/;
const isValidVaultHash = (v: string) => VAULT_HASH_REGEX.test(v.trim());
const normalizeVaultHash = (v: string) => v.trim().toLowerCase();

function vaultAddress(env: Env): Address | null {
  const raw = env.KOVA_VAULT_ADDRESS?.trim();
  return raw && isAddress(raw) ? raw : null;
}

function rpcUrl(env: Env): string {
  return env.BSC_TESTNET_RPC_URL?.trim() || DEFAULT_RPC;
}

function rpcUrls(env: Env): string[] {
  return Array.from(new Set([rpcUrl(env), ...FALLBACK_RPCS]));
}

function publicClient(env: Env, url = rpcUrl(env)) {
  return createPublicClient({
    chain: bscTestnet,
    transport: http(url, { retryCount: 1, timeout: 15_000, fetchOptions: { headers: { "user-agent": "kova-bot/1.0" } } }),
  });
}

function describeError(err: unknown): string {
  const parts: string[] = [];
  let e: any = err;
  for (let i = 0; e && i < 4; i++) {
    const msg = typeof e.message === "string" ? e.message.split("\n")[0] : String(e);
    const status = e.status ?? e.code;
    parts.push(status !== undefined ? msg + " (" + status + ")" : msg);
    e = e.cause;
  }
  return parts.join(" <- ").slice(0, 300);
}

// ---------- storage (D1) ----------

let schemaReady = false;
async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;
  await db.batch([
    db.prepare(
      "CREATE TABLE IF NOT EXISTS links (vault_hash TEXT PRIMARY KEY, chat_id INTEGER NOT NULL, linked_at INTEGER NOT NULL)"
    ),
    db.prepare("CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
    db.prepare(
      "CREATE TABLE IF NOT EXISTS notified_events (event_key TEXT PRIMARY KEY, notified_at INTEGER NOT NULL)"
    ),
  ]);
  schemaReady = true;
}

async function claimEventNotification(db: D1Database, eventKey: string): Promise<boolean> {
  const res = await db
    .prepare("INSERT OR IGNORE INTO notified_events (event_key, notified_at) VALUES (?, ?)")
    .bind(eventKey.toLowerCase(), Date.now())
    .run();
  return (res.meta.changes ?? 0) > 0;
}

async function pruneOldNotifiedEvents(db: D1Database): Promise<void> {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  await db.prepare("DELETE FROM notified_events WHERE notified_at < ?").bind(cutoff).run();
}

async function getState(db: D1Database, key: string): Promise<string | null> {
  const row = await db.prepare("SELECT value FROM state WHERE key = ?").bind(key).first<{ value: string }>();
  return row?.value ?? null;
}

async function setState(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare("INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .bind(key, value)
    .run();
}

// ---------- telegram ----------

async function tg(env: Env, method: string, body: Record<string, unknown>): Promise<any> {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({ ok: false }));
}

async function reply(env: Env, chatId: number, text: string): Promise<void> {
  await tg(env, "sendMessage", { chat_id: chatId, text });
}

const START_TEXT = [
  "Kova Zero-Leak Alert Bot",
  "",
  "Receive real-time alerts for your confidential Kova vault on BSC Testnet without exposing your wallet address, balances, or transfer amounts.",
  "",
  "How to link:",
  "1. Copy your /link command or vault hash from the Kova dashboard.",
  "2. Paste it here. You can also send /link <0x64-hex-vaultHash>",
  "",
  "Commands:",
  "/link <vaultHash> - Link a vault hash to this chat",
  "/status - View how many vault hashes are linked",
  "/unlink - Remove all linked vault hashes for this chat",
].join("\n");

async function linkVault(env: Env, chatId: number, rawArg: string): Promise<void> {
  if (!rawArg) {
    await reply(env, chatId, "Paste your vault hash from the Kova dashboard, or send /link <0x64-hex-vaultHash>");
    return;
  }
  const found = rawArg.match(/0x[0-9a-fA-F]{64}/);
  if (!found || (rawArg.trim() !== found[0] && !/kova|vaultHash|link/i.test(rawArg))) {
    await reply(
      env,
      chatId,
      "Invalid vaultHash format. Expected a 32-byte hex string: 0x followed by 64 hexadecimal characters."
    );
    return;
  }
  const normalized = normalizeVaultHash(found[0]);
  await env.DB
    .prepare(
      "INSERT INTO links (vault_hash, chat_id, linked_at) VALUES (?, ?, ?) ON CONFLICT(vault_hash) DO UPDATE SET chat_id = excluded.chat_id, linked_at = excluded.linked_at"
    )
    .bind(normalized, chatId, Date.now())
    .run();
  const shortHash = `${normalized.slice(0, 10)}...${normalized.slice(-6)}`;
  await reply(
    env,
    chatId,
    `Linked vault hash ${shortHash} to this chat. Only metadata-safe VaultEvent notifications will be sent.`
  );
}

async function handleCommand(env: Env, chatId: number, text: string): Promise<void> {
  const trimmed = text.trim();
  // Pasted vault hash or link copied from the Kova dashboard, without a command
  if (!trimmed.startsWith("/") && /0x[0-9a-fA-F]{64}/.test(trimmed)) {
    await linkVault(env, chatId, trimmed);
    return;
  }
  const match = trimmed.match(/^\/([a-zA-Z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/);
  if (!match) return;
  const command = match[1]!.toLowerCase();
  const arg = (match[2] ?? "").trim();
  const db = env.DB;

  if (command === "start") {
    await reply(env, chatId, START_TEXT);
    return;
  }

  if (command === "link") {
    await linkVault(env, chatId, arg);
    return;
  }

  if (command === "unlink") {
    const res = await db.prepare("DELETE FROM links WHERE chat_id = ?").bind(chatId).run();
    const removed = res.meta.changes ?? 0;
    if (removed === 0) {
      await reply(env, chatId, "No vault hashes are currently linked to this chat.");
      return;
    }
    await reply(env, chatId, `Unlinked ${removed} vault ${removed === 1 ? "hash" : "hashes"} from this chat.`);
    return;
  }

  if (command === "status") {
    const row = await db
      .prepare("SELECT COUNT(*) AS n FROM links WHERE chat_id = ?")
      .bind(chatId)
      .first<{ n: number }>();
    await reply(
      env,
      chatId,
      `Linked vault hashes for this chat: ${row?.n ?? 0}.\nZero-leak mode active: no wallet addresses, balances, or amounts are stored.`
    );
  }
}

async function handleWebhook(request: Request, env: Env): Promise<Response> {
  if (!env.TELEGRAM_BOT_TOKEN) return new Response("bot token not configured", { status: 503 });
  if (env.TELEGRAM_WEBHOOK_SECRET) {
    const got = request.headers.get("x-telegram-bot-api-secret-token");
    if (got !== env.TELEGRAM_WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  }
  const update = (await request.json().catch(() => null)) as any;
  const message = update?.message ?? update?.edited_message;
  if (message?.chat?.id !== undefined && typeof message.text === "string") {
    try {
      await ensureSchema(env.DB);
      await handleCommand(env, Number(message.chat.id), message.text);
    } catch (err) {
      console.error("[kova-bot] Telegram handler error:", summarizeError(err));
    }
  }
  return new Response("ok");
}

// ---------- vault event watcher ----------

async function watchVaultEvents(env: Env): Promise<void> {
  const address = vaultAddress(env);
  if (!address) {
    console.log("[kova-bot] KOVA_VAULT_ADDRESS unset or invalid; event watching paused.");
    return;
  }
  if (!env.TELEGRAM_BOT_TOKEN) return;

  const linked = await env.DB.prepare("SELECT vault_hash, chat_id FROM links").all<{
    vault_hash: string;
    chat_id: number;
  }>();
  const links = new Map(linked.results.map((r) => [r.vault_hash, r.chat_id]));

  let lastErr: unknown = null;
  for (const url of rpcUrls(env)) {
    try {
      await watchWithClient(env, address, links, url);
      return;
    } catch (err) {
      lastErr = err;
      console.error("[kova-bot] VaultEvent poll failed via " + new URL(url).host + ":", describeError(err));
    }
  }
  throw lastErr;
}

async function watchWithClient(
  env: Env,
  address: Address,
  links: Map<string, number>,
  url: string
): Promise<void> {
  const client = publicClient(env, url);
  const latest = await client.getBlockNumber();
  const stored = await getState(env.DB, "last_block");
  const lastBlock = stored !== null ? BigInt(stored) : null;
  const fromBlock = lastBlock !== null ? lastBlock + 1n : latest > 200n ? latest - 200n : 0n;
  if (fromBlock > latest) return;
  const toBlock = latest - fromBlock > 2000n ? fromBlock + 2000n : latest;

  if (links.size > 0) {
    const logs = await client.getLogs({ address, event: VAULT_EVENT, fromBlock, toBlock });
    await Promise.allSettled(
      logs.map(async (log) => {
        const { vaultHash, eventType, timestamp } = log.args;
        if (!vaultHash || eventType === undefined || timestamp === undefined) return;
        const chatId = links.get(vaultHash.toLowerCase());
        if (chatId === undefined) return;
        const eventKey = `${log.transactionHash ?? "pending"}:${log.logIndex ?? 0}`;
        const claimed = await claimEventNotification(env.DB, eventKey);
        if (!claimed) return;
        const text = formatVaultNotification(Number(eventType), timestamp, log.transactionHash ?? undefined);
        const res = await tg(env, "sendMessage", { chat_id: chatId, text });
        if (!res?.ok) console.error(`[kova-bot] Failed to notify chat ${chatId}: ${res?.description ?? "unknown"}`);
      })
    );
    console.log(`[kova-bot] Scanned blocks ${fromBlock}-${toBlock}, events=${logs.length}, links=${links.size}`);
  }

  await setState(env.DB, "last_block", toBlock.toString());
  await pruneOldNotifiedEvents(env.DB);
}

// ---------- instant push notification (verified on-chain via receipt) ----------

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

async function notifyFromReceipt(env: Env, receipt: TransactionReceipt, expectedVault: Address): Promise<number> {
  if (!env.TELEGRAM_BOT_TOKEN) return 0;
  const vaultLower = expectedVault.toLowerCase();
  const vaultLogs = receipt.logs.filter((l) => l.address.toLowerCase() === vaultLower);
  if (vaultLogs.length === 0) return 0;

  const parsed = parseEventLogs({
    abi: [VAULT_EVENT],
    eventName: "VaultEvent",
    logs: vaultLogs,
    strict: false,
  });
  if (parsed.length === 0) return 0;

  let sentCount = 0;
  await Promise.allSettled(
    parsed.map(async (log) => {
      const { vaultHash, eventType, timestamp } = log.args;
      if (!vaultHash || eventType === undefined || timestamp === undefined) return;
      const normalized = vaultHash.toLowerCase();
      const row = await env.DB
        .prepare("SELECT chat_id FROM links WHERE vault_hash = ?")
        .bind(normalized)
        .first<{ chat_id: number }>();
      if (!row) return;

      const eventKey = `${receipt.transactionHash}:${log.logIndex ?? 0}`;
      const claimed = await claimEventNotification(env.DB, eventKey);
      if (!claimed) return;

      const text = formatVaultNotification(Number(eventType), timestamp, receipt.transactionHash);
      const res = await tg(env, "sendMessage", { chat_id: row.chat_id, text });
      if (res?.ok) {
        sentCount += 1;
      } else {
        console.error(`[kova-bot] Instant notify failed for chat ${row.chat_id}: ${res?.description ?? "unknown"}`);
      }
    })
  );

  return sentCount;
}

async function handleInstantNotify(request: Request, env: Env): Promise<Response> {
  const address = vaultAddress(env);
  if (!address || !env.TELEGRAM_BOT_TOKEN) {
    return Response.json({ ok: false, error: "Notifier not configured." }, { status: 503, headers: CORS_HEADERS });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400, headers: CORS_HEADERS });
  }

  const rawTxHash =
    typeof body === "object" && body !== null && "txHash" in body
      ? String((body as { txHash?: unknown }).txHash ?? "").trim()
      : "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(rawTxHash)) {
    return Response.json({ ok: false, error: "Valid txHash is required." }, { status: 400, headers: CORS_HEADERS });
  }

  await ensureSchema(env.DB);
  const txHash = rawTxHash as Hex;

  // Fetch receipt from the fastest healthy RPC (with fallback)
  let receipt: TransactionReceipt | null = null;
  for (const url of rpcUrls(env)) {
    try {
      const client = publicClient(env, url);
      receipt = await client.getTransactionReceipt({ hash: txHash });
      if (receipt) break;
    } catch {
      // Try next RPC if tx has not propagated to this node yet
    }
  }

  if (!receipt) {
    return Response.json(
      { ok: false, pending: true, error: "Receipt not yet indexed on RPC; cron will catch it." },
      { status: 202, headers: CORS_HEADERS }
    );
  }

  const sent = await notifyFromReceipt(env, receipt, address);
  return Response.json({ ok: true, sent }, { status: 200, headers: CORS_HEADERS });
}

// ---------- keeper ----------

const VAULT_DISCOVERY_PAGE_SIZE = 50n;
const MAX_STRATEGIES = 8;
const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 15 * 60_000;
const MAX_TX_PER_CYCLE = 3;

const REBALANCE_SELECTOR = toFunctionSelector("executeBlindRebalance(address)");
const AUTOPAY_SELECTOR = toFunctionSelector("executeAutoPay(address,uint8)");
const STRATEGY_REBALANCE_SELECTOR = toFunctionSelector("executeStrategyRebalance(address,uint8)");

function normalizePrivateKey(raw: string | undefined): Hex | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const prefixed = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  return /^0x[0-9a-fA-F]{64}$/.test(prefixed) ? (prefixed as Hex) : null;
}

function formatZeroLeakTag(owner: Address): string {
  const digest = keccak256(owner);
  return `${digest.slice(0, 10)}...${digest.slice(-6)}`;
}

function classifyAction(execPayload: Hex): string {
  const selector = execPayload.slice(0, 10).toLowerCase();
  if (selector === REBALANCE_SELECTOR.toLowerCase()) return "blind-rebalance";
  if (selector === AUTOPAY_SELECTOR.toLowerCase()) return "auto-pay";
  if (selector === STRATEGY_REBALANCE_SELECTOR.toLowerCase()) return "strategy-rebalance";
  return `action(${selector})`;
}

function summarizeError(err: unknown): string {
  if (err instanceof Error) return (err.message.split("\n")[0] ?? err.message).slice(0, 180);
  return String(err).slice(0, 180);
}

type BackoffMap = Record<string, { failures: number; nextRetryAt: number }>;

async function runKeeper(env: Env): Promise<void> {
  const address = vaultAddress(env);
  if (!address) return;
  if (!env.KEEPER_PRIVATE_KEY?.trim()) {
    console.log("[kova-keeper] KEEPER_PRIVATE_KEY is unset; automated keeper runner is disabled.");
    return;
  }
  const key = normalizePrivateKey(env.KEEPER_PRIVATE_KEY);
  if (!key) {
    console.error("[kova-keeper] KEEPER_PRIVATE_KEY is invalid (expected 32-byte hex); keeper runner disabled.");
    return;
  }

  const account = privateKeyToAccount(key);
  const transport = http(rpcUrl(env));
  const pub = createPublicClient({ chain: bscTestnet, transport });
  const wallet = createWalletClient({ account, chain: bscTestnet, transport });

  const now = Date.now();
  const backoff: BackoffMap = JSON.parse((await getState(env.DB, "keeper_backoff")) ?? "{}");
  const backoffBefore = JSON.stringify(backoff);

  const discovered = new Map<string, Address>();
  for (const part of (env.KEEPER_WATCHED_VAULTS ?? "").split(",")) {
    const c = part.trim();
    if (isAddress(c)) discovered.set(c.toLowerCase(), c);
  }
  const total = await pub.readContract({ address, abi: KOVA_VAULT_ABI, functionName: "getAutomatedVaultCount" });
  for (let offset = 0n; offset < total; offset += VAULT_DISCOVERY_PAGE_SIZE) {
    const page = await pub.readContract({
      address,
      abi: KOVA_VAULT_ABI,
      functionName: "getAutomatedVaults",
      args: [offset, VAULT_DISCOVERY_PAGE_SIZE],
    });
    for (const owner of page) if (isAddress(owner)) discovered.set(owner.toLowerCase(), owner);
  }
  const vaults = Array.from(discovered.values());

  let executed = 0;
  let backedOff = 0;
  let sent = 0;

  const executePayload = async (owner: Address, execPayload: Hex): Promise<void> => {
    const actionKey = execPayload.toLowerCase();
    const b = backoff[actionKey];
    if (b && now < b.nextRetryAt) {
      backedOff += 1;
      return;
    }
    if (sent >= MAX_TX_PER_CYCLE) return;
    const tag = formatZeroLeakTag(owner);
    const label = classifyAction(execPayload);
    const fail = () => {
      const failures = (backoff[actionKey]?.failures ?? 0) + 1;
      const ms = Math.min(BASE_BACKOFF_MS * 2 ** (failures - 1), MAX_BACKOFF_MS);
      backoff[actionKey] = { failures, nextRetryAt: Date.now() + ms };
      return { failures, backoffSeconds: Math.round(ms / 1000) };
    };
    try {
      await pub.call({ account: account.address, to: address, data: execPayload });
      const estimatedGas = await pub.estimateGas({ account: account.address, to: address, data: execPayload });
      sent += 1;
      const txHash = await wallet.sendTransaction({
        account,
        to: address,
        data: execPayload,
        gas: (estimatedGas * 120n) / 100n,
      });
      const receipt = await pub.waitForTransactionReceipt({ hash: txHash, timeout: 45_000 });
      if (receipt.status === "success") {
        delete backoff[actionKey];
        executed += 1;
        console.log(`[kova-keeper] Executed ${label} vault=${tag} tx=${txHash} block=${receipt.blockNumber}`);
        await notifyFromReceipt(env, receipt, address).catch(() => {});
      } else {
        const f = fail();
        console.error(`[kova-keeper] Reverted ${label} vault=${tag} tx=${txHash} failures=${f.failures} retryIn=${f.backoffSeconds}s`);
      }
    } catch (err) {
      const f = fail();
      console.error(`[kova-keeper] Deferred ${label} vault=${tag} failures=${f.failures} retryIn=${f.backoffSeconds}s reason=${summarizeError(err)}`);
    }
  };

  for (const owner of vaults) {
    const [canExec, execPayload] = await pub.readContract({
      address,
      abi: KOVA_VAULT_ABI,
      functionName: "checkVaultAutomation",
      args: [owner],
    });
    if (canExec && execPayload && execPayload !== "0x") await executePayload(owner, execPayload);

    const dueMask = await pub.readContract({
      address,
      abi: KOVA_VAULT_ABI,
      functionName: "checkAllStrategies",
      args: [owner],
    });
    if (dueMask > 0) {
      for (let strategyId = 0; strategyId < MAX_STRATEGIES; strategyId++) {
        if ((dueMask & (1 << strategyId)) === 0) continue;
        const [ok, payload] = await pub.readContract({
          address,
          abi: KOVA_VAULT_ABI,
          functionName: "checkStrategyRebalance",
          args: [owner, strategyId],
        });
        if (!ok || !payload || payload === "0x") continue;
        await executePayload(owner, payload);
      }
    }
  }

  // drop expired backoff entries
  for (const [k, v] of Object.entries(backoff)) {
    if (v.nextRetryAt + MAX_BACKOFF_MS < now) delete backoff[k];
  }
  const backoffAfter = JSON.stringify(backoff);
  if (backoffAfter !== backoffBefore) await setState(env.DB, "keeper_backoff", backoffAfter);

  console.log(`[kova-keeper] Cycle summary: scanned=${vaults.length} executed=${executed} backedOff=${backedOff}`);
}

// ---------- entry ----------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS" && url.pathname === "/notify") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method === "POST" && url.pathname === "/notify") {
      return handleInstantNotify(request, env);
    }
    if (request.method === "POST" && url.pathname === "/telegram") return handleWebhook(request, env);
    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        bot: Boolean(env.TELEGRAM_BOT_TOKEN),
        keeper: Boolean(env.KEEPER_PRIVATE_KEY),
      });
    }
    return new Response("Kova bot worker", { status: 200 });
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    await ensureSchema(env.DB);
    ctx.waitUntil(
      watchVaultEvents(env).catch((err) => console.error("[kova-bot] VaultEvent poll error:", describeError(err)))
    );
    try {
      await runKeeper(env);
    } catch (err) {
      console.error("[kova-keeper] Poll cycle error:", summarizeError(err));
    }
  },
};
