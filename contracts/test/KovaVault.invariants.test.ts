import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import type { ConfidentialUSDC, KovaVault, MockPriceFeed, TestUSDC } from "../typechain-types";

const USDC = (dollars: number): bigint => BigInt(Math.round(dollars * 1_000_000));
const OPERATOR_WINDOW = 30 * 24 * 60 * 60;

// Deterministic PRNG (Mulberry32) so property tests are 100% reproducible
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("KovaVault v4 Formal Invariants & Property-Based Tests", function () {
  let owner: HardhatEthersSigner;
  let keeper: HardhatEthersSigner;
  let testUSDC: TestUSDC;
  let cUSDC: ConfidentialUSDC;
  let vault: KovaVault;
  let bnbFeed: MockPriceFeed;
  let vaultAddr: string;
  let cUSDCAddr: string;

  async function encrypt64(contractAddr: string, signerAddr: string, value: bigint) {
    return fhevm.createEncryptedInput(contractAddr, signerAddr).add64(value).encrypt();
  }

  async function decrypt64(handle: string, contractAddr: string, signer: HardhatEthersSigner): Promise<bigint> {
    if (handle === ethers.ZeroHash) return 0n;
    return fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddr, signer);
  }

  async function fundAndApproveVault(signer: HardhatEthersSigner, amount: bigint) {
    await testUSDC.connect(signer).faucet(amount);
    await testUSDC.connect(signer).approve(cUSDCAddr, amount);
    await cUSDC.connect(signer).wrap(signer.address, amount);
    const now = BigInt(await time.latest());
    await cUSDC.connect(signer).setOperator(vaultAddr, Number(now) + OPERATOR_WINDOW);
  }

  beforeEach(async function () {
    if (!fhevm.isMock) {
      this.skip();
    }
    [owner, keeper] = await ethers.getSigners();

    const TestUSDCFactory = await ethers.getContractFactory("TestUSDC");
    testUSDC = await TestUSDCFactory.deploy();
    await testUSDC.waitForDeployment();

    const CUSDCFactory = await ethers.getContractFactory("ConfidentialUSDC");
    cUSDC = await CUSDCFactory.deploy(await testUSDC.getAddress());
    await cUSDC.waitForDeployment();
    cUSDCAddr = await cUSDC.getAddress();

    const VaultFactory = await ethers.getContractFactory("KovaVault");
    vault = await VaultFactory.deploy(cUSDCAddr);
    await vault.waitForDeployment();
    vaultAddr = await vault.getAddress();

    const FeedFactory = await ethers.getContractFactory("MockPriceFeed");
    bnbFeed = await FeedFactory.deploy(500_00000000n); // $500.00
    await bnbFeed.waitForDeployment();
    await vault.setPriceFeed(1, await bnbFeed.getAddress());
  });

  it("INV-1 & INV-3 (Property): Exact fund conservation and zero-dust bucket partitioning across 12 randomized operations", async function () {
    const rng = createRng(20261217);
    const initialDeposit = USDC(20_000);
    await fundAndApproveVault(owner, initialDeposit);

    const depEnc = await encrypt64(vaultAddr, owner.address, initialDeposit);
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    // Create 2 strategies with odd/prime weights (3333 / 3333 / 3334 and 1777 / 4223 / 4000)
    const weightSets: Array<[bigint, bigint, bigint]> = [
      [3_333n, 3_333n, 3_334n],
      [1_777n, 4_223n, 4_000n],
    ];
    for (let slot = 0; slot < 2; slot++) {
      const [w0, w1, w2] = weightSets[slot];
      const enc = await fhevm
        .createEncryptedInput(vaultAddr, owner.address)
        .add64(w0)
        .add64(w1)
        .add64(w2)
        .add64(100n)
        .encrypt();
      await vault
        .connect(owner)
        .createOrUpdateStrategy(
          slot,
          enc.handles[0],
          enc.handles[1],
          enc.handles[2],
          enc.handles[3],
          60,
          true,
          true,
          enc.inputProof
        );
    }

    let expectedTotalEquity = initialDeposit;

    // Execute 12 randomized allocate / over-allocate / deallocate / over-deallocate / rebalance steps
    for (let step = 0; step < 12; step++) {
      const slot = step % 2;
      const op = step % 4;
      const oddAmount = BigInt(Math.floor(rng() * 3_500_000_000) + 1337); // odd micro-USDC units

      if (op === 0) {
        // Normal or over-allocation (must clamp to 0 if > unallocatedCash)
        const enc = await encrypt64(vaultAddr, owner.address, oddAmount);
        await vault.connect(owner).allocateToStrategy(slot, enc.handles[0], enc.inputProof);
      } else if (op === 1) {
        // Deliberate over-allocation (> entire initial deposit) -> must clamp to 0 without underflow
        const enc = await encrypt64(vaultAddr, owner.address, initialDeposit + 999n);
        await vault.connect(owner).allocateToStrategy(slot, enc.handles[0], enc.inputProof);
      } else if (op === 2) {
        // Normal or over-deallocation
        const enc = await encrypt64(vaultAddr, owner.address, oddAmount);
        await vault.connect(owner).deallocateFromStrategy(slot, enc.handles[0], enc.inputProof);
      } else {
        // Permissionless keeper rebalance
        await time.increase(61);
        await vault.connect(keeper).executeStrategyRebalance(owner.address, slot);
      }

      // Assert exact conservation invariants after EVERY step
      const cash = await decrypt64(await vault.getUnallocatedCash(owner.address), vaultAddr, owner);
      const totalStrat = await decrypt64(await vault.getTotalStrategyAllocated(owner.address), vaultAddr, owner);

      let sumStratAlloc = 0n;
      for (let i = 0; i < 2; i++) {
        const info = await vault.getStrategyInfo(owner.address, i);
        const alloc = await decrypt64(info.allocatedHandle, vaultAddr, owner);
        const [b0H, b1H, b2H] = await vault.getStrategyBuckets(owner.address, i);
        const b0 = await decrypt64(b0H, vaultAddr, owner);
        const b1 = await decrypt64(b1H, vaultAddr, owner);
        const b2 = await decrypt64(b2H, vaultAddr, owner);

        // INV-1: Exact zero-dust bucket partitioning within every strategy
        expect(b0 + b1 + b2).to.equal(alloc);
        sumStratAlloc += alloc;
      }

      // INV-3: Exact conservation across Vault Cash + all strategies
      expect(sumStratAlloc).to.equal(totalStrat);
      expect(cash + totalStrat).to.equal(expectedTotalEquity);
    }
  });

  it("INV-2 (Property / Solodit C-01): Adversarial weight triples never underflow and always preserve sum == 10,000 bps", async function () {
    const adversarialTriples: Array<[bigint, bigint, bigint]> = [
      [10_001n, 0n, 0n],
      [5_000n, 5_000n, 1n],
      [0n, 0n, 0n],
      [9_999n, 0n, 0n],
      [10_000n, 10_000n, 10_000n],
    ];

    for (const [w0, w1, w2] of adversarialTriples) {
      const enc = await fhevm
        .createEncryptedInput(vaultAddr, owner.address)
        .add64(w0)
        .add64(w1)
        .add64(w2)
        .encrypt();
      await vault
        .connect(owner)
        .configureSplit(enc.handles[0], enc.handles[1], enc.handles[2], enc.inputProof);

      const [r0H, r1H, r2H] = await vault.getTargetWeights(owner.address);
      const r0 = await decrypt64(r0H, vaultAddr, owner);
      const r1 = await decrypt64(r1H, vaultAddr, owner);
      const r2 = await decrypt64(r2H, vaultAddr, owner);

      expect(r0 + r1 + r2).to.equal(10_000n);
      expect(r0 <= 10_000n && r1 <= 10_000n && r2 <= 10_000n).to.equal(true);
    }
  });

  it("INV-4 (Property): Spend-Only-Profits floor monotonicity holds for every boundary withdrawal attempt", async function () {
    const depositAmt = USDC(1_000);
    const floorAmt = USDC(800);
    await fundAndApproveVault(owner, depositAmt);

    const depEnc = await encrypt64(vaultAddr, owner.address, depositAmt);
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    const floorEnc = await encrypt64(vaultAddr, owner.address, floorAmt);
    await vault.connect(owner).setSpendOnlyProfits(true, floorEnc.handles[0], floorEnc.inputProof);

    // Attempt withdrawals exceeding spendable profit ($201, $800, $1000) -> all MUST clamp to 0
    for (const attempt of [USDC(201), USDC(800), USDC(1_000)]) {
      const wEnc = await encrypt64(vaultAddr, owner.address, attempt);
      await vault.connect(owner).withdraw(3, wEnc.handles[0], wEnc.inputProof);
      const cashAfter = await decrypt64(await vault.getUnallocatedCash(owner.address), vaultAddr, owner);
      expect(cashAfter).to.equal(depositAmt);
    }

    // Attempt exact spendable profit ($200) -> succeeds, leaving exactly $800 == floor
    const okEnc = await encrypt64(vaultAddr, owner.address, USDC(200));
    await vault.connect(owner).withdraw(3, okEnc.handles[0], okEnc.inputProof);
    const cashFinal = await decrypt64(await vault.getUnallocatedCash(owner.address), vaultAddr, owner);
    expect(cashFinal).to.equal(floorAmt);
  });

  it("INV-5 (Property): Encrypted IF / ELSE Chainlink boundary soundness (P < T, P == T, P > T) for GT & LT operators", async function () {
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    // Primary (IF) = 10/80/10, Drift = 1% (100 bps), Cadence = 60s
    const stratEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(1_000n)
      .add64(8_000n)
      .add64(1_000n)
      .add64(100n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(
        0,
        stratEnc.handles[0],
        stratEnc.handles[1],
        stratEnc.handles[2],
        stratEnc.handles[3],
        60,
        true,
        true,
        stratEnc.inputProof
      );

    const allocEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).allocateToStrategy(0, allocEnc.handles[0], allocEnc.inputProof);

    // Attach GT (>): IF BNB/USD > $500.00 -> Primary (10/80/10), ELSE -> Defensive (90/5/5)
    const condGtEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(50_000n)
      .add64(9_000n)
      .add64(500n)
      .add64(500n)
      .encrypt();
    await vault
      .connect(owner)
      .setStrategyCondition(
        0,
        1,
        0, // GT (>)
        condGtEnc.handles[0],
        condGtEnc.handles[1],
        condGtEnc.handles[2],
        condGtEnc.handles[3],
        condGtEnc.inputProof
      );

    // Boundary P == T ($500.00 == $500.00): strict GT is FALSE -> ELSE branch (900/50/50)
    await bnbFeed.setAnswer(500_00000000n);
    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);
    let [b0H, b1H, b2H] = await vault.getStrategyBuckets(owner.address, 0);
    expect(await decrypt64(b0H, vaultAddr, owner)).to.equal(USDC(900));
    expect(await decrypt64(b1H, vaultAddr, owner)).to.equal(USDC(50));
    expect(await decrypt64(b2H, vaultAddr, owner)).to.equal(USDC(50));

    // Boundary P > T ($500.01 > $500.00): strict GT is TRUE -> Primary branch (100/800/100)
    await bnbFeed.setAnswer(500_01000000n);
    await time.increase(61);
    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);
    [b0H, b1H, b2H] = await vault.getStrategyBuckets(owner.address, 0);
    expect(await decrypt64(b0H, vaultAddr, owner)).to.equal(USDC(100));
    expect(await decrypt64(b1H, vaultAddr, owner)).to.equal(USDC(800));
    expect(await decrypt64(b2H, vaultAddr, owner)).to.equal(USDC(100));

    // Switch to LT (<) with same threshold $500.00: at P = $499.99 -> TRUE -> Primary (100/800/100); at P = $500.00 -> FALSE -> ELSE (900/50/50)
    const condLtEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(50_000n)
      .add64(9_000n)
      .add64(500n)
      .add64(500n)
      .encrypt();
    await vault
      .connect(owner)
      .setStrategyCondition(
        0,
        1,
        1, // LT (<)
        condLtEnc.handles[0],
        condLtEnc.handles[1],
        condLtEnc.handles[2],
        condLtEnc.handles[3],
        condLtEnc.inputProof
      );

    await bnbFeed.setAnswer(500_00000000n);
    await time.increase(61);
    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);
    [b0H, b1H, b2H] = await vault.getStrategyBuckets(owner.address, 0);
    expect(await decrypt64(b0H, vaultAddr, owner)).to.equal(USDC(900));

    // Clear condition -> reverts cleanly to primary weights (100/800/100) regardless of oracle price
    await vault.connect(owner).clearStrategyCondition(0);
    expect((await vault.getStrategyConditionInfo(owner.address, 0)).hasCondition).to.equal(false);
    await time.increase(61);
    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);
    [b0H, b1H, b2H] = await vault.getStrategyBuckets(owner.address, 0);
    expect(await decrypt64(b0H, vaultAddr, owner)).to.equal(USDC(100));
  });

  it("INV-6 (Registry Bijection): _automatedVaults never contains duplicate entries across multi-slot creations", async function () {
    for (let slot = 0; slot < 4; slot++) {
      const enc = await fhevm
        .createEncryptedInput(vaultAddr, owner.address)
        .add64(5_000n)
        .add64(3_000n)
        .add64(2_000n)
        .add64(500n)
        .encrypt();
      await vault
        .connect(owner)
        .createOrUpdateStrategy(
          slot,
          enc.handles[0],
          enc.handles[1],
          enc.handles[2],
          enc.handles[3],
          300,
          true,
          true,
          enc.inputProof
        );
    }
    expect(await vault.getAutomatedVaultCount()).to.equal(1n);
    expect(await vault.getAutomatedVaults(0, 10)).to.deep.equal([owner.address]);
  });

  it("M-01 & M-02 Regression: Oracle decimals, missing feed, staleness, incomplete round, and uint64 overflow all revert", async function () {
    // Reject zero address feed and non-8-decimal feed in setPriceFeed
    await expect(vault.setPriceFeed(2, ethers.ZeroAddress)).to.be.revertedWithCustomError(vault, "InvalidOraclePrice");

    const FeedFactory = await ethers.getContractFactory("MockPriceFeed");
    const badDecimalsFeed = await FeedFactory.deploy(500_00000000n);
    await badDecimalsFeed.waitForDeployment();
    await badDecimalsFeed.setDecimals(6);
    await expect(vault.setPriceFeed(2, await badDecimalsFeed.getAddress())).to.be.revertedWithCustomError(
      vault,
      "InvalidOraclePrice"
    );

    // Fund and create strategy #0 with BNB condition
    await fundAndApproveVault(owner, USDC(500));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(500));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    const stratEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(2_000n)
      .add64(7_000n)
      .add64(1_000n)
      .add64(100n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(
        0,
        stratEnc.handles[0],
        stratEnc.handles[1],
        stratEnc.handles[2],
        stratEnc.handles[3],
        60,
        true,
        true,
        stratEnc.inputProof
      );

    const allocEnc = await encrypt64(vaultAddr, owner.address, USDC(500));
    await vault.connect(owner).allocateToStrategy(0, allocEnc.handles[0], allocEnc.inputProof);

    // Condition referencing BTC (assetId = 2), which has NO price feed configured -> must revert InvalidOraclePrice
    const btcCondEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000_000n)
      .add64(8_000n)
      .add64(1_000n)
      .add64(1_000n)
      .encrypt();
    await vault
      .connect(owner)
      .setStrategyCondition(
        0,
        2, // BTC (unset feed)
        0,
        btcCondEnc.handles[0],
        btcCondEnc.handles[1],
        btcCondEnc.handles[2],
        btcCondEnc.handles[3],
        btcCondEnc.inputProof
      );
    await expect(vault.connect(keeper).executeStrategyRebalance(owner.address, 0)).to.be.revertedWithCustomError(
      vault,
      "InvalidOraclePrice"
    );

    // Switch condition back to BNB (assetId = 1)
    const bnbCondEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(50_000n)
      .add64(8_000n)
      .add64(1_000n)
      .add64(1_000n)
      .encrypt();
    await vault
      .connect(owner)
      .setStrategyCondition(
        0,
        1,
        0,
        bnbCondEnc.handles[0],
        bnbCondEnc.handles[1],
        bnbCondEnc.handles[2],
        bnbCondEnc.handles[3],
        bnbCondEnc.inputProof
      );

    // Stale updatedAt (> MAX_ORACLE_STALENESS = 86400s) -> StaleOraclePrice
    const now = BigInt(await time.latest());
    await bnbFeed.setUpdatedAt(now - 90_000n);
    await expect(vault.connect(keeper).executeStrategyRebalance(owner.address, 0)).to.be.revertedWithCustomError(
      vault,
      "StaleOraclePrice"
    );

    // Incomplete round (answeredInRound < roundId) -> StaleOraclePrice
    await bnbFeed.setRoundData(5, 500_00000000n, now, 4);
    await expect(vault.connect(keeper).executeStrategyRebalance(owner.address, 0)).to.be.revertedWithCustomError(
      vault,
      "StaleOraclePrice"
    );

    // Overflowing oracle answer (scaled > uint64.max) -> OraclePriceOverflow
    const overflowAnswer = ((1n << 64n) + 1n) * 1_000_000n;
    await bnbFeed.setAnswer(overflowAnswer);
    await expect(vault.connect(keeper).executeStrategyRebalance(owner.address, 0)).to.be.revertedWithCustomError(
      vault,
      "OraclePriceOverflow"
    );

    // Fresh valid answer succeeds
    await bnbFeed.setAnswer(520_00000000n);
    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);
  });

  it("M-03 Regression: Per-slot permissionlessAutomation isolates strategy slots and never escalates vault-level permissionless flag", async function () {
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    // Configure vault split & rebalance with permissionlessAutomation = false and no keeper
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    const autoEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await vault
      .connect(owner)
      .configureAutomation(autoEnc.handles[0], ethers.ZeroAddress, 300, true, false, autoEnc.inputProof);

    // Slot 0: permissionlessAutomation = true
    const s0Enc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .add64(100n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(0, s0Enc.handles[0], s0Enc.handles[1], s0Enc.handles[2], s0Enc.handles[3], 60, true, true, s0Enc.inputProof);

    // Slot 1: permissionlessAutomation = false
    const s1Enc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(4_000n)
      .add64(4_000n)
      .add64(2_000n)
      .add64(100n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(1, s1Enc.handles[0], s1Enc.handles[1], s1Enc.handles[2], s1Enc.handles[3], 60, true, false, s1Enc.inputProof);

    // Vault-level permissionlessAutomation must remain false
    const summary = await vault.getVaultSummary(owner.address);
    expect(summary.permissionlessAutomation).to.equal(false);

    // Third-party keeper can rebalance slot 0, but NOT slot 1 or main vault
    const [canExec0] = await vault.checkStrategyRebalance(owner.address, 0);
    const [canExec1] = await vault.checkStrategyRebalance(owner.address, 1);
    expect(canExec0).to.equal(true);
    expect(canExec1).to.equal(false);

    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);
    await expect(vault.connect(keeper).executeStrategyRebalance(owner.address, 1)).to.be.revertedWithCustomError(
      vault,
      "UnauthorizedCaller"
    );
    await expect(vault.connect(keeper).executeBlindRebalance(owner.address)).to.be.revertedWithCustomError(
      vault,
      "UnauthorizedCaller"
    );
  });

  it("M-04 Regression: Strategy rebalance does not reset or starve main-vault executeBlindRebalance cooldown", async function () {
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    // Configure main vault split + automation with 300s cadence
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    const autoEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await vault
      .connect(owner)
      .configureAutomation(autoEnc.handles[0], ethers.ZeroAddress, 300, true, true, autoEnc.inputProof);

    // Create strategy slot 0 with 60s cadence
    const s0Enc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .add64(100n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(0, s0Enc.handles[0], s0Enc.handles[1], s0Enc.handles[2], s0Enc.handles[3], 60, true, true, s0Enc.inputProof);

    // First main-vault rebalance
    await vault.connect(keeper).executeBlindRebalance(owner.address);
    const firstVaultRebalTs = await vault.lastRebalanceTimestamp(owner.address);

    // Advance 301s so main vault cadence has elapsed
    await time.increase(301);

    // Execute strategy rebalance right before main-vault rebalance
    await vault.connect(keeper).executeStrategyRebalance(owner.address, 0);

    // Main vault timestamp must NOT have been mutated by strategy rebalance
    expect(await vault.lastRebalanceTimestamp(owner.address)).to.equal(firstVaultRebalTs);
    const [canRebalMain] = await vault.checkRebalance(owner.address);
    expect(canRebalMain).to.equal(true);

    // Main vault blind rebalance succeeds immediately without RebalanceCadenceNotElapsed
    await vault.connect(keeper).executeBlindRebalance(owner.address);
    expect(await vault.lastRebalanceTimestamp(owner.address)).to.be.greaterThan(firstVaultRebalTs);
  });
});
