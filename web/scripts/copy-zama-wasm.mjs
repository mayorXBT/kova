import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, "..");

const sourceDir = path.join(
  webRoot,
  "node_modules",
  "@zama-fhe",
  "relayer-sdk",
  "bundle"
);
const targetDir = path.join(webRoot, "public", "wasm");

const wasmFiles = ["tfhe_bg.wasm", "kms_lib_bg.wasm"];

if (!fs.existsSync(sourceDir)) {
  console.warn(
    `[copy-zama-wasm] Source directory not found: ${sourceDir} — skipping copy.`
  );
  process.exit(0);
}

fs.mkdirSync(targetDir, { recursive: true });

for (const fileName of wasmFiles) {
  const src = path.join(sourceDir, fileName);
  const dst = path.join(targetDir, fileName);
  if (!fs.existsSync(src)) {
    throw new Error(`[copy-zama-wasm] Missing expected WASM asset: ${src}`);
  }
  fs.copyFileSync(src, dst);
  const sizeKb = (fs.statSync(dst).size / 1024).toFixed(1);
  console.log(`[copy-zama-wasm] Copied ${fileName} (${sizeKb} KB) -> public/wasm/`);
}
