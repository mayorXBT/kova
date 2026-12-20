export type DocGroupId =
  | "overview"
  | "confidentiality"
  | "autopilot"
  | "developers";

export interface DocHeading {
  readonly id: string;
  readonly text: string;
  readonly level: 2 | 3;
}

export type DocCalloutVariant = "note" | "warning" | "tip";

export type DocCodeLanguage = "solidity" | "bash" | "typescript" | "json" | "text";

export type DocBlock =
  | {
      readonly kind: "paragraph";
      readonly text: string;
    }
  | {
      readonly kind: "heading";
      readonly id: string;
      readonly level: 2 | 3;
      readonly text: string;
    }
  | {
      readonly kind: "callout";
      readonly variant: DocCalloutVariant;
      readonly title: string;
      readonly body: string;
    }
  | {
      readonly kind: "code";
      readonly language: DocCodeLanguage;
      readonly filename?: string;
      readonly code: string;
    }
  | {
      readonly kind: "table";
      readonly caption?: string;
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | {
      readonly kind: "steps";
      readonly items: readonly {
        readonly title: string;
        readonly body: string;
        readonly code?: string;
      }[];
    }
  | {
      readonly kind: "list";
      readonly ordered?: boolean;
      readonly items: readonly string[];
    };

export interface DocPage {
  readonly slug: string;
  readonly href: string;
  readonly group: DocGroupId;
  readonly groupLabel: string;
  readonly title: string;
  readonly shortTitle: string;
  readonly description: string;
  readonly blocks: readonly DocBlock[];
}

export interface DocNavGroup {
  readonly id: DocGroupId;
  readonly label: string;
  readonly items: readonly {
    readonly slug: string;
    readonly href: string;
    readonly title: string;
  }[];
}

export const DOC_PAGES: readonly DocPage[] = [
  {
    slug: "introduction",
    href: "/docs",
    group: "overview",
    groupLabel: "Overview",
    title: "Introduction",
    shortTitle: "Introduction",
    description:
      "Public blockchains broadcast your salary, rent, and rebalance triggers to anyone with BscScan. Kova runs those rules inside Zama FHE ciphertexts on BNB Chain.",
    blocks: [
      {
        kind: "paragraph",
        text: "Put your paycheck into a normal smart contract on BNB Chain and every stranger can read it. Open BscScan, paste your address, and your savings rate, rent bill, and portfolio drift sit in plain sight. Worse, MEV bots watch those public balances and trade ahead of every rebalance you schedule.",
      },
      {
        kind: "paragraph",
        text: "Most people assume you have to pick one of two bad options. Keep your money in a bank that hides your balances but holds your keys, or put it onchain where every wallet tracker can inspect your net worth. That tradeoff existed only because the EVM could not do math on encrypted numbers.",
      },
      {
        kind: "heading",
        id: "what-kova-does",
        level: 2,
        text: "What Kova actually changes",
      },
      {
        kind: "paragraph",
        text: "Kova is a personal vault on BNB Chain built by Ghoste Trade Labs (Colosseum privacy track winner, coming to `kova.ghoste.trade`). You wrap `TestUSDC` into ERC-7984 `cUSDC` and deposit it into `KovaVault` v3 (`0x9432630422c764D1642786C56d45647ab1f33bb0`). Your vault runs on a clean 2-layer design: deposits land in encrypted Vault Cash (`unallocatedCash`), and you allocate funds from there into up to 8 independent encrypted strategies (`MAX_STRATEGIES = 8`). Every balance, target weight, drift threshold, bill amount, and principal floor lives onchain as a Zama FHE `euint64` ciphertext.",
      },
      {
        kind: "paragraph",
        text: "Think of it like a locked drop box with gloves built into the glass. You park encrypted Vault Cash, move portions into separate strategies, let keepers rebalance each strategy against its hidden drift threshold, pull cash back anytime, and pay recurring bills while the numbers stay sealed. Nobody on BscScan, no RPC node, and not even the autonomous keeper calling the function can read a single dollar figure.",
      },
      {
        kind: "callout",
        variant: "note",
        title: "Encryption happens onchain, not in a backend database",
        body: "Kova does not hide balances behind a private server. Ciphertexts live in `KovaVault` v3 (`0x9432630422c764D1642786C56d45647ab1f33bb0`) storage on BNB Smart Chain Testnet (`chainId: 97`), and Zama's live Chain 97 FHEVM coprocessor computes directly on them. Inspect the v3 deployment at tx `0xebbba376c8c4502666ce5185a57a4cdb64560e14534085a3fc4f06f187f6734b`.",
      },
      {
        kind: "heading",
        id: "four-vault-modules",
        level: 2,
        text: "Five rules, zero public numbers",
      },
      {
        kind: "paragraph",
        text: "A personal vault needs liquid cash, independent strategies, and automated guardrails. Kova puts all five in one non-custodial contract:",
      },
      {
        kind: "table",
        headers: ["Module", "What stays encrypted", "Who can trigger it"],
        rows: [
          [
            "Vault Cash & Multi-Strategy",
            "`unallocatedCash`, `totalStrategyAllocated`, and up to 8 strategy allocations and weights",
            "Owner (`deposit`, `createOrUpdateStrategy`, `allocateToStrategy`, `deallocateFromStrategy`, `withdraw(3, ...)`)",
          ],
          [
            "Private Salary Splitter",
            "Bucket balances and target weights (`10_000` bps total)",
            "Owner on `configureSplit` and `executePrivateSplit`",
          ],
          [
            "Blind Rebalancing",
            "Per-strategy and vault `driftThresholdBps` and whether drift tripped",
            "Owner, authorized keeper, or any keeper via `executeStrategyRebalance` or `executeBlindRebalance`",
          ],
          [
            "Recurring Auto-Pay",
            "Transfer amount (`euint64`) for up to 5 scheduled bills",
            "Owner, authorized keeper, or permissionless keeper after interval",
          ],
          [
            "Spend-Only-Profits",
            "Principal floor (`principalFloor`) and spendable profit margin across total equity",
            "Checked automatically on withdraw and Auto-Pay",
          ],
        ],
      },
      {
        kind: "heading",
        id: "live-bsc-integrations",
        level: 2,
        text: "Live BSC Testnet swaps and market data",
      },
      {
        kind: "paragraph",
        text: "Alongside the encrypted vault, `/app` talks directly to live BNB Smart Chain Testnet contracts and real market feeds. You can wrap `tBNB` to official `WBNB` (`0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd`) and swap `tBNB`, `USDT`, and `BUSD` through the PancakeSwap V2 Testnet Router (`0x9ac64cc6e4415144c455bd8e4837fea55603e5c3`) with live `getAmountsOut` quotes and 2% slippage protection. Watchlist prices, strategy backtests, and 3M BNB/BTC benchmarks load real Binance prices and 365-day klines from `/api/market` with zero synthetic curves or mock balances.",
      },
      {
        kind: "heading",
        id: "why-not-mixers",
        level: 2,
        text: "Why FHE instead of a mixer or a zero-knowledge pool",
      },
      {
        kind: "paragraph",
        text: "Privacy pools hide who sent a lump sum. They are poor at running ongoing rules. If you want a contract to check whether your Investment bucket drifted 5% past target and move only the difference, the contract has to compare live numbers. A mixer cannot inspect what sits inside its note without you pulling the funds out.",
      },
      {
        kind: "paragraph",
        text: "Zama FHE lets `KovaVault` run `FHE.add`, `FHE.sub`, `FHE.mul`, `FHE.div`, `FHE.gt`, and `FHE.select` directly on encrypted `euint64` values. Your funds stay in your own vault, your wallet stays non-custodial, and a third-party keeper can fire your automation without learning your balance.",
      },
      {
        kind: "paragraph",
        text: "Start with the [Quickstart](/docs/quickstart) to mint `TestUSDC`, wrap into `cUSDC`, and run your first encrypted deposit on BSC Testnet.",
      },
    ],
  },
  {
    slug: "quickstart",
    href: "/docs/quickstart",
    group: "overview",
    groupLabel: "Overview",
    title: "Quickstart",
    shortTitle: "Quickstart",
    description:
      "Mint TestUSDC on BSC Testnet, wrap into ERC-7984 cUSDC, deposit into Vault Cash, allocate to encrypted strategies, and flip between Public and Owner views in four steps.",
    blocks: [
      {
        kind: "paragraph",
        text: "You can run the full Kova flow on BNB Smart Chain Testnet (`chainId: 97`) in under five minutes. You need a browser wallet with a small amount of `tBNB` for gas. Everything else, including test stablecoins and live PancakeSwap V2 testnet swaps, connects straight to deployed Chain 97 contracts.",
      },
      {
        kind: "callout",
        variant: "tip",
        title: "Real market data loads before you connect",
        body: "Open `/app` without connecting a wallet to inspect live Binance prices, 365-day strategy backtests, and the vault interface. Connect a wallet on BSC Testnet (`chainId: 97`) to mint `TestUSDC`, encrypt inputs with `@zama-fhe/relayer-sdk@0.4.1`, and send real onchain transactions.",
      },
      {
        kind: "heading",
        id: "four-step-setup",
        level: 2,
        text: "Four steps from faucet to encrypted vault",
      },
      {
        kind: "steps",
        items: [
          {
            title: "Mint TestUSDC from the faucet",
            body: "Call `faucet(amount)` on `TestUSDC` (`0xE656D84d5F390A42372DFdbe74360652e767B3C5`) or click Faucet inside `/app`. `TestUSDC` uses 6 decimals, so `1_000_000_000` equals 1,000 USDC. The faucet caps each call at 10,000,000 USDC.",
          },
          {
            title: "Wrap into ERC-7984 cUSDC and approve KovaVault v3",
            body: "Approve `ConfidentialUSDC` (`0x52eFc05c8701cB1772b7F50329C45486dC31fE03`) to spend your `TestUSDC`, then call `wrap(yourAddress, amount)`. Wrapping converts plain ERC-20 tokens into encrypted `cUSDC` balances. Next, call `setOperator(0x9432630422c764D1642786C56d45647ab1f33bb0, until)` so `KovaVault` v3 can pull encrypted deposits on your behalf.",
          },
          {
            title: "Deposit to Vault Cash, create a strategy, and allocate",
            body: "Call `deposit(encAmount, proof)` to land `cUSDC` in encrypted Vault Cash (`unallocatedCash`) without locking into a strategy upfront. Next, create up to 8 independent strategies (`MAX_STRATEGIES = 8`) with `createOrUpdateStrategy` in 1 single shared-proof transaction packing 3 encrypted bucket weights plus `driftThresholdBps`, along with a cadence of at least 60 seconds (`MIN_REBALANCE_CADENCE = 60`, default `3600`). Move funds from Vault Cash into any strategy with `allocateToStrategy(strategyId, encAmount, proof)`, pull funds back to Vault Cash with `deallocateFromStrategy(strategyId, encAmount, proof)`, or withdraw Vault Cash via `withdraw(3, encAmount, proof)`. Your browser loads `/wasm/tfhe_bg.wasm` and `/wasm/kms_lib_bg.wasm` and encrypts inputs via `encryptUint64Batch` and `encryptUint64` against `https://relayer.testnet.zama.org`.",
          },
          {
            title: "Flip between Public Explorer View and Owner View",
            body: "Click the visibility switch in the header. Public Explorer View displays the raw `0x...` ciphertext handles visible on BscScan. Owner View asks your wallet for an EIP-712 `UserDecryptRequestVerification` signature so the Zama KMS re-encrypts your handles under an ephemeral browser keypair.",
          },
        ],
      },
      {
        kind: "heading",
        id: "testnet-contract-map",
        level: 2,
        text: "Deployed BSC Testnet addresses",
      },
      {
        kind: "paragraph",
        text: "All three Kova contracts are live on BSC Testnet (`chainId: 97`) and recorded in `contracts/deployments/bscTestnet.json`.",
      },
      {
        kind: "table",
        headers: ["Contract", "Role", "BSC Testnet Address"],
        rows: [
          [
            "`TestUSDC`",
            "6-decimal ERC-20 mock stablecoin with public `faucet()`",
            "`0xE656D84d5F390A42372DFdbe74360652e767B3C5`",
          ],
          [
            "`ConfidentialUSDC`",
            "ERC-7984 confidential wrapper (`cUSDC`) wired to Zama Chain 97",
            "`0x52eFc05c8701cB1772b7F50329C45486dC31fE03`",
          ],
          [
            "`KovaVault` (v3)",
            "2-layer Vault Cash + Multi-Strategy confidential vault, splitter, blind rebalancer, and Auto-Pay",
            "`0x9432630422c764D1642786C56d45647ab1f33bb0`",
          ],
        ],
      },
      {
        kind: "heading",
        id: "live-bsc-defi-map",
        level: 2,
        text: "Live BSC Testnet DeFi tokens and router",
      },
      {
        kind: "paragraph",
        text: "Swap and wrap tools inside `/app` use official BSC Testnet liquidity and token contracts:",
      },
      {
        kind: "table",
        headers: ["Asset / Contract", "Purpose", "BSC Testnet Address"],
        rows: [
          [
            "`WBNB`",
            "Official Wrapped BNB (`tBNB -> WBNB` live wrap)",
            "`0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd`",
          ],
          [
            "`PancakeSwap V2 Router`",
            "Live `tBNB <-> USDT <-> BUSD` swaps with `getAmountsOut` + 2% slippage",
            "`0x9ac64cc6e4415144c455bd8e4837fea55603e5c3`",
          ],
          [
            "`USDT` (Chain 97)",
            "BSC Testnet Tether USD",
            "`0x7ef95a0FEE0Dd31b22626fA2e10Ee6A223F8a684`",
          ],
          [
            "`BUSD` (Chain 97)",
            "BSC Testnet Binance USD",
            "`0x78867BbEeF44f2326bF8DDd1941a4439382EF2A7`",
          ],
          [
            "`USDC` (Chain 97)",
            "BSC Testnet USD Coin",
            "`0x64544969ed7EBf5f083679233325356EbE738930`",
          ],
        ],
      },
      {
        kind: "heading",
        id: "run-locally",
        level: 2,
        text: "Run the contracts and tests locally",
      },
      {
        kind: "paragraph",
        text: "If you want to inspect every state transition in Hardhat's FHEVM mock before touching testnet, clone the repo and run the test suite. All 12 tests cover encrypted Vault Cash deposits, splits, blind rebalances, recurring bills, profit floors, Solodit audit regressions, permissionless automation, the vault discovery registry, multi-strategy allocation and deallocation, and autonomous per-strategy rebalancing.",
      },
      {
        kind: "code",
        language: "bash",
        filename: "terminal",
        code: `cd contracts
npm install
npm run compile
npm test`,
      },
      {
        kind: "paragraph",
        text: "You should see 12/12 passing tests. Next, read [Architecture](/docs/architecture) to see how ciphertexts move from your browser to BNB Chain, the autonomous keeper, and Telegram.",
      },
    ],
  },
  {
    slug: "architecture",
    href: "/docs/architecture",
    group: "overview",
    groupLabel: "Overview",
    title: "Architecture",
    shortTitle: "Architecture",
    description:
      "How KovaVault v3 splits funds into a 2-layer Vault Cash and Multi-Strategy architecture across @zama-fhe/relayer-sdk, ConfidentialUSDC, the autonomous keeper, VaultEvent logs, and @KovaZAMAbot.",
    blocks: [
      {
        kind: "paragraph",
        text: "Most privacy designs fail at the seams. A contract encrypts balances cleanly, then leaks the exact dollar amount in an event log, a keeper log, a Telegram webhook, or a revert message. Kova's architecture keeps every seam shut from the browser WASM call all the way to the alert on your phone.",
      },
      {
        kind: "heading",
        id: "two-layer-vault-cash",
        level: 2,
        text: "2-layer Vault Cash and Multi-Strategy model",
      },
      {
        kind: "paragraph",
        text: "`KovaVault` v3 separates liquid deposits from active portfolio rules into two encrypted layers. Layer 1 is Vault Cash (`unallocatedCash`): calling `deposit()` pulls `cUSDC` into `unallocatedCash` instead of locking you into one strategy immediately. You can withdraw Vault Cash at any time via `withdraw(3, encAmount, proof)`.",
      },
      {
        kind: "paragraph",
        text: "Layer 2 holds up to `MAX_STRATEGIES = 8` independent encrypted strategies (`strategyId` `0..7`). You create or update a strategy in 1 single shared-proof transaction via `createOrUpdateStrategy`, move encrypted funds from Vault Cash into any strategy with `allocateToStrategy(strategyId, encAmount, proof)`, pull funds back to Vault Cash with `deallocateFromStrategy(strategyId, encAmount, proof)`, and let keepers rebalance each strategy independently via `executeStrategyRebalance(owner, strategyId)`.",
      },
      {
        kind: "heading",
        id: "end-to-end-flow",
        level: 2,
        text: "End-to-end data flow",
      },
      {
        kind: "paragraph",
        text: "Every write follows the same five-hop path. Plaintext numbers exist only inside your browser before encryption and inside your browser after EIP-712 `userDecrypt`.",
      },
      {
        kind: "code",
        language: "text",
        filename: "kova-data-flow.txt",
        code: `[1] Browser Wallet + @zama-fhe/relayer-sdk@0.4.1
      Loads /wasm/tfhe_bg.wasm & /wasm/kms_lib_bg.wasm (thread: 0)
      Relayer: https://relayer.testnet.zama.org (Gateway Chain 10901)
      encryptUint64 / encryptUint64Batch -> (externalEuint64 handles, inputProof)
      Signs EIP-712 UserDecryptRequestVerification for instance.userDecrypt()
          |
          v
[2] ConfidentialUSDC (ERC-7984 cUSDC, 0x52eFc05c8701cB1772b7F50329C45486dC31fE03)
      Wraps ERC-20 TestUSDC -> encrypted euint64 balances
      Transfers ciphertexts via confidentialTransferFrom / confidentialTransfer
          |
          v
[3] KovaVault v3 (0x9432630422c764D1642786C56d45647ab1f33bb0)
      Layer 1: Encrypted Vault Cash (unallocatedCash, withdraw(3, ...))
      Layer 2: Up to 8 encrypted strategies (createOrUpdateStrategy, allocate/deallocate)
      Verifies proofs via Zama Chain 97 Coprocessor (InputVerifier + FHEVMExecutor)
      Runs branchless FHE.add / FHE.sub / FHE.mul / FHE.div / FHE.select
      Grants ACL via FHE.allowThis(handle) and FHE.allow(handle, owner)
      Tracks opt-in automated vaults in _automatedVaults for keeper discovery
          |
          v
[4] Autonomous Keeper (bot/src/keeper.ts) + VaultEvent Logs
      Polls getAutomatedVaults(), checkVaultAutomation(), checkAllStrategies(),
      and checkStrategyRebalance() every 15s
      Simulates with call + estimateGas, submits execPayload sequentially
      Vault emits VaultEvent(bytes32 indexed vaultHash, uint8 eventType, uint64 timestamp)
          |
          v
[5] @KovaZAMAbot (grammy + viem watcher, 5s poll)
      Matches vaultHash -> Telegram chatId in bot/data/links.json
      Sends plain status alert + BscScan tx link (zero amounts, zero addresses)`,
      },
      {
        kind: "heading",
        id: "browser-sdk-and-relayer",
        level: 2,
        text: "Client-side WASM encryption and shared proofs",
      },
      {
        kind: "paragraph",
        text: "Inside `web/src/hooks/useZamaClient.ts`, Kova lazily initializes `@zama-fhe/relayer-sdk@0.4.1` using bundled `/wasm/tfhe_bg.wasm` and `/wasm/kms_lib_bg.wasm` with `thread: 0` so it works reliably across standard browser security headers. Single-value calls like `deposit`, `withdraw`, `allocateToStrategy`, `deallocateFromStrategy`, `configureAutomation`, and `setSpendOnlyProfits` call `encryptUint64`.",
      },
      {
        kind: "paragraph",
        text: "`createOrUpdateStrategy` takes four encrypted values (`weight0Bps`, `weight1Bps`, `weight2Bps`, and `driftThresholdBps`) alongside one `inputProof`, and `configureSplit` takes three encrypted weights with one `inputProof`. Calling `encryptUint64` separately for each value would produce separate proofs and fail onchain. Instead, `useZamaClient` exposes `encryptUint64Batch`, which packs all `uint64` values into a single `createEncryptedInput` builder and returns handles bound to one shared ZKPoK `inputProof`.",
      },
      {
        kind: "heading",
        id: "coprocessor-wiring",
        level: 2,
        text: "Network-aware FHEVM coprocessor wiring",
      },
      {
        kind: "paragraph",
        text: "Smart contracts do not run lattice cryptography directly inside EVM opcodes. They pass symbolic ciphertext handles to Zama's coprocessor contracts and let the coprocessor evaluate the FHE circuit offchain with cryptographic verification. `KovaFHEConfig.sol` wires the live Chain 97 coprocessor addresses automatically in the constructor when `block.chainid == 97`.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/config/KovaFHEConfig.sol",
        code: `abstract contract KovaFHEConfig {
    uint256 private constant BSC_TESTNET_CHAIN_ID = 97;
    uint256 private constant ZAMA_TESTNET_PROTOCOL_ID = 10001;

    constructor() {
        if (block.chainid == BSC_TESTNET_CHAIN_ID) {
            FHE.setCoprocessor(_getBscTestnetCoprocessorConfig());
        } else {
            FHE.setCoprocessor(ZamaConfig.getEthereumCoprocessorConfig());
        }
    }

    function _getBscTestnetCoprocessorConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,
            CoprocessorAddress: 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,
            KMSVerifierAddress: 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB
        });
    }
}`,
      },
      {
        kind: "paragraph",
        text: "Because `KovaFHEConfig` checks `block.chainid`, the exact same compiled bytecode runs on Hardhat's local FHE mock (`chainId: 31337`), Ethereum Sepolia, and BNB Smart Chain Testnet (`chainId: 97`). You do not maintain separate contract builds per chain.",
      },
      {
        kind: "heading",
        id: "token-boundary",
        level: 2,
        text: "Why KovaVault speaks ERC-7984 instead of ERC-20",
      },
      {
        kind: "paragraph",
        text: "If `KovaVault` accepted plain ERC-20 USDC directly, the deposit transaction would emit a public `Transfer(owner, vault, 5000000000)` event. Everyone on BscScan would know you deposited $5,000 before FHE even started. Wrapping into OpenZeppelin's `ERC7984ERC20Wrapper` (`ConfidentialUSDC`) moves the public boundary out of the vault. Once your balance is `cUSDC`, every deposit, withdrawal, and Auto-Pay transfer moves an encrypted `euint64` handle.",
      },
      {
        kind: "callout",
        variant: "warning",
        title: "Wrapping and unwrapping are public events",
        body: "When you call `cUSDC.wrap(user, amount)`, the underlying `TestUSDC` transfer is visible on BscScan. Wrap in clean round chunks ahead of time if you want to separate your wrap size from your vault activity.",
      },
      {
        kind: "heading",
        id: "acl-and-transient-permissions",
        level: 2,
        text: "Persistent vs. transient FHE permissions",
      },
      {
        kind: "paragraph",
        text: "Zama's Access Control List (`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`) decides who can compute on or decrypt a ciphertext handle. `KovaVault` uses two distinct permission scopes. When it stores a new bucket balance, it calls `FHE.allowThis(handle)` so future vault functions can use it, and `FHE.allow(handle, owner)` so only the owner can decrypt it. When it passes a transfer amount to `ConfidentialUSDC`, it calls `FHE.allowTransient(amount, address(cUSDC))`, which expires when the transaction finishes.",
      },
      {
        kind: "paragraph",
        text: "Keepers never appear in `FHE.allow`. They can pay gas and trigger `executeStrategyRebalance`, `executeBlindRebalance`, or `executeAutoPay`, and the ACL refuses to let them decrypt a single handle. See [What Stays Encrypted](/docs/confidentiality) for the field-by-field breakdown.",
      },
    ],
  },
  {
    slug: "confidentiality",
    href: "/docs/confidentiality",
    group: "confidentiality",
    groupLabel: "Confidentiality",
    title: "What Stays Encrypted",
    shortTitle: "What Stays Encrypted",
    description:
      "An exact field-by-field audit of every encrypted handle, public automation flag, BscScan view, and Zama ACL rule inside KovaVault.",
    blocks: [
      {
        kind: "paragraph",
        text: "Vague privacy claims are worthless. Either you know which storage slots are encrypted and which ones are plain, or you are guessing. Below is the exact inventory of every field in `KovaVault.sol`, what an observer on BscScan sees, and who holds decrypt rights.",
      },
      {
        kind: "heading",
        id: "confidentiality-matrix",
        level: 2,
        text: "Storage and event confidentiality matrix",
      },
      {
        kind: "table",
        caption: "Exact onchain visibility of every field in KovaVault.sol",
        headers: ["Field", "Solidity Type", "What BscScan Sees", "Who Can Decrypt"],
        rows: [
          [
            "`unallocatedCash`, `totalStrategyAllocated`",
            "`euint64`",
            "Opaque 32-byte ciphertext handles for Vault Cash and total strategy allocation",
            "Owner (`FHE.allow`) + `KovaVault` (`FHE.allowThis`)",
          ],
          [
            "`StrategyPosition` (`allocatedBalance`, `buckets[0..2]`, `targetWeightsBps[0..2]`, `driftThresholdBps`)",
            "`euint64`",
            "Opaque 32-byte handles per strategy (`strategyId` `0..7`)",
            "Owner + `KovaVault`",
          ],
          [
            "`savings`, `investments`, `spending`",
            "`euint64`",
            "Opaque 32-byte ciphertext handle (`0x9f3a...c18b`)",
            "Owner (`FHE.allow`) + `KovaVault` (`FHE.allowThis`)",
          ],
          [
            "`totalDeposited`",
            "`euint64`",
            "Opaque 32-byte ciphertext handle",
            "Owner + `KovaVault`",
          ],
          [
            "`targetWeightsBps[0..2]`",
            "`euint64[3]`",
            "Three 32-byte handles; ratio is hidden",
            "Owner + `KovaVault`",
          ],
          [
            "`driftThresholdBps`",
            "`euint64`",
            "32-byte handle; MEV bots cannot predict rebalance trigger",
            "Owner + `KovaVault`",
          ],
          [
            "`principalFloor`",
            "`euint64`",
            "32-byte handle; protected principal stays hidden",
            "Owner + `KovaVault`",
          ],
          [
            "`AutoPayRule.amount`",
            "`euint64`",
            "32-byte handle; bill size is hidden on config and payout",
            "Owner + `KovaVault` (recipient decrypts own `cUSDC` balance)",
          ],
          [
            "`shouldRebalance`, `canWithdraw`, `canPay`",
            "`ebool` (ephemeral)",
            "Never stored or branched on; resolved inside `FHE.select`",
            "Nobody (transient inside tx)",
          ],
          [
            "`authorizedKeeper`, `splitConfigured`, `rebalanceConfigured`, `spendOnlyProfits`",
            "`address`, `bool`",
            "Public configuration flags (which modules are turned on)",
            "Public",
          ],
          [
            "`autoRebalanceEnabled`, `permissionlessAutomation`, `rebalanceCadenceSeconds`, `lastRebalanceAt`, `activeAutoPayCount`, `activeStrategyCount`",
            "`bool`, `uint64`, `uint8`",
            "Public automation schedule so keepers can call `checkVaultAutomation(owner)` and `checkAllStrategies(owner)`",
            "Public",
          ],
          [
            "`StrategyPosition` (`cadenceSeconds`, `lastRebalanceAt`, `autoRebalanceEnabled`, `active`)",
            "`uint64`, `bool`",
            "Public per-strategy schedule metadata so keepers can call `checkStrategyRebalance(owner, strategyId)`",
            "Public",
          ],
          [
            "`AutoPayRule.recipient`, `intervalSeconds`, `lastPaidAt`, `active`",
            "`address`, `uint64`, `bool`",
            "Public schedule cadence and payee address; amount stays encrypted",
            "Public",
          ],
          [
            "`VaultEvent` log",
            "`(bytes32 vaultHash, uint8 eventType, uint64 timestamp)`",
            "Pseudonymous hash, event code `1..13`, and block timestamp",
            "Public metadata only; zero amounts or wallet addresses",
          ],
        ],
      },
      {
        kind: "heading",
        id: "why-branchless-matters",
        level: 2,
        text: "Why Kova avoids reverts on encrypted checks",
      },
      {
        kind: "paragraph",
        text: "Suppose you try to withdraw 150 `cUSDC` when Spend-Only-Profits allows only 100 `cUSDC`. If the contract reverted with `InsufficientProfit`, anyone watching BscScan would learn that your profit is less than 150. Repeat that a few times and an observer narrows down your balance by binary search.",
      },
      {
        kind: "paragraph",
        text: "Instead, `KovaVault` computes an encrypted boolean `canWithdraw` and passes it to `FHE.select(canWithdraw, requested, FHE.asEuint64(0))`. The transaction still succeeds, emits the same `VaultEvent`, and transfers an encrypted zero if the check failed. On BscScan, a blocked withdrawal looks identical to a paid one.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `ebool hasBucketBal = FHE.le(requested, bucketBal);
ebool canWithdraw = hasBucketBal;

if (v.spendOnlyProfits) {
    euint64 totalBal = _computeTotalEquity(v);
    euint64 profitAvailable = _computeSpendableProfit(totalBal, _orZero(v.principalFloor));
    canWithdraw = FHE.and(hasBucketBal, FHE.le(requested, profitAvailable));
}

euint64 actualAmount = FHE.select(canWithdraw, requested, FHE.asEuint64(0));`,
      },
      {
        kind: "heading",
        id: "how-decryption-works",
        level: 2,
        text: "Who can decrypt and how EIP-712 proves it",
      },
      {
        kind: "paragraph",
        text: "Calling `getBucketBalances(owner)` returns three `bytes32` handles. Anyone can call that view function, and everyone gets the same opaque hashes. Turning a handle back into a number requires two things: the owner's address must be recorded in Zama's ACL contract (`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`) via `FHE.allow(handle, owner)`, and the owner's wallet must sign an EIP-712 `UserDecryptRequestVerification` message proving they hold the private key.",
      },
      {
        kind: "paragraph",
        text: "The Zama KMS verifier (`0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`) and testnet relayer (`https://relayer.testnet.zama.org`, Gateway Chain `10901`) check the signature and ACL entry, then re-encrypt the value under an ephemeral public key generated inside your browser. Only your local tab holds the ephemeral private key to read the plaintext.",
      },
      {
        kind: "callout",
        variant: "note",
        title: "What remains public on any EVM chain",
        body: "Transaction metadata is still public on BNB Chain. Observers can see which address called `KovaVault`, when they called it, whether a vault opted into `_automatedVaults`, and which `AutoPayRule.recipient` is registered. What they cannot see are your balances, split ratios, drift threshold, principal floor, bill amounts, or whether a blind rebalance moved money.",
      },
    ],
  },
  {
    slug: "privacy-toggle",
    href: "/docs/privacy-toggle",
    group: "confidentiality",
    groupLabel: "Confidentiality",
    title: "Public vs. Owner View",
    shortTitle: "Public vs. Owner View",
    description:
      "How Kova's visibility toggle lets you compare raw BscScan ciphertext handles against EIP-712 decrypted balances live in the UI.",
    blocks: [
      {
        kind: "paragraph",
        text: "Encryption is hard to trust when you cannot see it working. Most privacy apps hide the cryptography behind a spinner and ask you to take their word for it. Kova puts a two-state switch at the top of `/app` so you can flip between what BscScan sees and what you see at any moment.",
      },
      {
        kind: "heading",
        id: "two-modes",
        level: 2,
        text: "Two modes, one underlying state",
      },
      {
        kind: "paragraph",
        text: "The toggle never changes onchain state and never sends a transaction. It changes only how your local browser renders the handles returned by `KovaVault`.",
      },
      {
        kind: "table",
        headers: ["View Mode", "What renders in the UI", "Wallet signature needed?"],
        rows: [
          [
            "Public Explorer View (Encrypted)",
            "Raw 32-byte `euint64` ciphertext handles (`0x9f3a...c18b`) and `VaultEvent` metadata logs",
            "No. This is the exact data anyone can read from BSC Testnet RPC.",
          ],
          [
            "Owner View (Decrypted)",
            "Plaintext USD bucket balances, split percentages, drift threshold, principal floor, and Auto-Pay amounts",
            "Yes. Requires a 1-day EIP-712 `UserDecryptRequestVerification` signature passed to Zama's relayer.",
          ],
        ],
      },
      {
        kind: "heading",
        id: "eip-712-session",
        level: 2,
        text: "How the EIP-712 userDecrypt session works",
      },
      {
        kind: "paragraph",
        text: "When you switch to Owner View on BSC Testnet, `useZamaClient` generates a fresh ephemeral keypair inside `@zama-fhe/relayer-sdk/web`, builds the Zama EIP-712 payload scoped to `KovaVault` and `ConfidentialUSDC` for 1 day, and asks your wallet to sign `UserDecryptRequestVerification`. Signing costs zero gas and sends no transaction.",
      },
      {
        kind: "code",
        language: "typescript",
        filename: "web/src/hooks/useZamaClient.ts",
        code: `const instance = await ensureInstance();
const keypair = instance.generateKeypair();
const startTimestamp = Math.floor(Date.now() / 1000);
const durationDays = 1;

const eip712 = instance.createEIP712(
  keypair.publicKey,
  uniqueContracts,
  startTimestamp,
  durationDays
);

const signature = await signTypedDataAsync({
  domain: {
    name: eip712.domain.name,
    version: eip712.domain.version,
    chainId: Number(eip712.domain.chainId),
    verifyingContract: eip712.domain.verifyingContract,
  },
  types: {
    UserDecryptRequestVerification:
      eip712.types.UserDecryptRequestVerification,
  },
  primaryType: "UserDecryptRequestVerification",
  message: {
    publicKey: eip712.message.publicKey,
    contractAddresses: [...eip712.message.contractAddresses],
    startTimestamp: BigInt(eip712.message.startTimestamp),
    durationDays: BigInt(eip712.message.durationDays),
    extraData: eip712.message.extraData,
  },
});

const clearValues = await instance.userDecrypt(
  nonZeroPairs,
  keypair.privateKey,
  keypair.publicKey,
  signature,
  uniqueContracts,
  userAddress,
  startTimestamp,
  durationDays
);`,
      },
      {
        kind: "paragraph",
        text: "The ephemeral keypair and signature live in React memory for the current tab only. Disconnect your wallet, switch accounts, or close the tab, and the session clears automatically. Kova never writes your decrypted balances or session keys to `localStorage` or any backend server.",
      },
      {
        kind: "heading",
        id: "practical-uses",
        level: 2,
        text: "When to keep Public Explorer View turned on",
      },
      {
        kind: "paragraph",
        text: "Public Explorer View is useful for more than demos. Flip it on before sharing your screen on a call, recording a walkthrough, or triggering a keeper rebalance in a public cafe. You can still deposit, execute splits, and inspect `VaultEvent` logs while every dollar figure on screen stays masked as its real ciphertext handle.",
      },
      {
        kind: "callout",
        variant: "tip",
        title: "Verify every handle yourself",
        body: "Copy any `0x...` ciphertext handle shown in Public Explorer View and compare it against `getUnallocatedCash(yourAddress)`, `getStrategyInfo(yourAddress, strategyId)`, or `getBucketBalances(yourAddress)` on `0x9432630422c764D1642786C56d45647ab1f33bb0` via BscScan. They match byte for byte.",
      },
    ],
  },
  {
    slug: "salary-splitter",
    href: "/docs/salary-splitter",
    group: "autopilot",
    groupLabel: "Vault Autopilot",
    title: "Private Salary Splitter",
    shortTitle: "Private Salary Splitter",
    description:
      "How Kova splits every encrypted deposit across Savings, Investments, and Spending using 10_000 bps Hamilton-rounded weights, shared-proof batch encryption, and plaintext divisors.",
    blocks: [
      {
        kind: "paragraph",
        text: "Most people who earn in crypto know they should divide every paycheck into savings, investments, and spending money. Almost nobody does it consistently because splitting funds manually across wallets takes three transactions and shows the whole chain your exact savings rate. Kova runs that split inside a single encrypted deposit.",
      },
      {
        kind: "heading",
        id: "basis-points-and-hamilton-rounding",
        level: 2,
        text: "Why weights use 10_000 bps and Hamilton rounding",
      },
      {
        kind: "paragraph",
        text: "Inside `KovaVault`, bucket weights are stored in basis points (`BPS_DENOMINATOR = 10_000`), where `10_000` equals 100.00% and `1` equals 0.01%. A 50% / 30% / 20% rule becomes encrypted `euint64` values of `5_000`, `3_000`, and `2_000`, packed together in one `encryptUint64Batch` call so all three handles share one `inputProof`.",
      },
      {
        kind: "paragraph",
        text: "What happens when someone chooses an uneven three-way split like 33.33% / 33.33% / 33.33%? Simple truncation produces `3_333 + 3_333 + 3_333 = 9_999`, which fails the strict `w0 + w1 + w2 == 10_000` check onchain. To prevent that, the client converts fractional percentages to integer basis points with Hamilton (largest-remainder) rounding: floor each weight first, compute `remainder = 10_000 - sum(floors)`, and add `1` bp to the buckets with the largest fractional remainders until the sum hits `10_000` exactly.",
      },
      {
        kind: "heading",
        id: "plaintext-divisor-constraint",
        level: 2,
        text: "Zama FHE's plaintext divisor constraint",
      },
      {
        kind: "paragraph",
        text: "In Zama's FHEVM library, `FHE.div(euint64, uint64)` requires the divisor to be a plaintext constant, not an encrypted handle. Homomorphic division by a secret divisor is far too expensive in FHE circuit depth. Kova solves this by fixing the denominator as a public constant (`BPS_DENOMINATOR = 10_000`) while keeping both `total` and each weight `w0`, `w1`, `w2` encrypted.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `function _computeBucketTargets(
    euint64 total,
    euint64 w0,
    euint64 w1
) private returns (euint64 target0, euint64 target1, euint64 target2) {
    // Plaintext divisor BPS_DENOMINATOR (10_000) satisfies Zama FHE.div rules.
    euint64 raw0 = FHE.div(FHE.mul(total, w0), BPS_DENOMINATOR);
    euint64 raw1 = FHE.div(FHE.mul(total, w1), BPS_DENOMINATOR);

    // Clamp defensively so target0 + target1 <= total always holds.
    target0 = FHE.min(raw0, total);
    euint64 remaining = FHE.sub(total, target0);
    target1 = FHE.min(raw1, remaining);
    target2 = FHE.sub(remaining, target1);
}`,
      },
      {
        kind: "paragraph",
        text: "Look at the last line. `target2` is not computed with a third `FHE.div`. It takes `remaining - target1`. That saves one FHE division (cutting gas and HCU depth) and guarantees that integer division dust never disappears. Every single base unit of `cUSDC` stays accounted for: `savings + investments + spending == total` always holds.",
      },
      {
        kind: "heading",
        id: "onchain-weight-validation",
        level: 2,
        text: "Homomorphic weight validation inside configureSplit",
      },
      {
        kind: "paragraph",
        text: "Because weights arrive encrypted, `KovaVault` cannot use a plain `require(w0 + w1 + w2 == 10_000)`. If it trusted the caller blindly, an attacker could submit `8_000 / 8_000 / 0` and trigger an unchecked `FHE.sub` underflow. Instead, `configureSplit` verifies every bound inside FHE and swaps invalid inputs with the safe fallback using `FHE.select`.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `euint64 bpsMax = FHE.asEuint64(BPS_DENOMINATOR);
ebool bounded = FHE.and(
    FHE.and(FHE.le(raw0, bpsMax), FHE.le(raw1, bpsMax)),
    FHE.le(raw2, bpsMax)
);
euint64 sum = FHE.add(FHE.add(raw0, raw1), raw2);
ebool validWeights = FHE.and(bounded, FHE.eq(sum, bpsMax));

v.targetWeightsBps[0] = FHE.select(validWeights, raw0, fallback0);
v.targetWeightsBps[1] = FHE.select(validWeights, raw1, fallback1);
v.targetWeightsBps[2] = FHE.select(validWeights, raw2, fallback2);`,
      },
      {
        kind: "paragraph",
        text: "In `KovaVault` v3, every `deposit()` lands in encrypted Vault Cash (`unallocatedCash`) first so your money never auto-locks into one rule. Once you submit valid weights like `5_000 / 3_000 / 2_000`, call `executePrivateSplit()` to split your liquid balance across Savings, Investments, and Spending, or fund individual strategies with `allocateToStrategy(strategyId, encAmount, proof)` to split funds into that strategy's encrypted buckets.",
      },
    ],
  },
  {
    slug: "blind-rebalancing",
    href: "/docs/blind-rebalancing",
    group: "autopilot",
    groupLabel: "Vault Autopilot",
    title: "Blind Rebalancing",
    shortTitle: "Blind Rebalancing",
    description:
      "How KovaVault v3 automates encrypted per-strategy and vault drift checks with createOrUpdateStrategy, executeStrategyRebalance, checkAllStrategies, checkStrategyRebalance, and branchless FHE.select.",
    blocks: [
      {
        kind: "paragraph",
        text: "Public rebalancing is free money for MEV bots. If a vault publishes its target weights and a 5% drift trigger, a searcher watches your balances creep to 4.9% drift, predicts the exact block your rebalance fires, and front-runs every move. Even a trusted keeper bot usually needs read access to your portfolio just to decide whether to call the contract.",
      },
      {
        kind: "paragraph",
        text: "Kova turns the keeper blind. In `KovaVault` v3, you can create up to `MAX_STRATEGIES = 8` independent strategies via `createOrUpdateStrategy` (1 single shared-proof transaction packing 3 encrypted bucket weights and `driftThresholdBps`) or configure vault-level automation with `configureAutomation`. The keeper has no decrypt permission in Zama's ACL. It cannot read your balances, your target weights, your drift threshold, or even whether its own transaction moved a cent.",
      },
      {
        kind: "heading",
        id: "v2-automation-cadence",
        level: 2,
        text: "Per-strategy automation, cadence rules, and keeper discovery",
      },
      {
        kind: "paragraph",
        text: "`KovaVault` v3 runs autonomous execution per strategy without exposing any encrypted state. You fund any active strategy from Vault Cash (`unallocatedCash`) via `allocateToStrategy(strategyId, encAmount, proof)`, pull funds back via `deallocateFromStrategy(strategyId, encAmount, proof)`, and set each strategy's cadence (`MIN_REBALANCE_CADENCE = 60` seconds, default `3600` seconds). You can pin an `authorizedKeeper` or turn on `permissionlessAutomation` so any keeper can submit due jobs.",
      },
      {
        kind: "list",
        items: [
          "`_automatedVaults` opt-in registry: vaults with active strategies, auto-rebalance, or Auto-Pay rules register automatically and expose `getAutomatedVaultCount()` and paginated `getAutomatedVaults(offset, limit)`.",
          "`checkAllStrategies(owner)` and `checkStrategyRebalance(owner, strategyId)`: view helpers that return an 8-bit `dueStrategyMask` and `(bool canExec, bytes memory execPayload)` for `executeStrategyRebalance(owner, strategyId)` using only public cadence and timestamp state.",
          "`checkRebalance(owner)`, `checkAutoPay(owner, ruleId)`, and `checkVaultAutomation(owner)`: vault-level checkers that return the next ready vault rebalance, Auto-Pay, or strategy rebalance calldata.",
          "`bot/src/keeper.ts`: polls `getAutomatedVaults`, `checkVaultAutomation`, `checkAllStrategies`, and `checkStrategyRebalance` every 15 seconds, simulates with `call` and `estimateGas`, submits `execPayload` sequentially, and triggers zero-leak Telegram alerts when confirmed.",
        ],
      },
      {
        kind: "callout",
        variant: "note",
        title: "Live KovaVault v3 deployment on BSC Testnet",
        body: "`KovaVault` v3 is live at `0x9432630422c764D1642786C56d45647ab1f33bb0` (deploy tx `0xebbba376c8c4502666ce5185a57a4cdb64560e14534085a3fc4f06f187f6734b`). Both `executeStrategyRebalance(owner, strategyId)` and `executeBlindRebalance(owner)` execute with zero plaintext amounts in calldata or logs.",
      },
      {
        kind: "heading",
        id: "homomorphic-drift-math",
        level: 2,
        text: "How the contract checks drift without dividing by a secret",
      },
      {
        kind: "paragraph",
        text: "Drift is normally written as `maxDrift / total > driftThresholdBps / 10_000`. But `total` is an encrypted `euint64`, and Zama FHE does not allow dividing by an encrypted denominator. Cross-multiplying both sides removes the division completely:",
      },
      {
        kind: "code",
        language: "text",
        filename: "drift-inequality.txt",
        code: `Plain math:   maxDrift / total  >  driftThresholdBps / 10_000
Cross-mult:   maxDrift * 10_000 >  total * driftThresholdBps`,
      },
      {
        kind: "paragraph",
        text: "Both sides use only `FHE.mul` and one `FHE.gt` comparison. Because `configureAutomation` and `configureRebalance` clamp `driftThresholdBps` to `[0, 10_000]` with `FHE.min(rawDrift, 10_000)`, neither side can overflow `uint64` for any vault up to `MAX_SAFE_BALANCE` (roughly 1.84 billion USDC).",
      },
      {
        kind: "heading",
        id: "branchless-select",
        level: 2,
        text: "Branchless execution with FHE.select",
      },
      {
        kind: "paragraph",
        text: "Once `shouldRebalance` is computed as an encrypted `ebool`, `KovaVault` does not use an `if` statement. Solidity cannot branch on an `ebool`, and a branch would leak whether drift exceeded your threshold. Instead, the contract writes all three buckets through `FHE.select` and stamps `lastRebalanceAt = uint64(block.timestamp)`.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `euint64 drift0 = _absDiff(cur0, target0);
euint64 drift1 = _absDiff(cur1, target1);
euint64 drift2 = _absDiff(cur2, target2);
euint64 maxDrift = FHE.max(FHE.max(drift0, drift1), drift2);

ebool shouldRebalance = FHE.gt(
    FHE.mul(maxDrift, BPS_DENOMINATOR),
    FHE.mul(total, v.driftThresholdBps)
);

v.savings = FHE.select(shouldRebalance, target0, cur0);
v.investments = FHE.select(shouldRebalance, target1, cur1);
v.spending = FHE.select(shouldRebalance, target2, cur2);
v.lastRebalanceAt = uint64(block.timestamp);`,
      },
      {
        kind: "paragraph",
        text: "Look at what happens in both cases. Suppose your vault holds `1,000 / 0 / 0` with a target split of `500 / 300 / 200`, so your maximum drift is `500` (50%, or `5_000` bps).",
      },
      {
        kind: "list",
        items: [
          "If your encrypted threshold is `6_000` bps (60%), `shouldRebalance` evaluates to encrypted `false`. `FHE.select` writes back `cur0, cur1, cur2` (`1,000 / 0 / 0`). The transaction succeeds, gas usage is identical, and new ciphertext handles are stored.",
          "If your encrypted threshold is `500` bps (5%), `shouldRebalance` evaluates to encrypted `true`. `FHE.select` writes `target0, target1, target2` (`500 / 300 / 200`).",
        ],
      },
      {
        kind: "callout",
        variant: "note",
        title: "Zero information leak on no-op",
        body: "Both the rebalance case and the no-op case run the exact same FHE instructions, consume the same HCU depth, refresh all three handles, and emit `VaultEvent(vaultHash, 13, timestamp)` for `executeStrategyRebalance` (or event `6` for `executeBlindRebalance`). Observers cannot tell which branch ran.",
      },
      {
        kind: "paragraph",
        text: "Even the keeper gets no advantage. In Tests 3, 9, and 12 of our Hardhat suite, both an authorized keeper and a permissionless keeper trigger vault and per-strategy rebalances under cadence checks, then attempt `userDecryptEuint` on the owner's handles. Zama's ACL rejects the keeper every time.",
      },
    ],
  },
  {
    slug: "autopay",
    href: "/docs/autopay",
    group: "autopilot",
    groupLabel: "Vault Autopilot",
    title: "Auto-Pay & Profit Lock",
    shortTitle: "Auto-Pay & Profit Lock",
    description:
      "Schedule up to five encrypted recurring bills out of your Spending bucket, automate them with checkAutoPay, and guard your principal with Spend-Only-Profits.",
    blocks: [
      {
        kind: "paragraph",
        text: "Automated bills are convenient until a bad month drains your core savings, or until your landlord sees your entire net worth every time rent hits their wallet. Kova pairs recurring encrypted Auto-Pay with a hard onchain rule called Spend-Only-Profits. Bills draw strictly from your Spending bucket, amounts stay encrypted, and withdrawals freeze automatically if your total vault balance ever drops to your principal floor.",
      },
      {
        kind: "heading",
        id: "recurring-autopay",
        level: 2,
        text: "Configuring and automating recurring bills",
      },
      {
        kind: "paragraph",
        text: "Each vault supports up to five independent rules (`MAX_AUTOPAY_RULES = 5`, IDs `0` through `4`). You call `configureAutoPay` with the rule ID, payee address, encrypted `cUSDC` amount, cadence in seconds, and an `active` flag. Active rules automatically sync your vault into `_automatedVaults` so keepers can discover due bills via `checkAutoPay(owner, ruleId)` or `checkVaultAutomation(owner)`.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `function configureAutoPay(
    uint8 ruleId,
    address recipient,
    externalEuint64 encAmount,
    uint64 intervalSeconds,
    bool active,
    bytes calldata inputProof
) external;

function checkAutoPay(address owner, uint8 ruleId)
    public
    view
    returns (bool canExec, bytes memory execPayload);

function executeAutoPay(address owner, uint8 ruleId)
    external
    nonReentrant
    onlyOwnerOrKeeper(owner);`,
      },
      {
        kind: "paragraph",
        text: "`configureAutoPay` enforces three plain checks up front: `ruleId < 5`, `intervalSeconds > 0`, and `recipient` cannot be `address(0)` or `address(this)`. Blocking `address(this)` prevents a self-transfer bug that would decrement your Spending bucket while sending `cUSDC` right back into the vault contract.",
      },
      {
        kind: "paragraph",
        text: "When `intervalSeconds` has elapsed since `lastPaidAt`, `checkAutoPay(owner, ruleId)` returns `(true, abi.encodeCall(this.executeAutoPay, (owner, ruleId)))`. Either you, your `authorizedKeeper`, or any keeper (when `permissionlessAutomation` is enabled) submits `executeAutoPay`. Inside the function, `KovaVault` checks homomorphically whether `curSpending >= rule.amount` and falls back to Vault Cash (`unallocatedCash`) if Spending is short. If neither covers the bill (or profit is below your floor), `FHE.select` substitutes `0` instead of reverting, updates `lastPaidAt`, and transfers encrypted `0` via `cUSDC.confidentialTransfer`. Your recipient can decrypt their own `cUSDC` balance to see what they received, while BscScan sees only an encrypted transfer handle.",
      },
      {
        kind: "heading",
        id: "spend-only-profits",
        level: 2,
        text: "Spend-Only-Profits principal lock",
      },
      {
        kind: "paragraph",
        text: "Most people break their long-term savings plan one small withdrawal at a time. Spend-Only-Profits turns that discipline into an encrypted contract invariant. Call `setSpendOnlyProfits(true, encPrincipalFloor, inputProof)` with a hidden floor, say `10,000` `cUSDC`.",
      },
      {
        kind: "paragraph",
        text: "From that block forward, every call to `withdraw()` (including Vault Cash `withdraw(3, ...)`) and `executeAutoPay()` computes your spendable margin across your entire vault equity (`unallocatedCash`, `totalStrategyAllocated`, and legacy buckets combined):",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `function _computeSpendableProfit(
    euint64 totalBal,
    euint64 floor
) private returns (euint64) {
    ebool aboveFloor = FHE.gt(totalBal, floor);
    return FHE.select(aboveFloor, FHE.sub(totalBal, floor), FHE.asEuint64(0));
}`,
      },
      {
        kind: "paragraph",
        text: "Walk through a concrete example from Test 5 of our suite. You deposit `1,000` `cUSDC` and set `principalFloor = 1,000` `cUSDC`.",
      },
      {
        kind: "list",
        ordered: true,
        items: [
          "You try to withdraw `100` `cUSDC` while total balance is `1,000`. `profitAvailable` is `0`, so `actualAmount` becomes encrypted `0`. Your vault keeps all `1,000` `cUSDC`.",
          "Later, `200` `cUSDC` of profit arrives. Total balance is now `1,200` `cUSDC` and `profitAvailable` is `200`.",
          "You try to withdraw `250` `cUSDC`. Because `250 > 200`, `canWithdraw` is false and `0` leaves the vault.",
          "You withdraw `150` `cUSDC`. Because `150 <= 200`, `150` `cUSDC` transfers to your wallet and your vault stays at `1,050` `cUSDC`, above your `1,000` floor.",
        ],
      },
      {
        kind: "callout",
        variant: "warning",
        title: "All-or-nothing check on each payout",
        body: "If an Auto-Pay bill is `$75` and only `$50` of profit sits above your floor, `executeAutoPay` sends encrypted `0` rather than a partial payment. Keep enough buffer above your principal floor if you rely on recurring bills.",
      },
    ],
  },
  {
    slug: "contracts",
    href: "/docs/contracts",
    group: "developers",
    groupLabel: "Developers & Security",
    title: "Smart Contracts (BSC Testnet)",
    shortTitle: "Smart Contracts (BSC Testnet)",
    description:
      "KovaVault v3 interfaces, live BSC Testnet addresses, Zama Chain 97 coprocessor contracts, EventType 10..13, and the 12/12 Hardhat FHEVM test suite.",
    blocks: [
      {
        kind: "paragraph",
        text: "Kova's onchain footprint is intentionally small: four Solidity implementation files plus `IKovaVault.sol` compiling with `solc 0.8.27` on `@fhevm/solidity ^0.11.1` and `@openzeppelin/confidential-contracts ^0.5.3`. Fewer contracts mean fewer trust boundaries to audit.",
      },
      {
        kind: "heading",
        id: "contract-inventory",
        level: 2,
        text: "Contract inventory and BSC Testnet addresses",
      },
      {
        kind: "table",
        headers: ["File", "Description", "BSC Testnet (`chainId: 97`)"],
        rows: [
          [
            "`contracts/tokens/TestUSDC.sol`",
            "6-decimal ERC-20 with public `faucet(uint256)` capped at 10M USDC",
            "`0xE656D84d5F390A42372DFdbe74360652e767B3C5`",
          ],
          [
            "`contracts/tokens/ConfidentialUSDC.sol`",
            "ERC-7984 confidential wrapper (`cUSDC`) wired to Zama Chain 97 (deploy tx `0xb46ae5c0...bf8a259`)",
            "`0x52eFc05c8701cB1772b7F50329C45486dC31fE03`",
          ],
          [
            "`contracts/vault/KovaVault.sol`",
            "v3 2-layer Vault Cash + Multi-Strategy confidential vault implementing `IKovaVault`, `KovaFHEConfig`, `ReentrancyGuard` (deploy tx `0xebbba376...f6734b`)",
            "`0x9432630422c764D1642786C56d45647ab1f33bb0`",
          ],
          [
            "`contracts/config/KovaFHEConfig.sol`",
            "Abstract base wiring Zama's Chain 97 ACL, FHEVMExecutor, and KMSVerifier per `block.chainid`",
            "Inherited by `ConfidentialUSDC` & `KovaVault`",
          ],
        ],
      },
      {
        kind: "heading",
        id: "verified-onchain-proofs",
        level: 2,
        text: "Verified BSC Testnet deployment transactions",
      },
      {
        kind: "table",
        headers: ["Contract / Proof", "Network", "BscScan Testnet Tx Hash"],
        rows: [
          [
            "`ConfidentialUSDC` deployment",
            "BSC Testnet (`97`)",
            "`0xb46ae5c0034c4e8bb0ad8185171eb1e05fb98bc5a784051f84e233070bf8a259`",
          ],
          [
            "`KovaVault` v3 deployment (`0x9432630422c764D1642786C56d45647ab1f33bb0`)",
            "BSC Testnet (`97`)",
            "`0xebbba376c8c4502666ce5185a57a4cdb64560e14534085a3fc4f06f187f6734b`",
          ],
        ],
      },
      {
        kind: "heading",
        id: "ikovavault-interface",
        level: 2,
        text: "IKovaVault v3 interface",
      },
      {
        kind: "paragraph",
        text: "Every encrypted write takes Zama `externalEuint64` ciphertext handles paired with a ZKPoK `inputProof`. `KovaVault` v3 introduces the 2-layer Vault Cash (`unallocatedCash`, `withdraw(3, ...)`) and Multi-Strategy (`MAX_STRATEGIES = 8`) API, `EventType` `10..13`, per-strategy keeper checkers (`checkAllStrategies`, `checkStrategyRebalance`), and single-call `getVaultSummary(owner)` reloads.",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/IKovaVault.sol",
        code: `interface IKovaVault {
    enum EventType {
        None,                // 0
        Deposit,             // 1
        Withdraw,            // 2
        SplitConfigured,     // 3
        SplitExecuted,       // 4
        RebalanceConfigured, // 5
        RebalanceExecuted,   // 6
        AutoPayConfigured,   // 7
        AutoPayExecuted,     // 8
        ProfitFloorUpdated,  // 9
        StrategyCreated,     // 10
        StrategyFunded,      // 11
        StrategyDeallocated, // 12
        StrategyRebalanced   // 13
    }

    struct VaultSummary {
        bool vaultConfigured;
        bool splitConfigured;
        bool rebalanceConfigured;
        bool spendOnlyProfits;
        bool autoRebalanceEnabled;
        bool permissionlessAutomation;
        address authorizedKeeper;
        uint64 rebalanceCadenceSeconds;
        uint64 lastRebalanceAt;
        uint8 activeAutoPayCount;
        uint8 activeStrategyCount;
        bytes32 vaultHash;
    }

    struct StrategyPublicInfo {
        uint8 strategyId;
        uint64 cadenceSeconds;
        uint64 lastRebalanceAt;
        bool autoRebalanceEnabled;
        bool active;
        bytes32 allocatedHandle;
    }

    event VaultEvent(bytes32 indexed vaultHash, uint8 eventType, uint64 timestamp);

    // Layer 1: Vault Cash & withdrawals (bucket 3 = Vault Cash)
    function deposit(externalEuint64 encAmount, bytes calldata inputProof) external;
    function withdraw(uint8 bucket, externalEuint64 encAmount, bytes calldata inputProof) external;

    // Layer 2: Multi-Strategy (MAX_STRATEGIES = 8)
    function createOrUpdateStrategy(
        uint8 strategyId,
        externalEuint64 weight0Bps,
        externalEuint64 weight1Bps,
        externalEuint64 weight2Bps,
        externalEuint64 driftThresholdBps,
        uint64 cadenceSeconds,
        bool autoRebalanceEnabled,
        bool permissionlessAutomation,
        bytes calldata inputProof
    ) external;
    function allocateToStrategy(uint8 strategyId, externalEuint64 encryptedAmount, bytes calldata inputProof) external;
    function deallocateFromStrategy(uint8 strategyId, externalEuint64 encryptedAmount, bytes calldata inputProof) external;
    function executeStrategyRebalance(address owner, uint8 strategyId) external;

    // Vault-level splitter, blind rebalance, Auto-Pay, and profit floor
    function configureSplit(
        externalEuint64 wSavings,
        externalEuint64 wInvestments,
        externalEuint64 wSpending,
        bytes calldata inputProof
    ) external;
    function executePrivateSplit() external;
    function configureRebalance(
        externalEuint64 driftThresholdBps,
        address keeper,
        bytes calldata inputProof
    ) external;
    function configureAutomation(
        externalEuint64 driftThresholdBps,
        address keeper,
        uint64 cadenceSeconds,
        bool autoRebalanceEnabled,
        bool permissionlessAutomation,
        bytes calldata inputProof
    ) external;
    function executeBlindRebalance(address owner) external;
    function configureAutoPay(
        uint8 ruleId,
        address recipient,
        externalEuint64 encAmount,
        uint64 intervalSeconds,
        bool active,
        bytes calldata inputProof
    ) external;
    function executeAutoPay(address owner, uint8 ruleId) external;
    function setSpendOnlyProfits(
        bool enabled,
        externalEuint64 encPrincipalFloor,
        bytes calldata inputProof
    ) external;

    // Deterministic keeper checkers & discovery registry
    function checkRebalance(address owner) external view returns (bool canExec, bytes memory execPayload);
    function checkAutoPay(address owner, uint8 ruleId) external view returns (bool canExec, bytes memory execPayload);
    function checkStrategyRebalance(address owner, uint8 strategyId) external view returns (bool canExec, bytes memory execPayload);
    function checkAllStrategies(address owner) external view returns (uint8 dueStrategyMask);
    function checkVaultAutomation(address owner) external view returns (bool canExec, bytes memory execPayload);
    function getAutomatedVaultCount() external view returns (uint256);
    function getAutomatedVaults(uint256 offset, uint256 limit) external view returns (address[] memory);

    // Vault Cash, strategy, and summary getters
    function getVaultSummary(address owner) external view returns (VaultSummary memory);
    function getUnallocatedCash(address owner) external view returns (euint64);
    function getTotalStrategyAllocated(address owner) external view returns (euint64);
    function getStrategyInfo(address owner, uint8 strategyId) external view returns (StrategyPublicInfo memory);
    function getStrategyBuckets(address owner, uint8 strategyId) external view returns (euint64, euint64, euint64);
    function getVaultHash(address owner) external view returns (bytes32);
}`,
      },
      {
        kind: "heading",
        id: "zama-coprocessor-addresses",
        level: 2,
        text: "Official Zama FHEVM coprocessor addresses on BSC Testnet",
      },
      {
        kind: "paragraph",
        text: "`KovaFHEConfig.sol` and `web/src/hooks/useZamaClient.ts` wire Zama's live BSC Testnet (`chainId: 97`, Gateway `10901`, `protocolId: 10001`) coprocessor and relayer stack:",
      },
      {
        kind: "table",
        headers: ["Zama Component", "BSC Testnet Value / Address"],
        rows: [
          ["`ACL`", "`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`"],
          ["`FHEVMExecutor` (`CoprocessorAddress`)", "`0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08`"],
          ["`KMSVerifier`", "`0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`"],
          ["`InputVerifier`", "`0xDd378841F0125656b97818d9d371e1027Df4c424`"],
          ["Relayer URL", "`https://relayer.testnet.zama.org` (Gateway Chain ID `10901`)"],
          ["Browser SDK", "`@zama-fhe/relayer-sdk@0.4.1` (`/wasm/tfhe_bg.wasm`, `/wasm/kms_lib_bg.wasm`, `thread: 0`)"],
        ],
      },
      {
        kind: "heading",
        id: "deploy-and-test",
        level: 2,
        text: "Deployment commands and 12/12 Hardhat FHEVM test suite",
      },
      {
        kind: "paragraph",
        text: "Set `PRIVATE_KEY` and `BSC_TESTNET_RPC_URL` in `contracts/.env`, then deploy with one script. The script writes a fresh manifest to `contracts/deployments/bscTestnet.json`.",
      },
      {
        kind: "code",
        language: "bash",
        filename: "deploy-bsc-testnet.sh",
        code: `cd contracts
npm run compile
npm test
npm run deploy:bscTestnet`,
      },
      {
        kind: "paragraph",
        text: "`npm test` runs 12 end-to-end tests in `@fhevm/hardhat-plugin` mock mode and passes 12/12:",
      },
      {
        kind: "table",
        headers: ["Test", "What it verifies"],
        rows: [
          ["Test 1", "Faucet `TestUSDC` -> wrap to `cUSDC` -> `setOperator` -> confidential deposit to Vault Cash -> owner decrypts exact balance"],
          ["Test 2", "Encrypted Salary Splitter (`5_000 / 3_000 / 2_000` bps) splits 1,000 `cUSDC` into `500 / 300 / 200`"],
          ["Test 3", "Blind Rebalance no-ops when drift <= 60%, rebalances when drift > 5%, and blocks keeper decryption"],
          ["Test 4", "Recurring Auto-Pay enforces `intervalSeconds`, pays 75 `cUSDC` after 30 days, and decrements Spending to 125"],
          ["Test 5", "Spend-Only-Profits blocks principal withdrawal (`actualAmount = 0`) and allows withdrawing profit above floor"],
          ["Test 6", "Access control blocks unauthorized decryption and confirms `VaultEvent` leaks zero plaintext owner address"],
          ["Test 7", "Solodit `C-01` regression: malicious weights `(8_000, 8_000, 0)` fall back safely with zero underflow"],
          ["Test 8", "Solodit `M-02` & `H-02` regression: rejects `recipient == address(vault)` and clamps `driftThresholdBps` to `10_000`"],
          ["Test 9", "Permissionless automated blind rebalance + `MIN_REBALANCE_CADENCE` (60s) enforcement + `checkRebalance` / `checkVaultAutomation`"],
          ["Test 10", "Automated Auto-Pay + `checkAutoPay` + `_automatedVaults` discovery registry lifecycle (`getAutomatedVaultCount` / `getAutomatedVaults`)"],
          ["Test 11", "Multi-strategy Vault Cash allocation & deallocation: deposit 1,000 `cUSDC`, create Strategies #0 and #1, allocate 600 and 300, deallocate 200 back to Vault Cash (`unallocatedCash == 300`)"],
          ["Test 12", "Permissionless keeper polls `checkAllStrategies` bitmask and `checkStrategyRebalance`, executes `executeStrategyRebalance` offline with cadence enforcement and zero-leak `VaultEvent` (`13`)"],
        ],
      },
    ],
  },
  {
    slug: "telegram-alerts",
    href: "/docs/telegram-alerts",
    group: "developers",
    groupLabel: "Developers & Security",
    title: "Zero-Leak Telegram Alerts",
    shortTitle: "Zero-Leak Telegram Alerts",
    description:
      "How @KovaZAMAbot and bot/src/keeper.ts run autonomous blind rebalances and Auto-Pay jobs while storing only vaultHash to chatId.",
    blocks: [
      {
        kind: "paragraph",
        text: "Most wallet alert bots destroy your privacy the second you turn them on. You hand a Telegram bot your 0x address, it saves `wallet -> telegram_id` in a centralized database, and every alert broadcasts your dollar amounts across Telegram's servers. If that database leaks, your onchain net worth is tied to your phone number forever.",
      },
      {
        kind: "paragraph",
        text: "`@KovaZAMAbot` (`https://t.me/KovaZAMAbot`) never asks for your wallet address and never sees a dollar figure. Inside the same `bot/` service, `bot/src/keeper.ts` executes due per-strategy rebalances, vault blind rebalances, and Auto-Pay bills every 15 seconds, and the alert watcher pushes a zero-leak ping as soon as each transaction confirms.",
      },
      {
        kind: "heading",
        id: "how-vaulthash-works",
        level: 2,
        text: "How vaultHash decouples your alert from your wallet",
      },
      {
        kind: "paragraph",
        text: "Every `KovaVault` action emits one uniform event with three arguments: `VaultEvent(bytes32 indexed vaultHash, uint8 eventType, uint64 timestamp)`. The contract derives a domain-separated `vaultHash` onchain:",
      },
      {
        kind: "code",
        language: "solidity",
        filename: "contracts/vault/KovaVault.sol",
        code: `function getVaultHash(address owner) public view returns (bytes32) {
    return keccak256(abi.encodePacked("KOVA_VAULT_V1", block.chainid, address(this), owner));
}`,
      },
      {
        kind: "paragraph",
        text: "Inside `bot/src/store.ts`, `LinkStore` saves only `{ [vaultHash]: { chatId, linkedAt } }` in `bot/data/links.json`. There is no column for wallet addresses, no balance field, and no transfer amount. Even if someone dumps `links.json`, all they get is a map of 32-byte Keccak hashes to Telegram chat IDs.",
      },
      {
        kind: "heading",
        id: "autonomous-keeper-runner",
        level: 2,
        text: "How bot/src/keeper.ts runs blind automation",
      },
      {
        kind: "paragraph",
        text: "When `KEEPER_PRIVATE_KEY` is configured in `bot/.env`, `startKeeperRunner` runs a 15-second loop alongside the Telegram watcher:",
      },
      {
        kind: "list",
        ordered: true,
        items: [
          "Calls `getAutomatedVaultCount()` and paginates `getAutomatedVaults(offset, 50)` on `KovaVault` v3 (`0x9432630422c764D1642786C56d45647ab1f33bb0`).",
          "Calls `checkVaultAutomation(owner)` for each opted-in vault to check vault-level rebalance and Auto-Pay jobs.",
          "Calls `checkAllStrategies(owner)` to read the 8-bit `dueStrategyMask`, then calls `checkStrategyRebalance(owner, strategyId)` for each due strategy (`0..7`) to fetch `executeStrategyRebalance(owner, strategyId)` calldata.",
          "Simulates every ready `execPayload` with `publicClient.call` and `publicClient.estimateGas` (adding a 20% gas buffer and exponential retry backoff on errors).",
          "Submits transactions sequentially, logs only hashed vault tags (`keccak256(owner)`), and lets the 5-second `VaultEvent` watcher dispatch the zero-leak Telegram ping on confirmation.",
        ],
      },
      {
        kind: "heading",
        id: "linking-your-vault",
        level: 2,
        text: "Linking @KovaZAMAbot in two commands",
      },
      {
        kind: "steps",
        items: [
          {
            title: "Copy your bytes32 vaultHash from the Kova dashboard",
            body: "Open `/app`, go to the Alerts panel, and copy your `0x` 64-hex-character `vaultHash` returned by `getVaultSummary(yourAddress)`.",
          },
          {
            title: "Send /link to @KovaZAMAbot",
            body: "Open `@KovaZAMAbot` (`https://t.me/KovaZAMAbot`) on Telegram and send `/link <your-vaultHash>`. The bot validates the 32-byte hex format and begins routing matching `VaultEvent` logs to your chat.",
            code: `/link 0x4f91a2c8d03e7b6a15c4e289b0d1f3a6e7c9b2048f1e6a5d3c8b7a9012e4f6a1`,
          },
        ],
      },
      {
        kind: "heading",
        id: "bot-commands-and-events",
        level: 2,
        text: "Bot commands and alert payloads",
      },
      {
        kind: "paragraph",
        text: "The alert listener runs on `grammy` and polls BSC Testnet via `viem`'s `watchContractEvent` every 5,000 ms (`POLLING_INTERVAL_MS`), keeping a 2,000-entry deduplication cache so no alert fires twice.",
      },
      {
        kind: "table",
        headers: ["Command", "What it does"],
        rows: [
          ["`/start`", "Prints setup instructions and command list"],
          ["`/link <vaultHash>`", "Maps a `0x`-prefixed 32-byte `vaultHash` to your current Telegram chat ID"],
          ["`/status`", "Shows how many vault hashes are currently linked to your chat"],
          ["`/unlink`", "Deletes all linked vault hashes for your chat from `bot/data/links.json`"],
        ],
      },
      {
        kind: "paragraph",
        text: "All 13 `EventType` codes (`1..13`) carry zero amounts or plaintext addresses, including the v3 strategy events: `10` (`StrategyCreated`), `11` (`StrategyFunded`), `12` (`StrategyDeallocated`), and `13` (`StrategyRebalanced`). When `bot/src/keeper.ts` completes a per-strategy blind rebalance and `KovaVault` emits `VaultEvent` with `eventType = 13`, you receive a plain alert with zero amounts:",
      },
      {
        kind: "code",
        language: "text",
        filename: "telegram-alert-example.txt",
        code: `Kova Zero-Leak Alert

Strategy blind rebalance completed - zero amounts exposed.
Time: 2026-12-16 12:00:00 UTC
Tx: https://testnet.bscscan.com/tx/0xebbba376c8c4502666ce5185a57a4cdb64560e14534085a3fc4f06f187f6734b`,
      },
      {
        kind: "callout",
        variant: "tip",
        title: "Self-host the alert bot and autonomous keeper",
        body: "Copy `bot/.env.example` to `bot/.env`, set `TELEGRAM_BOT_TOKEN`, `KOVA_VAULT_ADDRESS=0x9432630422c764D1642786C56d45647ab1f33bb0`, and (optionally) `KEEPER_PRIVATE_KEY` funded with `tBNB`, then run `npm run dev` inside `bot/`.",
      },
    ],
  },
  {
    slug: "security",
    href: "/docs/security",
    group: "developers",
    groupLabel: "Developers & Security",
    title: "Security Audit",
    shortTitle: "Security Audit",
    description:
      "All five Solodit-aligned findings identified and fixed in KovaVault.sol before BSC Testnet deployment, plus automation guards and core invariants.",
    blocks: [
      {
        kind: "paragraph",
        text: "FHE smart contracts fail differently from normal Solidity contracts. In regular Solidity 0.8+, an underflow reverts automatically and saves you. In Zama FHE, `FHE.sub` is unchecked modulo `2^64`. A single bad subtraction on an encrypted number does not revert; it wraps around to `18,446,744,073,709,551,615` and mints an infinite balance.",
      },
      {
        kind: "paragraph",
        text: "Before deploying `KovaVault.sol` v3 (`0x9432630422c764D1642786C56d45647ab1f33bb0`) to BSC Testnet, we ran a Solodit-aligned audit targeting FHE arithmetic traps, ERC-7984 interaction boundaries, multi-strategy allocation bounds, keeper cadence abuse, and Zama HCU depth limits. Five findings came out of that review. All five are patched across both the vault layer and the v3 multi-strategy layer, locked down by the 12/12 Hardhat FHEVM test suite.",
      },
      {
        kind: "heading",
        id: "audit-findings",
        level: 2,
        text: "Findings identified and remediated",
      },
      {
        kind: "table",
        caption: "Summary of Solodit-aligned findings from contracts/SECURITY.md",
        headers: ["ID", "Severity", "Finding", "Fix in KovaVault.sol", "Test"],
        rows: [
          [
            "`C-01`",
            "Critical",
            "Silent `FHE.sub` underflow via malicious split weights summing > `10_000` bps (e.g. `8_000 / 8_000 / 0`) could wrap a bucket to `~2^64`.",
            "Dual defense: both `configureSplit` and `createOrUpdateStrategy` validate `w0,w1,w2 <= 10_000` and `sum == 10_000` via `FHE.select` with safe fallback; `_computeBucketTargets` clamps `target0 <= total` and `target1 <= total - target0`. `allocateToStrategy` and `deallocateFromStrategy` also clamp transfers branchlessly against available balance.",
            "Tests 7, 11",
          ],
          [
            "`H-01`",
            "High",
            "Vault balance mutations and ERC-7984 transfers (`deposit`, `withdraw`, `executeAutoPay`, `allocateToStrategy`, `deallocateFromStrategy`) need reentrancy protection.",
            "Inherited OpenZeppelin `ReentrancyGuard`, applied `nonReentrant` to all five functions, and followed Checks-Effects-Interactions.",
            "Tests 1-12",
          ],
          [
            "`H-02`",
            "High",
            "An unclamped `driftThresholdBps` (> `10_000`) could overflow `FHE.mul(total, driftThresholdBps)` inside rebalance checks.",
            "Clamped `driftThresholdBps = FHE.min(rawDrift, 10_000)` inside `configureRebalance`, `configureAutomation`, and `createOrUpdateStrategy`.",
            "Tests 8, 12",
          ],
          [
            "`M-01`",
            "Medium",
            "Computing `total * weight / 10_000` in `euint64` overflows above `~1.84B` USDC, while widening to `euint128` breaches Zama's per-tx HCU depth limit.",
            "Kept HCU-safe `euint64` arithmetic, codified `MAX_SAFE_BALANCE = type(uint64).max / 10_000`, and clamped `_computeBucketTargets` outputs.",
            "Tests 2, 3, 7, 11",
          ],
          [
            "`M-02`",
            "Medium",
            "Setting Auto-Pay `recipient == address(this)` would decrement Spending while sending `cUSDC` back into `KovaVault`, stranding funds.",
            "Rejected `recipient == address(this)` with `InvalidRecipient()` in `configureAutoPay`.",
            "Test 8",
          ],
        ],
      },
      {
        kind: "heading",
        id: "deep-dive-c01",
        level: 2,
        text: "Why C-01 matters in every FHE vault",
      },
      {
        kind: "paragraph",
        text: "In Test 7, an attacker encrypts split weights `(8_000, 8_000, 0)` and deposits 100 `cUSDC`. Without `C-01`'s fix, Savings would receive 80, Investments would receive 80, and `100 - 160` would wrap in `euint64` to `18,446,744,073,709,491,616` in Spending. With Kova's dual-layer defense, `configureSplit` rejects the invalid sum branchlessly and falls back to `(10_000, 0, 0)`. Even if a future bug bypassed `configureSplit`, `_computeBucketTargets` clamps `target0` and `target1` against `remaining`, making underflow mathematically unreachable.",
      },
      {
        kind: "heading",
        id: "hcu-depth-tradeoff",
        level: 2,
        text: "The M-01 tradeoff: HCU depth vs. uint64 headroom",
      },
      {
        kind: "paragraph",
        text: "Every FHE operation costs Homomorphic Computation Units (HCUs), and Zama caps the maximum sequential HCU depth per transaction (`HCUTransactionDepthLimit`). Casting `euint64` up to `euint128` inside `executeBlindRebalance` pushes the sequential depth past that limit because the contract computes targets, absolute differences, max drift, cross-multiplied comparison, and three `FHE.select` writes in one call.",
      },
      {
        kind: "paragraph",
        text: "Staying in `euint64` keeps `executeBlindRebalance` comfortably below the HCU limit while still supporting vault balances up to `MAX_SAFE_BALANCE = type(uint64).max / 10_000`, which is `1,844,674,407` USDC (over $1.84 billion per vault). That is a practical bound for personal finance vaults and avoids broken transactions onchain.",
      },
      {
        kind: "heading",
        id: "invariants",
        level: 2,
        text: "Four invariants maintained across every state transition",
      },
      {
        kind: "list",
        ordered: true,
        items: [
          "Vault equity conservation: `unallocatedCash + totalStrategyAllocated + savings + investments + spending == net deposited - net withdrawn - net auto-paid`, with zero silent wrap-around possible.",
          "Zero-leak events: `VaultEvent(bytes32 indexed vaultHash, uint8 eventType, uint64 timestamp)` (`eventType` `1..13`) never emits plaintext addresses, balances, weights, or bill amounts.",
          "Strict decryption ACL: only the vault owner (`FHE.allow`) and `KovaVault` (`FHE.allowThis`) hold persistent decrypt permissions. Keepers can run automation and can never read plaintext state.",
          "Automation rate bounds: external keepers are gated by per-strategy and vault `autoRebalanceEnabled`, `MIN_REBALANCE_CADENCE` (60s), and Auto-Pay `intervalSeconds`, tested in Tests 9, 10, 11, and 12.",
        ],
      },
      {
        kind: "callout",
        variant: "warning",
        title: "Testnet status",
        body: "Kova is currently deployed on BNB Smart Chain Testnet (`chainId: 97`) using `TestUSDC`. Complete an independent third-party audit before using these contracts with real mainnet capital.",
      },
    ],
  },
] as const;

export const DOC_NAV_GROUPS: readonly DocNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { slug: "introduction", href: "/docs", title: "Introduction" },
      { slug: "quickstart", href: "/docs/quickstart", title: "Quickstart" },
      { slug: "architecture", href: "/docs/architecture", title: "Architecture" },
    ],
  },
  {
    id: "confidentiality",
    label: "Confidentiality",
    items: [
      {
        slug: "confidentiality",
        href: "/docs/confidentiality",
        title: "What Stays Encrypted",
      },
      {
        slug: "privacy-toggle",
        href: "/docs/privacy-toggle",
        title: "Public vs. Owner View",
      },
    ],
  },
  {
    id: "autopilot",
    label: "Vault Autopilot",
    items: [
      {
        slug: "salary-splitter",
        href: "/docs/salary-splitter",
        title: "Private Salary Splitter",
      },
      {
        slug: "blind-rebalancing",
        href: "/docs/blind-rebalancing",
        title: "Blind Rebalancing",
      },
      {
        slug: "autopay",
        href: "/docs/autopay",
        title: "Auto-Pay & Profit Lock",
      },
    ],
  },
  {
    id: "developers",
    label: "Developers & Security",
    items: [
      {
        slug: "contracts",
        href: "/docs/contracts",
        title: "Smart Contracts (BSC Testnet)",
      },
      {
        slug: "telegram-alerts",
        href: "/docs/telegram-alerts",
        title: "Zero-Leak Telegram Alerts",
      },
      {
        slug: "security",
        href: "/docs/security",
        title: "Security Audit",
      },
    ],
  },
] as const;

export function getDocPageBySlug(slug: string): DocPage | undefined {
  return DOC_PAGES.find((page) => page.slug === slug);
}

export function getDocHeadings(page: DocPage): DocHeading[] {
  const headings: DocHeading[] = [];
  for (const block of page.blocks) {
    if (block.kind === "heading") {
      headings.push({
        id: block.id,
        text: block.text,
        level: block.level,
      });
    }
  }
  return headings;
}

export function getAdjacentDocPages(slug: string): {
  prev: DocPage | null;
  next: DocPage | null;
} {
  const index = DOC_PAGES.findIndex((page) => page.slug === slug);
  if (index === -1) {
    return { prev: null, next: null };
  }
  return {
    prev: index > 0 ? DOC_PAGES[index - 1] : null,
    next: index < DOC_PAGES.length - 1 ? DOC_PAGES[index + 1] : null,
  };
}

export interface DocSearchHit {
  readonly id: string;
  readonly href: string;
  readonly pageTitle: string;
  readonly groupLabel: string;
  readonly headingText?: string;
  readonly snippet: string;
  readonly score: number;
}

function extractPlainText(block: DocBlock): string {
  switch (block.kind) {
    case "paragraph":
      return block.text;
    case "heading":
      return block.text;
    case "callout":
      return `${block.title} ${block.body}`;
    case "code":
      return `${block.filename ?? ""} ${block.code}`;
    case "table":
      return [
        block.caption ?? "",
        ...block.headers,
        ...block.rows.flat(),
      ].join(" ");
    case "steps":
      return block.items
        .map((item) => `${item.title} ${item.body} ${item.code ?? ""}`)
        .join(" ");
    case "list":
      return block.items.join(" ");
    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}

function stripInlineSyntax(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

export function searchDocs(rawQuery: string): DocSearchHit[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return DOC_PAGES.map((page) => ({
      id: `page:${page.slug}`,
      href: page.href,
      pageTitle: page.title,
      groupLabel: page.groupLabel,
      snippet: page.description,
      score: 1,
    }));
  }

  const hits: DocSearchHit[] = [];

  for (const page of DOC_PAGES) {
    const titleLower = page.title.toLowerCase();
    const descLower = page.description.toLowerCase();
    const groupLower = page.groupLabel.toLowerCase();

    let pageScore = 0;
    if (titleLower.includes(query)) pageScore += 100;
    if (descLower.includes(query)) pageScore += 50;
    if (groupLower.includes(query)) pageScore += 20;

    let currentHeading: { id: string; text: string } | null = null;
    let bestSectionHit: DocSearchHit | null = null;

    for (const block of page.blocks) {
      if (block.kind === "heading") {
        currentHeading = { id: block.id, text: block.text };
        if (block.text.toLowerCase().includes(query)) {
          hits.push({
            id: `heading:${page.slug}#${block.id}`,
            href: `${page.href}#${block.id}`,
            pageTitle: page.title,
            groupLabel: page.groupLabel,
            headingText: block.text,
            snippet: page.description,
            score: 85,
          });
        }
        continue;
      }

      const plain = stripInlineSyntax(extractPlainText(block));
      const matchIdx = plain.toLowerCase().indexOf(query);
      if (matchIdx !== -1) {
        const start = Math.max(0, matchIdx - 48);
        const end = Math.min(plain.length, matchIdx + query.length + 92);
        const prefix = start > 0 ? "..." : "";
        const suffix = end < plain.length ? "..." : "";
        const snippet = `${prefix}${plain.slice(start, end).trim()}${suffix}`;

        const candidate: DocSearchHit = {
          id: `section:${page.slug}#${currentHeading?.id ?? "top"}`,
          href: currentHeading ? `${page.href}#${currentHeading.id}` : page.href,
          pageTitle: page.title,
          groupLabel: page.groupLabel,
          headingText: currentHeading?.text,
          snippet,
          score: 40,
        };

        if (!bestSectionHit) {
          bestSectionHit = candidate;
        }
      }
    }

    if (pageScore > 0) {
      hits.push({
        id: `page:${page.slug}`,
        href: page.href,
        pageTitle: page.title,
        groupLabel: page.groupLabel,
        snippet: bestSectionHit?.snippet ?? page.description,
        score: pageScore,
      });
    } else if (bestSectionHit) {
      hits.push(bestSectionHit);
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, 12);
}
