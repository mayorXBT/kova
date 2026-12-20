import "dotenv/config";
import { Bot } from "grammy";
import { createPublicClient, http, isAddress, type Address } from "viem";
import { bscTestnet } from "viem/chains";
import { KOVA_VAULT_ABI } from "./abi.js";
import { startKeeperRunner } from "./keeper.js";
import { formatVaultNotification } from "./messages.js";
import { isValidVaultHash, LinkStore, normalizeVaultHash } from "./store.js";

const DEFAULT_BSC_TESTNET_RPC = "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const DEFAULT_POLLING_INTERVAL_MS = 5_000;
const MAX_SEEN_EVENT_CACHE = 2_000;

function parsePollingInterval(raw: string | undefined): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1_000) {
    return DEFAULT_POLLING_INTERVAL_MS;
  }
  return Math.floor(parsed);
}

function createBot(token: string, store: LinkStore): Bot {
  const bot = new Bot(token);

  bot.command("start", async (ctx) => {
    console.log("[kova-bot] Received /start command");
    await ctx.reply(
      [
        "Kova Zero-Leak Alert Bot",
        "",
        "Receive real-time alerts for your confidential Kova vault on BSC Testnet without exposing your wallet address, balances, or transfer amounts.",
        "",
        "How to link:",
        "1. Copy your bytes32 vaultHash from the Kova dashboard.",
        "2. Run /link <0x64-hex-vaultHash>",
        "",
        "Commands:",
        "/link <vaultHash> - Link a vault hash to this chat",
        "/status - View how many vault hashes are linked",
        "/unlink - Remove all linked vault hashes for this chat",
      ].join("\n")
    );
  });

  bot.command("link", async (ctx) => {
    const rawFromMatch = ctx.match?.trim() ?? "";
    const rawFromText =
      ctx.message?.text?.replace(/^\/link(?:@\w+)?\s*/i, "").trim() ?? "";
    const rawArg = rawFromMatch || rawFromText;
    console.log("[kova-bot] Received /link command");
    if (!rawArg) {
      await ctx.reply("Usage: /link <0x64-hex-vaultHash>");
      return;
    }

    if (!isValidVaultHash(rawArg)) {
      await ctx.reply(
        "Invalid vaultHash format. Expected a 32-byte hex string: 0x followed by 64 hexadecimal characters."
      );
      return;
    }

    const normalized = normalizeVaultHash(rawArg);
    store.link(normalized, ctx.chat.id);
    const shortHash = `${normalized.slice(0, 10)}...${normalized.slice(-6)}`;
    console.log(`[kova-bot] Linked vaultHash=${shortHash}`);

    await ctx.reply(
      `Linked vault hash ${shortHash} to this chat. Only metadata-safe VaultEvent notifications will be sent.`
    );
  });

  bot.command("unlink", async (ctx) => {
    const removed = store.unlinkByChatId(ctx.chat.id);
    if (removed === 0) {
      await ctx.reply("No vault hashes are currently linked to this chat.");
      return;
    }
    await ctx.reply(
      `Unlinked ${removed} vault ${removed === 1 ? "hash" : "hashes"} from this chat.`
    );
  });

  bot.command("status", async (ctx) => {
    const count = store.getVaultCountForChat(ctx.chat.id);
    await ctx.reply(
      `Linked vault hashes for this chat: ${count}.\nZero-leak mode active: no wallet addresses, balances, or amounts are stored.`
    );
  });

  bot.catch((err) => {
    console.error("[kova-bot] Telegram handler error:", err.message);
  });

  return bot;
}

function startVaultWatcher(params: {
  bot: Bot;
  store: LinkStore;
  vaultAddress: Address;
  rpcUrl: string;
  pollingInterval: number;
}): () => void {
  const { bot, store, vaultAddress, rpcUrl, pollingInterval } = params;

  const client = createPublicClient({
    chain: bscTestnet,
    transport: http(rpcUrl),
  });

  const seenLogs = new Set<string>();
  let lastBlock: bigint | null = null;
  let polling = false;
  let stopped = false;

  console.log(
    `[kova-bot] Watching VaultEvent on ${vaultAddress} (BSC Testnet chainId=${bscTestnet.id}, cursor getLogs poll=${pollingInterval}ms)`
  );

  const pollLogs = async () => {
    if (stopped || polling) return;
    polling = true;
    try {
      const latest = await client.getBlockNumber();
      const fromBlock =
        lastBlock !== null
          ? lastBlock + 1n
          : latest > 200n
            ? latest - 200n
            : 0n;
      if (fromBlock > latest) {
        return;
      }

      const toBlock = latest - fromBlock > 2000n ? fromBlock + 2000n : latest;
      const logs = await client.getLogs({
        address: vaultAddress,
        event: {
          type: "event",
          name: "VaultEvent",
          inputs: [
            { indexed: true, name: "vaultHash", type: "bytes32" },
            { indexed: false, name: "eventType", type: "uint8" },
            { indexed: false, name: "timestamp", type: "uint64" },
          ],
        },
        fromBlock,
        toBlock,
      });

      lastBlock = toBlock;

      for (const log of logs) {
        const dedupeKey = `${log.transactionHash ?? "pending"}:${log.logIndex ?? 0}`;
        if (seenLogs.has(dedupeKey)) {
          continue;
        }
        seenLogs.add(dedupeKey);
        if (seenLogs.size > MAX_SEEN_EVENT_CACHE) {
          const oldest = seenLogs.values().next().value;
          if (oldest) {
            seenLogs.delete(oldest);
          }
        }

        const { vaultHash, eventType, timestamp } = log.args;
        if (!vaultHash || eventType === undefined || timestamp === undefined) {
          continue;
        }

        const chatId = store.getChatId(vaultHash);
        if (chatId === undefined) {
          continue;
        }

        const message = formatVaultNotification(
          Number(eventType),
          timestamp,
          log.transactionHash ?? undefined
        );

        try {
          await bot.api.sendMessage(chatId, message);
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          console.error(`[kova-bot] Failed to notify chat ${chatId}:`, detail);
        }
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      console.error("[kova-bot] VaultEvent poll error:", detail.split("\n")[0]);
    } finally {
      polling = false;
    }
  };

  void pollLogs();
  const timer = setInterval(() => {
    void pollLogs();
  }, pollingInterval);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

async function main(): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const keeperKey = process.env.KEEPER_PRIVATE_KEY?.trim();
  const vaultAddressRaw = process.env.KOVA_VAULT_ADDRESS?.trim();
  const rpcUrl = process.env.BSC_TESTNET_RPC_URL?.trim() || DEFAULT_BSC_TESTNET_RPC;
  const pollingInterval = parsePollingInterval(process.env.POLLING_INTERVAL_MS);

  if (!botToken && !keeperKey) {
    console.log("[kova-bot] Setup required: TELEGRAM_BOT_TOKEN and KEEPER_PRIVATE_KEY are not configured.");
    console.log("[kova-bot] Copy bot/.env.example to bot/.env and set TELEGRAM_BOT_TOKEN, KOVA_VAULT_ADDRESS, and optionally KEEPER_PRIVATE_KEY.");
    if (!vaultAddressRaw || !isAddress(vaultAddressRaw)) {
      console.log("[kova-bot] Note: KOVA_VAULT_ADDRESS is also unset or not a valid EVM address.");
    }
    console.log("[kova-bot] Exiting cleanly (dry-run safe).");
    return;
  }

  let unwatch: (() => void) | undefined;
  let stopKeeper: (() => void) | undefined;

  if (vaultAddressRaw && isAddress(vaultAddressRaw)) {
    stopKeeper = startKeeperRunner({
      vaultAddress: vaultAddressRaw,
      rpcUrl,
    });
  } else if (keeperKey) {
    console.log(
      "[kova-keeper] Warning: KOVA_VAULT_ADDRESS is not configured or invalid. Automated keeper runner is paused."
    );
  }

  if (!botToken) {
    console.log("[kova-bot] TELEGRAM_BOT_TOKEN is unset; running in automated keeper-only mode.");
    const shutdownKeeperOnly = (signal: string) => {
      console.log(`[kova-bot] Received ${signal}, shutting down...`);
      stopKeeper?.();
      process.exit(0);
    };
    process.once("SIGINT", () => shutdownKeeperOnly("SIGINT"));
    process.once("SIGTERM", () => shutdownKeeperOnly("SIGTERM"));
    return;
  }

  const store = new LinkStore();
  const bot = createBot(botToken, store);

  if (!vaultAddressRaw || !isAddress(vaultAddressRaw)) {
    console.log(
      "[kova-bot] Warning: KOVA_VAULT_ADDRESS is not configured or invalid. Telegram commands are active, but onchain event watching is paused."
    );
  } else {
    unwatch = startVaultWatcher({
      bot,
      store,
      vaultAddress: vaultAddressRaw,
      rpcUrl,
      pollingInterval,
    });
  }

  const shutdown = (signal: string) => {
    console.log(`[kova-bot] Received ${signal}, shutting down...`);
    unwatch?.();
    stopKeeper?.();
    bot.stop();
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  console.log("[kova-bot] Starting Telegram bot...");
  await bot.start({
    onStart: (botInfo) => {
      console.log(`[kova-bot] Telegram bot online as @${botInfo.username}`);
    },
  });
}

main().catch((err) => {
  const detail = err instanceof Error ? err.message : String(err);
  console.error("[kova-bot] Fatal error:", detail);
  process.exitCode = 1;
});
