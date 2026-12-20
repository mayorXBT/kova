// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/**
 * @title MockPriceFeed
 * @notice Minimal Chainlink AggregatorV3 mock for local Hardhat FHEVM unit tests.
 */
contract MockPriceFeed {
    int256 private _answer;
    uint8 private _decimals;
    uint80 private _roundId;
    uint80 private _answeredInRound;
    uint256 private _customUpdatedAt;
    bool private _useCustomUpdatedAt;

    constructor(int256 initialAnswer) {
        _answer = initialAnswer;
        _decimals = 8;
        _roundId = 1;
        _answeredInRound = 1;
    }

    function decimals() external view returns (uint8) {
        return _decimals;
    }

    function setDecimals(uint8 newDecimals) external {
        _decimals = newDecimals;
    }

    function setAnswer(int256 newAnswer) external {
        _answer = newAnswer;
        _useCustomUpdatedAt = false;
        _answeredInRound = _roundId;
    }

    function setUpdatedAt(uint256 newUpdatedAt) external {
        _customUpdatedAt = newUpdatedAt;
        _useCustomUpdatedAt = true;
    }

    function setRoundData(uint80 roundId, int256 answer, uint256 updatedAt, uint80 answeredInRound) external {
        _roundId = roundId;
        _answer = answer;
        _customUpdatedAt = updatedAt;
        _useCustomUpdatedAt = true;
        _answeredInRound = answeredInRound;
    }

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        )
    {
        uint256 ts = _useCustomUpdatedAt ? _customUpdatedAt : block.timestamp;
        return (_roundId, _answer, ts, ts, _answeredInRound);
    }
}
