# Kova Smart Contract Security Audit & Hardening Notes

This document summarizes the internal Solodit-aligned security audit and hardening applied to `KovaVault.sol` (Zama FHEVM + OpenZeppelin ERC-7984) prior to BSC Testnet deployment.

## Findings Identified & Remediated

| ID | Severity | Finding | Remediation in `KovaVault.sol` | Regression Test |
|---|---|---|---|---|
| **C-01** | Critical | **Silent `FHE.sub` Underflow via Malicious Split Weights:** Because Zama FHE arithmetic is unchecked, submitting encrypted weights summing `> 10_000` bps (e.g. `8000 / 8000 / 0`) could cause `total - (toSavings + toInvestments)` to underflow to `~2^64`, minting an infinite Spending bucket. | Dual-layer defense: (1) `configureSplit` homomorphically enforces `w0 <= 10_000`, `w1 <= 10_000`, `w2 <= 10_000`, and `w0 + w1 + w2 == 10_000` via `FHE.select`, falling back to previous or `(10_000, 0, 0)` weights on violation. (2) `_computeBucketTargets` defensively clamps `target0 <= total` and `target1 <= total - target0`. | `Test 7` |
| **H-01** | High | **Missing ReentrancyGuard on External Token Interactions:** `deposit`, `withdraw`, and `executeAutoPay` invoke external ERC-7984 token transfers without a reentrancy lock. | Inherited OpenZeppelin `ReentrancyGuard` and applied `nonReentrant` to `deposit`, `withdraw`, and `executeAutoPay`, following strict Checks-Effects-Interactions (CEI). | Covered across Tests 1–8 |
| **H-02** | High | **Unbounded `driftThresholdBps` Overflow:** An unclamped encrypted drift threshold (`> 10_000`) could overflow `FHE.mul(total, driftThresholdBps)` in `executeBlindRebalance`. | Clamped `v.driftThresholdBps = FHE.min(rawDrift, 10_000)` inside `configureRebalance`. | `Test 8` |
| **M-01** | Medium | **Intermediate `uint64` Overflow vs. Zama HCU Depth Limit:** Computing `total * weight / 10_000` in `euint64` overflows if `total > type(uint64).max / 10_000` (~1.84B USDC), while widening to `euint128` inside `executeBlindRebalance` exceeds Zama's per-transaction `HCULimit`. | Kept HCU-safe `euint64` arithmetic so `executeBlindRebalance` stays well within Zama's `HCUTransactionDepthLimit`, defined `MAX_SAFE_BALANCE = type(uint64).max / 10_000` (~1.84B USDC), and defensively clamped `_computeBucketTargets` outputs so `target0 + target1 <= total` always holds. | Verified in Tests 2, 3, 7 |
| **M-02** | Medium | **Auto-Pay Self-Transfer Stranding:** Configuring `recipient == address(this)` would decrement `v.spending` while transferring `cUSDC` back to the vault contract, stranding funds. | Rejected `recipient == address(this)` with `InvalidRecipient()` in `configureAutoPay`. | `Test 8` |

## Invariants Maintained
1. **Bucket Conservation:** For every user, `savings + investments + spending == net deposited - net withdrawn - net auto-paid`, with zero silent wrap-around possible.
2. **Zero-Leak Events:** `VaultEvent(bytes32 indexed vaultHash, uint8 eventType, uint64 timestamp)` never emits plaintext addresses, balances, weights, or payout amounts.
3. **Strict Decryption ACL:** Only the vault owner (`FHE.allow(handle, owner)`) and `KovaVault` (`FHE.allowThis(handle)`) hold persistent decrypt permissions. Keepers can trigger `executeBlindRebalance` and `executeAutoPay` without ever decrypting user state.
