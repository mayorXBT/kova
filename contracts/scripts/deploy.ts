import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface ExistingDeployment {
  contracts?: {
    TestUSDC?: string;
    ConfidentialUSDC?: string;
    KovaVault?: string;
  };
  transactions?: {
    TestUSDC?: string | null;
    ConfidentialUSDC?: string | null;
    KovaVault?: string | null;
  };
}

function loadExistingDeployment(outPath: string): ExistingDeployment | null {
  if (!fs.existsSync(outPath)) {
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(outPath, "utf-8")) as ExistingDeployment;
  } catch {
    return null;
  }
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const startBalance = await ethers.provider.getBalance(deployer.address);
  const feeData = await ethers.provider.getFeeData();

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  const outPath = path.join(deploymentsDir, `${network.name}.json`);
  const existing = loadExistingDeployment(outPath);

  console.log("==================================================");
  console.log(`Deploying Kova Contracts to ${network.name} (chainId: ${chainId})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance:  ${ethers.formatEther(startBalance)} native`);
  if (feeData.gasPrice) {
    console.log(`GasPrice: ${ethers.formatUnits(feeData.gasPrice, "gwei")} gwei`);
  }
  console.log("==================================================");

  // 1. Reuse live TestUSDC if provided via env or existing deployment JSON, else deploy fresh
  const existingTestUsdc =
    process.env.EXISTING_TEST_USDC_ADDRESS?.trim() || existing?.contracts?.TestUSDC?.trim();
  let testUSDCAddress: string;
  let testUsdcTxHash: string | null = null;

  if (existingTestUsdc && ethers.isAddress(existingTestUsdc)) {
    const code = await ethers.provider.getCode(existingTestUsdc);
    if (code && code !== "0x") {
      testUSDCAddress = ethers.getAddress(existingTestUsdc);
      testUsdcTxHash = existing?.transactions?.TestUSDC ?? "reused";
      console.log(`TestUSDC reused:           ${testUSDCAddress} (bytecode ${code.length} chars)`);
    } else {
      throw new Error(`TestUSDC address ${existingTestUsdc} has no deployed bytecode on ${network.name}`);
    }
  } else {
    const TestUSDC = await ethers.getContractFactory("TestUSDC");
    const testUSDC = await TestUSDC.deploy();
    const deployTx = testUSDC.deploymentTransaction();
    await testUSDC.waitForDeployment();
    testUSDCAddress = await testUSDC.getAddress();
    testUsdcTxHash = deployTx?.hash ?? null;
    console.log(`TestUSDC deployed:         ${testUSDCAddress} (tx: ${testUsdcTxHash})`);
  }

  // 2. Reuse live ConfidentialUSDC if provided via env or existing deployment JSON, else deploy fresh
  const existingCUsdc =
    process.env.EXISTING_CUSDC_ADDRESS?.trim() || existing?.contracts?.ConfidentialUSDC?.trim();
  let cUSDCAddress: string;
  let cUSDCTxHash: string | null = null;

  if (existingCUsdc && ethers.isAddress(existingCUsdc)) {
    const code = await ethers.provider.getCode(existingCUsdc);
    if (code && code !== "0x") {
      cUSDCAddress = ethers.getAddress(existingCUsdc);
      cUSDCTxHash = existing?.transactions?.ConfidentialUSDC ?? "reused";
      console.log(`ConfidentialUSDC reused:   ${cUSDCAddress} (bytecode ${code.length} chars)`);
    } else {
      throw new Error(`ConfidentialUSDC address ${existingCUsdc} has no deployed bytecode on ${network.name}`);
    }
  } else {
    const ConfidentialUSDC = await ethers.getContractFactory("ConfidentialUSDC");
    const cUSDCDeployTxReq = await ConfidentialUSDC.getDeployTransaction(testUSDCAddress);
    const cUSDCGasEst = await ethers.provider.estimateGas({ ...cUSDCDeployTxReq, from: deployer.address });
    console.log(`ConfidentialUSDC est gas:  ${cUSDCGasEst.toString()}`);

    const cUSDC = await ConfidentialUSDC.deploy(testUSDCAddress);
    const cUSDCTx = cUSDC.deploymentTransaction();
    await cUSDC.waitForDeployment();
    cUSDCAddress = await cUSDC.getAddress();
    cUSDCTxHash = cUSDCTx?.hash ?? null;
    console.log(`ConfidentialUSDC deployed: ${cUSDCAddress} (tx: ${cUSDCTxHash})`);
  }

  // 3. Always deploy fresh KovaVault v3
  const KovaVault = await ethers.getContractFactory("KovaVault");
  const vaultDeployTxReq = await KovaVault.getDeployTransaction(cUSDCAddress);
  const vaultGasEst = await ethers.provider.estimateGas({ ...vaultDeployTxReq, from: deployer.address });
  console.log(`KovaVault v3 est gas:      ${vaultGasEst.toString()}`);

  const kovaVault = await KovaVault.deploy(cUSDCAddress);
  const vaultTx = kovaVault.deploymentTransaction();
  await kovaVault.waitForDeployment();
  const kovaVaultAddress = await kovaVault.getAddress();
  const vaultTxHash = vaultTx?.hash ?? null;
  console.log(`KovaVault v3 deployed:     ${kovaVaultAddress} (tx: ${vaultTxHash})`);

  // Verify live bytecode & constants on-chain
  const vaultCode = await ethers.provider.getCode(kovaVaultAddress);
  if (!vaultCode || vaultCode === "0x") {
    throw new Error(`KovaVault v3 at ${kovaVaultAddress} has no live bytecode!`);
  }
  const maxStrategies = await kovaVault.MAX_STRATEGIES();
  const linkedCUsdc = await kovaVault.cUSDC();
  console.log(`Verified bytecode length:  ${vaultCode.length} chars (${(vaultCode.length - 2) / 2} bytes)`);
  console.log(`Verified MAX_STRATEGIES:   ${maxStrategies.toString()}`);
  console.log(`Verified vault.cUSDC():    ${linkedCUsdc}`);
  if (maxStrategies !== 8n) {
    throw new Error(`Expected MAX_STRATEGIES == 8, got ${maxStrategies.toString()}`);
  }
  if (linkedCUsdc.toLowerCase() !== cUSDCAddress.toLowerCase()) {
    throw new Error(`Expected vault.cUSDC() == ${cUSDCAddress}, got ${linkedCUsdc}`);
  }

  const endBalance = await ethers.provider.getBalance(deployer.address);
  console.log(`Remaining balance:         ${ethers.formatEther(endBalance)} native`);

  const deployment = {
    network: network.name,
    chainId,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      TestUSDC: testUSDCAddress,
      ConfidentialUSDC: cUSDCAddress,
      KovaVault: kovaVaultAddress,
    },
    transactions: {
      TestUSDC: testUsdcTxHash ?? "reused",
      ConfidentialUSDC: cUSDCTxHash ?? "reused",
      KovaVault: vaultTxHash,
    },
  };

  fs.writeFileSync(outPath, JSON.stringify(deployment, null, 2));

  console.log("==================================================");
  console.log(`Deployment summary written to: ${outPath}`);
  console.log("==================================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
