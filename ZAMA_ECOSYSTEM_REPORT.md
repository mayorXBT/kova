# Zama FHEVM & ERC-7984 Security Audit & Ecosystem Field Report

**Project:** Kova (`KovaVault` v4 / v4.1 on BNB Smart Chain Testnet, Chain ID 97)  
**Author:** Mayor Zeke (`mayor@ghoste.trade`), Ghoste Trade Labs  
**Date:** December 2026  
**Methodology:** White-hat Solidity & FHEVM source-code security audit modeled on Pashov Audit Group, Cyfrin, and SlowMist EVM checklists, spanning both Kova's protocol contracts and the installed upstream Zama `@fhevm/solidity@0.11.1` and OpenZeppelin `@openzeppelin/confidential-contracts@0.5.3` (ERC-7984) dependencies.

---

## Executive Summary

While building **Kova** for the **BNB Privacy Hackathon (Zama Confidential Onchain Finance Track)**, we executed a two-tier white-hat security audit:
1. **Upstream Ecosystem Source Audit (`@fhevm/solidity@0.11.1` & `@openzeppelin/confidential-contracts@0.5.3`):** Line-by-line review of the installed Zama FHEVM Solidity library and OpenZeppelin ERC-7984 confidential token / ERC-20 wrapper contracts. We uncovered **3 High**, **7 Medium**, **6 Low**, and **4 Informational** verifiable security vulnerabilities and protocol footguns, including a silent recipient-address truncation bug in `ERC7984ERC20Wrapper.onTransferReceived`, permanent fund lock in `ERC7984ERC20Wrapper.unwrap`, callback reentrancy/double-deduction in `ERC7984._transferAndCall`, and type-confusion / missing-ZKPoK replay risk in `FHE.fromExternal()` when `inputProof.length == 0`.
2. **`KovaVault` Audit & v4.1 Hardening:** Full audit of `KovaVault.sol` (0 Critical, 0 High, 5 Medium, 5 Low, 4 Informational). **All 5 Medium findings (`[M-01]` through `[M-05]`) have been patched in `KovaVault` v4.1** using our open-source `FHEVaultMath.sol` library and verified with **26/26 passing Hardhat FHEVM tests** (including dedicated regression and property-based suites).
3. **Zama Browser SDK & BSC Chain 97 DX Field Report:** Four empirical production pitfalls (`tfhe_bg.wasm` 4.53 MiB main-thread stalls, non-zero encrypted-zero handles, `viem`/`wagmi` EIP-712 coercions, and Chain 97 RPC pruning `code 4444`) paired with concrete PR proposals for `@zama-fhe/relayer-sdk` and Zama Docs.

### Audit Scope & Severity Breakdown

| Scope Component | Version / Lines | Findings Summary |
| :--- | :--- | :--- |
| `@openzeppelin/confidential-contracts` (`ERC7984`, `ERC7984ERC20Wrapper`, `ERC7984Utils`, `FHESafeMath`) | `v0.5.3` | **3 High**, **5 Medium**, **4 Low**, **3 Info** (Upstream) |
| `@fhevm/solidity` (`FHE.sol`, `Impl.sol`, `ZamaConfig.sol`) | `v0.11.1` | **2 Medium**, **2 Low**, **1 Info** (Upstream) |
| `contracts/contracts/vault/KovaVault.sol` + `IKovaVault.sol` | `^0.8.27` (v4 -> v4.1) | **0 Crit/High**, **5 Medium (ALL FIXED in v4.1)**, **5 Low**, **4 Info** |
| `contracts/contracts/libraries/FHEVaultMath.sol` | Standalone library | Open-source Zama FHEVM DeFi safety contribution |
| `web/src/hooks/useZamaClient.ts` & `bot/src/*` | `relayer-sdk@0.4.1` + `viem` | 4 production DX findings & mitigations |

---

## Part I: Upstream Source Audit of `@openzeppelin/confidential-contracts@0.5.3` (ERC-7984)

All line references correspond to the installed package under `contracts/node_modules/@openzeppelin/confidential-contracts/`.

### High Severity

#### `[ERC7984-H-01]` `ERC7984ERC20Wrapper.onTransferReceived` Silently Burns Funds on Standard 32-Byte ABI-Encoded Recipients
- **Location:** `token/ERC7984/extensions/ERC7984ERC20Wrapper.sol:54-66` (specifically `L64`)
- **Vulnerable Code:**
  ```solidity
  address to = data.length < 20 ? from : address(bytes20(data));
  ```
- **Root Cause:** ERC-1363 callers (bridges, routers, wallets, and standard `abi.encode(recipient)` integrations) pass a 32-byte ABI-encoded `address` with 12 leading zero bytes (`0x000000000000000000000000<20-byte-addr>`). Casting `address(bytes20(data))` reads the **leftmost** 20 bytes instead of decoding `abi.decode(data, (address))` or slicing the last 20 bytes, producing `0x000000000000000000000000<first-8-bytes-of-recipient>`.
- **Impact:** Any ERC-1363 `transferAndCall` passing `abi.encode(recipient)` permanently mints wrapped ERC-7984 tokens to an unowned near-zero address, irrecoverably burning user funds.
- **Remediation:** Enforce exact payload framing: accept `data.length == 0` (`from`), `data.length == 20` (`address(bytes20(data))`), or `data.length == 32` (`abi.decode(data, (address))`), and revert on any other length or zero address.

#### `[ERC7984-H-02]` Permanent Fund Lock on `ERC7984ERC20Wrapper.unwrap` (Blacklisted Recipient or Stalled Decryption)
- **Location:** `token/ERC7984/extensions/ERC7984ERC20Wrapper.sol:114-135, 212-230`
- **Root Cause:** `_unwrap()` immediately and irreversibly burns the caller's ERC-7984 balance (`L125`) and locks the request to a single immutable recipient `to` (`_unwrapRequests[burntAmount] = to`, `L129`). `finalizeUnwrap()` (`L226`) pushes underlying ERC-20 tokens via `SafeERC20.safeTransfer(underlying(), to, cleartextAmount)` with no fallback claim path, recipient reassignment, or timeout cancellation.
- **Impact:** If `to` is blacklisted by a regulated stablecoin (e.g. USDC/USDT) between `unwrap()` and `finalizeUnwrap()`, or if `to` is a non-receiving contract or KMS public decryption stalls, the underlying ERC-20 stays permanently trapped inside the wrapper while the wrapped balance is already burned.
- **Remediation:** Store the unwrap originator alongside `to`, allow pull-based claiming or originator-authorized fallback withdrawal when push transfer fails, and provide a timelocked cancel/re-mint path if KMS decryption fails to finalize.

#### `[ERC7984-H-03]` Reentrancy & Double-Deduction / Silent Refund Bypass in `ERC7984._transferAndCall`
- **Location:** `token/ERC7984/ERC7984.sol:268-284`, `token/ERC7984/utils/ERC7984Utils.sol:24-52`
- **Root Cause:** `_transferAndCall` transfers `sent` to `to`, invokes external callback `onConfidentialTransferReceived(...)` without a reentrancy guard, and then computes `refund = FHE.select(accepted, 0, sent)` and executes `_update(to, from, refund)`. Because `_update` uses `FHESafeMath.tryDecrease`, if a malicious receiver spends/transfers `sent` inside the callback and returns `false`, `tryDecrease` silently turns `refund` into `0` (keeping the stolen tokens while emitting a misleading refund transfer). Conversely, if a benign receiver manually transfers `sent` back inside the callback and returns `false`, `_transferAndCall` deducts `sent` a second time from the receiver's pre-existing balance.
- **Impact:** Breaks atomic accept/reject semantics for ERC-7984 vault and DEX receivers, enabling receiver balance draining or silent refund failure.
- **Remediation:** Add transient-storage reentrancy protection around `_transferAndCall` or escrow `sent` in a dedicated pending slot until the callback settles, and document explicitly that receivers must never manually return tokens when returning `ebool(false)`.

### Medium Severity

- **`[ERC7984-M-01]` Permanent Minting DoS via Underlying Donation (`ERC7984ERC20Wrapper.sol:173-209`):** `inferredTotalSupply()` derives supply from `underlying.balanceOf(address(this)) / rate()`. A direct ERC-20 donation pushing `balance / rate > type(uint64).max` causes `_checkMaxSupply()` to revert on all future `wrap()` calls permanently. In addition, `onTransferReceived` checks max supply before refunding `excess`. *Fix:* track wrapped principal in an explicit `uint256` accumulator rather than `balanceOf(this)` and check supply after excess calculation.
- **`[ERC7984-M-02]` Fee-on-Transfer / Negative-Rebasing Underlying Insolvency (`ERC7984ERC20Wrapper.sol:65, 82-91`):** `wrap()` mints `amount / rate()` based on nominal input rather than measuring `balanceAfter - balanceBefore`, leaving the wrapper under-collateralized if wrapped around fee-on-transfer or rebasing tokens. *Fix:* measure actual received delta or explicitly reject fee-on-transfer tokens.
- **`[ERC7984-M-03]` Silent 0-Transfer / 0-Mint Fallback Trap for Integrators (`ERC7984.sol:290-307`, `FHESafeMath.sol:20-43`):** Insufficient balance silently transfers `euint64(0)` without reverting. Any vault or DEX crediting the caller's input `amount` instead of the returned `transferred` `euint64` can be drained for free. (`KovaVault.sol:144` already defends against this by crediting the returned `transferred` handle.)
- **`[ERC7984-M-04]` Unlimited Operator Scope & Inclusive `block.timestamp <= until` Revocation Race (`ERC7984.sol:99-109, 228-231`):** `isOperator` evaluates `block.timestamp <= _operators[holder][spender]`. Callers revoking via `setOperator(op, uint48(block.timestamp))` leave the operator authorized for the remainder of the current block (and `setOperator` grants unlimited allowance across the entire balance). *Fix:* use strict `<` (`block.timestamp < until`) and document `setOperator(op, 0)` for immediate revocation.
- **`[ERC7984-M-05]` First-Mint `_totalSupply` Handle Aliasing & Operator Disclosure (`FHESafeMath.sol:20-23`, `ERC7984.sol:135, 144, 199-207`):** When `_totalSupply` is uninitialized (`0`), `FHESafeMath.tryIncrease(0, delta)` returns `(true, delta)` directly, aliasing `_totalSupply` to the exact ciphertext handle of the first mint! Anyone with ACL on `delta` (e.g. a minter or operator) can call `requestDiscloseEncryptedAmount(confidentialTotalSupply())` to publicly disclose the first holder's balance. Similarly, transient ACL granted to an operator during `confidentialTransferFrom` allows unilateral public disclosure of the transferred amount. *Fix:* re-randomize `_totalSupply` on first mint via `FHE.add(FHE.asEuint64(0), delta)` so it receives a distinct handle.

### Low & Informational (`@openzeppelin/confidential-contracts@0.5.3`)
- **`[ERC7984-L-01]`** Raw `burntAmount` handle used as `_unwrapRequests` mapping key with `assert()` (`ERC7984ERC20Wrapper.sol:128-129`); use an incrementing `uint256` request nonce instead.
- **`[ERC7984-L-02]`** `finalizeUnwrap` (`L226`) executes a 0-value `safeTransfer` if decrypted `cleartextAmount == 0`, reverting on ERC-20s that reject 0 transfers.
- **`[ERC7984-L-03]`** Permissionless `finalizeUnwrap()` (`L212-230`) can be front-run to revert user multicall batches.
- **`[ERC7984-L-04]`** `ERC7984Utils.checkOnTransferReceived` (`L29-39`) omits `FHE.isAllowed(retval, address(this))`, causing opaque coprocessor reverts on misbehaving receivers.
- **`[ERC7984-I-01 to I-03]`** Redundant second `_update` on EOA `transferAndCall`; arbitrary handle replay in `discloseEncryptedAmount`; silent 18-decimal fallback in `_tryGetAssetDecimals`.

---

## Part II: Upstream Source Audit of `@fhevm/solidity@0.11.1`

All line references correspond to `contracts/node_modules/@fhevm/solidity/`.

### Medium Severity

#### `[ZAMA-M-01]` `FHE.fromExternal()` Empty-Proof Branch Skips `FheType` Verification & ZKPoK Proof-of-Knowledge
- **Location:** `@fhevm/solidity/lib/FHE.sol:8494-8687` (e.g. `euint64` overload at `L8598-8609`)
- **Root Cause:** When `inputProof.length == 0`, `FHE.fromExternal()` bypasses `Impl.verify(inputBytes32, inputProof, FheType.Uint64)` and executes only:
  ```solidity
  if (!Impl.isAllowed(inputBytes32, msg.sender)) revert SenderNotAllowed();
  return euint64.wrap(inputBytes32);
  ```
  It never verifies that the handle's embedded type byte matches `FheType.Uint64`, never checks `Impl.isAllowed(inputBytes32, address(this))`, and never requires a ZKPoK proving `msg.sender` knows the plaintext.
- **Impact:** In protocols that pass `externalEuint64` + `inputProof` without requiring `inputProof.length > 0`, a caller can (a) pass a handle of a different `FheType` (e.g. `ebool` or `euint256`) that they are allowed to read, causing type confusion or unexpected downstream coprocessor reverts, or (b) replay an already-allowed ciphertext handle from another contract (such as another user's balance or encrypted auction bid) without knowing its plaintext, enabling copy-bid or handle-oracle attacks.
- **Remediation:** In `FHE.fromExternal()`, validate the embedded `FheType` byte of `inputBytes32` on the empty-proof path and require `Impl.isAllowed(inputBytes32, address(this))` (or remove the empty-proof shortcut and expose a separate explicit `FHE.fromExistingHandle()` helper). Protocol integrators should enforce `if (inputProof.length == 0) revert EmptyProof();` on privacy-critical entrypoints.

#### `[ZAMA-M-02]` `Impl.setCoprocessor()` Lacks Zero-Address Checks, Init Lock, and Proxy-Safe Warnings
- **Location:** `@fhevm/solidity/lib/Impl.sol:427-432`, `FHE.sol:83-85`
- **Root Cause:** `FHE.setCoprocessor(CoprocessorConfig)` writes `ACLAddress`, `CoprocessorAddress`, and `KMSVerifierAddress` into ERC-7201 storage slot `0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700` without validating non-zero addresses or preventing post-construction overwrites. Because `ZamaConfig` configures this in a Solidity `constructor()`, any UUPS or Transparent Upgradeable Proxy inheriting `ZamaEthereumConfig` writes the coprocessor config to the implementation contract's storage, leaving the proxy's ERC-7201 slot at `address(0)`.
- **Impact:** Upgradeable FHEVM contracts silently brick on every `FHE.*` call after deployment unless they manually call `FHE.setCoprocessor` inside `initialize()`, and any contract exposing a misconfigured setter can permanently hijack ACL/coprocessor resolution.
- **Remediation:** Add non-zero address checks and an optional one-time initialization guard in `Impl.setCoprocessor`, and ship an official `ZamaConfigUpgradeable` initializer helper.

### Low & Informational (`@fhevm/solidity@0.11.1`)
- **`[ZAMA-L-01]` `ZamaConfig.sol:17-56`:** Hardcodes placeholder Ethereum mainnet addresses, reverts with `ZamaProtocolUnsupported()` on BSC Testnet (97) and BSC Mainnet (56), and `getConfidentialProtocolId()` returns `0` instead of reverting on unsupported chains.
- **`[ZAMA-L-02]` `FHE.checkSignatures()` (`FHE.sol:9495-9660`):** Early-returns once `uniqueValidCount >= threshold` (leaving trailing malformed signatures unchecked) and is stateless (integrators must implement replay guards per decrypted handle set).
- **`[ZAMA-I-01]` `FHE.div` / `FHE.rem` & `FHE.isInitialized` (`FHE.sol:90-141, 6566-6581`):** `FHE.div`/`FHE.rem` do not pre-check plaintext divisor `b == 0` in Solidity; `FHE.isInitialized(v)` checks only `unwrap(v) != 0`, which is `true` for encrypted `0`.

---

## Part III: `KovaVault` v4 -> v4.1 Audit & Verified Remediations

### Verified Hardened Controls (Already Enforced in v4)
1. **Homomorphic Simplex Weight Validation (`KovaVault.sol`):** Enforces `(w0 <= 10_000) && (w1 <= 10_000) && (w2 <= 10_000) && (w0 + w1 + w2 == 10_000)`, blocking `uint64` modular wrap-around payloads.
2. **Underflow-Proof Target Allocation (`FHEVaultMath.computeClampedTargets3`):** Sequential clamping guarantees exact conservation `t0 + t1 + t2 == total` with zero dust and zero underflow.
3. **ReentrancyGuard, CEI & Constant-Control-Flow:** All balance mutations carry `nonReentrant` and branchless `FHE.select`.
4. **Minimal-Scope ERC-7984 ACL Hygiene:** Credits actual `transferred` `euint64` returned by `cUSDC.confidentialTransferFrom` (defending against `[ERC7984-M-03]`), uses `FHE.allowTransient` for cross-contract transfers, and emits zero-leak `VaultEvent(vaultHash, eventType, timestamp)`.

### Medium Findings: ALL 5 FIXED & VERIFIED IN `KovaVault` v4.1

| ID | Finding | Status | v4.1 Fix & Verification |
| :--- | :--- | :---: | :--- |
| **`[M-01]`** | Chainlink `latestRoundData()` missing staleness, round completeness, and `decimals() == 8` checks | **FIXED** | Integrated `FHEVaultMath.scaleChainlinkAnswerToCents` (`MAX_ORACLE_STALENESS = 86400`), enforced `answeredInRound >= roundId`, `feed != address(0)`, and `IAggregatorV3(feed).decimals() == 8` in `setPriceFeed`. |
| **`[M-02]`** | Unchecked `uint64(uint256(answer) / 1e6)` downcast truncation | **FIXED** | Enforced `if (scaled > type(uint64).max) revert OraclePriceOverflow();` via `FHEVaultMath.scaleChainlinkAnswerToCents` + regression test. |
| **`[M-03]`** | Vault-wide `permissionlessAutomation` coupling across strategy slots | **FIXED** | Moved `permissionlessAutomation` into `StrategyPosition` with `permissionlessStrategyCount` tracking; verified per-slot isolation in regression test. |
| **`[M-04]`** | `executeStrategyRebalance` overwrote vault-level `lastRebalanceAt`, starving `executeBlindRebalance` | **FIXED** | Removed `_vaults[owner].lastRebalanceAt = nowTs;` from `executeStrategyRebalance`; verified decoupled cooldowns in regression test. |
| **`[M-05]`** | `MAX_SAFE_BALANCE` (~`$1.8446B`) `euint64` ceiling unenforced on-chain | **FIXED** | Enforced overflow-free `headroom = MAX_SAFE_BALANCE - curEquity` cap in `deposit` with branchless refund of excess `cUSDC` back to `msg.sender`. |

### Remaining Low & Informational Findings (`KovaVault`)
- **`[L-01]`** `deallocateFromStrategy` re-partitions remaining principal using `targetWeightsBps` even if currently positioned in `elseWeightsBps`.
- **`[L-02]`** Non-zero encrypted `0` handles keep `checkStrategyRebalance` returning `canExec == true` on drained slots; add `deactivateStrategy(strategyId)`.
- **`[L-03]`** `activeStrategyCount` never decrements, keeping inactive vaults in `_automatedVaults`; track `enabledAutoStrategyCount`.
- **`[L-04]`** Capture returned `euint64 sent` on outbound `cUSDC.confidentialTransfer` calls (`L207, L468`).
- **`[L-05]`** Add external executor guard to `checkRebalance` and `checkAutoPay` to match `checkStrategyRebalance`.
- **`[I-01 to I-04]`** Upgrade single `admin` to `Ownable2Step` + multisig; add BSC Mainnet (`chainId 56`) config; document `executeAutoPay` encrypted-0 cadence advance; remove unused `InvalidBucket()` error.

---

## Part IV: Zama Browser SDK & BSC Chain 97 DX Field Findings

1. **Main-Thread `tfhe_bg.wasm` UI Freezes (`@zama-fhe/relayer-sdk@0.4.1`):** `tfhe_bg.wasm` (`4.53 MiB`) and `kms_lib_bg.wasm` (`633.7 KB`) require `thread: 0` on Next.js/Vercel apps because strict COOP/COEP headers break wallet popups. Eager encryption freezes React for 1.5 to 2.5s. Kova mitigates this via lazy-on-confirm initialization, a 1-frame paint yield before WASM, and batched ZKPoK proofs (`encryptUint64Batch`).
2. **Encrypted Zero (`euint64(0)`) Non-Zero Handle Trap:** Drained slots retain a non-zero ciphertext handle. UIs must distinguish `uninitialized`, `encrypted_unknown`, and `decrypted_value`, implement two-tier `allPairs -> primaryPairs` decryption fallback, and normalize relayer keys case-insensitively.
3. **`viem`/`wagmi` EIP-712 Coercions & 120% Keeper Gas Buffer:** `createEIP712()` requires explicit `BigInt()`/`Number()` coercions for `wagmi`, and Chain 97 FHE keeper transactions require `call` simulation + `estimateGas` + 20% gas headroom (`bot/src/keeper.ts:189-209`).
4. **BSC Testnet RPC Pruning (`code 4444`) & Filter Instability:** Standard public BSC Testnet RPCs prune historical logs and drop `eth_getFilterChanges`. Kova uses stateless cursor `getLogs` polling, BNB Chain's unpruned archive RPC (`https://bsc-prebsc-dataseed.bnbchain.org`), and on-chain `_automatedVaults` pagination.

---

## Part V: Concrete Ecosystem Contributions & Verified Test Proof

### 1. Open-Source Safety Library: `FHEVaultMath.sol` (`26/26` Hardhat FHEVM Tests Passing)

Published at `contracts/contracts/libraries/FHEVaultMath.sol` and integrated directly into `KovaVault` v4.1:
- `validateSimplex3(w0, w1, w2)`: Blocks `uint64` modular wrap-around weight exploits.
- `computeClampedTargets3(total, w0, w1)`: Underflow-free, zero-dust exact conservation allocator.
- `exceedsMaxDriftBps(cur, target, total, driftThresholdBps)`: Division-free L-infinity drift predicate safe at `total == 0`.
- `scaleChainlinkAnswerToCents(answer, updatedAt, maxStaleSeconds)`: Enforces positivity, freshness, and safe `uint64` range bounds.

**Verified Hardhat FHEVM Test Suite (`npx hardhat test`): `26 passing (20s)`**
- `5/5` `FHEVaultMath` safety library tests (including live modular wrap-around proof-of-exploit regression)
- `8/8` `KovaVault` v4.1 formal invariants, property-based tests (`INV-1` to `INV-6`), and `[M-01]`/`[M-02]`/`[M-03]`/`[M-04]` regression suites
- `13/13` `KovaVault` core confidential finance, multi-strategy, Auto-Pay, and Chainlink `IF / ELSE` integration tests

### 2. Recommended Upstream PRs for Zama & OpenZeppelin Confidential Contracts

1. **`@openzeppelin/confidential-contracts` PR (Fix `ERC7984ERC20Wrapper.onTransferReceived`):** Support 32-byte `abi.encode(recipient)` payloads cleanly so standard ERC-1363 integrations never burn wrapped tokens (`[ERC7984-H-01]`).
2. **`@openzeppelin/confidential-contracts` PR (Pull-Claim / Cancel Fallback for `unwrap` & Re-Randomized First-Mint `_totalSupply`):** Prevent permanent fund lock on blacklisted recipients (`[ERC7984-H-02]`), guard `_transferAndCall` against callback reentrancy (`[ERC7984-H-03]`), and prevent first-mint `_totalSupply` handle aliasing (`[ERC7984-M-05]`).
3. **`@fhevm/solidity` PR (Harden `FHE.fromExternal` Empty-Proof Path & `ZamaConfigUpgradeable`):** Validate embedded `FheType` and `address(this)` ACL on empty-proof casts (`[ZAMA-M-01]`), add zero-address checks to `Impl.setCoprocessor` (`[ZAMA-M-02]`), and add official BSC Testnet (97) / Mainnet (56) config.
4. **`@zama-fhe/relayer-sdk` PR:** Ship a zero-COOP/COEP Web Worker transport (`thread: 0` off main thread), `allowPartial: true` in `userDecrypt()`, and native `viem`/`wagmi` EIP-712 types.
