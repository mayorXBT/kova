# Kova Protocol Roadmap

**Ghoste Trade Labs**  
**Prepared for BNB Privacy Hackathon (Zama: Confidential Onchain Finance Track)**  
**Current Release:** `KovaVault` v4 live on BNB Smart Chain Testnet (Chain ID 97)

---

## Executive Summary

Kova is not a hackathon mockup. Every core primitive (two-layer Vault Cash + 8 isolated strategy slots, Branchless Homomorphic Portfolio Execution, encrypted Chainlink `IF / ELSE` rules, Spend-Only-Profits, recurring Auto-Pay, and zero-leak Telegram alerts) is already live on BSC Testnet (`0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5`), backed by 18/18 Hardhat FHEVM invariant tests and an 8-page formal protocol whitepaper.

This roadmap details the concrete engineering path from testnet validation to audited BNB Chain mainnet launch and institutional confidential wealth automation.

---

## Phase 1: Confidential Vault Foundation (Complete: Q4 2026)

*Status: Live on BNB Smart Chain Testnet (Chain ID 97)*

- **ERC-7984 Confidential Custody:** Deployed `ConfidentialUSDC` (`cUSDC`, `0x52eFc05c8701cB1772b7F50329C45486dC31fE03`) wrapping ERC-20 `TestUSDC`.
- **Two-Layer `KovaVault` v4 (`0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5`):** Unallocated Vault Cash (`unallocatedCash`) + up to 8 isolated encrypted strategy slots (`MAX_STRATEGIES = 8`).
- **Branchless Homomorphic Rebalancing (BHPE):** Constant-control-flow L-infinity drift predicate, homomorphic simplex weight validation, and exact conservation allocator.
- **Encrypted Chainlink `IF / ELSE` Engine:** Pre-wired live Chainlink `BNB/USD`, `BTC/USD`, and `ETH/USD` feeds evaluated against encrypted USD-cent trigger prices via `FHE.gt` / `FHE.lt` + `FHE.select`.
- **Spend-Only-Profits & Dual-Source Auto-Pay:** Encrypted principal floor guard across withdrawals and up to 5 recurring payment rules.
- **Autonomous Keeper & Zero-Leak Alerts:** Live permissionless keeper + `@KovaZAMAbot` listening strictly to pseudonymous `VaultEvent(vaultHash, eventType, timestamp)` logs.
- **Verification & Documentation:** 18/18 Hardhat FHEVM unit & formal invariant tests, 6/6 frontend regression property tests, full Fumadocs documentation, SEO/GEO (`llms.txt`), and 8-page academic whitepaper (`Kova-Whitepaper.pdf`).

---

## Phase 2: Mainnet Readiness, Security Audit & Batch Execution (Q1 2027)

*Goal: Harden `KovaVault` for real user capital on BNB Smart Chain Mainnet.*

- **External Smart Contract & FHE Audit:** Engage a specialized EVM + FHE security firm to audit `KovaVault` v4, `ConfidentialUSDC`, and the keeper executor, focusing on HCU griefing vectors, ACL scoping, and `euint128` upgrade paths for vaults exceeding `MAX_SAFE_BALANCE` (`$1.84B`).
- **Per-Slot Keeper Permissions & Oracle Bounds:** Refactor `permissionlessAutomation` from vault-wide to per-slot granularity and add explicit oracle staleness (`updatedAt`) and upper-bound checks on Chainlink `latestRoundData()`.
- **Batch-Netted Confidential DEX Rebalancing:** Introduce a shielded batching router so multiple vaults' encrypted rebalance deltas net internally or execute via aggregated PancakeSwap / 1inch swaps without leaking any individual user's trade size or direction.
- **BNB Chain Mainnet Guarded Launch:** Deploy audited `KovaVault` and ERC-7984 `cUSDC` / `cUSDT` wrappers on BNB Smart Chain Mainnet (Chain 56) with initial TVL caps and a public bug bounty.

---

## Phase 3: Confidential Yield, AI Copilot & Kova MCP Server (Q2 2027)

*Goal: Turn idle Vault Cash into productive private yield and unlock AI-native vault management via the Model Context Protocol (MCP).*

- **Kova MCP Server (`@kova/mcp-server`):** Ship an official Model Context Protocol server exposing structured, privacy-safe tools (`kova_get_vault_summary`, `kova_build_strategy_draft`, `kova_simulate_backtest`, `kova_prepare_fhe_tx`, `kova_check_automation`, `kova_subscribe_alerts`) so Claude, ChatGPT, and custom AI agents can manage vaults over natural language without ever holding private keys or plaintext balances.
- **Confidential AI Strategy Copilot:** Natural-language strategy builder inside `/app` that translates plain English intent (e.g., *"keep 60% in BNB/BTC while BNB is above $500, otherwise rotate 85% to shielded stables and pay $400 monthly rent from profits only"*) into validated 10,000 bps weights, Chainlink `IF / ELSE` rules, and Auto-Pay configs ready for client-side Zama FHE encryption.
- **ERC-7984 Yield Adapters:** Connect shielded Vault Cash and Savings buckets to audited BNB Chain lending and staking venues (Venus, Lista, PancakeSwap LP vaults) through pooled adapter contracts so individual deposit sizes remain hidden while yield accrues proportionally.
- **Multi-Asset Confidential Wrappers:** Expand beyond `cUSDC` to ERC-7984 wrapped `cBNB`, `cBTCB`, `cETH`, and `cUSDT`, enabling native multi-asset encrypted portfolios rather than single-denom accounting.
- **Expanded Conditional Rules:** Support multi-condition `AND / OR` encrypted rules (e.g., `IF BNB > $X AND BTC > $Y`), trailing stop-loss floors under FHE, and time-weighted DCA (encrypted recurring buys from Vault Cash into strategy slots).
- **Decentralized Keeper Incentives:** Add a small, privacy-preserving execution fee rebate funded from a separate gas-tank deposit so independent BSC keepers compete to run `checkVaultAutomation()` with guaranteed uptime.

---

## Phase 4: Agentic Vaults, Developer SDK & Multi-Chain (Q3 to Q4 2027)

*Goal: Make Kova the default confidential treasury and autonomous AI-agent vault layer across FHEVM-enabled chains.*

- **Policy-Bounded Autonomous AI Agents:** Allow users to delegate scoped execution rights to AI trading and treasury agents via on-chain FHE guardrails (encrypted max spend caps, Spend-Only-Profits floors, and whitelisted strategy slots) so agents can optimize allocations autonomously while provably unable to breach user principal or leak portfolio size.
- **Kova TypeScript & Solidity SDK:** Open-source `@kova/sdk` allowing DAOs, AI agent frameworks, payroll platforms, and wallets to embed encrypted salary splitting, Spend-Only-Profits guards, and blind rebalancing in a few lines of code.
- **Confidential DAO & Team Treasuries:** Multi-sig vault ownership (Safe / Gnosis integration) with role-based EIP-712 viewing keys (e.g., auditor read-only decryption keys for compliance without public exposure).
- **Zero-Leak Mobile & Webhook Alerts:** Expand beyond Telegram (`@KovaZAMAbot`) to encrypted Discord webhooks, push notifications, and custom Slack/enterprise treasury alerts keyed strictly by `vaultHash`.
- **Cross-Chain FHEVM Deployment:** Expand Kova to additional Zama FHEVM-supported networks (Ethereum, Base, Arbitrum) with unified cross-chain vault reporting.

---

## Milestone Summary Table

| Phase | Window | Key Deliverable | Success Metric |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Q4 2026 (Done) | `KovaVault` v4 live on BSC Testnet + Whitepaper + Keeper + `llms.txt` | 18/18 FHEVM tests passing, live Chain 97 deployment |
| **Phase 2** | Q1 2027 | External FHE Audit + Batch DEX Rebalancing + Mainnet Launch | Zero critical audit findings, guarded Mainnet TVL launch |
| **Phase 3** | Q2 2027 | Kova MCP Server + AI Strategy Copilot + ERC-7984 Yield Adapters | Natural-language FHE vault management + productive shielded yield |
| **Phase 4** | Q3-Q4 2027 | Policy-Bounded AI Agent Vaults + `@kova/sdk` + Safe Multi-Sig + Multi-Chain | Autonomous FHE-guarded agent vaults & cross-chain integrations |
