// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {KovaFHEConfig} from "../config/KovaFHEConfig.sol";

/**
 * @title ConfidentialUSDC
 * @notice ERC-7984 confidential wrapper around TestUSDC for encrypted balances and transfers in Kova.
 */
contract ConfidentialUSDC is ERC7984ERC20Wrapper, KovaFHEConfig {
    constructor(
        IERC20 underlyingToken
    ) ERC7984("Confidential USDC", "cUSDC", "") ERC7984ERC20Wrapper(underlyingToken) {}
}
