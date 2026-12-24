<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./web/public/brand/kova-mark-white.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./web/public/brand/kova-mark-black.svg" />
  <img src="./web/public/brand/kova-mark-white.svg" alt="Kova Logo" width="56" height="56" />
</picture>

<h1>Kova</h1>

<p><strong>Private vaults on autopilot. Deposit into encrypted Vault Cash, allocate across up to 8 FHE strategies, and rebalance blindly on BNB Chain.</strong></p>

<p>
  <img src="https://img.shields.io/badge/network-BNB%20Testnet%20(97)-F0B90B?style=flat&logo=binance&logoColor=111111&labelColor=1F1F23" alt="BNB Chain Testnet 97" />
  <img src="https://img.shields.io/badge/privacy-Zama%20FHEVM-FA7029?style=flat&labelColor=1F1F23" alt="Zama FHEVM" />
  <img src="https://img.shields.io/badge/standard-ERC--7984%20cUSDC-2563EB?style=flat&labelColor=1F1F23" alt="ERC-7984 cUSDC" />
  <img src="https://img.shields.io/badge/oracles-Chainlink%20Feeds-375BD2?style=flat&logo=chainlink&logoColor=white&labelColor=1F1F23" alt="Chainlink Feeds" />
  <img src="https://img.shields.io/badge/FHEVM%20tests-26%2F26%20passing-10B981?style=flat&labelColor=1F1F23" alt="26/26 Hardhat FHEVM tests passing" />
</p>

<p>
  <img src="https://img.shields.io/badge/contracts-Solidity%200.8.27-363636?style=flat&logo=solidity&logoColor=white&labelColor=1F1F23" alt="Solidity 0.8.27" />
  <img src="https://img.shields.io/badge/frontend-Next.js%2015-000000?style=flat&logo=nextdotjs&logoColor=white&labelColor=1F1F23" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/web3-wagmi%20%2B%20viem-6366F1?style=flat&labelColor=1F1F23" alt="wagmi + viem" />
  <img src="https://img.shields.io/badge/motion-GSAP-88CE02?style=flat&logo=greensock&logoColor=111111&labelColor=1F1F23" alt="GSAP" />
  <a href="https://t.me/KovaZAMAbot"><img src="https://img.shields.io/badge/alerts-%40KovaZAMAbot-26A5E4?style=flat&logo=telegram&logoColor=white&labelColor=1F1F23" alt="@KovaZAMAbot" /></a>
</p>

<br />

<p>
  <a href="https://kova.ghoste.trade/app">
    <img src="./web/public/brand/kova-app-preview.png" alt="Kova Confidential Vault Dashboard Preview" width="900" />
  </a>
</p>

<p>
  <a href="./Kova-Whitepaper.pdf"><strong>Whitepaper (PDF)</strong></a> &nbsp;·&nbsp;
  <a href="./Kova-Zama-Security-Report.pdf"><strong>Security Audit (PDF)</strong></a> &nbsp;·&nbsp;
  <a href="./contracts/contracts/libraries/FHEVaultMath.sol"><strong>FHEVaultMath.sol</strong></a> &nbsp;·&nbsp;
  <a href="./ROADMAP.md"><strong>Roadmap</strong></a> &nbsp;·&nbsp;
  <a href="https://t.me/KovaZAMAbot"><strong>@KovaZAMAbot</strong></a>
</p>

</div>

---

Kova is a non-custodial confidential vault protocol on BNB Smart Chain Testnet (`chainId: 97`), built by **Mayor Zeke** (`mayor@ghoste.trade`) at **Ghoste Trade Labs** (Colosseum privacy track winner, `https://kova.ghoste.trade`) for the **BNB Privacy Hackathon (Zama Confidential Onchain Finance Track)**. Powered by Zama FHEVM and ERC-7984 (`cUSDC`), `KovaVault` v4 implements **Branchless Homomorphic Portfolio Execution (BHPE)** over a 2-layer Vault Cash and Multi-Strategy design: deposits land in encrypted Vault Cash (`unallocatedCash`), and users allocate from there into up to 8 independent encrypted strategies with **encrypted Chainlink `IF / ELSE` conditional rules**, blind keeper rebalancing, recurring Auto-Pay, and Spend-Only-Profits principal protection while every balance, weight, drift threshold, trigger price, and payout amount stays encrypted onchain.

- **Protocol Whitepaper (PDF):** [`Kova-Whitepaper.pdf`](./Kova-Whitepaper.pdf) ([Markdown](./WHITEPAPER.md))
- **Zama FHEVM Security Audit & Ecosystem Report (PDF):** [`Kova-Zama-Security-Report.pdf`](./Kova-Zama-Security-Report.pdf) ([Markdown](./ZAMA_ECOSYSTEM_REPORT.md))
- **Open-Source FHEVM Safety Library:** [`contracts/contracts/libraries/FHEVaultMath.sol`](./contracts/contracts/libraries/FHEVaultMath.sol)
- **Protocol Roadmap:** [`ROADMAP.md`](./ROADMAP.md) (live UI at `/roadmap`)
- **Documentation & GEO:** `/docs`, `/llms.txt`, `/llms-full.txt`
- **Zero-Leak Telegram Bot:** [`@KovaZAMAbot`](https://t.me/KovaZAMAbot)

---

## Why Confidentiality Matters

Put a paycheck, stop-loss, or rebalance rule into a normal EVM contract and every stranger on BscScan can read it.

1. **Anti-MEV Blind Rebalancing & Encrypted Chainlink `IF / ELSE`:** Public target weights, drift tolerances, and price triggers let searchers front-run or stop-hunt your portfolio. `KovaVault` v4 keeps Vault Cash, strategy allocations, bucket balances, `driftThresholdBps`, Chainlink USD-cent trigger prices (`conditionThresholdCents`), and `ELSE` fallback weights encrypted as `euint64` ciphertexts, evaluating live Chainlink feeds and drift predicates branchlessly through `FHE.select`. Not even the keeper calling `executeStrategyRebalance` knows which branch fired or whether money moved.
2. **2-Layer Vault Cash + Multi-Strategy Privacy:** Public vaults either lock your deposit into one visible strategy or broadcast every allocation move. Kova lands every `deposit()` in encrypted Vault Cash (`unallocatedCash`), lets you create up to 8 independent strategies (`MAX_STRATEGIES = 8`) in one shared-proof transaction, and moves funds between Vault Cash and strategies without exposing a single dollar figure.

---

## Live BSC Testnet Deployment (`chainId: 97`)

Recorded in [`contracts/deployments/bscTestnet.json`](./contracts/deployments/bscTestnet.json):

| Contract / Feed | Role | BSC Testnet Address | Deploy Tx / Explorer |
| :--- | :--- | :--- | :--- |
| `TestUSDC` | 6-decimal ERC-20 with public `faucet()` | `0xE656D84d5F390A42372DFdbe74360652e767B3C5` | [BscScan](https://testnet.bscscan.com/address/0xE656D84d5F390A42372DFdbe74360652e767B3C5) |
| `ConfidentialUSDC` | ERC-7984 wrapper (`cUSDC`) on Zama Chain 97 | `0x52eFc05c8701cB1772b7F50329C45486dC31fE03` | [Deploy Tx](https://testnet.bscscan.com/tx/0xb46ae5c0034c4e8bb0ad8185171eb1e05fb98bc5a784051f84e233070bf8a259) |
| **`KovaVault` (v4)** | 2-layer Vault Cash + 8-Slot Multi-Strategy + Encrypted Chainlink `IF / ELSE` | **`0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5`** | [Deploy Tx](https://testnet.bscscan.com/tx/0xb44ececed5635c69d3715230d114af7c4cf876c9f94cb7f018800c9252e43d62) |
| Chainlink `BNB/USD` | Pre-wired live oracle feed (`CONDITION_ASSET_BNB = 1`) | `0x2514895c72f50D8bd4B4F9b1110F0D6bD2c97526` | [BscScan](https://testnet.bscscan.com/address/0x2514895c72f50D8bd4B4F9b1110F0D6bD2c97526) |
| Chainlink `BTC/USD` | Pre-wired live oracle feed (`CONDITION_ASSET_BTC = 2`) | `0x5741306c21795FdCBb9b265Ea0255F499DFe515C` | [BscScan](https://testnet.bscscan.com/address/0x5741306c21795FdCBb9b265Ea0255F499DFe515C) |
| Chainlink `ETH/USD` | Pre-wired live oracle feed (`CONDITION_ASSET_ETH = 3`) | `0x143db3CEEfbdfe5631aDD3E50f7614B6ba708BA7` | [BscScan](https://testnet.bscscan.com/address/0x143db3CEEfbdfe5631aDD3E50f7614B6ba708BA7) |

### Official Zama FHEVM BSC Testnet Coprocessor Stack

Wired automatically in `contracts/contracts/config/KovaFHEConfig.sol` and `web/src/hooks/useZamaClient.ts`:

| Component | Address / Endpoint |
| :--- | :--- |
| `ACL` | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` |
| `FHEVMExecutor` | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` |
| `KMSVerifier` | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` |
| `InputVerifier` | `0xDd378841F0125656b97818d9d371e1027Df4c424` |
| Zama Relayer | `https://relayer.testnet.zama.org` (Gateway Chain ID `10901`) |
| Browser SDK | `@zama-fhe/relayer-sdk@0.4.1` with bundled `/wasm/tfhe_bg.wasm` and `/wasm/kms_lib_bg.wasm` (`thread: 0`) |

---

## Architecture

```mermaid
flowchart LR
    Wallet["Browser Wallet + @zama-fhe/relayer-sdk<br/>(encryptUint64, encryptUint64Batch, EIP-712 userDecrypt)"]
    Oracle["Chainlink Price Feeds<br/>(BNB/USD, BTC/USD, ETH/USD)"]
    Token["ConfidentialUSDC<br/>(ERC-7984 Encrypted Balances)"]
    Vault["KovaVault v4<br/>(Vault Cash + 8 Strategies + Encrypted IF/ELSE + Auto-Pay)"]
    Keeper["Autonomous Keeper<br/>(bot/src/keeper.ts, 15s poll)"]
    Event["Zero-Leak VaultEvent<br/>(vaultHash, eventType 1..14, timestamp)"]
    Bot["@KovaZAMAbot<br/>(cursor getLogs watcher, vaultHash -> chatId)"]

    Wallet -->|"Encrypted inputs & ZKPoK proofs"| Token
    Wallet -->|"Vault Cash deposits, strategies & IF/ELSE rules"| Vault
    Oracle -->|"8-dec USD spot price"| Vault
    Token <-->|"Confidential transfers (euint64)"| Vault
    Keeper -->|"checkVaultAutomation + checkAllStrategies + execute*"| Vault
    Vault -->|"Emits zero-amount event"| Event
    Event -->|"Archive RPC cursor getLogs"| Bot
    Bot -->|"Plain status alert + BscScan link"| Wallet
```

---

## Confidentiality Model

| Data Field | Onchain Representation | What BscScan Sees | Who Can Decrypt |
| :--- | :--- | :--- | :--- |
| Vault Cash & Strategy Total (`unallocatedCash`, `totalStrategyAllocated`) | `euint64` | Opaque 32-byte ciphertext handles | Vault Owner (EIP-712 `userDecrypt`) |
| Strategy Positions (`allocatedBalance`, `buckets[0..2]`, `targetWeightsBps[0..2]`, `driftThresholdBps`) | `euint64` (up to 8 strategies) | Opaque handles per `strategyId` (`0..7`) | Vault Owner |
| Conditional `IF / ELSE` Trigger & Fallback (`conditionThresholdCents`, `elseWeightsBps[0..2]`) | `euint64` / `ebool` | Public feed ID only; trigger price & active branch stay hidden via `FHE.select` | Vault Owner |
| Legacy Bucket Balances (`savings`, `investments`, `spending`) | `euint64` | Opaque 32-byte ciphertext handle | Vault Owner (EIP-712 `userDecrypt`) |
| Deposit & Withdrawal Amounts | `euint64` (ERC-7984) | Encrypted calldata + handle only | Vault Owner |
| Split Weights (`targetWeightsBps[0..2]`) | `euint64[3]` | Three opaque handles (`w_i <= 10_000` and `sum == 10_000` checked in FHE) | Vault Owner |
| Recurring Auto-Pay Amounts | `euint64` | Opaque handles | Vault Owner (recipient decrypts own `cUSDC`) |
| Spend-Only-Profits Principal Floor | `euint64` / `ebool` | Opaque handle; blocked payouts send encrypted `0` | Vault Owner |
| Automation Schedule & Registry | `bool`, `uint64`, `uint8`, `address[]` | Public cadence, keeper flags, `activeStrategyCount`, and `_automatedVaults` list so keepers can fire jobs | Public |
| Onchain Notifications (`VaultEvent`) | `bytes32 vaultHash`, `uint8 eventType`, `uint64 timestamp` | Domain-separated hash `keccak256("KOVA_VAULT_V1", chainid, vault, owner)` + event code `1..14` (`10..14` for strategies & `IF / ELSE` rules) | Linked Telegram chat (`vaultHash -> chatId` only) |

---

## Core Features (`KovaVault` v4)

- **2-Layer Vault Cash + Multi-Strategy:** Calling `deposit()` lands `cUSDC` in encrypted **Vault Cash (`unallocatedCash`)** instead of locking funds into one strategy upfront. Create up to `MAX_STRATEGIES = 8` independent encrypted strategies via `createOrUpdateStrategy`, fund any slot from Vault Cash with `allocateToStrategy`, pull funds back with `deallocateFromStrategy`, withdraw Vault Cash anytime via `withdraw(3, encAmount, proof)`, and rebalance each slot independently via `executeStrategyRebalance`.
- **Encrypted Chainlink `IF / ELSE` Rules (`setStrategyCondition` / `clearStrategyCondition`):** Attach a live Chainlink `BNB/USD`, `BTC/USD`, or `ETH/USD` feed with an encrypted USD-cent trigger (`conditionThresholdCents`) and an encrypted `ELSE` fallback weight vector (`elseWeightsBps`). During `executeStrategyRebalance`, `KovaVault` scales the 8-decimal oracle answer to USD cents, compares it homomorphically via `FHE.gt` / `FHE.lt`, and selects `IF` vs `ELSE` weights via `FHE.select` without leaking the trigger or branch outcome.
- **Autonomous Keeper & Per-Strategy Discovery:** Keepers discover opted-in vaults via `getAutomatedVaultCount()` / `getAutomatedVaults(offset, limit)`, check vault jobs via `checkVaultAutomation(owner)`, and scan all 8 strategies per vault using `checkAllStrategies(owner)` (8-bit `dueStrategyMask`) plus `checkStrategyRebalance(owner, strategyId)` (`MIN_REBALANCE_CADENCE = 60`s, default `3600`s).
- **Private Salary Splitter, Auto-Pay & Spend-Only-Profits:** Split liquid funds across Savings, Investments, and Spending with homomorphic simplex validation, schedule up to 5 encrypted recurring bills (`MAX_AUTOPAY_RULES = 5`) drawing from Spending with Vault Cash fallback, and lock principal behind an encrypted `principalFloor` evaluated across full vault equity.
- **Public vs. Owner Toggle:** Switch in `/app` between **Public Explorer View** (raw 32-byte ciphertext handles from BSC Testnet) and **Owner View** (client-side EIP-712 `UserDecryptRequestVerification` decryption via Zama's relayer).
- **Live BSC Testnet DeFi & Real Market Data:** Wrap `tBNB` to official `WBNB` (`0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd`), swap `tBNB <-> USDT <-> BUSD` through PancakeSwap V2 Testnet Router (`0x9ac64cc6e4415144c455bd8e4837fea55603e5c3`) with live `getAmountsOut` quotes, and view real Binance spot prices, 365-day klines (`1D / 1W / 1M / 3M / 1Y / 5Y / ALL`), and live since-entry mark-to-market P&L.
- **Zero-Leak Telegram Alerts (`EventType` `1..14`):** `bot/src/keeper.ts` polls due vaults every 15s and executes ready jobs. `@KovaZAMAbot` (`https://t.me/KovaZAMAbot`) runs a cursor-based `getLogs` poller on BNB Chain's unpruned archive RPC (`https://bsc-prebsc-dataseed.bnbchain.org`) watching `VaultEvent` (`1..14`, including `14: StrategyConditionUpdated`), storing only `vaultHash -> chatId`.

---

## Security, Formal Invariants & Test Suite

### Smart Contracts: 26/26 Passing (Hardhat FHEVM)

- **`contracts/test/FHEVaultMath.test.ts` (5/5 Ecosystem Safety Library Proofs):** Demonstrates how naive `FHE.eq(w0 + w1 + w2, 10_000)` checks are bypassed by `uint64` modular wrap-around weights while `FHEVaultMath.validateSimplex3` rejects them, plus exact conservation, drift, and Chainlink staleness/overflow tests.
- **`contracts/test/KovaVault.test.ts` (13/13):** Full unit coverage for deposits, withdrawals, 3-bucket splits, Solodit-aligned FHE security regressions, v2 automation, v3 Vault Cash + Multi-Strategy, and v4 encrypted Chainlink `IF / ELSE` conditional rebalancing (`MockPriceFeed`).
- **`contracts/test/KovaVault.invariants.test.ts` (8/8 Formal Invariant, Property & v4.1 Security Regression Suites):**
  - **I1 (Conservation of Equity):** Exact equity preservation across allocate, deallocate, split, and rebalance (`FHEVaultMath.computeClampedTargets3`).
  - **I2 (Strategy-Sum Consistency):** `totalStrategyAllocated == sum(allocatedBalance_s)` and `sum(buckets_s) == allocatedBalance_s`.
  - **I3 (Simplex Weight Validity):** Dual-layer homomorphic check (`w_i <= 10_000` and `sum == 10_000`) blocks silent `uint64` wrap-around attacks in `configureSplit`, `createOrUpdateStrategy`, and `setStrategyCondition`.
  - **I4 (Underflow Immunity & Safe Ceiling):** Branchless `FHE.select` guards + enforced `MAX_SAFE_BALANCE = type(uint64).max / 10_000` (~`$1.8446B` cUSDC) deposit cap + `ReentrancyGuard`.
  - **I5 & I6 (Principal Floor & Constant Control Flow):** Spend-Only-Profits floor holds across total equity with zero plaintext branches on ciphertexts.
  - **v4.1 Audit Regressions (`[M-01]` to `[M-05]` ALL FIXED):** Chainlink staleness/round/decimals/overflow guards, per-slot `permissionlessAutomation` isolation, decoupled strategy vs. vault rebalance cooldowns, and enforced `MAX_SAFE_BALANCE` headroom cap.
- **Upstream Ecosystem Audit (`ZAMA_ECOSYSTEM_REPORT.md`):** White-hat source review of installed `@openzeppelin/confidential-contracts@0.5.3` (3 High, 5 Medium, 4 Low, 3 Info) and `@fhevm/solidity@0.11.1` (2 Medium, 2 Low, 1 Info) with exact line citations and defensive PR proposals.

### Frontend Regression & Property Verification: 6/6 Passing

Run `node web/scripts/verify-invariants.mjs` to verify:
- Zero React hooks after early returns (`R1`), zero forbidden mentions (`R2`), zero em-dashes (`R3`), 500-trial Hamilton weight apportionment conservation (`R4`), 200-trial idempotent event-log merge (`R5`), and modal confirmation reset guard (`R6`).

---

## Local Setup & Deployment

### Prerequisites

- Node.js 20+ and npm 10+
- A BSC Testnet wallet funded with `tBNB` (for deployments or running the keeper)
- Optional: Telegram bot token from `@BotFather` for `@KovaZAMAbot`

### 1. Environment Configuration

```bash
cp .env.example contracts/.env
cp .env.example web/.env.local
cp bot/.env.example bot/.env
```

### 2. Smart Contracts (`contracts/`)

```bash
cd contracts
npm install
npx hardhat compile
npx hardhat test
```

Deploy to BSC Testnet (`chainId: 97`):

```bash
npx hardhat run scripts/deploy.ts --network bscTestnet
```

### 3. Web Dashboard (`web/`)

```bash
cd web
npm install
npm run build
npm run start
```

Open `http://localhost:3000`, connect a wallet on BSC Testnet (`chainId: 97`), and switch between **Public Explorer View** and **Owner View** to verify encrypted handles against EIP-712 decrypted balances.

### 4. Autonomous Keeper & Zero-Leak Telegram Bot (`bot/`)

Set `TELEGRAM_BOT_TOKEN`, `KOVA_VAULT_ADDRESS=0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5`, `BSC_TESTNET_RPC_URL=https://bsc-prebsc-dataseed.bnbchain.org`, and `KEEPER_PRIVATE_KEY` in `bot/.env`:

```bash
cd bot
npm install
npm run build
npm start
```

For 24/7 hosting, the same bot and keeper run as a Cloudflare Worker in `worker/`: Telegram commands arrive through a webhook, and a cron trigger runs the `VaultEvent` alert watcher and the keeper every minute. Linked vault hashes and the block cursor are stored in D1.

In Telegram, message **`@KovaZAMAbot`** (`https://t.me/KovaZAMAbot`):
- `/start` - setup overview
- `/link <0x64-hex-vaultHash>` - subscribe to zero-leak `VaultEvent` alerts
- `/status` - check linked vault count (zero amounts or wallet addresses stored)
- `/unlink` - remove linked vault hashes

---

## Repository Structure

```text
Kova/
├── contracts/                   # TestUSDC, ConfidentialUSDC, KovaVault v4, FHEVaultMath.sol, 23/23 FHEVM tests
├── web/                         # Next.js app, @zama-fhe/relayer-sdk@0.4.1, live PancakeSwap V2 & Binance data, /docs, /roadmap, llms.txt
├── bot/                         # Autonomous keeper (keeper.ts, 15s poll) + cursor getLogs Telegram bot (@KovaZAMAbot)
├── Kova-Whitepaper.pdf          # 8-page LaTeX-typeset academic protocol whitepaper (Mayor Zeke, Ghoste Trade Labs)
├── Kova-Zama-Security-Report.pdf # Pashov/Cyfrin-style Zama FHEVM security audit & ecosystem field report PDF
├── ZAMA_ECOSYSTEM_REPORT.md     # Markdown source of the Zama FHEVM security audit & ecosystem report
├── WHITEPAPER.md                # Markdown source of the Kova protocol whitepaper
├── ROADMAP.md                   # Protocol roadmap (Phase 1 complete -> Audit/Mainnet -> Yield/AI/MCP -> Agentic SDK)
├── .env.example        # Environment template
└── README.md           # Deployed v4 contracts, architecture, invariants, and setup guide
```
