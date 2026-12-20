# Kova: Confidential Automated Vaults via Branchless Homomorphic Execution

**Version 1.0 (KovaVault v4)**  
**Mayor Zeke** (`mayor@ghoste.trade`)  
**Ghoste Trade Labs**  
**December 2026**

---

## Abstract

We introduce **Kova**, a non-custodial vault protocol for confidential portfolio automation and principal-guarded payments on EVM-compatible chains powered by Fully Homomorphic Encryption (Zama FHEVM) and the ERC-7984 confidential token standard. Existing on-chain automation systems face a structural conflict: delegating rebalancing, conditional execution, and recurring payouts to external keepers requires exposing balances, target weights, drift tolerances, and price triggers in plaintext, inviting front-running, stop-hunting, and behavioral surveillance. Kova resolves this conflict through **Branchless Homomorphic Portfolio Execution (BHPE)**. A vault separates encrypted liquidity into a two-layer accounting model (unallocated Vault Cash and up to eight isolated strategy slots) and evaluates portfolio drift, Chainlink oracle `IF / ELSE` rules, and principal-floor guards entirely over 64-bit encrypted integers (`euint64`). Every automated state transition executes with constant control flow: external keepers prove liveness against public cadences while learning neither the user's balances, nor their strategy weights, nor whether a rebalance or payment actually moved funds.

---

## 1. Introduction

On-chain portfolio management has historically forced users to choose between **automation** and **privacy**.

If a user delegates portfolio rebalancing or conditional risk-off rules to a smart contract and a keeper network, every parameter of that policy sits in public storage. Adversaries can observe:
1. Exact capital size and asset concentration.
2. Rebalance drift thresholds and exact price levels at which a strategy rotates into stables.
3. Recurring payment amounts, schedules, and remaining spending runway.

Conversely, if a user preserves privacy by managing assets manually across fragmented wallets or shielded pools, they forfeit deterministic on-chain automation, composable keeper execution, and programmatic spending limits.

Kova bridges this gap with a single architectural principle: **decouple public liveness from private state and policy**.

In Kova, only the *minimum metadata required for scheduling* is public: whether a vault has enabled automation, the minimum cadence interval $\Delta t$, the last execution timestamp $t_{\text{last}}$, and which public oracle feed (if any) a strategy references. Every numerical state variable (cash balances, strategy allocations, bucket balances, target weights, fallback weights, drift thresholds, oracle trigger prices, auto-pay amounts, and principal floors) is stored and manipulated as an FHE ciphertext.

The central contribution of this paper is the **Branchless Homomorphic Rebalance Operator** (Section 4), a closed-form, conservation-preserving, constant-control-flow state transition that evaluates live public price feeds against encrypted thresholds and conditionally rebalances encrypted multi-bucket strategies in a single atomic transaction without reverting or branching on secret data.

---

## 2. Cryptographic & Execution Model

### 2.1 Algebraic Domain and Notation

Kova operates inside the Zama FHEVM execution environment, where encrypted unsigned 64-bit integers live in ciphertext space $\mathbb{E}_{64}$ encrypting values in $\mathbb{Z}_{2^{64}} = \{0, 1, \dots, 2^{64}-1\}$, and encrypted booleans live in $\mathbb{E}_{\text{bool}}$ encrypting $\{0, 1\}$.

Throughout this paper:
- Plaintext quantities are written in regular math italics (e.g., $D = 10{,}000$, $p_c \in \mathbb{Z}_{2^{64}}$).
- Encrypted quantities are written with a hat or explicitly typed in $\mathbb{E}_{64}$ (e.g., $b_i \in \mathbb{E}_{64}$ when context is unambiguous, and $\operatorname{Enc}(x)$ for trivial encryption `FHE.asEuint64(x)`).
- Basis-point weights use the fixed denominator $D = 10{,}000$ ($1\text{ bps} = 0.01\%$).
- Token amounts are denominated in 6-decimal `cUSDC` units ($1\text{ cUSDC} = 10^6$ base units).

The contract relies on the following homomorphic primitives provided by the FHEVM coprocessor:
- Arithmetic: $+, -, \times$ over $\mathbb{E}_{64}$ (wrapping modulo $2^{64}$), and plaintext-divisor Euclidean division $\lfloor a / D \rfloor$.
- Comparisons: $=, \le, <, \ge, >$ mapping $\mathbb{E}_{64} \times \mathbb{E}_{64} \to \mathbb{E}_{\text{bool}}$.
- Order statistics: $\min(a,b), \max(a,b) \in \mathbb{E}_{64}$.
- Oblivious multiplexer:
$$\operatorname{Select}(c, x, y) = \begin{cases} x & \text{if } c = 1 \\ y & \text{if } c = 0 \end{cases}, \quad c \in \mathbb{E}_{\text{bool}},\; x, y \in \mathbb{E}_{64}$$

Crucially, **no homomorphic operation in Kova ever triggers a plaintext EVM branch or revert based on ciphertext values**. Invalid encrypted inputs or insufficient balances resolve silently to identity transitions via $\operatorname{Select}$.

### 2.2 Ciphertext Access Control and Custody

Kova uses `ConfidentialUSDC` (`cUSDC`), an ERC-7984 confidential wrapper over ERC-20 `USDC`. On every state mutation that produces a new ciphertext handle $h$:
1. The vault grants itself persistent compute rights via `FHE.allowThis(h)`.
2. The vault grants the vault owner $u$ decryption rights via `FHE.allow(h, u)`.
3. Before calling `cUSDC.confidentialTransfer` or `confidentialTransferFrom`, the vault grants transient single-transaction rights via `FHE.allowTransient(h, \text{cUSDC})`.

Keepers are never granted ACL read permissions on any ciphertext handle.

---

## 3. Two-Layer Vault Accounting

A vault owned by address $u$ partitions its confidential custody into two distinct layers:

1. **Liquid Vault Layer:**
   - Unallocated Vault Cash: $C_u \in \mathbb{E}_{64}$. All `deposit()` inflows land directly in $C_u$, rather than auto-entering any strategy.
   - Legacy 3-Bucket Liquid Positions: $\mathbf{b}_u = (b_{u,0}, b_{u,1}, b_{u,2}) \in \mathbb{E}_{64}^3$ representing Savings ($0$), Investments ($1$), and Spending ($2$).
2. **Isolated Multi-Strategy Layer:**
   - Up to $M = 8$ independent strategy slots indexed by $s \in \{0, \dots, 7\}$.
   - Each active slot $s$ tracks its encrypted allocated principal $A_{u,s} \in \mathbb{E}_{64}$ and an encrypted 3-bucket allocation vector $\mathbf{b}_{u,s} = (b_{u,s,0}, b_{u,s,1}, b_{u,s,2}) \in \mathbb{E}_{64}^3$.
   - The vault maintains the encrypted aggregate allocation $A_u^{\text{tot}} \in \mathbb{E}_{64}$.

We define the vault's **Liquid Balance** $L_u$ and **Total Confidential Equity** $E_u$ as:

$$L_u = C_u + b_{u,0} + b_{u,1} + b_{u,2} \tag{1}$$

$$E_u = L_u + A_u^{\text{tot}} \tag{2}$$

In `KovaVault`, sums are evaluated with an uninitialized-handle skip optimization (`_addOpt`) to minimize Homomorphic Compute Units (HCUs) when a slot or bucket has never been written.

### 3.1 Fund Movement Transitions

Let $x \in \mathbb{E}_{64}$ be a user-supplied encrypted amount with a verified ZK input proof.

- **Deposit (`deposit`):** Transfers $x$ from user $u$ to the vault via ERC-7984 and updates:
$$C_u' = C_u + x, \qquad E_u' = E_u + x \tag{3}$$

- **Allocate to Strategy (`allocateToStrategy`):** Moves encrypted funds from Vault Cash into active slot $s$ without external token transfers. Define the safe transfer amount:
$$\tilde{x} = \operatorname{Select}(x \le C_u,\; x,\; 0) \tag{4}$$
Then:
$$C_u' = C_u - \tilde{x}, \qquad A_u^{\text{tot}\prime} = A_u^{\text{tot}} + \tilde{x}, \qquad A_{u,s}' = A_{u,s} + \tilde{x} \tag{5}$$
$$\mathbf{b}_{u,s}' = \mathbf{b}_{u,s} + \mathcal{T}(\tilde{x},\, w_{u,s,0},\, w_{u,s,1}) \tag{6}$$
where $\mathcal{T}$ is the target allocator defined in Section 4.2. Note that $E_u' = E_u$ identically.

- **Deallocate from Strategy (`deallocateFromStrategy`):** Pulls encrypted funds from slot $s$ back to Vault Cash. Define $\tilde{x} = \operatorname{Select}(x \le A_{u,s},\; x,\; 0)$ and $A_{u,s}' = A_{u,s} - \tilde{x}$. Then:
$$A_u^{\text{tot}\prime} = A_u^{\text{tot}} - \tilde{x}, \qquad C_u' = C_u + \tilde{x}, \qquad \mathbf{b}_{u,s}' = \mathcal{T}(A_{u,s}',\, w_{u,s,0},\, w_{u,s,1}) \tag{7}$$
Again, $E_u' = E_u$ identically.

---

## 4. The Core Mechanism: Branchless Homomorphic Rebalancing

At the heart of Kova is a single mathematical problem: given an encrypted 3-bucket vector $\mathbf{b} = (b_0, b_1, b_2)$ with total value $S = b_0 + b_1 + b_2$, encrypted target weights $\mathbf{w}_{\text{IF}}$, optional encrypted fallback weights $\mathbf{w}_{\text{ELSE}}$, an encrypted drift tolerance $\delta \in [0, D]$, and an optional public oracle price $p$, compute the post-rebalance vector $\mathbf{b}'$ such that:
1. Total value is strictly conserved ($\sum_i b_i' = S$).
2. No arithmetic overflow or underflow can occur.
3. No secret value or branch outcome leaks through control flow or reverts.

### 4.1 Homomorphic Simplex Weight Validation

Because encrypted arithmetic in $\mathbb{E}_{64}$ wraps modulo $2^{64}$, an unchecked weight vector $(w_0, w_1, w_2)$ where $w_0 + w_1 + w_2 \equiv D \pmod{2^{64}}$ could pass a naive sum check while containing huge individual terms that cause silent underflow.

Kova enforces membership in the discrete 2-simplex $\Delta_D = \{(w_0, w_1, w_2) \in \mathbb{Z}_{\ge 0}^3 : w_0 + w_1 + w_2 = D\}$ homomorphically via:

$$V(w_0, w_1, w_2) = (w_0 \le D) \;\wedge\; (w_1 \le D) \;\wedge\; (w_2 \le D) \;\wedge\; (w_0 + w_1 + w_2 = D) \tag{8}$$

Because each $w_i \le 10{,}000$, their sum is bounded by $30{,}000 \ll 2^{64}$, eliminating wrap-around aliasing completely. Weights are then committed branchlessly:

$$w_i' = \operatorname{Select}\!\big(V(w_0, w_1, w_2),\; w_i,\; w_i^{\text{fallback}}\big), \qquad i \in \{0, 1, 2\} \tag{9}$$

where $w^{\text{fallback}}$ is the previously stored valid weight vector (or $(5000, 3000, 2000)$ on first strategy creation, $(10000, 0, 0)$ on first vault split). Drift thresholds are clamped unconditionally via $\delta' = \min(\delta_{\text{raw}}, D)$.

### 4.2 Conservation-Preserving Target Allocator $\mathcal{T}$

Given total encrypted balance $S \in \mathbb{E}_{64}$ and encrypted weights $w_0, w_1 \in [0, D]$, integer division introduces rounding truncation $\lfloor S \cdot w_i / D \rfloor$. To guarantee exact conservation with zero dust leakage and provable underflow immunity, Kova defines $\mathcal{T}(S, w_0, w_1) = (t_0, t_1, t_2)$ sequentially:

$$r_0 = \left\lfloor \frac{S \cdot w_0}{D} \right\rfloor, \qquad r_1 = \left\lfloor \frac{S \cdot w_1}{D} \right\rfloor \tag{10}$$

$$t_0 = \min(r_0,\; S) \tag{11}$$

$$t_1 = \min(r_1,\; S - t_0) \tag{12}$$

$$t_2 = (S - t_0) - t_1 \tag{13}$$

**Proposition 1 (Exact Conservation & Non-Negativity).** *For all $S, r_0, r_1 \in \mathbb{Z}_{2^{64}}$, Equations (11)-(13) satisfy $0 \le t_i \le S$ for $i \in \{0,1,2\}$, neither subtraction underflows in $\mathbb{Z}_{2^{64}}$, and $t_0 + t_1 + t_2 = S$ exactly.*

*Proof.* By (11), $t_0 \le S$, so $S - t_0 \ge 0$ does not underflow. By (12), $t_1 \le S - t_0$, so $(S - t_0) - t_1 \ge 0$ does not underflow. Summing (11)-(13) yields $t_0 + t_1 + ((S - t_0) - t_1) = S$. $\blacksquare$

Any rounding remainder (at most $2$ base units, i.e., $\$0.000002$ cUSDC) is absorbed deterministically into $t_2$, preserving total equity to the last base unit.

### 4.3 Division-Free $L_\infty$ Drift Predicate

To avoid expensive homomorphic division by an encrypted total $S$, Kova measures portfolio drift in the $L_\infty$ norm and cross-multiplies against the basis-point denominator $D$.

First, compute the homomorphic absolute deviation for each bucket:

$$d_i = |b_i - t_i| = \max(b_i, t_i) - \min(b_i, t_i), \qquad i \in \{0, 1, 2\} \tag{14}$$

$$d_{\max} = \max(d_0, d_1, d_2) \tag{15}$$

The strategy's maximum relative drift exceeds the encrypted threshold $\delta / D$ if and only if:

$$\mathbb{I}_{\text{drift}}(\mathbf{b}, \mathbf{t}, \delta) \;=\; \big(d_{\max} \cdot D \;>\; S \cdot \delta\big) \tag{16}$$

Notice that when $S = 0$, $d_{\max} = 0$, so $0 > 0$ evaluates to $0$ (no-op) without requiring a division-by-zero guard.

**Overflow Safety Bound.** For both products in (10) and (16) to remain strictly inside $\mathbb{Z}_{2^{64}}$, it suffices that:

$$S \le S_{\max} = \left\lfloor \frac{2^{64} - 1}{D} \right\rfloor = 1{,}844{,}674{,}407{,}370{,}955 \approx \$1.8446 \times 10^{9}\text{ cUSDC} \tag{17}$$

This constant is encoded directly in `KovaVault` as `MAX_SAFE_BALANCE = type(uint64).max / BPS_DENOMINATOR`.

### 4.4 Encrypted Conditional `IF / ELSE` Oracle Rules

A strategy slot $s$ may attach a conditional price rule over a live Chainlink `IAggregatorV3` feed $a \in \{\text{BNB/USD}, \text{BTC/USD}, \text{ETH/USD}\}$, a comparison operator $\circ \in \{>, <\}$, an encrypted USD-cent trigger price $\tau \in \mathbb{E}_{64}$, and a validated encrypted fallback weight vector $\mathbf{w}_{\text{ELSE}} \in \Delta_D$.

On execution, the contract reads the latest 8-decimal oracle answer $p > 0$ and scales it to 2-decimal USD cents:

$$p_c = \left\lfloor \frac{p}{10^6} \right\rfloor \tag{18}$$

It trivially encrypts $p_c$ into $\mathbb{E}_{64}$ and evaluates the condition homomorphically:

$$\mathbb{I}_{\text{cond}} = \begin{cases} \operatorname{Enc}(p_c) > \tau & \text{if } \circ = \text{GT} \\ \operatorname{Enc}(p_c) < \tau & \text{if } \circ = \text{LT} \end{cases} \tag{19}$$

The active target weight vector is then selected obliviously:

$$\mathbf{w}^* = \operatorname{Select}\!\big(\mathbb{I}_{\text{cond}},\; \mathbf{w}_{\text{IF}},\; \mathbf{w}_{\text{ELSE}}\big) \tag{20}$$

Combining (10)-(16) and (20) yields Kova's unified **Branchless Homomorphic Rebalance Operator**:

$$\mathbf{b}' = \operatorname{Select}\!\Big(\mathbb{I}_{\text{drift}}\!\big(\mathbf{b},\, \mathcal{T}(S, \mathbf{w}^*),\; \delta\big),\; \mathcal{T}(S, \mathbf{w}^*),\; \mathbf{b}\Big) \tag{21}$$

An observer watching the transaction sees the public feed $a$ read and the event `StrategyRebalanced` emitted, but learns neither $\tau$, nor whether $\mathbb{I}_{\text{cond}} = 1$, nor $\mathbf{w}_{\text{IF}}$, nor $\mathbf{w}_{\text{ELSE}}$, nor whether $\mathbb{I}_{\text{drift}} = 1$.

---

## 5. Principal-Guarded Auto-Pay & Spend-Only-Profits

Kova extends the same branchless model to recurring outflows and withdrawal discipline.

### 5.1 Spend-Only-Profits Guard

A vault owner may enable `spendOnlyProfits` and commit an encrypted principal floor $F_u \in \mathbb{E}_{64}$. At the moment of any withdrawal or auto-pay execution, the contract computes total equity $E_u$ via (2) and derives the encrypted spendable profit:

$$P_u = \operatorname{Select}\!\big(E_u > F_u,\; E_u - F_u,\; 0\big) \tag{22}$$

Any requested outflow $x$ is permitted only if $x \le P_u$.

### 5.2 Dual-Source Waterfall Auto-Pay

Each vault supports up to $R = 5$ recurring `AutoPayRule` slots, each storing a plaintext recipient, an encrypted transfer amount $q \in \mathbb{E}_{64}$, and a plaintext interval $\Delta t_r > 0$. When `executeAutoPay(u, r)` is called after $t \ge t_{\text{last},r} + \Delta t_r$, Kova evaluates a strict two-source waterfall:

$$c_{\text{spend}} = (b_{u,2} \ge q) \;\wedge\; \pi_u, \qquad c_{\text{cash}} = (\neg c_{\text{spend}}) \;\wedge\; (C_u \ge q) \;\wedge\; \pi_u \tag{23}$$

where $\pi_u = (q \le P_u)$ if `spendOnlyProfits` is enabled and $\pi_u = 1$ otherwise. The actual debits and transferred amount are:

$$b_{u,2}' = b_{u,2} - \operatorname{Select}(c_{\text{spend}}, q, 0), \qquad C_u' = C_u - \operatorname{Select}(c_{\text{cash}}, q, 0) \tag{24}$$

$$q_{\text{paid}} = \operatorname{Select}(c_{\text{spend}} \vee c_{\text{cash}},\; q,\; 0) \tag{25}$$

The vault then executes `cUSDC.confidentialTransfer(recipient, q_paid)`. Because ERC-7984 supports encrypted zero transfers indistinguishable from non-zero transfers, an insufficient balance or a principal-floor breach never reverts and never leaks the user's solvency to the recipient or public observers.

---

## 6. Blind Keeper Automation & Zero-Leak Telemetry

### 6.1 Access Control & Liveness Registry

Automated execution (`executeBlindRebalance`, `executeStrategyRebalance`, `executeAutoPay`) is guarded by `onlyOwnerOrKeeper(owner)`: a caller is authorized if it is the vault owner $u$, the owner's designated `authorizedKeeper`, or any address when `permissionlessAutomation == true`.

Vaults with an external executor and at least one active task are tracked in an $O(1)$ swap-and-pop array `_automatedVaults`. Keepers discover due work via pure view functions:
- `checkVaultAutomation(owner)`: returns the next due ABI-encoded call payload across vault rebalance, auto-pay rules, and strategy slots.
- `checkAllStrategies(owner)`: returns an 8-bit bitmask $m \in [0, 255]$ where bit $s$ is set iff strategy slot $s$ is due for execution.

### 6.2 Zero-Leak Event Schema

Every state mutation in `KovaVault` emits a single uniform event:

```solidity
event VaultEvent(bytes32 indexed vaultHash, uint8 indexed eventType, uint64 timestamp);
```

where `vaultHash` is a domain-separated pseudonymous identifier:

$$\text{vaultHash}(u) = \operatorname{keccak256}\!\big(\text{"KOVA\_VAULT\_V1"} \;\|\; \text{chainId} \;\|\; \text{address(this)} \;\|\; u\big) \tag{26}$$

No event ever emits token amounts, bucket balances, weight vectors, oracle prices, or branch outcomes. Off-chain notification relays (such as Kova's Telegram alert bot) subscribe strictly to `VaultEvent` logs by `vaultHash` and deliver human-readable status updates without ever possessing decryption keys or observing plaintext values.

---

## 7. Formal Invariants, Safety Bounds & Known Limitations

We verify Kova's core properties via 18 automated Hardhat FHEVM tests (including 5 formal invariant and property-test suites in `KovaVault.invariants.test.ts`).

| ID | Invariant | Formal Statement | Enforcement Mechanism |
| :--- | :--- | :--- | :--- |
| **I1** | Conservation of Equity | For all internal operations (`allocate`, `deallocate`, `split`, `rebalance`), $E_u' = E_u$. | Sequential clamping $\mathcal{T}$ (Prop. 1) and matched add/sub updates. |
| **I2** | Strategy-Sum Consistency | $A_u^{\text{tot}} = \sum_{s=0}^{7} A_{u,s}$ and $\forall s,\; \sum_{i=0}^{2} b_{u,s,i} = A_{u,s}$. | Single-path updates in `allocateToStrategy`, `deallocateFromStrategy`, and `executeStrategyRebalance`. |
| **I3** | Simplex Weight Validity | Every stored target and `ELSE` weight vector satisfies $w_i \le D$ and $\sum_i w_i = D$. | Homomorphic predicate $V$ in Eq. (8)-(9). |
| **I4** | Underflow-Free Operations | No subtraction in $\mathbb{E}_{64}$ can wrap below $0$ on any valid or adversarial input. | $\operatorname{Select}(x \le \text{bal}, x, 0)$ guards + Prop. 1 clamping. |
| **I5** | Principal Floor Integrity | When `spendOnlyProfits == true`, no withdrawal or auto-pay reduces $E_u$ below $F_u$. | Eq. (22)-(25) with $E_u$ computed across both Vault Cash and all strategies. |
| **I6** | Constant Control Flow | Execution path and revert behavior are independent of all ciphertext values. | Zero plaintext `if` branches on decrypted values; zero FHE decryption inside state transitions. |

### 7.1 Documented Domain Bounds & Limitations

In the interest of protocol rigor, we note three explicit boundaries of the v4 implementation:
1. **64-Bit Balance Ceiling ($S_{\max}$):** Fixed-point multiplication `total * BPS_DENOMINATOR` is safe up to `MAX_SAFE_BALANCE` ($\approx \$1.8446\text{B}$ cUSDC). Institutional vaults exceeding $\$1.84\text{B}$ in a single slot would require upgrading internal accumulators to `euint128` at higher HCU cost.
2. **Vault-Wide Permissionless Flag:** Calling `createOrUpdateStrategy` updates `v.permissionlessAutomation` at the vault level rather than per strategy slot, so all automated strategies in one vault share the same keeper access policy.
3. **Oracle Downcast Assumption:** Scaling Chainlink's 8-decimal `int256` price via `uint64(uint256(answer) / 1e6)` assumes any positive real-world asset price fits below $1.84 \times 10^{17}$ USD (`$184` quadrillion), which holds for all production Chainlink feeds but should be guarded with an explicit upper-bound check if untrusted custom feeds are ever enabled.

---

## 8. Reference Architecture & Live Deployment

```mermaid
flowchart LR
    U["User Wallet + Zama FHE SDK"] -->|"ZK-encrypted euint64"| V["KovaVault v4"]
    V <-->|"ERC-7984 confidentialTransfer"| C["ConfidentialUSDC (cUSDC)"]
    O["Chainlink Price Feeds (BNB / BTC / ETH)"] -->|"8-dec USD price"| V
    K["Blind Keeper Network"] -->|"checkVaultAutomation / execute*"| V
    V -->|"VaultEvent(vaultHash, type, ts)"| T["Zero-Leak Alert Bot"]
```

### Live BNB Smart Chain Testnet Deployment (Chain ID 97)

| Component | Address | Role |
| :--- | :--- | :--- |
| `TestUSDC` | `0xE656D84d5F390A42372DFdbe74360652e767B3C5` | Underlying 6-decimal ERC-20 testnet asset |
| `ConfidentialUSDC` | `0x52eFc05c8701cB1772b7F50329C45486dC31fE03` | ERC-7984 confidential token wrapper (`cUSDC`) |
| `KovaVault` (v4) | `0x80DbbE2360dFa1a3140534d1Bc5fAF8BC54B00e5` | Core two-layer vault, conditional `IF / ELSE` engine, and Auto-Pay |
| Chainlink `BNB/USD` | `0x2514895c72f50D8bd4B4F9b1110F0D6bD2c97526` | Live oracle feed (`CONDITION_ASSET_BNB = 1`) |
| Chainlink `BTC/USD` | `0x5741306c21795FdCBb9b265Ea0255F499DFe515C` | Live oracle feed (`CONDITION_ASSET_BTC = 2`) |
| Chainlink `ETH/USD` | `0x143db3CEEfbdfe5631aDD3E50f7614B6ba708BA7` | Live oracle feed (`CONDITION_ASSET_ETH = 3`) |

---

## References

1. Hayden Adams, Noah Zinsmeister, Moody Salem, River Keefer, and Dan Robinson. *Uniswap v3 Core*. March 2021. https://uniswap.org/whitepaper-v3.pdf
2. Michael Egorov. *StableSwap: Efficient Mechanism for Stablecoin Liquidity*. November 2019. https://classic.curve.fi/files/stableswap-paper.pdf
3. Zama. *fhEVM: Confidential Smart Contracts on Ethereum using Fully Homomorphic Encryption*. https://docs.zama.ai/fhevm
4. OpenZeppelin & Zama. *ERC-7984: Confidential Fungible Token Standard*. https://eips.ethereum.org/EIPS/eip-7984
5. Chainlink. *Decentralized Data Feeds (AggregatorV3Interface)*. https://docs.chain.link/data-feeds
