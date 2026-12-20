import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import type { FHEVaultMathHarness } from "../typechain-types";

describe("FHEVaultMath Safety Library", function () {
  let owner: HardhatEthersSigner;
  let harness: FHEVaultMathHarness;
  let harnessAddr: string;

  async function decrypt64(handle: string): Promise<bigint> {
    if (handle === ethers.ZeroHash) return 0n;
    return fhevm.userDecryptEuint(FhevmType.euint64, handle, harnessAddr, owner);
  }

  async function decryptBool(handle: string): Promise<boolean> {
    return fhevm.userDecryptEbool(handle, harnessAddr, owner);
  }

  beforeEach(async function () {
    if (!fhevm.isMock) {
      this.skip();
    }
    [owner] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("FHEVaultMathHarness");
    harness = (await Factory.deploy()) as unknown as FHEVaultMathHarness;
    await harness.waitForDeployment();
    harnessAddr = await harness.getAddress();
  });

  it("exposes exact BPS_DENOMINATOR and MAX_SAFE_BALANCE constants", async function () {
    const bps = await harness.bpsDenominator();
    const maxSafe = await harness.maxSafeBalance();
    const maxUint64 = (1n << 64n) - 1n;

    expect(bps).to.equal(10_000n);
    expect(maxSafe).to.equal(maxUint64 / 10_000n);
    expect(maxSafe * bps <= maxUint64).to.equal(true);
    expect((maxSafe + 1n) * bps > maxUint64).to.equal(true);
  });

  it("validateSimplex3 rejects uint64 modular wrap-around weights that bypass a naive sum-only check", async function () {
    // Wrap-around exploits where w0 + w1 + w2 == 10_000 (mod 2^64)
    const twoPow63 = 1n << 63n;
    const maxUint64 = (1n << 64n) - 1n;
    const wrapAroundTriples: Array<[bigint, bigint, bigint]> = [
      // 2^63 + 2^63 + 10_000 = 2^64 + 10_000 === 10_000 (mod 2^64)
      [twoPow63, twoPow63, 10_000n],
      // (2^64 - 1) + 1 + 10_000 = 2^64 + 10_000 === 10_000 (mod 2^64)
      [maxUint64, 1n, 10_000n],
      // (2^64 - 5_000) + 10_000 + 5_000 = 2^64 + 10_000 === 10_000 (mod 2^64)
      [maxUint64 - 4_999n, 10_000n, 5_000n],
    ];

    for (const [w0, w1, w2] of wrapAroundTriples) {
      const encNaive = await fhevm
        .createEncryptedInput(harnessAddr, owner.address)
        .add64(w0)
        .add64(w1)
        .add64(w2)
        .encrypt();
      await harness
        .connect(owner)
        .checkNaiveSumOnly(encNaive.handles[0], encNaive.handles[1], encNaive.handles[2], encNaive.inputProof);
      const naiveResult = await decryptBool(await harness.lastNaiveValid());
      // Proves naive sum-only check is silently bypassed!
      expect(naiveResult).to.equal(true);

      const encSafe = await fhevm
        .createEncryptedInput(harnessAddr, owner.address)
        .add64(w0)
        .add64(w1)
        .add64(w2)
        .encrypt();
      await harness
        .connect(owner)
        .checkValidateSimplex3(encSafe.handles[0], encSafe.handles[1], encSafe.handles[2], encSafe.inputProof);
      const safeResult = await decryptBool(await harness.lastSimplexValid());
      // validateSimplex3 cleanly rejects wrap-around weights
      expect(safeResult).to.equal(false);
    }

    // Valid simplex triples pass validateSimplex3
    const validTriples: Array<[bigint, bigint, bigint]> = [
      [5_000n, 3_000n, 2_000n],
      [3_333n, 3_333n, 3_334n],
      [10_000n, 0n, 0n],
      [0n, 0n, 10_000n],
    ];
    for (const [w0, w1, w2] of validTriples) {
      const enc = await fhevm
        .createEncryptedInput(harnessAddr, owner.address)
        .add64(w0)
        .add64(w1)
        .add64(w2)
        .encrypt();
      await harness
        .connect(owner)
        .checkValidateSimplex3(enc.handles[0], enc.handles[1], enc.handles[2], enc.inputProof);
      expect(await decryptBool(await harness.lastSimplexValid())).to.equal(true);
    }

    // Non-wrap invalid triples also fail
    const invalidTriples: Array<[bigint, bigint, bigint]> = [
      [0n, 0n, 0n],
      [5_000n, 5_000n, 1n],
      [10_001n, 0n, 0n],
    ];
    for (const [w0, w1, w2] of invalidTriples) {
      const enc = await fhevm
        .createEncryptedInput(harnessAddr, owner.address)
        .add64(w0)
        .add64(w1)
        .add64(w2)
        .encrypt();
      await harness
        .connect(owner)
        .checkValidateSimplex3(enc.handles[0], enc.handles[1], enc.handles[2], enc.inputProof);
      expect(await decryptBool(await harness.lastSimplexValid())).to.equal(false);
    }
  });

  it("computeClampedTargets3 conserves exact total across arbitrary totals and rounding remainders with zero underflow", async function () {
    const cases: Array<{ total: bigint; w0: bigint; w1: bigint }> = [
      { total: 0n, w0: 3_333n, w1: 3_333n },
      { total: 1n, w0: 3_333n, w1: 3_333n },
      { total: 7n, w0: 5_000n, w1: 3_000n },
      { total: 999_999_999n, w0: 3_333n, w1: 3_333n },
      { total: 123_456_789_012_345n, w0: 1_777n, w1: 4_223n },
      // Defensive clamping: even if w0 + w1 > 10_000, t0 + t1 + t2 == total with zero underflow
      { total: 10_000_000n, w0: 8_000n, w1: 8_000n },
      { total: 10_000_000n, w0: 10_000n, w1: 10_000n },
    ];

    for (const { total, w0, w1 } of cases) {
      const enc = await fhevm
        .createEncryptedInput(harnessAddr, owner.address)
        .add64(total)
        .add64(w0)
        .add64(w1)
        .encrypt();
      await harness
        .connect(owner)
        .evalClampedTargets3(enc.handles[0], enc.handles[1], enc.handles[2], enc.inputProof);

      const [t0H, t1H, t2H] = await harness.lastTargets();
      const t0 = await decrypt64(t0H);
      const t1 = await decrypt64(t1H);
      const t2 = await decrypt64(t2H);

      expect(t0 + t1 + t2).to.equal(total);
      expect(t0 <= total && t1 <= total && t2 <= total).to.equal(true);

      if (w0 + w1 <= 10_000n) {
        const expected0 = (total * w0) / 10_000n;
        const expected1 = (total * w1) / 10_000n;
        const expected2 = total - expected0 - expected1;
        expect(t0).to.equal(expected0);
        expect(t1).to.equal(expected1);
        expect(t2).to.equal(expected2);
      }
    }
  });

  it("exceedsMaxDriftBps triggers accurately above threshold, stays false at/below threshold, and returns false when total == 0", async function () {
    async function runDrift(
      cur: [bigint, bigint, bigint],
      target: [bigint, bigint, bigint],
      total: bigint,
      thresholdBps: bigint
    ): Promise<boolean> {
      const enc = await fhevm
        .createEncryptedInput(harnessAddr, owner.address)
        .add64(cur[0])
        .add64(cur[1])
        .add64(cur[2])
        .add64(target[0])
        .add64(target[1])
        .add64(target[2])
        .add64(total)
        .add64(thresholdBps)
        .encrypt();

      await harness
        .connect(owner)
        .evalExceedsMaxDriftBps(
          [enc.handles[0], enc.handles[1], enc.handles[2]],
          [enc.handles[3], enc.handles[4], enc.handles[5]],
          enc.handles[6],
          enc.handles[7],
          enc.inputProof
        );
      return decryptBool(await harness.lastDriftExceeded());
    }

    const total = 10_000_000n; // 10 USDC in 6-decimal units
    const target: [bigint, bigint, bigint] = [5_000_000n, 3_000_000n, 2_000_000n];
    const threshold = 500n; // 5.00% = 500_000 units

    // Below threshold: max drift = 499_999 (4.99999%) -> false
    expect(await runDrift([5_499_999n, 2_500_001n, 2_000_000n], target, total, threshold)).to.equal(false);

    // Exactly at threshold: max drift = 500_000 (5.00%) -> false (strict >)
    expect(await runDrift([5_500_000n, 2_500_000n, 2_000_000n], target, total, threshold)).to.equal(false);

    // Just above threshold: max drift = 500_001 (5.00001%) -> true
    expect(await runDrift([5_500_001n, 2_499_999n, 2_000_000n], target, total, threshold)).to.equal(true);

    // Negative direction drift (cur < target) above threshold -> true
    expect(await runDrift([4_499_999n, 3_500_001n, 2_000_000n], target, total, threshold)).to.equal(true);

    // Empty vault (total == 0): safely returns false even with zero threshold or non-zero inputs
    expect(await runDrift([0n, 0n, 0n], [0n, 0n, 0n], 0n, 0n)).to.equal(false);
    expect(await runDrift([1_000n, 0n, 0n], [0n, 0n, 0n], 0n, 0n)).to.equal(false);
  });

  it("scaleChainlinkAnswerToCents scales valid 8-decimal prices and rejects non-positive, stale, and overflowing answers", async function () {
    const now = BigInt(await time.latest());
    const maxStale = 3600n;

    // Valid 8-decimal Chainlink prices -> 2-decimal USD cents
    expect(await harness.evalScaleChainlinkAnswerToCents(500_00000000n, now, maxStale)).to.equal(50_000n); // $500.00
    expect(await harness.evalScaleChainlinkAnswerToCents(67_543_21000000n, now - 3600n, maxStale)).to.equal(
      6_754_321n
    ); // $67,543.21 at exact freshness boundary
    expect(await harness.evalScaleChainlinkAnswerToCents(1_000000n, now, maxStale)).to.equal(1n); // $0.01

    // Non-positive answers revert with InvalidOraclePrice
    await expect(harness.evalScaleChainlinkAnswerToCents(0n, now, maxStale)).to.be.revertedWithCustomError(
      harness,
      "InvalidOraclePrice"
    );
    await expect(harness.evalScaleChainlinkAnswerToCents(-100_00000000n, now, maxStale)).to.be.revertedWithCustomError(
      harness,
      "InvalidOraclePrice"
    );

    // Stale, zero, or future timestamps revert with StaleOraclePrice
    await expect(
      harness.evalScaleChainlinkAnswerToCents(500_00000000n, now - maxStale - 1n, maxStale)
    ).to.be.revertedWithCustomError(harness, "StaleOraclePrice");
    await expect(harness.evalScaleChainlinkAnswerToCents(500_00000000n, 0n, maxStale)).to.be.revertedWithCustomError(
      harness,
      "StaleOraclePrice"
    );
    await expect(
      harness.evalScaleChainlinkAnswerToCents(500_00000000n, now + 10n, maxStale)
    ).to.be.revertedWithCustomError(harness, "StaleOraclePrice");

    // Overflow bound: (type(uint64).max + 1) * 1e6 reverts with OraclePriceOverflow
    const maxUint64 = (1n << 64n) - 1n;
    const maxValidAnswer = maxUint64 * 1_000_000n;
    expect(await harness.evalScaleChainlinkAnswerToCents(maxValidAnswer, now, maxStale)).to.equal(maxUint64);

    const overflowAnswer = (maxUint64 + 1n) * 1_000_000n;
    await expect(harness.evalScaleChainlinkAnswerToCents(overflowAnswer, now, maxStale)).to.be.revertedWithCustomError(
      harness,
      "OraclePriceOverflow"
    );
  });
});
