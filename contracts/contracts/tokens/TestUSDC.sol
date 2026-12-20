// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title TestUSDC
 * @notice 6-decimal test ERC-20 token with a public faucet for Kova testing on BSC Testnet and local networks.
 */
contract TestUSDC is ERC20 {
    uint8 private constant _DECIMALS = 6;
    uint256 public constant MAX_FAUCET_AMOUNT = 10_000_000 * 10 ** _DECIMALS;

    error FaucetAmountExceedsLimit(uint256 requested, uint256 maxAllowed);

    constructor() ERC20("Test USDC", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return _DECIMALS;
    }

    /**
     * @notice Mints test USDC to the caller for testnet and local testing.
     * @param amount Amount in 6-decimal base units (e.g., 1_000_000_000 for 1,000 USDC).
     */
    function faucet(uint256 amount) external {
        if (amount > MAX_FAUCET_AMOUNT) {
            revert FaucetAmountExceedsLimit(amount, MAX_FAUCET_AMOUNT);
        }
        _mint(msg.sender, amount);
    }
}
