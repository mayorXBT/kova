// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";

/**
 * @title FHEVaultMath
 * @notice Open-source, HCU-efficient fixed-point and invariant-enforcement math library
 *         for Zama FHEVM confidential DeFi vaults and portfolio managers.
 * @dev All encrypted operations run in `euint64` to minimize Homomorphic Complexity Units (HCU)
 *      while guarding against silent modular wrap-around (`mod 2^64`) and unchecked FHE subtraction
 *      underflows. Plaintext oracle scaling helpers enforce strict positivity, staleness, and
 *      `uint64` range bounds before lifting external prices into ciphertexts.
 */
library FHEVaultMath {
    /// @notice Basis-points denominator representing 100.00%.
    uint64 internal constant BPS_DENOMINATOR = 10_000;

    /// @notice Maximum balance (approx. 1.8446e15 base units, or ~1.84B 6-decimal USDC)
    ///         such that `balance * BPS_DENOMINATOR` never overflows `uint64`.
    uint64 internal constant MAX_SAFE_BALANCE = type(uint64).max / BPS_DENOMINATOR;

    /// @notice Divisor converting 8-decimal Chainlink USD feeds to 2-decimal USD cents.
    uint256 internal constant CHAINLINK_TO_CENTS_DIVISOR = 1e6;

    /// @notice Thrown when an oracle reports a zero or negative price.
    error InvalidOraclePrice();

    /// @notice Thrown when an oracle timestamp is missing, in the future, or older than `maxStaleSeconds`.
    error StaleOraclePrice();

    /// @notice Thrown when a scaled oracle price exceeds `type(uint64).max`.
    error OraclePriceOverflow();

    /**
     * @notice Computes `|a - b|` without branching or underflow in `euint64`.
     */
    function absDiff(euint64 a, euint64 b) internal returns (euint64) {
        return FHE.sub(FHE.max(a, b), FHE.min(a, b));
    }

    /**
     * @notice Validates that encrypted basis-point weights `(w0, w1, w2)` form a valid
     *         3-element probability simplex summing to `BPS_DENOMINATOR` (10,000).
     * @dev A naive `FHE.eq(w0 + w1 + w2, 10_000)` check is vulnerable to silent `uint64`
     *      modular wrap-around (for example, `w0 = 2^63, w1 = 2^63, w2 = 10_000` wraps to
     *      `10_000 mod 2^64`). Bounding each component to `<= BPS_DENOMINATOR` first guarantees
     *      `w0 + w1 + w2 <= 30_000 << 2^64`, making the sum check exact over the integers.
     * @return isValid Encrypted boolean that is `true` iff every weight is `<= 10_000`
     *                 and `w0 + w1 + w2 == 10_000` over non-negative integers.
     */
    function validateSimplex3(euint64 w0, euint64 w1, euint64 w2) internal returns (ebool isValid) {
        euint64 bpsMax = FHE.asEuint64(BPS_DENOMINATOR);
        ebool bounded = FHE.and(
            FHE.and(FHE.le(w0, bpsMax), FHE.le(w1, bpsMax)),
            FHE.le(w2, bpsMax)
        );
        euint64 sum = FHE.add(FHE.add(w0, w1), w2);
        return FHE.and(bounded, FHE.eq(sum, bpsMax));
    }

    /**
     * @notice Splits `total` into three target buckets `(t0, t1, t2)` using basis-point
     *         weights `w0` and `w1`, assigning any rounding dust to `t2`.
     * @dev Defensively clamps `t0 <= total` and `t1 <= total - t0`, which guarantees:
     *      1. Zero underflow in `FHE.sub` even if inputs are unvalidated.
     *      2. Exact conservation `t0 + t1 + t2 == total` for every `uint64` total.
     *      Callers should ensure `total <= MAX_SAFE_BALANCE` and `w0, w1 <= BPS_DENOMINATOR`
     *      so `total * w0` and `total * w1` remain free of `uint64` multiplication overflow.
     */
    function computeClampedTargets3(
        euint64 total,
        euint64 w0,
        euint64 w1
    ) internal returns (euint64 t0, euint64 t1, euint64 t2) {
        euint64 raw0 = FHE.div(FHE.mul(total, w0), BPS_DENOMINATOR);
        euint64 raw1 = FHE.div(FHE.mul(total, w1), BPS_DENOMINATOR);

        t0 = FHE.min(raw0, total);
        euint64 remaining = FHE.sub(total, t0);
        t1 = FHE.min(raw1, remaining);
        t2 = FHE.sub(remaining, t1);
    }

    /**
     * @notice Evaluates the division-free L-infinity drift predicate:
     *         `max_i |cur[i] - target[i]| / total > min(driftThresholdBps, 10_000) / 10_000`.
     * @dev Cross-multiplying avoids encrypted division by an encrypted denominator:
     *      `maxDrift * BPS_DENOMINATOR > total * clampedThreshold`.
     *      Explicitly guards `total > 0` so an empty vault always returns `false`.
     *      Callers should ensure `total <= MAX_SAFE_BALANCE` so neither product overflows `uint64`.
     */
    function exceedsMaxDriftBps(
        euint64[3] memory cur,
        euint64[3] memory target,
        euint64 total,
        euint64 driftThresholdBps
    ) internal returns (ebool) {
        euint64 drift0 = absDiff(cur[0], target[0]);
        euint64 drift1 = absDiff(cur[1], target[1]);
        euint64 drift2 = absDiff(cur[2], target[2]);
        euint64 maxDrift = FHE.max(FHE.max(drift0, drift1), drift2);

        euint64 clampedThreshold = FHE.min(driftThresholdBps, FHE.asEuint64(BPS_DENOMINATOR));
        ebool nonEmpty = FHE.gt(total, FHE.asEuint64(0));
        ebool drifted = FHE.gt(
            FHE.mul(maxDrift, BPS_DENOMINATOR),
            FHE.mul(total, clampedThreshold)
        );
        return FHE.and(nonEmpty, drifted);
    }

    /**
     * @notice Validates and scales an 8-decimal Chainlink USD price answer into 2-decimal USD cents.
     * @param answer Raw `answer` returned by `AggregatorV3Interface.latestRoundData()`.
     * @param updatedAt Timestamp `updatedAt` returned by `latestRoundData()`.
     * @param maxStaleSeconds Maximum allowed age in seconds (`block.timestamp - updatedAt <= maxStaleSeconds`).
     * @return priceCents Price in USD cents, guaranteed to fit in `uint64`.
     */
    function scaleChainlinkAnswerToCents(
        int256 answer,
        uint256 updatedAt,
        uint256 maxStaleSeconds
    ) internal view returns (uint64 priceCents) {
        if (answer <= 0) {
            revert InvalidOraclePrice();
        }
        if (updatedAt == 0 || updatedAt > block.timestamp || block.timestamp - updatedAt > maxStaleSeconds) {
            revert StaleOraclePrice();
        }
        uint256 scaled = uint256(answer) / CHAINLINK_TO_CENTS_DIVISOR;
        if (scaled > type(uint64).max) {
            revert OraclePriceOverflow();
        }
        return uint64(scaled);
    }
}
