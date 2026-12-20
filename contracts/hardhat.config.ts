import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

// Load @fhevm/hardhat-plugin for local/mock FHEVM testing; skip on bscTestnet
// because @fhevm/hardhat-plugin v0.4.x restricts supported network names.
const isBscTestnetTarget =
  process.argv.includes("bscTestnet") || process.env.HARDHAT_NETWORK === "bscTestnet";
if (!isBscTestnetTarget) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@fhevm/hardhat-plugin");
}

dotenv.config();

const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY || "";
const BSC_TESTNET_RPC =
  process.env.BSC_TESTNET_RPC ||
  "https://bsc-testnet-rpc.publicnode.com";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.27",
    settings: {
      evmVersion: "cancun",
      viaIR: true,
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  defaultNetwork: "hardhat",
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    bscTestnet: {
      url: BSC_TESTNET_RPC,
      chainId: 97,
      timeout: 60000,
      accounts: DEPLOYER_PRIVATE_KEY ? [DEPLOYER_PRIVATE_KEY] : [],
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;