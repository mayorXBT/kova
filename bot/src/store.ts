import fs from "node:fs";
import path from "node:path";

export type VaultHash = `0x${string}`;

export interface VaultLinkRecord {
  chatId: number;
  linkedAt: number;
}

type LinkMap = Record<string, VaultLinkRecord>;

const VAULT_HASH_REGEX = /^0x[0-9a-fA-F]{64}$/;

export function isValidVaultHash(value: string): value is VaultHash {
  return VAULT_HASH_REGEX.test(value.trim());
}

export function normalizeVaultHash(value: string): VaultHash {
  return value.trim().toLowerCase() as VaultHash;
}

/**
 * Privacy-preserving JSON store mapping bytes32 vaultHash -> Telegram chatId.
 * Never persists plaintext wallet addresses, balances, or transfer amounts.
 */
export class LinkStore {
  private readonly filePath: string;
  private links: LinkMap = {};

  constructor(filePath = path.resolve(process.cwd(), "data", "links.json")) {
    this.filePath = filePath;
    this.load();
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.filePath)) {
        this.links = {};
        return;
      }
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const clean: LinkMap = {};
        for (const [hash, entry] of Object.entries(parsed as Record<string, unknown>)) {
          if (
            isValidVaultHash(hash) &&
            entry &&
            typeof entry === "object" &&
            typeof (entry as VaultLinkRecord).chatId === "number" &&
            typeof (entry as VaultLinkRecord).linkedAt === "number"
          ) {
            clean[normalizeVaultHash(hash)] = {
              chatId: (entry as VaultLinkRecord).chatId,
              linkedAt: (entry as VaultLinkRecord).linkedAt,
            };
          }
        }
        this.links = clean;
      } else {
        this.links = {};
      }
    } catch {
      this.links = {};
    }
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.links, null, 2), "utf8");
  }

  public link(vaultHash: VaultHash, chatId: number): void {
    const key = normalizeVaultHash(vaultHash);
    this.links[key] = {
      chatId,
      linkedAt: Date.now(),
    };
    this.persist();
  }

  public unlinkByChatId(chatId: number): number {
    let removed = 0;
    for (const [hash, record] of Object.entries(this.links)) {
      if (record.chatId === chatId) {
        delete this.links[hash];
        removed += 1;
      }
    }
    if (removed > 0) {
      this.persist();
    }
    return removed;
  }

  public getChatId(vaultHash: string): number | undefined {
    const key = normalizeVaultHash(vaultHash);
    return this.links[key]?.chatId;
  }

  public getVaultCountForChat(chatId: number): number {
    let count = 0;
    for (const record of Object.values(this.links)) {
      if (record.chatId === chatId) {
        count += 1;
      }
    }
    return count;
  }
}
