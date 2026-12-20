import type { Address, Hex } from "viem";
import type { StrategyAssetItem } from "@/components/dashboard/kovaCatalog";
import type {
  RebalanceCadence,
  WeightingMode,
} from "@/components/dashboard/strategyTemplates";

const STORAGE_PREFIX = "kova:v1:97";

export type VaultStorageSection =
  | "milestones"
  | "savedStrategies"
  | "activeStrategyId"
  | "draft"
  | "autoPayMeta"
  | "decryptedLedger"
  | "alertsPrefs"
  | "events"
  | "entrySnapshots";

export interface VaultMilestones {
  minted: boolean;
  wrapped: boolean;
  savedStrategy: boolean;
  lastRebalanceAt: number | null;
  gettingStartedDismissed: boolean;
}

export const DEFAULT_VAULT_MILESTONES: VaultMilestones = {
  minted: false,
  wrapped: false,
  savedStrategy: false,
  lastRebalanceAt: null,
  gettingStartedDismissed: false,
};

export interface SavedUserStrategy {
  id: string;
  slotId?: number;
  name: string;
  assets: StrategyAssetItem[];
  weightingMode: WeightingMode;
  cadence: RebalanceCadence;
  driftBps: number;
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  savedAt: number;
  txHash?: Hex;
}

export interface StrategyBuildDraft {
  name: string;
  assets: StrategyAssetItem[];
  weightingMode: WeightingMode;
  cadence: RebalanceCadence;
  driftBps: number;
  spendOnlyProfits: boolean;
  principalFloorUsd: number;
  updatedAt: number;
}

export interface AutoPayRuleMeta {
  label: string;
  amountUsd?: number;
}

export type AutoPayMetaMap = Record<number, AutoPayRuleMeta>;

export interface DecryptedBucketBalances {
  savings: number;
  investments: number;
  spending: number;
}

export interface DecryptedSplitWeights {
  savings: number;
  investments: number;
  spending: number;
}

/**
 * Wallet-scoped decrypted ledger cache.
 * Updated ONLY after confirmed on-chain transaction receipts or a real Zama FHE userDecrypt call.
 * Never seeded with synthetic or mock balances.
 */
export interface DecryptedVaultLedger {
  cUsdcBalance?: number;
  unallocatedCash?: number;
  strategyBalances?: Record<number, number>;
  strategyTargetWeightsBps?: Record<number, [number, number, number]>;
  buckets?: DecryptedBucketBalances;
  splitWeights?: DecryptedSplitWeights;
  driftThresholdBps?: number;
  principalFloorUsd?: number;
  updatedAt: number;
}

export interface AlertsPreferences {
  hasLinkedStep: boolean;
  enabledTriggers: Record<string, boolean>;
}

export const DEFAULT_ALERTS_PREFS: AlertsPreferences = {
  hasLinkedStep: false,
  enabledTriggers: {},
};

function canUseStorage(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return typeof window.localStorage !== "undefined";
  } catch {
    return false;
  }
}

export function buildVaultStorageKey(
  address: Address | string,
  section: VaultStorageSection
): string {
  return `${STORAGE_PREFIX}:${address.toLowerCase()}:${section}`;
}

function readJson<T>(
  address: Address | string | null | undefined,
  section: VaultStorageSection,
  fallback: T
): T {
  if (!address || !canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(buildVaultStorageKey(address, section));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(
  address: Address | string | null | undefined,
  section: VaultStorageSection,
  value: T
): void {
  if (!address || !canUseStorage()) return;
  try {
    window.localStorage.setItem(
      buildVaultStorageKey(address, section),
      JSON.stringify(value)
    );
  } catch {
    // Ignore quota or private-browsing storage errors safely
  }
}

function removeSection(
  address: Address | string | null | undefined,
  section: VaultStorageSection
): void {
  if (!address || !canUseStorage()) return;
  try {
    window.localStorage.removeItem(buildVaultStorageKey(address, section));
  } catch {
    // Ignore storage errors
  }
}

// ---------------------------------------------------------------------------
// 1. Milestones
// ---------------------------------------------------------------------------

export function loadVaultMilestones(
  address: Address | string | null | undefined
): VaultMilestones {
  const stored = readJson<Partial<VaultMilestones> | null>(
    address,
    "milestones",
    null
  );
  if (!stored) return { ...DEFAULT_VAULT_MILESTONES };
  return {
    minted: Boolean(stored.minted),
    wrapped: Boolean(stored.wrapped),
    savedStrategy: Boolean(stored.savedStrategy),
    lastRebalanceAt:
      typeof stored.lastRebalanceAt === "number" ? stored.lastRebalanceAt : null,
    gettingStartedDismissed: Boolean(stored.gettingStartedDismissed),
  };
}

export function saveVaultMilestones(
  address: Address | string | null | undefined,
  milestones: VaultMilestones
): void {
  writeJson(address, "milestones", milestones);
}

export function patchVaultMilestones(
  address: Address | string | null | undefined,
  patch: Partial<VaultMilestones>
): VaultMilestones {
  const next: VaultMilestones = {
    ...loadVaultMilestones(address),
    ...patch,
  };
  saveVaultMilestones(address, next);
  return next;
}

// ---------------------------------------------------------------------------
// 2. Saved Strategies
// ---------------------------------------------------------------------------

export function loadSavedStrategies(
  address: Address | string | null | undefined
): SavedUserStrategy[] {
  const stored = readJson<SavedUserStrategy[]>(address, "savedStrategies", []);
  return Array.isArray(stored) ? stored : [];
}

export function saveSavedStrategies(
  address: Address | string | null | undefined,
  strategies: SavedUserStrategy[]
): void {
  writeJson(address, "savedStrategies", strategies);
}

export function upsertSavedStrategy(
  address: Address | string | null | undefined,
  strategy: SavedUserStrategy
): SavedUserStrategy[] {
  const existing = loadSavedStrategies(address);
  const idx = existing.findIndex((item) => item.id === strategy.id);
  const next =
    idx >= 0
      ? existing.map((item, i) => (i === idx ? strategy : item))
      : [strategy, ...existing];
  saveSavedStrategies(address, next);
  return next;
}

export function removeSavedStrategy(
  address: Address | string | null | undefined,
  strategyId: string
): SavedUserStrategy[] {
  const next = loadSavedStrategies(address).filter(
    (item) => item.id !== strategyId
  );
  saveSavedStrategies(address, next);
  return next;
}

export function loadActiveStrategyId(
  address: Address | string | null | undefined
): string | null {
  const stored = readJson<string | null>(address, "activeStrategyId", null);
  return typeof stored === "string" && stored.length > 0 ? stored : null;
}

export function saveActiveStrategyId(
  address: Address | string | null | undefined,
  strategyId: string | null
): void {
  if (!strategyId) {
    removeSection(address, "activeStrategyId");
    return;
  }
  writeJson(address, "activeStrategyId", strategyId);
}

// ---------------------------------------------------------------------------
// 3. In-Progress Strategy Build Draft
// ---------------------------------------------------------------------------

export function loadBuildDraft(
  address: Address | string | null | undefined
): StrategyBuildDraft | null {
  return readJson<StrategyBuildDraft | null>(address, "draft", null);
}

export function saveBuildDraft(
  address: Address | string | null | undefined,
  draft: Omit<StrategyBuildDraft, "updatedAt"> & { updatedAt?: number }
): StrategyBuildDraft {
  const normalized: StrategyBuildDraft = {
    ...draft,
    updatedAt: draft.updatedAt ?? Date.now(),
  };
  writeJson(address, "draft", normalized);
  return normalized;
}

export function clearBuildDraft(
  address: Address | string | null | undefined
): void {
  removeSection(address, "draft");
}

// ---------------------------------------------------------------------------
// 4. Auto-Pay Rule Metadata (off-chain labels & user-entered USD annotations)
// ---------------------------------------------------------------------------

export function loadAutoPayMeta(
  address: Address | string | null | undefined
): AutoPayMetaMap {
  const stored = readJson<AutoPayMetaMap>(address, "autoPayMeta", {});
  return stored && typeof stored === "object" ? stored : {};
}

export function saveAutoPayMeta(
  address: Address | string | null | undefined,
  meta: AutoPayMetaMap
): void {
  writeJson(address, "autoPayMeta", meta);
}

export function setAutoPayRuleMeta(
  address: Address | string | null | undefined,
  ruleId: number,
  meta: AutoPayRuleMeta
): AutoPayMetaMap {
  const next: AutoPayMetaMap = {
    ...loadAutoPayMeta(address),
    [ruleId]: meta,
  };
  saveAutoPayMeta(address, next);
  return next;
}

// ---------------------------------------------------------------------------
// 5. Decrypted Ledger (only from confirmed receipts or real userDecrypt)
// ---------------------------------------------------------------------------

export function loadDecryptedLedger(
  address: Address | string | null | undefined
): DecryptedVaultLedger | null {
  const stored = readJson<DecryptedVaultLedger | null>(
    address,
    "decryptedLedger",
    null
  );
  if (!stored || typeof stored !== "object") return null;
  return stored;
}

export function saveDecryptedLedger(
  address: Address | string | null | undefined,
  ledger: DecryptedVaultLedger
): void {
  writeJson(address, "decryptedLedger", ledger);
}

export function patchDecryptedLedger(
  address: Address | string | null | undefined,
  patch: Partial<Omit<DecryptedVaultLedger, "updatedAt">>
): DecryptedVaultLedger {
  const existing = loadDecryptedLedger(address);
  const next: DecryptedVaultLedger = {
    ...(existing ?? {}),
    ...patch,
    updatedAt: Date.now(),
  };
  saveDecryptedLedger(address, next);
  return next;
}

export function clearDecryptedLedger(
  address: Address | string | null | undefined
): void {
  removeSection(address, "decryptedLedger");
}

// ---------------------------------------------------------------------------
// 6. Alerts Preferences
// ---------------------------------------------------------------------------

export function loadAlertsPrefs(
  address: Address | string | null | undefined
): AlertsPreferences {
  const stored = readJson<Partial<AlertsPreferences> | null>(
    address,
    "alertsPrefs",
    null
  );
  if (!stored) {
    return {
      hasLinkedStep: false,
      enabledTriggers: {},
    };
  }
  return {
    hasLinkedStep: Boolean(stored.hasLinkedStep),
    enabledTriggers:
      stored.enabledTriggers && typeof stored.enabledTriggers === "object"
        ? { ...stored.enabledTriggers }
        : {},
  };
}

export function saveAlertsPrefs(
  address: Address | string | null | undefined,
  prefs: AlertsPreferences
): void {
  writeJson(address, "alertsPrefs", prefs);
}

export function patchAlertsPrefs(
  address: Address | string | null | undefined,
  patch: Partial<AlertsPreferences>
): AlertsPreferences {
  const current = loadAlertsPrefs(address);
  const next: AlertsPreferences = {
    hasLinkedStep:
      patch.hasLinkedStep !== undefined
        ? patch.hasLinkedStep
        : current.hasLinkedStep,
    enabledTriggers: patch.enabledTriggers
      ? { ...current.enabledTriggers, ...patch.enabledTriggers }
      : current.enabledTriggers,
  };
  saveAlertsPrefs(address, next);
  return next;
}

export interface StoredVaultEvent {
  id: string;
  vaultHash: Hex;
  eventType: number;
  eventLabel: string;
  timestamp: number;
  txHash?: Hex;
  blockNumber?: string;
  txMode: "live";
}

export function loadStoredVaultEvents(
  address: Address | string | null | undefined
): StoredVaultEvent[] {
  const stored = readJson<StoredVaultEvent[]>(address, "events", []);
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (item): item is StoredVaultEvent =>
      Boolean(item) &&
      typeof item.id === "string" &&
      typeof item.eventType === "number" &&
      typeof item.timestamp === "number"
  );
}

export function saveStoredVaultEvents(
  address: Address | string | null | undefined,
  events: StoredVaultEvent[]
): void {
  writeJson(address, "events", events.slice(0, 100));
}

// ---------------------------------------------------------------------------
// Strategy Entry Price Snapshots & Live Mark-to-Market P&L
// ---------------------------------------------------------------------------

export interface StrategyEntrySnapshot {
  slotId: number;
  recordedAt: number;
  /** Symbol -> USD spot price at entry (weighted-average basis across top-ups). */
  entryPrices: Record<string, number>;
}

export type StrategyEntrySnapshotMap = Record<number, StrategyEntrySnapshot>;

export interface StrategyLivePnl {
  principalUsd: number;
  currentValueUsd: number;
  pnlUsd: number;
  pnlPct: number;
  recordedAt: number | null;
}

const STABLE_SYMBOLS = new Set(["USDC", "USDT", "cUSDC", "BUSD", "DAI"]);

export function loadStrategyEntrySnapshots(
  address: Address | string | null | undefined
): StrategyEntrySnapshotMap {
  const stored = readJson<StrategyEntrySnapshotMap>(
    address,
    "entrySnapshots",
    {}
  );
  if (!stored || typeof stored !== "object") return {};
  return stored;
}

export function saveStrategyEntrySnapshots(
  address: Address | string | null | undefined,
  snapshots: StrategyEntrySnapshotMap
): void {
  writeJson(address, "entrySnapshots", snapshots);
}

/**
 * Records or cost-basis-blends an entry price snapshot for a funded strategy slot.
 */
export function recordStrategyEntrySnapshot(
  address: Address | string | null | undefined,
  slotId: number,
  assets: readonly StrategyAssetItem[],
  livePriceMap: Record<string, { price?: number } | undefined>,
  addedUsd = 0,
  previousAllocatedUsd = 0
): StrategyEntrySnapshotMap {
  const existing = loadStrategyEntrySnapshots(address);
  const prev = existing[slotId];
  const nextPrices: Record<string, number> = { ...(prev?.entryPrices ?? {}) };

  const totalAfter = previousAllocatedUsd + addedUsd;
  const shouldBlend = Boolean(prev && previousAllocatedUsd > 0 && addedUsd > 0 && totalAfter > 0);

  for (const item of assets) {
    const sym = item.symbol;
    const livePrice = STABLE_SYMBOLS.has(sym)
      ? 1
      : Number(livePriceMap[sym]?.price ?? 0);
    if (livePrice <= 0) continue;

    if (shouldBlend && nextPrices[sym] && nextPrices[sym] > 0) {
      nextPrices[sym] =
        (nextPrices[sym] * previousAllocatedUsd + livePrice * addedUsd) /
        totalAfter;
    } else if (!nextPrices[sym] || nextPrices[sym] <= 0) {
      nextPrices[sym] = livePrice;
    }
  }

  const updated: StrategyEntrySnapshotMap = {
    ...existing,
    [slotId]: {
      slotId,
      recordedAt: prev?.recordedAt ?? Date.now(),
      entryPrices: nextPrices,
    },
  };
  saveStrategyEntrySnapshots(address, updated);
  return updated;
}

/**
 * Computes live mark-to-market value and unrealized P&L for a funded strategy slot
 * using real live spot prices against its recorded entry snapshot.
 */
export function computeStrategyLivePnl(
  allocatedUsd: number,
  assets: readonly StrategyAssetItem[],
  snapshot: StrategyEntrySnapshot | undefined,
  livePriceMap: Record<string, { price?: number } | undefined>
): StrategyLivePnl {
  if (allocatedUsd <= 0 || assets.length === 0) {
    return {
      principalUsd: allocatedUsd,
      currentValueUsd: allocatedUsd,
      pnlUsd: 0,
      pnlPct: 0,
      recordedAt: snapshot?.recordedAt ?? null,
    };
  }

  let weightSum = 0;
  let weightedMultiplier = 0;

  for (const item of assets) {
    const w = item.weightBps > 0 ? item.weightBps / 10_000 : 0;
    if (w <= 0) continue;
    weightSum += w;

    if (STABLE_SYMBOLS.has(item.symbol)) {
      weightedMultiplier += w * 1;
      continue;
    }

    const livePrice = Number(livePriceMap[item.symbol]?.price ?? 0);
    const entryPrice = Number(snapshot?.entryPrices?.[item.symbol] ?? 0);

    if (livePrice > 0 && entryPrice > 0) {
      weightedMultiplier += w * (livePrice / entryPrice);
    } else {
      weightedMultiplier += w * 1;
    }
  }

  const multiplier = weightSum > 0 ? weightedMultiplier / weightSum : 1;
  const currentValueUsd = allocatedUsd * multiplier;
  const pnlUsd = currentValueUsd - allocatedUsd;
  const pnlPct = allocatedUsd > 0 ? (pnlUsd / allocatedUsd) * 100 : 0;

  return {
    principalUsd: allocatedUsd,
    currentValueUsd,
    pnlUsd,
    pnlPct,
    recordedAt: snapshot?.recordedAt ?? null,
  };
}

// ---------------------------------------------------------------------------
// Utility: Wipe all Kova storage keys for a wallet
// ---------------------------------------------------------------------------

export function clearAllWalletVaultStorage(
  address: Address | string | null | undefined
): void {
  const sections: VaultStorageSection[] = [
    "milestones",
    "savedStrategies",
    "draft",
    "autoPayMeta",
    "decryptedLedger",
    "alertsPrefs",
    "events",
    "entrySnapshots",
  ];
  for (const section of sections) {
    removeSection(address, section);
  }
}
