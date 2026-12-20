import type { Address, Hex } from "viem";

/**
 * Verified live contracts deployed on BNB Smart Chain Testnet (Chain ID 97).
 * All addresses verified via eth_getCode against BSC Testnet RPC.
 */
export const BSC_TESTNET_ASSETS = {
  WBNB: {
    symbol: "WBNB",
    name: "Wrapped BNB",
    address: "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd" as Address,
    decimals: 18,
  },
  USDT: {
    symbol: "USDT",
    name: "Tether USD (Testnet)",
    address: "0x7ef95a0FEE0Dd31b22626fA2e10Ee6A223F8a684" as Address,
    decimals: 18,
  },
  BUSD: {
    symbol: "BUSD",
    name: "Binance USD (Testnet)",
    address: "0x78867BbEeF44f2326bF8DDd1941a4439382EF2A7" as Address,
    decimals: 18,
  },
  USDC: {
    symbol: "USDC",
    name: "USD Coin (Testnet)",
    address: "0x64544969ed7EBf5f083679233325356EbE738930" as Address,
    decimals: 18,
  },
} as const;

/**
 * Verified PancakeSwap V2 Router on BSC Testnet (Chain 97) with deep liquidity
 * for WBNB/USDT and WBNB/BUSD pools.
 */
export const PANCAKE_V2_ROUTER_TESTNET: Address =
  "0x9ac64cc6e4415144c455bd8e4837fea55603e5c3";

export const ZAMA_BSC_TESTNET_CONTRACTS = {
  acl: "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36" as Address,
  fhevmExecutor: "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08" as Address,
  kmsVerifier: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB" as Address,
  inputVerifier: "0xDd378841F0125656b97818d9d371e1027Df4c424" as Address,
} as const;

export const BNB_TESTNET_FAUCET_URL =
  "https://www.bnbchain.org/en/testnet-faucet";

export function bscScanTxUrl(txHash: Hex | string): string {
  return `https://testnet.bscscan.com/tx/${txHash}`;
}

export const WBNB_ABI = [
  {
    type: "function",
    name: "deposit",
    stateMutability: "payable",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    name: "withdraw",
    stateMutability: "nonpayable",
    inputs: [{ name: "wad", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const ERC20_BALANCE_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const ERC20_WRITE_ABI = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const PANCAKE_V2_ROUTER_ABI = [
  {
    type: "function",
    name: "getAmountsOut",
    stateMutability: "view",
    inputs: [
      { name: "amountIn", type: "uint256" },
      { name: "path", type: "address[]" },
    ],
    outputs: [{ name: "amounts", type: "uint256[]" }],
  },
  {
    type: "function",
    name: "swapExactETHForTokens",
    stateMutability: "payable",
    inputs: [
      { name: "amountOutMin", type: "uint256" },
      { name: "path", type: "address[]" },
      { name: "to", type: "address" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "amounts", type: "uint256[]" }],
  },
  {
    type: "function",
    name: "swapExactTokensForETH",
    stateMutability: "nonpayable",
    inputs: [
      { name: "amountIn", type: "uint256" },
      { name: "amountOutMin", type: "uint256" },
      { name: "path", type: "address[]" },
      { name: "to", type: "address" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "amounts", type: "uint256[]" }],
  },
  {
    type: "function",
    name: "swapExactTokensForTokens",
    stateMutability: "nonpayable",
    inputs: [
      { name: "amountIn", type: "uint256" },
      { name: "amountOutMin", type: "uint256" },
      { name: "path", type: "address[]" },
      { name: "to", type: "address" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "amounts", type: "uint256[]" }],
  },
] as const;
