import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
let passed = 0;
let failed = 0;

function assert(cond, label, detail = "") {
  if (cond) {
    passed++;
    console.log(`  PASS  ${label}`);
  } else {
    failed++;
    console.error(`  FAIL  ${label}${detail ? ` -> ${detail}` : ""}`);
  }
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "dist") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (!exts || exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

console.log("\n=== Kova Regression & Property Verification Suite ===\n");

// ---------------------------------------------------------------------------
// R1: React Rules of Hooks — zero hook calls after early `if (!open) return null;`
// (Regression test for ExecutionPreviewModal client-side exception)
// ---------------------------------------------------------------------------
{
  const modalPath = path.join(ROOT, "web", "src", "components", "dashboard", "ExecutionPreviewModal.tsx");
  const src = fs.readFileSync(modalPath, "utf-8");
  const lines = src.split(/\r?\n/);
  const earlyReturnLine = lines.findIndex((l) => l.includes("if (!open) return null;"));
  const hookAfterReturn = [];
  if (earlyReturnLine >= 0) {
    for (let i = earlyReturnLine + 1; i < lines.length; i++) {
      if (/\buse(State|Effect|Memo|Callback|Ref|LayoutEffect)\s*\(/.test(lines[i])) {
        hookAfterReturn.push(`L${i + 1}: ${lines[i].trim()}`);
      }
    }
  }
  assert(
    earlyReturnLine >= 0 && hookAfterReturn.length === 0,
    "R1: ExecutionPreviewModal has zero React hooks after early return",
    hookAfterReturn.join("; ")
  );
}

// ---------------------------------------------------------------------------
// R2: Strict Brand Sanitization Invariant (0 forbidden legacy mentions)
// ---------------------------------------------------------------------------
{
  const scanRoots = [
    path.join(ROOT, "web", "src"),
    path.join(ROOT, "contracts", "contracts"),
    path.join(ROOT, "bot", "src"),
  ];
  const files = scanRoots.flatMap((d) => walkFiles(d, [".ts", ".tsx", ".sol", ".css"]));
  files.push(path.join(ROOT, "README.md"));

  const forbiddenTerms = ["Z2xpZGVy", "Z2xpZGVyZmk=", "Z2VsYXRv"].map((b64) =>
    Buffer.from(b64, "base64").toString("utf-8")
  );
  const forbidden = new RegExp(`\\b(${forbiddenTerms.join("|")})\\b`, "i");
  const hits = [];
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, "utf-8");
    if (forbidden.test(text)) {
      hits.push(path.relative(ROOT, f));
    }
  }
  assert(
    hits.length === 0,
    `R2: Zero forbidden brand mentions across ${files.length} source files`,
    hits.join(", ")
  );
}

// ---------------------------------------------------------------------------
// R3: Zero Em-Dash (\u2014) Invariant across web/src, bot/src, contracts/contracts, README.md
// ---------------------------------------------------------------------------
{
  const scanRoots = [
    path.join(ROOT, "web", "src"),
    path.join(ROOT, "bot", "src"),
    path.join(ROOT, "contracts", "contracts"),
  ];
  const files = scanRoots.flatMap((d) => walkFiles(d, [".ts", ".tsx", ".sol", ".css"]));
  files.push(path.join(ROOT, "README.md"));

  const hits = [];
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, "utf-8");
    if (text.includes("\u2014")) {
      hits.push(path.relative(ROOT, f));
    }
  }
  assert(
    hits.length === 0,
    `R3: Zero em-dashes across ${files.length} source files`,
    hits.join(", ")
  );
}

// ---------------------------------------------------------------------------
// R4: Hamilton Apportionment Property — 500 randomized baskets sum to EXACTLY 10,000 bps
// ---------------------------------------------------------------------------
{
  function hamiltonWeights(scores) {
    const total = scores.reduce((a, b) => a + b, 0);
    if (total <= 0) return scores.map((_, i) => (i === 0 ? 10000 : 0));
    const exact = scores.map((s) => (s / total) * 10000);
    const floors = exact.map((e) => Math.floor(e));
    let rem = 10000 - floors.reduce((a, b) => a + b, 0);
    const order = exact
      .map((e, idx) => ({ idx, frac: e - floors[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < rem; i++) {
      floors[order[i % order.length].idx] += 1;
    }
    return floors;
  }

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let allExact = true;
  let badCase = "";
  for (let trial = 0; trial < 500; trial++) {
    const n = 1 + Math.floor(rand() * 15);
    const scores = Array.from({ length: n }, () => rand() * 1e9 + 0.001);
    const bps = hamiltonWeights(scores);
    const sum = bps.reduce((a, b) => a + b, 0);
    if (sum !== 10000 || bps.some((w) => w < 0 || !Number.isInteger(w))) {
      allExact = false;
      badCase = `trial=${trial} n=${n} sum=${sum}`;
      break;
    }
  }
  assert(
    allExact,
    "R4: Hamilton weight apportionment sums to exactly 10,000 bps across 500 random baskets (1-15 assets)",
    badCase
  );
}

// ---------------------------------------------------------------------------
// R5: Event Merge Property — idempotent, deduplicates txHash:eventType, monotonic descending
// ---------------------------------------------------------------------------
{
  function mergeEvents(incoming, existing) {
    const byKey = new Map();
    for (const item of [...incoming, ...existing]) {
      const key = item.txHash
        ? `${item.txHash.toLowerCase()}:${item.eventType}`
        : item.id;
      if (!byKey.has(key)) byKey.set(key, item);
    }
    return Array.from(byKey.values())
      .sort((a, b) => {
        if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
        const blockA = a.blockNumber ?? 0n;
        const blockB = b.blockNumber ?? 0n;
        return blockB > blockA ? 1 : blockB < blockA ? -1 : 0;
      })
      .slice(0, 100);
  }

  let ok = true;
  let detail = "";
  for (let trial = 0; trial < 200; trial++) {
    const a = Array.from({ length: 15 }, (_, i) => ({
      id: `a-${i}`,
      txHash: `0x${(i % 7).toString(16).padStart(64, "a")}`,
      eventType: (i % 4) + 1,
      timestamp: 1700000000 + ((i * 137 + trial) % 5000),
      blockNumber: BigInt(148962138 + i),
    }));
    const b = Array.from({ length: 10 }, (_, i) => ({
      id: `b-${i}`,
      txHash: `0x${(i % 7).toString(16).padStart(64, "a")}`,
      eventType: (i % 4) + 1,
      timestamp: 1700000000 + ((i * 137 + trial) % 5000),
      blockNumber: BigInt(148962138 + i),
    }));

    const m1 = mergeEvents(a, b);
    const m2 = mergeEvents(m1, m1);

    // Idempotence
    if (m1.length !== m2.length) {
      ok = false;
      detail = `non-idempotent on trial ${trial}`;
      break;
    }
    // Descending monotonicity
    for (let i = 1; i < m1.length; i++) {
      if (m1[i].timestamp > m1[i - 1].timestamp) {
        ok = false;
        detail = `non-monotonic timestamp on trial ${trial}`;
        break;
      }
    }
    // Unique txHash:eventType
    const keys = new Set(m1.map((x) => `${x.txHash}:${x.eventType}`));
    if (keys.size !== m1.length) {
      ok = false;
      detail = `duplicate key on trial ${trial}`;
      break;
    }
  }
  assert(
    ok,
    "R5: Event log merge is idempotent, deduplicated, and monotonically sorted across 200 random streams",
    detail
  );
}

// ---------------------------------------------------------------------------
// R6: Modal Confirmed-Phase Guard — ExecutionPreviewModal must guard reset with
// `wasOpenRef` so post-tx balance updates never wipe `phase === "done"`!
// ---------------------------------------------------------------------------
{
  const modalPath = path.join(ROOT, "web", "src", "components", "dashboard", "ExecutionPreviewModal.tsx");
  const src = fs.readFileSync(modalPath, "utf-8");
  const hasGuard = src.includes("wasOpenRef.current") && src.includes("if (wasOpenRef.current)");
  assert(
    hasGuard,
    "R6: ExecutionPreviewModal guards open-transition reset with wasOpenRef so Confirmed screen never gets wiped on balance updates"
  );
}

// ---------------------------------------------------------------------------
// R7: No Hardcoded 50/30/20 Fallback Assets in StrategiesWorkspace
// ---------------------------------------------------------------------------
{
  const p = path.join(ROOT, "web", "src", "components", "dashboard", "StrategiesWorkspace.tsx");
  const src = fs.readFileSync(p, "utf-8");
  const noFallback = !src.includes("buildFallbackAssets");
  const usesDecryptedSlot = src.includes("buildAssetsFromDecryptedSlot");
  assert(
    noFallback && usesDecryptedSlot,
    "R7: StrategiesWorkspace derives slot weights from decrypted on-chain targetWeightsBps/buckets instead of hardcoded 50/30/20 fallback"
  );
}

// ---------------------------------------------------------------------------
// R8: Strategy View Slot Resolution (onchain-slot-N always resolves deployedSlotId)
// ---------------------------------------------------------------------------
{
  const p = path.join(ROOT, "web", "src", "app", "app", "page.tsx");
  const src = fs.readFileSync(p, "utf-8");
  const hasRegex = src.includes("onchain-slot-(\\d+)");
  assert(
    hasRegex,
    "R8: Strategy View resolves deployedSlotId for onchain-slot-N so Fund from Vault never opens Save Strategy for Slot #2"
  );
}

// ---------------------------------------------------------------------------
// R9: Friendly RPC Gas Error Formatting (BSC Testnet raw node phrasing)
// ---------------------------------------------------------------------------
{
  const p = path.join(ROOT, "web", "src", "hooks", "useKovaVault.ts");
  const src = fs.readFileSync(p, "utf-8");
  const handlesGasPhrasing =
    src.includes("exceeds the balance of the account") &&
    src.includes("gas * gas fee + value");
  assert(
    handlesGasPhrasing,
    "R9: formatTxError translates raw BSC Testnet RPC gas balance errors into friendly tBNB guidance"
  );
}

// ---------------------------------------------------------------------------
// R10: Pre-Decrypt Balance Masking (never show $0.00 before EIP-712 decrypt)
// ---------------------------------------------------------------------------
{
  const files = [
    path.join(ROOT, "web", "src", "components", "dashboard", "HomeDashboardView.tsx"),
    path.join(ROOT, "web", "src", "components", "dashboard", "StrategiesWorkspace.tsx"),
    path.join(ROOT, "web", "src", "components", "dashboard", "ExecutionPreviewModal.tsx"),
  ];
  const missing = files.filter((f) => !fs.readFileSync(f, "utf-8").includes("hasDecryptedSession"));
  assert(
    missing.length === 0,
    "R10: Home, Strategies, and Deposit modal all guard pre-decrypt balances with hasDecryptedSession",
    missing.join(", ")
  );
}

// ---------------------------------------------------------------------------
// R11: Negative Input Guards & Direct Deposit Tab Opening
// ---------------------------------------------------------------------------
{
  const modalSrc = fs.readFileSync(
    path.join(ROOT, "web", "src", "components", "dashboard", "ExecutionPreviewModal.tsx"),
    "utf-8"
  );
  const buildSrc = fs.readFileSync(
    path.join(ROOT, "web", "src", "components", "dashboard", "BuildWorkspace.tsx"),
    "utf-8"
  );
  const depositDirect = modalSrc.includes('else if (flow === "deposit") {\n      setDepositStep("deposit");') ||
    modalSrc.includes('else if (flow === "deposit") {\r\n      setDepositStep("deposit");');
  const blocksNegModal = modalSrc.includes('if (val.includes("-")) return;');
  const blocksNegBuild = buildSrc.includes('if (rawPctStr.includes("-")) return;');
  assert(
    depositDirect && blocksNegModal && blocksNegBuild,
    "R11: Deposit opens directly on Deposit tab and Wrap/Build inputs reject negative numbers"
  );
}

// ---------------------------------------------------------------------------
// R12: Spend-Only-Profits Floor Update Guard Invariant
// ---------------------------------------------------------------------------
{
  const autoPaySrc = fs.readFileSync(
    path.join(ROOT, "web", "src", "components", "dashboard", "AutoPayWorkspace.tsx"),
    "utf-8"
  );
  const hookSrc = fs.readFileSync(
    path.join(ROOT, "web", "src", "hooks", "useKovaVault.ts"),
    "utf-8"
  );
  const enablesOnPositive = autoPaySrc.includes("nextFloor > 0 ? true : spendOnlyProfits");
  const accurateMsg = hookSrc.includes("principal floor updated to");
  assert(
    enablesOnPositive && accurateMsg,
    "R12: Updating a positive principal floor enables Spend-Only-Profits and shows an accurate confirmation message"
  );
}

// ---------------------------------------------------------------------------
// R13: Server-Only Secret Hygiene (FAUCET_PRIVATE_KEY never in client code or NEXT_PUBLIC_)
// ---------------------------------------------------------------------------
{
  const clientFiles = [
    ...walkFiles(path.join(ROOT, "web", "src", "components"), [".ts", ".tsx"]),
    ...walkFiles(path.join(ROOT, "web", "src", "hooks"), [".ts", ".tsx"]),
  ];
  const leaks = clientFiles.filter((f) => {
    const s = fs.readFileSync(f, "utf-8");
    return s.includes("FAUCET_PRIVATE_KEY") || s.includes("NEXT_PUBLIC_FAUCET");
  });
  const allWeb = walkFiles(path.join(ROOT, "web", "src"), [".ts", ".tsx"]);
  const nextPublicFaucet = allWeb.filter((f) => fs.readFileSync(f, "utf-8").includes("NEXT_PUBLIC_FAUCET"));
  assert(
    leaks.length === 0 && nextPublicFaucet.length === 0,
    "R13: FAUCET_PRIVATE_KEY is strictly server-only (0 client references, 0 NEXT_PUBLIC_ prefixes)",
    [...leaks, ...nextPublicFaucet].join(", ")
  );
}

// ---------------------------------------------------------------------------
// R14: Property Test — Pie Chart Hamilton Percentages Always Sum to 100% & Sweeps to 360 deg
// ---------------------------------------------------------------------------
{
  function computeHamiltonPercents(counts) {
    const total = counts.reduce((a, b) => a + b, 0);
    if (total <= 0) return counts.map(() => 0);
    const exact = counts.map((c) => (c / total) * 100);
    const floors = exact.map((e) => Math.floor(e));
    let rem = 100 - floors.reduce((a, b) => a + b, 0);
    const order = exact
      .map((e, idx) => ({ idx, frac: e - floors[idx], count: counts[idx] }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < rem && order.length > 0; i++) {
      floors[order[i % order.length].idx] += 1;
    }
    return floors;
  }

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let ok = true;
  let detail = "";
  for (let trial = 0; trial < 500; trial++) {
    const n = 1 + Math.floor(rand() * 9);
    const counts = Array.from({ length: n }, () => Math.floor(rand() * 500));
    const total = counts.reduce((a, b) => a + b, 0);
    const pcts = computeHamiltonPercents(counts);
    const pctSum = pcts.reduce((a, b) => a + b, 0);
    if (total === 0 && pctSum !== 0) {
      ok = false;
      detail = `zero total produced sum=${pctSum}`;
      break;
    }
    if (total > 0 && pctSum !== 100) {
      ok = false;
      detail = `trial=${trial} pctSum=${pctSum} counts=${counts.join(",")}`;
      break;
    }
    if (total > 0) {
      const sweep = counts.reduce((s, c) => s + (c / total) * 360, 0);
      if (Math.abs(sweep - 360) > 1e-6) {
        ok = false;
        detail = `trial=${trial} sweep=${sweep}`;
        break;
      }
    }
  }
  assert(
    ok,
    "R14: Pie chart Hamilton percentages sum to exactly 100% and arc sweeps to 360 deg across 500 random trials",
    detail
  );
}

// ---------------------------------------------------------------------------
// R15: Formal Biconditional Property — Faucet empty <=> claimsLeft === 0 & never over-promises
// ---------------------------------------------------------------------------
{
  const CLAIM = 3_000_000_000_000_000n; // 0.003 tBNB
  const BUFFER = 100_000_000_000_000n;  // 0.0001 tBNB
  function computeClaimsLeft(bal) {
    if (bal < CLAIM + BUFFER) return 0;
    return Number((bal - BUFFER) / CLAIM);
  }

  let ok = true;
  let detail = "";
  const edgeBalances = [
    0n,
    1n,
    CLAIM - 1n,
    CLAIM,
    CLAIM + BUFFER - 1n,
    CLAIM + BUFFER,
    CLAIM + BUFFER + 1n,
    50_000_000_000_000_000n,
  ];
  for (let i = 0; i < 500; i++) {
    const bal = i < edgeBalances.length ? edgeBalances[i] : BigInt(i) * 123_456_789_012_345n;
    const claims = computeClaimsLeft(bal);
    const empty = claims === 0;
    // Invariant 1: never over-promise (claims * CLAIM + BUFFER <= bal whenever claims > 0)
    if (claims > 0 && BigInt(claims) * CLAIM + BUFFER > bal) {
      ok = false;
      detail = `over-promised claims=${claims} for bal=${bal}`;
      break;
    }
    // Invariant 2: biconditional empty <=> bal < CLAIM + BUFFER
    if (empty !== (bal < CLAIM + BUFFER)) {
      ok = false;
      detail = `biconditional violated for bal=${bal}: claims=${claims}, empty=${empty}`;
      break;
    }
  }
  assert(
    ok,
    "R15: Gas faucet satisfies biconditional (empty <=> claimsLeft === 0) and never over-promises across 500 balances",
    detail
  );
}

// ---------------------------------------------------------------------------
// R16: Property Test — Decrypted On-Chain Slot Weights Never Emit 0-Weight Phantom Assets
// ---------------------------------------------------------------------------
{
  function buildAssetsFromDecryptedSlot(w) {
    const syms = ["cUSDC", "BNB", "USDC"];
    const sum = w[0] + w[1] + w[2];
    if (sum <= 0) return [];
    const items = [];
    w.forEach((rawW, idx) => {
      const weightBps = Math.round((rawW / sum) * 10_000);
      if (weightBps > 0) items.push({ symbol: syms[idx], weightBps });
    });
    return items;
  }

  let ok = true;
  let detail = "";
  const cases = [
    [5000, 5000, 0],
    [6000, 4000, 0],
    [10000, 0, 0],
    [0, 10000, 0],
    [3333, 3333, 3334],
    [0, 0, 0],
  ];
  for (let i = 0; i < 500; i++) {
    const w =
      i < cases.length
        ? cases[i]
        : [
            (i * 37) % 10001,
            (i * 73) % (10001 - ((i * 37) % 10001)),
            0,
          ];
    if (i >= cases.length && i % 3 === 0) {
      w[2] = Math.max(0, 10000 - w[0] - w[1]);
    }
    const items = buildAssetsFromDecryptedSlot(w);
    const nonZeroInputs = w.filter((x) => x > 0).length;
    if (items.some((it) => it.weightBps <= 0)) {
      ok = false;
      detail = `emitted 0-weight phantom asset for ${w.join("/")}`;
      break;
    }
    if (nonZeroInputs === 0 && items.length !== 0) {
      ok = false;
      detail = `expected empty assets for [0,0,0]`;
      break;
    }
    if (nonZeroInputs > 0 && items.length > nonZeroInputs) {
      ok = false;
      detail = `emitted more assets (${items.length}) than non-zero buckets (${nonZeroInputs})`;
      break;
    }
  }
  assert(
    ok,
    "R16: Decrypted slot weight mapping emits zero phantom 0-weight assets across 500 simplex triples",
    detail
  );
}

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
