// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {KovaFHEConfig} from "../config/KovaFHEConfig.sol";
import {FHEVaultMath} from "../libraries/FHEVaultMath.sol";

/**
 * @title FHEVaultMathHarness
 * @notice Minimal test harness exposing `FHEVaultMath` internal library functions
 *         and a vulnerable naive sum-only check for Hardhat FHEVM verification.
 */
contract FHEVaultMathHarness is KovaFHEConfig {
    ebool private _lastNaiveValid;
    ebool private _lastSimplexValid;
    euint64[3] private _lastTargets;
    ebool private _lastDriftExceeded;

    function bpsDenominator() external pure returns (uint64) {
        return FHEVaultMath.BPS_DENOMINATOR;
    }

    function maxSafeBalance() external pure returns (uint64) {
        return FHEVaultMath.MAX_SAFE_BALANCE;
    }

    /**
     * @notice Intentionally vulnerable sum-only check used in tests to prove
     *         that `w0 + w1 + w2 == 10_000 (mod 2^64)` is bypassed by wrap-around inputs.
     */
    function checkNaiveSumOnly(
        externalEuint64 encW0,
        externalEuint64 encW1,
        externalEuint64 encW2,
        bytes calldata inputProof
    ) external {
        euint64 w0 = FHE.fromExternal(encW0, inputProof);
        euint64 w1 = FHE.fromExternal(encW1, inputProof);
        euint64 w2 = FHE.fromExternal(encW2, inputProof);

        euint64 sum = FHE.add(FHE.add(w0, w1), w2);
        _lastNaiveValid = FHE.eq(sum, FHE.asEuint64(FHEVaultMath.BPS_DENOMINATOR));

        FHE.allowThis(_lastNaiveValid);
        FHE.allow(_lastNaiveValid, msg.sender);
    }

    function checkValidateSimplex3(
        externalEuint64 encW0,
        externalEuint64 encW1,
        externalEuint64 encW2,
        bytes calldata inputProof
    ) external {
        euint64 w0 = FHE.fromExternal(encW0, inputProof);
        euint64 w1 = FHE.fromExternal(encW1, inputProof);
        euint64 w2 = FHE.fromExternal(encW2, inputProof);

        _lastSimplexValid = FHEVaultMath.validateSimplex3(w0, w1, w2);

        FHE.allowThis(_lastSimplexValid);
        FHE.allow(_lastSimplexValid, msg.sender);
    }

    function evalClampedTargets3(
        externalEuint64 encTotal,
        externalEuint64 encW0,
        externalEuint64 encW1,
        bytes calldata inputProof
    ) external {
        euint64 total = FHE.fromExternal(encTotal, inputProof);
        euint64 w0 = FHE.fromExternal(encW0, inputProof);
        euint64 w1 = FHE.fromExternal(encW1, inputProof);

        (euint64 t0, euint64 t1, euint64 t2) = FHEVaultMath.computeClampedTargets3(total, w0, w1);
        _lastTargets[0] = t0;
        _lastTargets[1] = t1;
        _lastTargets[2] = t2;

        for (uint256 i = 0; i < 3; i++) {
            FHE.allowThis(_lastTargets[i]);
            FHE.allow(_lastTargets[i], msg.sender);
        }
    }

    function evalExceedsMaxDriftBps(
        externalEuint64[3] calldata encCur,
        externalEuint64[3] calldata encTarget,
        externalEuint64 encTotal,
        externalEuint64 encDriftThresholdBps,
        bytes calldata inputProof
    ) external {
        euint64[3] memory cur;
        euint64[3] memory target;
        for (uint256 i = 0; i < 3; i++) {
            cur[i] = FHE.fromExternal(encCur[i], inputProof);
            target[i] = FHE.fromExternal(encTarget[i], inputProof);
        }
        euint64 total = FHE.fromExternal(encTotal, inputProof);
        euint64 threshold = FHE.fromExternal(encDriftThresholdBps, inputProof);

        _lastDriftExceeded = FHEVaultMath.exceedsMaxDriftBps(cur, target, total, threshold);

        FHE.allowThis(_lastDriftExceeded);
        FHE.allow(_lastDriftExceeded, msg.sender);
    }

    function evalScaleChainlinkAnswerToCents(
        int256 answer,
        uint256 updatedAt,
        uint256 maxStaleSeconds
    ) external view returns (uint64) {
        return FHEVaultMath.scaleChainlinkAnswerToCents(answer, updatedAt, maxStaleSeconds);
    }

    function lastNaiveValid() external view returns (ebool) {
        return _lastNaiveValid;
    }

    function lastSimplexValid() external view returns (ebool) {
        return _lastSimplexValid;
    }

    function lastTargets() external view returns (euint64, euint64, euint64) {
        return (_lastTargets[0], _lastTargets[1], _lastTargets[2]);
    }

    function lastDriftExceeded() external view returns (ebool) {
        return _lastDriftExceeded;
    }
}
