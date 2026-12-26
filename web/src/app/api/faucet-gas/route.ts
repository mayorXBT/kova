import { NextRequest, NextResponse } from "next/server";
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  http,
  isAddress,
  parseEther,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FAUCET_ADDRESS: Address = "0xc4CD508B0a0C75beaf80f238a73F460e2Ee54357";
const CLAIM_AMOUNT_STR = "0.003";
const MIN_ELIGIBLE_STR = "0.001";
const CLAIM_AMOUNT_WEI = parseEther(CLAIM_AMOUNT_STR);
const MIN_ELIGIBLE_BALANCE_WEI = parseEther(MIN_ELIGIBLE_STR);
const TRANSFER_GAS_LIMIT = 21_000n;
const MIN_GAS_BUFFER_WEI = parseEther("0.0001");
const IP_COOLDOWN_MS = 60_000;
const MAX_TRACKED_IPS = 2_000;

const RPC_URL =
  process.env.BSC_TESTNET_RPC ||
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC ||
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545";

// Lightweight in-memory guards (per server instance).
// Primary abuse guard is the live on-chain balance < 0.001 tBNB check.
const claimedAddresses = new Set<string>();
const inFlightAddresses = new Set<string>();
const ipLastClaimAt = new Map<string, number>();

function getPublicClient() {
  return createPublicClient({
    chain: bscTestnet,
    transport: http(RPC_URL, { timeout: 15_000 }),
  });
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function recordIpClaim(ip: string, now: number) {
  if (ip === "unknown") return;
  if (ipLastClaimAt.size >= MAX_TRACKED_IPS) {
    const cutoff = now - IP_COOLDOWN_MS;
    for (const [key, ts] of ipLastClaimAt.entries()) {
      if (ts < cutoff) ipLastClaimAt.delete(key);
    }
    if (ipLastClaimAt.size >= MAX_TRACKED_IPS) {
      ipLastClaimAt.clear();
    }
  }
  ipLastClaimAt.set(ip, now);
}

function readFaucetPrivateKey(): Hex | null {
  const raw = process.env.FAUCET_PRIVATE_KEY?.trim();
  if (!raw) return null;
  const normalized = raw.startsWith("0x") ? raw : `0x${raw}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(normalized)) return null;
  return normalized as Hex;
}

function computeClaimsLeft(balanceWei: bigint): number {
  if (balanceWei < CLAIM_AMOUNT_WEI + MIN_GAS_BUFFER_WEI) return 0;
  return Number((balanceWei - MIN_GAS_BUFFER_WEI) / CLAIM_AMOUNT_WEI);
}

export async function GET() {
  try {
    const publicClient = getPublicClient();
    const balanceWei = await publicClient.getBalance({
      address: FAUCET_ADDRESS,
    });
    const claimsLeft = computeClaimsLeft(balanceWei);
    const empty = claimsLeft === 0;

    return NextResponse.json(
      {
        faucetAddress: FAUCET_ADDRESS,
        balance: formatEther(balanceWei),
        balanceWei: balanceWei.toString(),
        claimAmount: CLAIM_AMOUNT_STR,
        minEligibleBalance: MIN_ELIGIBLE_STR,
        claimsLeft,
        empty,
        chainId: bscTestnet.id,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to read faucet balance from BSC Testnet RPC." },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const rawAddress =
    typeof body === "object" && body !== null && "address" in body
      ? String((body as { address?: unknown }).address ?? "").trim()
      : "";

  if (!rawAddress || !isAddress(rawAddress)) {
    return NextResponse.json(
      { error: "Please provide a valid EVM wallet address." },
      { status: 400 }
    );
  }

  const recipient = rawAddress as Address;
  const recipientKey = recipient.toLowerCase();

  const privateKey = readFaucetPrivateKey();
  if (!privateKey) {
    return NextResponse.json(
      { error: "Gas faucet is currently unavailable on this server." },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(request);
  const now = Date.now();
  if (clientIp !== "unknown") {
    const lastTs = ipLastClaimAt.get(clientIp);
    if (lastTs && now - lastTs < IP_COOLDOWN_MS) {
      const waitSec = Math.ceil((IP_COOLDOWN_MS - (now - lastTs)) / 1000);
      return NextResponse.json(
        {
          error: `Please wait ${waitSec}s before requesting gas again from this network.`,
        },
        { status: 429 }
      );
    }
  }

  if (claimedAddresses.has(recipientKey)) {
    return NextResponse.json(
      { error: "This wallet has already claimed free tBNB." },
      { status: 429 }
    );
  }

  if (inFlightAddresses.has(recipientKey)) {
    return NextResponse.json(
      { error: "A gas claim is already in progress for this wallet." },
      { status: 429 }
    );
  }

  inFlightAddresses.add(recipientKey);
  try {
    const publicClient = getPublicClient();
    const account = privateKeyToAccount(privateKey);

    const [recipientBalanceWei, faucetBalanceWei, gasPrice] =
      await Promise.all([
        publicClient.getBalance({ address: recipient }),
        publicClient.getBalance({ address: account.address }),
        publicClient.getGasPrice(),
      ]);

    if (recipientBalanceWei >= MIN_ELIGIBLE_BALANCE_WEI) {
      return NextResponse.json(
        { error: "You already have enough gas on BSC Testnet." },
        { status: 400 }
      );
    }

    const estimatedGasCostWei = gasPrice * TRANSFER_GAS_LIMIT;
    const gasBufferWei =
      estimatedGasCostWei > MIN_GAS_BUFFER_WEI
        ? estimatedGasCostWei
        : MIN_GAS_BUFFER_WEI;

    if (faucetBalanceWei < CLAIM_AMOUNT_WEI + gasBufferWei) {
      return NextResponse.json(
        { error: "Faucet is empty. Please use the BNB Chain testnet faucet." },
        { status: 503 }
      );
    }

    const walletClient = createWalletClient({
      account,
      chain: bscTestnet,
      transport: http(RPC_URL, { timeout: 20_000 }),
    });

    const txHash = await walletClient.sendTransaction({
      to: recipient,
      value: CLAIM_AMOUNT_WEI,
      gas: TRANSFER_GAS_LIMIT,
      gasPrice,
    });

    const receipt = await publicClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 45_000,
    });

    if (receipt.status !== "success") {
      return NextResponse.json(
        { error: "Gas transfer reverted on-chain. Please try again." },
        { status: 502 }
      );
    }

    claimedAddresses.add(recipientKey);
    recordIpClaim(clientIp, Date.now());

    let updatedClaimsLeft = computeClaimsLeft(
      faucetBalanceWei > CLAIM_AMOUNT_WEI + gasBufferWei
        ? faucetBalanceWei - CLAIM_AMOUNT_WEI - gasBufferWei
        : 0n
    );
    try {
      const nextFaucetBal = await publicClient.getBalance({
        address: account.address,
      });
      updatedClaimsLeft = computeClaimsLeft(nextFaucetBal);
    } catch {
      // Keep conservative estimate if post-tx balance read fails
    }

    return NextResponse.json(
      {
        ok: true,
        txHash,
        amount: CLAIM_AMOUNT_STR,
        recipient,
        claimsLeft: updatedClaimsLeft,
        explorerUrl: `https://testnet.bscscan.com/tx/${txHash}`,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message.toLowerCase() : "";
    if (
      rawMsg.includes("insufficient funds") ||
      rawMsg.includes("exceeds the balance")
    ) {
      return NextResponse.json(
        { error: "Faucet is empty. Please use the BNB Chain testnet faucet." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Failed to send tBNB gas right now. Please try again shortly." },
      { status: 502 }
    );
  } finally {
    inFlightAddresses.delete(recipientKey);
  }
}
