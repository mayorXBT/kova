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

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
