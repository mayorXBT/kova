import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { TestUSDC, ConfidentialUSDC, KovaVault } from "../typechain-types";

const USDC = (amount: number | bigint) => BigInt(amount) * 1_000_000n;

const EventType = {
  None: 0,
  Deposit: 1,
  Withdraw: 2,
  SplitConfigured: 3,
  SplitExecuted: 4,
  RebalanceConfigured: 5,
  RebalanceExecuted: 6,
  AutoPayConfigured: 7,
  AutoPayExecuted: 8,
  ProfitFloorUpdated: 9,
  StrategyCreated: 10,
  StrategyFunded: 11,
  StrategyDeallocated: 12,
  StrategyRebalanced: 13,
} as const;

describe("KovaVault v3 Confidential Personal Finance", function () {
  let owner: HardhatEthersSigner;
  let keeper: HardhatEthersSigner;
  let recipient: HardhatEthersSigner;
  let attacker: HardhatEthersSigner;

  let testUSDC: TestUSDC;
  let cUSDC: ConfidentialUSDC;
  let vault: KovaVault;

  let cUSDCAddr: string;
  let vaultAddr: string;

  async function fundAndApproveVault(user: HardhatEthersSigner, amount: bigint) {
    await testUSDC.connect(user).faucet(amount);
    await testUSDC.connect(user).approve(cUSDCAddr, amount);
    await cUSDC.connect(user).wrap(user.address, amount);
    const farFuture = BigInt(Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600);
    await cUSDC.connect(user).setOperator(vaultAddr, farFuture);
  }

  async function encrypt64(contractAddress: string, userAddress: string, value: bigint) {
    return fhevm.createEncryptedInput(contractAddress, userAddress).add64(value).encrypt();
  }

  async function decryptCash(user: HardhatEthersSigner, targetOwner: string = user.address) {
    const cashH = await vault.getUnallocatedCash(targetOwner);
    return fhevm.userDecryptEuint(FhevmType.euint64, cashH, vaultAddr, user);
  }

  async function decryptTotalStrategyAllocated(user: HardhatEthersSigner, targetOwner: string = user.address) {
    const totalH = await vault.getTotalStrategyAllocated(targetOwner);
    return fhevm.userDecryptEuint(FhevmType.euint64, totalH, vaultAddr, user);
  }

  async function decryptBucketBalances(user: HardhatEthersSigner, targetOwner: string = user.address) {
    const [savingsH, investmentsH, spendingH] = await vault.getBucketBalances(targetOwner);
    const savings = await fhevm.userDecryptEuint(FhevmType.euint64, savingsH, vaultAddr, user);
    const investments = await fhevm.userDecryptEuint(FhevmType.euint64, investmentsH, vaultAddr, user);
    const spending = await fhevm.userDecryptEuint(FhevmType.euint64, spendingH, vaultAddr, user);
    return { savings, investments, spending };
  }

  async function decryptStrategyBuckets(
    user: HardhatEthersSigner,
    strategyId: number,
    targetOwner: string = user.address
  ) {
    const [b0H, b1H, b2H] = await vault.getStrategyBuckets(targetOwner, strategyId);
    const b0 = await fhevm.userDecryptEuint(FhevmType.euint64, b0H, vaultAddr, user);
    const b1 = await fhevm.userDecryptEuint(FhevmType.euint64, b1H, vaultAddr, user);
    const b2 = await fhevm.userDecryptEuint(FhevmType.euint64, b2H, vaultAddr, user);
    return { b0, b1, b2 };
  }

  beforeEach(async function () {
    [owner, keeper, recipient, attacker] = await ethers.getSigners();

    const TestUSDCFactory = await ethers.getContractFactory("TestUSDC");
    testUSDC = (await TestUSDCFactory.deploy()) as unknown as TestUSDC;
    await testUSDC.waitForDeployment();

    const ConfidentialUSDCFactory = await ethers.getContractFactory("ConfidentialUSDC");
    cUSDC = (await ConfidentialUSDCFactory.deploy(await testUSDC.getAddress())) as unknown as ConfidentialUSDC;
    await cUSDC.waitForDeployment();
    cUSDCAddr = await cUSDC.getAddress();

    const KovaVaultFactory = await ethers.getContractFactory("KovaVault");
    vault = (await KovaVaultFactory.deploy(cUSDCAddr)) as unknown as KovaVault;
    await vault.waitForDeployment();
    vaultAddr = await vault.getAddress();
  });

  it("Test 1: Faucet TestUSDC -> wrap to cUSDC -> setOperator -> confidential deposit lands in Vault Cash -> owner decrypts exact balance", async function () {
    const depositAmount = USDC(1_000);
    await fundAndApproveVault(owner, depositAmount);

    // Verify cUSDC balance before deposit
    const cBalBeforeH = await cUSDC.confidentialBalanceOf(owner.address);
    const cBalBefore = await fhevm.userDecryptEuint(FhevmType.euint64, cBalBeforeH, cUSDCAddr, owner);
    expect(cBalBefore).to.equal(depositAmount);

    // Confidential deposit into KovaVault credits Vault Cash (unallocatedCash)
    const enc = await encrypt64(vaultAddr, owner.address, depositAmount);
    await vault.connect(owner).deposit(enc.handles[0], enc.inputProof);

    // Owner decrypts unallocated Vault Cash
    const cash = await decryptCash(owner);
    expect(cash).to.equal(depositAmount);

    const totalDepositedH = await vault.getTotalDeposited(owner.address);
    const totalDeposited = await fhevm.userDecryptEuint(FhevmType.euint64, totalDepositedH, vaultAddr, owner);
    expect(totalDeposited).to.equal(depositAmount);

    // Owner's wallet cUSDC balance is now 0
    const cBalAfterH = await cUSDC.confidentialBalanceOf(owner.address);
    const cBalAfter = await fhevm.userDecryptEuint(FhevmType.euint64, cBalAfterH, cUSDCAddr, owner);
    expect(cBalAfter).to.equal(0n);
  });

  it("Test 2: Encrypted Salary Splitter (50% / 30% / 20%) -> deposit 1,000 cUSDC -> executePrivateSplit -> decrypted buckets are 500 / 300 / 200", async function () {
    const depositAmount = USDC(1_000);
    await fundAndApproveVault(owner, depositAmount);

    // Configure encrypted split weights: 5000 / 3000 / 2000 bps
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();

    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    // Deposit 1,000 cUSDC -> sits in Vault Cash until explicitly split or allocated
    const depEnc = await encrypt64(vaultAddr, owner.address, depositAmount);
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);
    expect(await decryptCash(owner)).to.equal(depositAmount);

    // Run Private Split -> moves Vault Cash into 500 / 300 / 200 buckets and zeroes unallocatedCash
    await vault.connect(owner).executePrivateSplit();

    expect(await decryptCash(owner)).to.equal(0n);
    const { savings, investments, spending } = await decryptBucketBalances(owner);
    expect(savings).to.equal(USDC(500));
    expect(investments).to.equal(USDC(300));
    expect(spending).to.equal(USDC(200));
  });

  it("Test 3: Blind Rebalance — rebalances when drift > threshold, no-op when drift <= threshold, callable by keeper without seeing plaintext", async function () {
    // Deposit 1,000 cUSDC and seed buckets as 100% / 0% / 0%
    const initialDeposit = USDC(1_000);
    await fundAndApproveVault(owner, initialDeposit);
    const depEnc = await encrypt64(vaultAddr, owner.address, initialDeposit);
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    const seedSplitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(10_000n)
      .add64(0n)
      .add64(0n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(seedSplitEnc.handles[0], seedSplitEnc.handles[1], seedSplitEnc.handles[2], seedSplitEnc.inputProof);
    await vault.connect(owner).executePrivateSplit();

    // Update target allocation to 50% / 30% / 20% -> creates 50% drift (1000/0/0 vs 500/300/200)
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    // First configure drift threshold = 6000 bps (60%) -> 50% <= 60% => should be a NO-OP
    const highThresholdEnc = await encrypt64(vaultAddr, owner.address, 6_000n);
    await vault.connect(owner).configureRebalance(highThresholdEnc.handles[0], keeper.address, highThresholdEnc.inputProof);

    // Keeper triggers blind rebalance -> should remain unchanged (1000 / 0 / 0)
    await vault.connect(keeper).executeBlindRebalance(owner.address);
    const afterNoOp = await decryptBucketBalances(owner);
    expect(afterNoOp.savings).to.equal(USDC(1_000));
    expect(afterNoOp.investments).to.equal(0n);
    expect(afterNoOp.spending).to.equal(0n);

    // Now configure drift threshold = 500 bps (5%) -> 50% > 5% => should REBALANCE to 500 / 300 / 200
    const lowThresholdEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await vault.connect(owner).configureRebalance(lowThresholdEnc.handles[0], keeper.address, lowThresholdEnc.inputProof);

    // Keeper triggers blind rebalance
    await vault.connect(keeper).executeBlindRebalance(owner.address);
    const afterRebalance = await decryptBucketBalances(owner);
    expect(afterRebalance.savings).to.equal(USDC(500));
    expect(afterRebalance.investments).to.equal(USDC(300));
    expect(afterRebalance.spending).to.equal(USDC(200));

    // Verify keeper CANNOT decrypt owner's bucket balances
    const [savingsH] = await vault.getBucketBalances(owner.address);
    let keeperDecryptFailed = false;
    try {
      await fhevm.userDecryptEuint(FhevmType.euint64, savingsH, vaultAddr, keeper);
    } catch {
      keeperDecryptFailed = true;
    }
    expect(keeperDecryptFailed).to.equal(true);
  });

  it("Test 4: Recurring Auto-Pay — pays from spending bucket and falls back homomorphically to Vault Cash", async function () {
    // Configure 50/30/20 split, deposit 1,000 cUSDC, execute split -> spending has 200 cUSDC
    await fundAndApproveVault(owner, USDC(1_200));
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);
    await vault.connect(owner).executePrivateSplit();

    // Deposit an extra 200 cUSDC into unallocated Vault Cash
    const cashDepEnc = await encrypt64(vaultAddr, owner.address, USDC(200));
    await vault.connect(owner).deposit(cashDepEnc.handles[0], cashDepEnc.inputProof);

    // Authorize keeper via rebalance config so keeper can also execute Auto-Pay
    const threshEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await vault.connect(owner).configureRebalance(threshEnc.handles[0], keeper.address, threshEnc.inputProof);

    // Schedule Auto-Pay rule #0: 75 cUSDC every 30 days (paid from spending)
    const interval = 30n * 24n * 3600n;
    const billAmount = USDC(75);
    const billEnc = await encrypt64(vaultAddr, owner.address, billAmount);
    await vault
      .connect(owner)
      .configureAutoPay(0, recipient.address, billEnc.handles[0], interval, true, billEnc.inputProof);

    // Attempting to execute before interval elapses reverts
    await expect(vault.connect(keeper).executeAutoPay(owner.address, 0)).to.be.revertedWithCustomError(
      vault,
      "AutoPayIntervalNotElapsed"
    );

    // Advance time by 30 days and execute Auto-Pay rule #0 via keeper
    await time.increase(interval);
    await vault.connect(keeper).executeAutoPay(owner.address, 0);

    // Owner's spending bucket decremented from 200 -> 125 cUSDC; cash stays 200
    const afterRule0 = await decryptBucketBalances(owner);
    expect(afterRule0.savings).to.equal(USDC(500));
    expect(afterRule0.investments).to.equal(USDC(300));
    expect(afterRule0.spending).to.equal(USDC(125));
    expect(await decryptCash(owner)).to.equal(USDC(200));

    // Schedule Auto-Pay rule #1: 150 cUSDC (> spending 125, <= Vault Cash 200) -> falls back to Vault Cash!
    const bill2Amount = USDC(150);
    const bill2Enc = await encrypt64(vaultAddr, owner.address, bill2Amount);
    await vault
      .connect(owner)
      .configureAutoPay(1, recipient.address, bill2Enc.handles[0], interval, true, bill2Enc.inputProof);

    await time.increase(interval);
    await vault.connect(keeper).executeAutoPay(owner.address, 1);

    // Spending remains 125, Vault Cash drops 200 -> 50, recipient received 75 + 150 = 225 cUSDC
    const afterRule1 = await decryptBucketBalances(owner);
    expect(afterRule1.spending).to.equal(USDC(125));
    expect(await decryptCash(owner)).to.equal(USDC(50));

    const recipientBalH = await cUSDC.confidentialBalanceOf(recipient.address);
    const recipientBal = await fhevm.userDecryptEuint(FhevmType.euint64, recipientBalH, cUSDCAddr, recipient);
    expect(recipientBal).to.equal(billAmount + bill2Amount);
  });

  it("Test 5: Spend-Only-Profits rule — principal floor protects Vault Cash principal, profits above floor can be withdrawn via bucketIndex 3", async function () {
    // Deposit 1,000 cUSDC as principal into Vault Cash
    await fundAndApproveVault(owner, USDC(1_200));
    const dep1 = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(dep1.handles[0], dep1.inputProof);

    // Invalid bucketIndex > 3 reverts with InvalidBucketIndex
    const badBucketEnc = await encrypt64(vaultAddr, owner.address, USDC(10));
    await expect(
      vault.connect(owner).withdraw(4, badBucketEnc.handles[0], badBucketEnc.inputProof)
    ).to.be.revertedWithCustomError(vault, "InvalidBucketIndex");

    // Enable Spend-Only-Profits with encrypted principal floor = 1,000 cUSDC
    const floorEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).setSpendOnlyProfits(true, floorEnc.handles[0], floorEnc.inputProof);

    // Attempt to withdraw 100 cUSDC from Vault Cash (bucketIndex 3) when total == floor -> branchless 0 withdrawn
    const w1 = await encrypt64(vaultAddr, owner.address, USDC(100));
    await vault.connect(owner).withdraw(3, w1.handles[0], w1.inputProof);
    expect(await decryptCash(owner)).to.equal(USDC(1_000));

    // Deposit 200 cUSDC profit -> total is now 1,200 cUSDC (200 cUSDC profit available)
    const dep2 = await encrypt64(vaultAddr, owner.address, USDC(200));
    await vault.connect(owner).deposit(dep2.handles[0], dep2.inputProof);

    // Attempting to withdraw 250 cUSDC (> 200 profit) -> branchless 0 withdrawn
    const w2 = await encrypt64(vaultAddr, owner.address, USDC(250));
    await vault.connect(owner).withdraw(3, w2.handles[0], w2.inputProof);
    expect(await decryptCash(owner)).to.equal(USDC(1_200));

    // Withdrawing 150 cUSDC (<= 200 profit) -> succeeds!
    const w3 = await encrypt64(vaultAddr, owner.address, USDC(150));
    await vault.connect(owner).withdraw(3, w3.handles[0], w3.inputProof);
    expect(await decryptCash(owner)).to.equal(USDC(1_050));

    // Owner wallet received 150 cUSDC back
    const ownerWalletH = await cUSDC.confidentialBalanceOf(owner.address);
    const ownerWalletBal = await fhevm.userDecryptEuint(FhevmType.euint64, ownerWalletH, cUSDCAddr, owner);
    expect(ownerWalletBal).to.equal(USDC(150));
  });

  it("Test 6: Access Control & Metadata-Safe Events — unauthorized address cannot decrypt, VaultEvent only emits (vaultHash, eventType, timestamp)", async function () {
    await fundAndApproveVault(owner, USDC(500));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(500));

    const tx = await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);
    const receipt = await tx.wait();
    expect(receipt).to.not.be.null;

    // Parse VaultEvent logs emitted by KovaVault
    const vaultLogs = receipt!.logs
      .filter((log) => log.address.toLowerCase() === vaultAddr.toLowerCase())
      .map((log) => vault.interface.parseLog({ topics: [...log.topics], data: log.data }))
      .filter((parsed): parsed is NonNullable<typeof parsed> => parsed !== null);

    expect(vaultLogs.length).to.equal(1);
    const ev = vaultLogs[0];
    expect(ev.name).to.equal("VaultEvent");
    expect(ev.fragment.inputs.map((i) => i.name)).to.deep.equal(["vaultHash", "eventType", "timestamp"]);
    expect(ev.args.vaultHash).to.equal(await vault.getVaultHash(owner.address));
    expect(ev.args.eventType).to.equal(BigInt(EventType.Deposit));
    expect(ev.args.timestamp).to.be.greaterThan(0n);

    // Ensure owner's plaintext address does not appear in raw VaultEvent topics or data
    const rawVaultLog = receipt!.logs.find((log) => log.address.toLowerCase() === vaultAddr.toLowerCase())!;
    const strippedOwnerAddr = owner.address.slice(2).toLowerCase();
    expect(rawVaultLog.data.toLowerCase()).to.not.include(strippedOwnerAddr);
    for (const topic of rawVaultLog.topics) {
      expect(topic.toLowerCase()).to.not.include(strippedOwnerAddr);
    }

    // Verify unauthorized attacker CANNOT decrypt owner's unallocated cash
    const cashH = await vault.getUnallocatedCash(owner.address);
    let attackerDecryptFailed = false;
    try {
      await fhevm.userDecryptEuint(FhevmType.euint64, cashH, vaultAddr, attacker);
    } catch {
      attackerDecryptFailed = true;
    }
    expect(attackerDecryptFailed).to.equal(true);

    // Verify unauthorized attacker CANNOT call executeBlindRebalance or executeAutoPay
    await expect(
      vault.connect(attacker).executeBlindRebalance.staticCall(owner.address)
    ).to.be.revertedWithCustomError(vault, "UnauthorizedCaller");
    await expect(
      vault.connect(attacker).executeAutoPay.staticCall(owner.address, 0)
    ).to.be.revertedWithCustomError(vault, "UnauthorizedCaller");
  });

  it("Test 7 (Solodit C-01 Regression): Malicious weights summing > 10,000 bps cannot cause FHE.sub underflow or infinite spending balance", async function () {
    await fundAndApproveVault(attacker, USDC(100));

    // Attacker tries to set weights (8000, 8000, 0) summing to 16,000 > 10,000
    const badWeights = await fhevm
      .createEncryptedInput(vaultAddr, attacker.address)
      .add64(8_000n)
      .add64(8_000n)
      .add64(0n)
      .encrypt();
    await vault
      .connect(attacker)
      .configureSplit(badWeights.handles[0], badWeights.handles[1], badWeights.handles[2], badWeights.inputProof);

    // Deposit 100 cUSDC and execute private split
    const dep = await encrypt64(vaultAddr, attacker.address, USDC(100));
    await vault.connect(attacker).deposit(dep.handles[0], dep.inputProof);
    await vault.connect(attacker).executePrivateSplit();

    // Contract must fall back to safe (10_000, 0, 0) instead of underflowing spending to 2^64 - 60
    const buckets = await decryptBucketBalances(attacker);
    expect(buckets.savings).to.equal(USDC(100));
    expect(buckets.investments).to.equal(0n);
    expect(buckets.spending).to.equal(0n);
    expect(buckets.savings + buckets.investments + buckets.spending).to.equal(USDC(100));
  });

  it("Test 8 (Solodit M-02 & H-02 Regression): AutoPay rejects vault self-transfer and driftThresholdBps clamps to <= 10,000", async function () {
    // M-02: configureAutoPay must reject recipient == address(vault) to prevent stranding funds
    const payEnc = await encrypt64(vaultAddr, owner.address, USDC(50));
    await expect(
      vault.connect(owner).configureAutoPay(0, vaultAddr, payEnc.handles[0], 3600, true, payEnc.inputProof)
    ).to.be.revertedWithCustomError(vault, "InvalidRecipient");

    // H-02: configureRebalance with driftThresholdBps > 10_000 clamps safely to 10_000
    const hugeDrift = await encrypt64(vaultAddr, owner.address, 999_999n);
    await vault.connect(owner).configureRebalance(hugeDrift.handles[0], keeper.address, hugeDrift.inputProof);

    const driftH = await vault.getDriftThreshold(owner.address);
    const decryptedDrift = await fhevm.userDecryptEuint(FhevmType.euint64, driftH, vaultAddr, owner);
    expect(decryptedDrift).to.equal(10_000n);
  });

  it("Test 9: configureAutomation + checkRebalance + checkVaultAutomation + permissionless keeper executes blind rebalance on cadence while owner is offline", async function () {
    // Initially unconfigured
    expect(await vault.vaultConfigured(owner.address)).to.equal(false);
    expect(await vault.getAutomatedVaultCount()).to.equal(0n);

    // Deposit 1,000 cUSDC and seed buckets to 100% / 0% / 0%
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    const seedSplitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(10_000n)
      .add64(0n)
      .add64(0n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(seedSplitEnc.handles[0], seedSplitEnc.handles[1], seedSplitEnc.handles[2], seedSplitEnc.inputProof);
    await vault.connect(owner).executePrivateSplit();

    // Update target allocation to 50% / 30% / 20%
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    // Reject cadence < MIN_REBALANCE_CADENCE (60s) when autoRebalanceEnabled is true
    const badCadenceEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await expect(
      vault
        .connect(owner)
        .configureAutomation(badCadenceEnc.handles[0], ethers.ZeroAddress, 30, true, true, badCadenceEnc.inputProof)
    ).to.be.revertedWithCustomError(vault, "InvalidCadence");

    // Configure permissionless automated rebalancing: 500 bps drift threshold, 300s cadence, no fixed keeper
    const cadence = 300n;
    const autoEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await vault
      .connect(owner)
      .configureAutomation(autoEnc.handles[0], ethers.ZeroAddress, cadence, true, true, autoEnc.inputProof);

    // Vault is registered in automated registry and ready for first execution
    expect(await vault.getAutomatedVaultCount()).to.equal(1n);
    expect(await vault.getAutomatedVaults(0, 10)).to.deep.equal([owner.address]);

    const expectedPayload = vault.interface.encodeFunctionData("executeBlindRebalance", [owner.address]);
    const [canRebal1, payload1] = await vault.checkRebalance(owner.address);
    expect(canRebal1).to.equal(true);
    expect(payload1).to.equal(expectedPayload);

    const [canAuto1, autoPayload1] = await vault.checkVaultAutomation(owner.address);
    expect(canAuto1).to.equal(true);
    expect(autoPayload1).to.equal(expectedPayload);

    // Permissionless third-party keeper (attacker signer, not owner or authorizedKeeper) executes via payload
    await attacker.sendTransaction({ to: vaultAddr, data: autoPayload1 });

    // Buckets rebalanced offline from 1000/0/0 -> 500/300/200
    const afterFirst = await decryptBucketBalances(owner);
    expect(afterFirst.savings).to.equal(USDC(500));
    expect(afterFirst.investments).to.equal(USDC(300));
    expect(afterFirst.spending).to.equal(USDC(200));

    const firstRebalTs = await vault.lastRebalanceTimestamp(owner.address);
    expect(firstRebalTs).to.be.greaterThan(0n);

    // Immediately after rebalance: checkers return false and early call reverts with RebalanceCadenceNotElapsed
    const [canRebalTooEarly] = await vault.checkRebalance(owner.address);
    expect(canRebalTooEarly).to.equal(false);
    const [canAutoTooEarly] = await vault.checkVaultAutomation(owner.address);
    expect(canAutoTooEarly).to.equal(false);

    await expect(
      vault.connect(attacker).executeBlindRebalance(owner.address)
    ).to.be.revertedWithCustomError(vault, "RebalanceCadenceNotElapsed");

    // Advance time past cadence (300s) -> checker becomes true and permissionless keeper succeeds
    await time.increase(cadence);
    const [canRebal2, payload2] = await vault.checkVaultAutomation(owner.address);
    expect(canRebal2).to.equal(true);
    expect(payload2).to.equal(expectedPayload);

    await attacker.sendTransaction({ to: vaultAddr, data: payload2 });
    const secondRebalTs = await vault.lastRebalanceTimestamp(owner.address);
    expect(secondRebalTs).to.be.greaterThanOrEqual(firstRebalTs + cadence);

    // Verify getVaultSummary and individual view getters reflect exact on-chain state
    expect(await vault.vaultConfigured(owner.address)).to.equal(true);
    expect(await vault.rebalanceCadence(owner.address)).to.equal(cadence);
    expect(await vault.autoPayRuleCount(owner.address)).to.equal(0n);

    const summary = await vault.getVaultSummary(owner.address);
    expect(summary.vaultConfigured).to.equal(true);
    expect(summary.splitConfigured).to.equal(true);
    expect(summary.rebalanceConfigured).to.equal(true);
    expect(summary.spendOnlyProfits).to.equal(false);
    expect(summary.autoRebalanceEnabled).to.equal(true);
    expect(summary.permissionlessAutomation).to.equal(true);
    expect(summary.authorizedKeeper).to.equal(ethers.ZeroAddress);
    expect(summary.rebalanceCadenceSeconds).to.equal(cadence);
    expect(summary.lastRebalanceAt).to.equal(secondRebalTs);
    expect(summary.activeAutoPayCount).to.equal(0n);
    expect(summary.activeStrategyCount).to.equal(0n);
    expect(summary.vaultHash).to.equal(await vault.getVaultHash(owner.address));
  });

  it("Test 10: checkAutoPay + _automatedVaults registry tracking + permissionless keeper executes due Auto-Pay rule offline", async function () {
    // Configure 50/30/20 split, deposit 1,000 cUSDC, execute split -> spending has 200 cUSDC
    await fundAndApproveVault(owner, USDC(1_000));
    const splitEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .encrypt();
    await vault
      .connect(owner)
      .configureSplit(splitEnc.handles[0], splitEnc.handles[1], splitEnc.handles[2], splitEnc.inputProof);

    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);
    await vault.connect(owner).executePrivateSplit();

    // Schedule Auto-Pay rule #1 (50 cUSDC every 1 hour) BEFORE enabling permissionless automation
    const interval = 3600n;
    const billAmount = USDC(50);
    const billEnc = await encrypt64(vaultAddr, owner.address, billAmount);
    await vault
      .connect(owner)
      .configureAutoPay(1, recipient.address, billEnc.handles[0], interval, true, billEnc.inputProof);

    expect(await vault.autoPayRuleCount(owner.address)).to.equal(1n);
    // Not in automated registry yet because neither keeper nor permissionlessAutomation is enabled
    expect(await vault.getAutomatedVaultCount()).to.equal(0n);

    // Enable permissionlessAutomation (with autoRebalanceEnabled = false so only Auto-Pay triggers)
    const autoEnc = await encrypt64(vaultAddr, owner.address, 500n);
    await vault
      .connect(owner)
      .configureAutomation(autoEnc.handles[0], ethers.ZeroAddress, 0, false, true, autoEnc.inputProof);

    // Now tracked in _automatedVaults registry
    expect(await vault.getAutomatedVaultCount()).to.equal(1n);
    expect(await vault.getAutomatedVaults(0, 10)).to.deep.equal([owner.address]);

    // Before interval elapses: checkAutoPay and checkVaultAutomation both return false
    const [canPayBefore] = await vault.checkAutoPay(owner.address, 1);
    expect(canPayBefore).to.equal(false);
    const [canAutoBefore] = await vault.checkVaultAutomation(owner.address);
    expect(canAutoBefore).to.equal(false);

    // Advance time by 1 hour -> checkAutoPay and checkVaultAutomation return executeAutoPay(owner, 1)
    await time.increase(interval);
    const expectedAutoPayPayload = vault.interface.encodeFunctionData("executeAutoPay", [owner.address, 1]);

    const [canPayAfter, payPayload] = await vault.checkAutoPay(owner.address, 1);
    expect(canPayAfter).to.equal(true);
    expect(payPayload).to.equal(expectedAutoPayPayload);

    const [canAutoAfter, autoPayload] = await vault.checkVaultAutomation(owner.address);
    expect(canAutoAfter).to.equal(true);
    expect(autoPayload).to.equal(expectedAutoPayPayload);

    // Permissionless keeper (attacker signer) executes Auto-Pay offline via returned payload
    await attacker.sendTransaction({ to: vaultAddr, data: autoPayload });

    // Verify recipient received 50 cUSDC and owner's spending bucket dropped 200 -> 150 cUSDC
    const recipientBalH = await cUSDC.confidentialBalanceOf(recipient.address);
    const recipientBal = await fhevm.userDecryptEuint(FhevmType.euint64, recipientBalH, cUSDCAddr, recipient);
    expect(recipientBal).to.equal(billAmount);

    const buckets = await decryptBucketBalances(owner);
    expect(buckets.spending).to.equal(USDC(150));

    // After execution, checker returns false again until next interval
    const [canAutoDone] = await vault.checkVaultAutomation(owner.address);
    expect(canAutoDone).to.equal(false);

    // Disabling Auto-Pay rule #1 decrements activeAutoPayCount to 0 and removes owner from _automatedVaults
    const disableEnc = await encrypt64(vaultAddr, owner.address, billAmount);
    await vault
      .connect(owner)
      .configureAutoPay(1, recipient.address, disableEnc.handles[0], interval, false, disableEnc.inputProof);

    expect(await vault.autoPayRuleCount(owner.address)).to.equal(0n);
    expect(await vault.getAutomatedVaultCount()).to.equal(0n);
    expect(await vault.getAutomatedVaults(0, 10)).to.deep.equal([]);
  });

  it("Test 11: Multi-Strategy Vault Cash Allocation & Deallocation — deposit $1,000, allocate $600 to Strategy #0 and $300 to Strategy #1, deallocate $200 back to Vault Cash", async function () {
    expect(await vault.MAX_STRATEGIES()).to.equal(8n);

    // Deposit $1,000 into Vault Cash
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    // Create Strategy #0 (50% / 30% / 20%, drift 500 bps, cadence 3600s)
    const strat0Enc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .add64(500n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(
        0,
        strat0Enc.handles[0],
        strat0Enc.handles[1],
        strat0Enc.handles[2],
        strat0Enc.handles[3],
        3600,
        true,
        true,
        strat0Enc.inputProof
      );

    // Create Strategy #1 (20% / 60% / 20%, drift 500 bps, cadence 3600s)
    const strat1Enc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(2_000n)
      .add64(6_000n)
      .add64(2_000n)
      .add64(500n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(
        1,
        strat1Enc.handles[0],
        strat1Enc.handles[1],
        strat1Enc.handles[2],
        strat1Enc.handles[3],
        3600,
        true,
        true,
        strat1Enc.inputProof
      );

    // Reject allocating to inactive strategy #2 or invalid strategy #8
    const dummyEnc = await encrypt64(vaultAddr, owner.address, USDC(50));
    await expect(
      vault.connect(owner).allocateToStrategy(2, dummyEnc.handles[0], dummyEnc.inputProof)
    ).to.be.revertedWithCustomError(vault, "StrategyNotActive");
    await expect(
      vault.connect(owner).allocateToStrategy(8, dummyEnc.handles[0], dummyEnc.inputProof)
    ).to.be.revertedWithCustomError(vault, "InvalidStrategyId");

    // Allocate $600 to Strategy #0
    const alloc0Enc = await encrypt64(vaultAddr, owner.address, USDC(600));
    await vault.connect(owner).allocateToStrategy(0, alloc0Enc.handles[0], alloc0Enc.inputProof);

    // Allocate $300 to Strategy #1
    const alloc1Enc = await encrypt64(vaultAddr, owner.address, USDC(300));
    await vault.connect(owner).allocateToStrategy(1, alloc1Enc.handles[0], alloc1Enc.inputProof);

    // Verify decrypted Vault Cash == 100, Strategy #0 == 600, Strategy #1 == 300, totalStrategyAllocated == 900
    expect(await decryptCash(owner)).to.equal(USDC(100));
    expect(await decryptTotalStrategyAllocated(owner)).to.equal(USDC(900));

    const info0 = await vault.getStrategyInfo(owner.address, 0);
    expect(info0.active).to.equal(true);
    expect(info0.strategyId).to.equal(0n);
    const strat0Bal = await fhevm.userDecryptEuint(FhevmType.euint64, info0.allocatedHandle, vaultAddr, owner);
    expect(strat0Bal).to.equal(USDC(600));

    const s0Buckets = await decryptStrategyBuckets(owner, 0);
    expect(s0Buckets.b0).to.equal(USDC(300));
    expect(s0Buckets.b1).to.equal(USDC(180));
    expect(s0Buckets.b2).to.equal(USDC(120));

    const info1 = await vault.getStrategyInfo(owner.address, 1);
    expect(info1.active).to.equal(true);
    const strat1Bal = await fhevm.userDecryptEuint(FhevmType.euint64, info1.allocatedHandle, vaultAddr, owner);
    expect(strat1Bal).to.equal(USDC(300));

    const s1Buckets = await decryptStrategyBuckets(owner, 1);
    expect(s1Buckets.b0).to.equal(USDC(60));
    expect(s1Buckets.b1).to.equal(USDC(180));
    expect(s1Buckets.b2).to.equal(USDC(60));

    const summary = await vault.getVaultSummary(owner.address);
    expect(summary.activeStrategyCount).to.equal(2n);

    // Deallocate $200 from Strategy #0 back to Vault Cash
    const deallocEnc = await encrypt64(vaultAddr, owner.address, USDC(200));
    await vault.connect(owner).deallocateFromStrategy(0, deallocEnc.handles[0], deallocEnc.inputProof);

    // Verify unallocatedCash == 300, Strategy #0 == 400 (buckets 200 / 120 / 80), totalStrategyAllocated == 700
    expect(await decryptCash(owner)).to.equal(USDC(300));
    expect(await decryptTotalStrategyAllocated(owner)).to.equal(USDC(700));

    const info0After = await vault.getStrategyInfo(owner.address, 0);
    const strat0BalAfter = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      info0After.allocatedHandle,
      vaultAddr,
      owner
    );
    expect(strat0BalAfter).to.equal(USDC(400));

    const s0BucketsAfter = await decryptStrategyBuckets(owner, 0);
    expect(s0BucketsAfter.b0).to.equal(USDC(200));
    expect(s0BucketsAfter.b1).to.equal(USDC(120));
    expect(s0BucketsAfter.b2).to.equal(USDC(80));
  });

  it("Test 12: Permissionless keeper checks checkAllStrategies / checkStrategyRebalance and executes executeStrategyRebalance offline with cadence enforcement and zero-leak VaultEvent", async function () {
    // Deposit $1,000 into Vault Cash
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    const cadence = 300n;

    // Create Strategy #0 initially with 100/0/0 weights, 500 bps drift, 300s cadence, permissionlessAutomation = true
    const initStratEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(10_000n)
      .add64(0n)
      .add64(0n)
      .add64(500n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(
        0,
        initStratEnc.handles[0],
        initStratEnc.handles[1],
        initStratEnc.handles[2],
        initStratEnc.handles[3],
        cadence,
        true,
        true,
        initStratEnc.inputProof
      );

    // Owner is automatically registered in _automatedVaults because activeStrategyCount > 0 and permissionlessAutomation = true
    expect(await vault.getAutomatedVaultCount()).to.equal(1n);
    expect(await vault.getAutomatedVaults(0, 10)).to.deep.equal([owner.address]);

    // Allocate $600 -> buckets are 600 / 0 / 0
    const allocEnc = await encrypt64(vaultAddr, owner.address, USDC(600));
    await vault.connect(owner).allocateToStrategy(0, allocEnc.handles[0], allocEnc.inputProof);

    // Update Strategy #0 weights to 50/30/20 -> creates 50% drift (> 5% threshold)
    const updateStratEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(5_000n)
      .add64(3_000n)
      .add64(2_000n)
      .add64(500n)
      .encrypt();
    await vault
      .connect(owner)
      .createOrUpdateStrategy(
        0,
        updateStratEnc.handles[0],
        updateStratEnc.handles[1],
        updateStratEnc.handles[2],
        updateStratEnc.handles[3],
        cadence,
        true,
        true,
        updateStratEnc.inputProof
      );

    // checkAllStrategies returns bitmask 0b00000001 (1) and checkStrategyRebalance returns executeStrategyRebalance(owner, 0)
    expect(await vault.checkAllStrategies(owner.address)).to.equal(1n);

    const expectedPayload = vault.interface.encodeFunctionData("executeStrategyRebalance", [owner.address, 0]);
    const [canExec1, payload1] = await vault.checkStrategyRebalance(owner.address, 0);
    expect(canExec1).to.equal(true);
    expect(payload1).to.equal(expectedPayload);

    // Permissionless keeper (attacker signer) executes strategy rebalance offline while owner is offline
    const tx = await attacker.sendTransaction({ to: vaultAddr, data: payload1 });
    const receipt = await tx.wait();
    expect(receipt).to.not.be.null;

    // Verify zero-leak VaultEvent(..., StrategyRebalanced = 13, timestamp)
    const vaultLogs = receipt!.logs
      .filter((log) => log.address.toLowerCase() === vaultAddr.toLowerCase())
      .map((log) => vault.interface.parseLog({ topics: [...log.topics], data: log.data }))
      .filter((parsed): parsed is NonNullable<typeof parsed> => parsed !== null);

    expect(vaultLogs.length).to.equal(1);
    expect(vaultLogs[0].name).to.equal("VaultEvent");
    expect(vaultLogs[0].args.vaultHash).to.equal(await vault.getVaultHash(owner.address));
    expect(vaultLogs[0].args.eventType).to.equal(BigInt(EventType.StrategyRebalanced));
    expect(vaultLogs[0].args.timestamp).to.be.greaterThan(0n);

    const rawLog = receipt!.logs.find((log) => log.address.toLowerCase() === vaultAddr.toLowerCase())!;
    const strippedOwner = owner.address.slice(2).toLowerCase();
    expect(rawLog.data.toLowerCase()).to.not.include(strippedOwner);
    for (const topic of rawLog.topics) {
      expect(topic.toLowerCase()).to.not.include(strippedOwner);
    }

    // Strategy #0 buckets rebalanced from 600/0/0 -> 300/180/120
    const rebalancedBuckets = await decryptStrategyBuckets(owner, 0);
    expect(rebalancedBuckets.b0).to.equal(USDC(300));
    expect(rebalancedBuckets.b1).to.equal(USDC(180));
    expect(rebalancedBuckets.b2).to.equal(USDC(120));

    // Immediately after rebalance: bitmask is 0, checker is false, and early keeper call reverts with RebalanceCadenceNotElapsed
    expect(await vault.checkAllStrategies(owner.address)).to.equal(0n);
    const [canExecEarly] = await vault.checkStrategyRebalance(owner.address, 0);
    expect(canExecEarly).to.equal(false);

    await expect(
      vault.connect(attacker).executeStrategyRebalance(owner.address, 0)
    ).to.be.revertedWithCustomError(vault, "RebalanceCadenceNotElapsed");

    // Advance time by cadence (300s) -> bitmask returns 1 and permissionless keeper succeeds again
    await time.increase(cadence);
    expect(await vault.checkAllStrategies(owner.address)).to.equal(1n);

    const [canExec2, payload2] = await vault.checkStrategyRebalance(owner.address, 0);
    expect(canExec2).to.equal(true);
    await attacker.sendTransaction({ to: vaultAddr, data: payload2 });

    const infoAfter = await vault.getStrategyInfo(owner.address, 0);
    expect(infoAfter.lastRebalanceAt).to.be.greaterThan(0n);
  });

  it("Test 13: Confidential IF / ELSE Chainlink Condition — blindly rotates between Growth (20/70/10) and Defensive (80/10/10) branches without revealing trigger price", async function () {
    // Deploy MockPriceFeed for BNB/USD starting at $420.00 (8 decimals = 420_00000000)
    const MockFeedFactory = await ethers.getContractFactory("MockPriceFeed");
    const bnbFeed = await MockFeedFactory.deploy(420_00000000n);
    await bnbFeed.waitForDeployment();
    await vault.setPriceFeed(1, await bnbFeed.getAddress());

    // Mint, wrap, deposit $1,000 cUSDC into Vault Cash
    await fundAndApproveVault(owner, USDC(1_000));
    const depEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).deposit(depEnc.handles[0], depEnc.inputProof);

    // Create Strategy #0 with primary (IF-true) Growth weights 20/70/10 and 1% drift threshold, 300s cadence
    const cadence = 300n;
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
        cadence,
        true,
        true,
        stratEnc.inputProof
      );

    // Allocate $1,000 to Strategy #0
    const allocEnc = await encrypt64(vaultAddr, owner.address, USDC(1_000));
    await vault.connect(owner).allocateToStrategy(0, allocEnc.handles[0], allocEnc.inputProof);

    // Attach encrypted IF / ELSE rule:
    // IF BNB/USD > $500.00 (50000 cents) -> Primary Growth (20/70/10)
    // ELSE -> Defensive Shield (80/10/10)
    const condEnc = await fhevm
      .createEncryptedInput(vaultAddr, owner.address)
      .add64(50_000n) // encrypted $500.00 threshold in cents
      .add64(8_000n) // ELSE savings 80%
      .add64(1_000n) // ELSE investments 10%
      .add64(1_000n) // ELSE spending 10%
      .encrypt();

    await vault
      .connect(owner)
      .setStrategyCondition(
        0,
        1, // BNB/USD
        0, // GT (>)
        condEnc.handles[0],
        condEnc.handles[1],
        condEnc.handles[2],
        condEnc.handles[3],
        condEnc.inputProof
      );

    const condInfo = await vault.getStrategyConditionInfo(owner.address, 0);
    expect(condInfo.hasCondition).to.equal(true);
    expect(condInfo.conditionAsset).to.equal(1n);
    expect(condInfo.conditionOp).to.equal(0n);

    // Case A: BNB/USD is $420.00 (<= $500.00) -> Permissionless keeper triggers rebalance -> ELSE Defensive branch (800 / 100 / 100) fires!
    const [canExec1, payload1] = await vault.checkStrategyRebalance(owner.address, 0);
    expect(canExec1).to.equal(true);
    await attacker.sendTransaction({ to: vaultAddr, data: payload1 });

    const defensiveBuckets = await decryptStrategyBuckets(owner, 0);
    expect(defensiveBuckets.b0).to.equal(USDC(800));
    expect(defensiveBuckets.b1).to.equal(USDC(100));
    expect(defensiveBuckets.b2).to.equal(USDC(100));

    // Case B: BNB/USD rallies to $580.00 (> $500.00) + cadence elapses -> Keeper triggers rebalance -> IF Growth branch (200 / 700 / 100) fires!
    await bnbFeed.setAnswer(580_00000000n);
    await time.increase(cadence);

    const [canExec2, payload2] = await vault.checkStrategyRebalance(owner.address, 0);
    expect(canExec2).to.equal(true);
    await attacker.sendTransaction({ to: vaultAddr, data: payload2 });

    const growthBuckets = await decryptStrategyBuckets(owner, 0);
    expect(growthBuckets.b0).to.equal(USDC(200));
    expect(growthBuckets.b1).to.equal(USDC(700));
    expect(growthBuckets.b2).to.equal(USDC(100));
  });
});
