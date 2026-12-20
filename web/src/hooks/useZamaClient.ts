"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAddress,
  keccak256,
  stringToHex,
  toHex,
  type Address,
  type Hex,
} from "viem";
import { useAccount, useSignTypedData } from "wagmi";
import type { FhevmInstance } from "@zama-fhe/relayer-sdk/web";
import { IS_LIVE_ONCHAIN } from "@/lib/contracts";

export const ZERO_CIPHER_HANDLE: Hex =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

export const BSC_TESTNET_FHEVM_CONFIG = {
  chainId: 97,
  gatewayChainId: 10901,
  aclContractAddress: "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36" as Address,
  kmsContractAddress: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB" as Address,
  inputVerifierContractAddress:
    "0xDd378841F0125656b97818d9d371e1027Df4c424" as Address,
  verifyingContractAddressDecryption:
    "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478" as Address,
  verifyingContractAddressInputVerification:
    "0x483b9dE06E4E4C7D35CCf5837A1668487406D955" as Address,
  relayerUrl: "https://relayer.testnet.zama.org",
  rpcFallbackUrl: "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
} as const;

export type ZamaSdkStatus = "idle" | "loading" | "ready" | "error";

export interface EncryptedPayload {
  handle: Hex;
  proof: Hex;
}

export interface EncryptedBatchPayload {
  handles: Hex[];
  proof: Hex;
}

export interface DecryptionSession {
  publicKey: string;
  privateKey: string;
  signature: Hex;
  contractAddresses: Address[];
  userAddress: Address;
  startTimestamp: number;
  durationDays: number;
}

export interface DecryptHandlePair {
  handle: Hex;
  contractAddress: Address;
}

export interface ZamaClientState {
  ready: boolean;
  isLiveMode: boolean;
  sdkStatus: ZamaSdkStatus;
  sdkError: string | null;
  hasDecryptionSession: boolean;
  decryptionSession: DecryptionSession | null;
  isSigningSession: boolean;
  ensureInstance: () => Promise<FhevmInstance>;
  authorizeOwnerView: (
    contractAddresses: Address[]
  ) => Promise<DecryptionSession | null>;
  clearDecryptionSession: () => void;
  encryptUint64: (
    contractAddress: Address,
    value: bigint
  ) => Promise<EncryptedPayload>;
  prewarmUint64: (contractAddress: Address, value: bigint) => void;
  encryptUint64Batch: (
    contractAddress: Address,
    values: bigint[]
  ) => Promise<EncryptedBatchPayload>;
  userDecrypt: (
    pairs: DecryptHandlePair[],
    session?: DecryptionSession
  ) => Promise<Record<Hex, bigint>>;
  formatCipherHandle: (seed: string) => string;
}

/**
 * Generates a deterministic 32-byte hex label for display-only placeholder handles
 * before an on-chain ciphertext exists. Never used as an on-chain FHE proof.
 */
export function deriveCipherHandle(seed: string): Hex {
  return keccak256(stringToHex(`kova-fhe-v1:${seed}`));
}

export function shortenHandle(handle: string): string {
  if (handle.length <= 14) return handle;
  return `${handle.slice(0, 6)}...${handle.slice(-4)}`;
}

export function isZeroHandle(handle: string | null | undefined): boolean {
  if (!handle) return true;
  const normalized = handle.toLowerCase();
  if (normalized === ZERO_CIPHER_HANDLE) return true;
  return /^0x0+$/.test(normalized);
}

// Module-level lazy singleton so WASM & relayer keys are loaded once per browser session.
let cachedInstance: FhevmInstance | null = null;
let inFlightInit: Promise<FhevmInstance> | null = null;

function formatSdkError(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return typeof err === "string"
    ? err
    : "Failed to initialize Zama FHEVM relayer SDK.";
}

async function getOrCreateFhevmInstance(): Promise<FhevmInstance> {
  if (typeof window === "undefined") {
    throw new Error(
      "Zama FHEVM browser SDK cannot be initialized during server-side rendering."
    );
  }
  if (cachedInstance) return cachedInstance;
  if (inFlightInit) return inFlightInit;

  inFlightInit = (async () => {
    const sdk = await import("@zama-fhe/relayer-sdk/web");

    await sdk.initSDK({
      tfheParams: "/wasm/tfhe_bg.wasm",
      kmsParams: "/wasm/kms_lib_bg.wasm",
      thread: 0,
    });

    const fastRpcUrl =
      process.env.NEXT_PUBLIC_BSC_TESTNET_RPC_URL?.trim() ||
      "https://bsc-testnet-rpc.publicnode.com";

    const instance = await sdk.createInstance({
      chainId: BSC_TESTNET_FHEVM_CONFIG.chainId,
      gatewayChainId: BSC_TESTNET_FHEVM_CONFIG.gatewayChainId,
      aclContractAddress: BSC_TESTNET_FHEVM_CONFIG.aclContractAddress,
      kmsContractAddress: BSC_TESTNET_FHEVM_CONFIG.kmsContractAddress,
      inputVerifierContractAddress:
        BSC_TESTNET_FHEVM_CONFIG.inputVerifierContractAddress,
      verifyingContractAddressDecryption:
        BSC_TESTNET_FHEVM_CONFIG.verifyingContractAddressDecryption,
      verifyingContractAddressInputVerification:
        BSC_TESTNET_FHEVM_CONFIG.verifyingContractAddressInputVerification,
      relayerUrl: BSC_TESTNET_FHEVM_CONFIG.relayerUrl,
      network: fastRpcUrl,
    });

    cachedInstance = instance;
    return instance;
  })();

  try {
    return await inFlightInit;
  } catch (err) {
    inFlightInit = null;
    cachedInstance = null;
    throw err;
  }
}

function toBytes32Hex(bytes: Uint8Array): Hex {
  return toHex(bytes, { size: 32 });
}

function isSessionExpired(session: DecryptionSession): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = session.startTimestamp + session.durationDays * 86_400;
  return nowSec >= expiresAt;
}

/**
 * Real client-side Zama FHEVM hook backed by `@zama-fhe/relayer-sdk/web`.
 * - Strictly client-only; WASM & relayer initialization happens lazily on first
 *   encrypt/decrypt call so SSR and initial page loads stay instant.
 * - Produces genuine TFHE ciphertexts + ZKPoK input proofs for BSC Testnet (Chain 97).
 * - Always prompts a real EIP-712 wallet signature for owner decryption sessions.
 */
export function useZamaClient(): ZamaClientState {
  const { address, isConnected } = useAccount();
  const { signTypedDataAsync } = useSignTypedData();

  const [sdkStatus, setSdkStatus] = useState<ZamaSdkStatus>(
    cachedInstance ? "ready" : "idle"
  );
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [decryptionSession, setDecryptionSession] =
    useState<DecryptionSession | null>(null);
  const [isSigningSession, setIsSigningSession] = useState(false);

  const sessionRef = useRef<DecryptionSession | null>(null);
  const prewarmCacheRef = useRef<
    Map<string, { payload: EncryptedPayload; createdAt: number }>
  >(new Map());
  const prewarmInFlightRef = useRef<Map<string, Promise<EncryptedPayload>>>(
    new Map()
  );

  useEffect(() => {
    sessionRef.current = decryptionSession;
  }, [decryptionSession]);

  // Reset active decryption session whenever the connected account changes or disconnects.
  useEffect(() => {
    if (!isConnected || !address) {
      setDecryptionSession(null);
      sessionRef.current = null;
      return;
    }
    if (
      sessionRef.current &&
      sessionRef.current.userAddress.toLowerCase() !== address.toLowerCase()
    ) {
      setDecryptionSession(null);
      sessionRef.current = null;
    }
  }, [isConnected, address]);

  // Lazy initialization: NEVER block the main UI thread with synchronous TFHE WASM
  // compilation or key deserialization on page load or modal open. The SDK initializes
  // cleanly on the first explicit encrypt/decrypt action with live spinner feedback.

  const ensureInstance = useCallback(async (): Promise<FhevmInstance> => {
    if (cachedInstance) {
      setSdkStatus("ready");
      setSdkError(null);
      return cachedInstance;
    }
    setSdkStatus("loading");
    setSdkError(null);
    try {
      const instance = await getOrCreateFhevmInstance();
      setSdkStatus("ready");
      return instance;
    } catch (err) {
      const message = formatSdkError(err);
      setSdkStatus("error");
      setSdkError(message);
      throw new Error(message);
    }
  }, []);

  const encryptUint64Batch = useCallback(
    async (
      contractAddress: Address,
      values: bigint[]
    ): Promise<EncryptedBatchPayload> => {
      if (!address) {
        throw new Error(
          "Connect your wallet before encrypting confidential FHE inputs."
        );
      }
      if (values.length === 0) {
        throw new Error("At least one uint64 value is required for FHE encryption.");
      }
      for (const value of values) {
        if (value < 0n || value > 18446744073709551615n) {
          throw new Error(
            `Encrypted uint64 value out of range: ${value.toString()}`
          );
        }
      }

      const instance = await ensureInstance();
      const checksumContract = getAddress(contractAddress);
      const checksumUser = getAddress(address);

      // Yield one animation frame so React paints button spinners before
      // synchronous TFHE WASM cryptography executes on the main thread.
      if (typeof window !== "undefined") {
        await new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => {
            window.setTimeout(resolve, 0);
          });
        });
      }

      try {
        const encryptedInput = instance.createEncryptedInput(
          checksumContract,
          checksumUser
        );
        for (const value of values) {
          encryptedInput.add64(value);
        }

        const { handles, inputProof } = await encryptedInput.encrypt();
        if (handles.length !== values.length) {
          throw new Error(
            `Expected ${values.length} encrypted handles from Zama relayer, received ${handles.length}.`
          );
        }

        return {
          handles: handles.map((h) => toBytes32Hex(h)),
          proof: toHex(inputProof),
        };
      } catch (err) {
        const message = formatSdkError(err);
        setSdkError(message);
        throw new Error(message);
      }
    },
    [address, ensureInstance]
  );

  const makePrewarmKey = useCallback(
    (contractAddress: Address, value: bigint): string | null => {
      if (!address) return null;
      return `${contractAddress.toLowerCase()}:${address.toLowerCase()}:${value.toString()}`;
    },
    [address]
  );

  const prewarmUint64 = useCallback(
    (contractAddress: Address, value: bigint): void => {
      if (!isConnected || !address || value <= 0n) return;
      const key = makePrewarmKey(contractAddress, value);
      if (!key) return;

      const now = Date.now();
      const existing = prewarmCacheRef.current.get(key);
      if (existing && now - existing.createdAt < 180_000) return;
      if (prewarmInFlightRef.current.has(key)) return;

      const promise = encryptUint64Batch(contractAddress, [value])
        .then((batch) => {
          const payload: EncryptedPayload = {
            handle: batch.handles[0],
            proof: batch.proof,
          };
          prewarmCacheRef.current.set(key, {
            payload,
            createdAt: Date.now(),
          });
          return payload;
        })
        .finally(() => {
          prewarmInFlightRef.current.delete(key);
        });

      prewarmInFlightRef.current.set(key, promise);
      void promise.catch(() => {
        // Ignore background prewarm failures; explicit user action will surface errors
      });
    },
    [address, encryptUint64Batch, isConnected, makePrewarmKey]
  );

  const encryptUint64 = useCallback(
    async (
      contractAddress: Address,
      value: bigint
    ): Promise<EncryptedPayload> => {
      const key = makePrewarmKey(contractAddress, value);
      if (key) {
        const cached = prewarmCacheRef.current.get(key);
        if (cached && Date.now() - cached.createdAt < 180_000) {
          // Single-use proof: consume and remove from cache immediately
          prewarmCacheRef.current.delete(key);
          return cached.payload;
        }
        const inFlight = prewarmInFlightRef.current.get(key);
        if (inFlight) {
          const payload = await inFlight;
          prewarmCacheRef.current.delete(key);
          return payload;
        }
      }

      const batch = await encryptUint64Batch(contractAddress, [value]);
      return {
        handle: batch.handles[0],
        proof: batch.proof,
      };
    },
    [encryptUint64Batch, makePrewarmKey]
  );

  const authorizeOwnerView = useCallback(
    async (contractAddresses: Address[]): Promise<DecryptionSession | null> => {
      if (!isConnected || !address) {
        setSdkError("Connect a wallet to sign an owner decryption session.");
        return null;
      }

      const uniqueContracts = Array.from(
        new Set(contractAddresses.map((addr) => getAddress(addr)))
      );
      if (uniqueContracts.length === 0) {
        setSdkError(
          "At least one contract address is required to authorize decryption."
        );
        return null;
      }

      setIsSigningSession(true);
      setSdkError(null);

      try {
        const instance = await ensureInstance();
        const keypair = instance.generateKeypair();
        const startTimestamp = Math.floor(Date.now() / 1000);
        const durationDays = 1;

        const eip712 = instance.createEIP712(
          keypair.publicKey,
          uniqueContracts,
          startTimestamp,
          durationDays
        );

        const signature = await signTypedDataAsync({
          domain: {
            name: eip712.domain.name,
            version: eip712.domain.version,
            chainId: Number(eip712.domain.chainId),
            verifyingContract: eip712.domain.verifyingContract,
          },
          types: {
            UserDecryptRequestVerification:
              eip712.types.UserDecryptRequestVerification,
          },
          primaryType: "UserDecryptRequestVerification",
          message: {
            publicKey: eip712.message.publicKey,
            contractAddresses: [...eip712.message.contractAddresses],
            startTimestamp: BigInt(eip712.message.startTimestamp),
            durationDays: BigInt(eip712.message.durationDays),
            extraData: eip712.message.extraData,
          },
        });

        const session: DecryptionSession = {
          publicKey: keypair.publicKey,
          privateKey: keypair.privateKey,
          signature,
          contractAddresses: uniqueContracts,
          userAddress: getAddress(address),
          startTimestamp,
          durationDays,
        };

        sessionRef.current = session;
        setDecryptionSession(session);
        return session;
      } catch (err) {
        const message = formatSdkError(err);
        setSdkError(message);
        return null;
      } finally {
        setIsSigningSession(false);
      }
    },
    [address, ensureInstance, isConnected, signTypedDataAsync]
  );

  const clearDecryptionSession = useCallback(() => {
    sessionRef.current = null;
    setDecryptionSession(null);
  }, []);

  const userDecrypt = useCallback(
    async (
      pairs: DecryptHandlePair[],
      session?: DecryptionSession
    ): Promise<Record<Hex, bigint>> => {
      const nonZeroPairs = pairs
        .filter((pair) => !isZeroHandle(pair.handle))
        .map((pair) => ({
          handle: pair.handle,
          contractAddress: getAddress(pair.contractAddress),
        }));

      if (nonZeroPairs.length === 0) {
        return {};
      }

      const activeSession = session ?? sessionRef.current;
      if (!activeSession) {
        throw new Error(
          "No active EIP-712 decryption session. Call authorizeOwnerView first."
        );
      }
      if (isSessionExpired(activeSession)) {
        sessionRef.current = null;
        setDecryptionSession(null);
        throw new Error(
          "Owner decryption session expired. Please sign a fresh EIP-712 authorization."
        );
      }

      const instance = await ensureInstance();

      try {
        const clearValues = await instance.userDecrypt(
          nonZeroPairs,
          activeSession.privateKey,
          activeSession.publicKey,
          activeSession.signature,
          activeSession.contractAddresses,
          activeSession.userAddress,
          activeSession.startTimestamp,
          activeSession.durationDays
        );

        const decoded: Record<Hex, bigint> = {};
        for (const [handleKey, rawValue] of Object.entries(clearValues)) {
          const hexKey = (
            handleKey.startsWith("0x") ? handleKey : `0x${handleKey}`
          ) as Hex;
          if (typeof rawValue === "bigint") {
            decoded[hexKey] = rawValue;
          } else if (typeof rawValue === "boolean") {
            decoded[hexKey] = rawValue ? 1n : 0n;
          } else if (typeof rawValue === "string") {
            decoded[hexKey] = BigInt(rawValue);
          }
        }

        return decoded;
      } catch (err) {
        const message = formatSdkError(err);
        setSdkError(message);
        throw new Error(message);
      }
    },
    [ensureInstance]
  );

  const formatCipherHandle = useCallback((seed: string): string => {
    return shortenHandle(deriveCipherHandle(seed));
  }, []);

  return {
    ready: sdkStatus === "ready",
    isLiveMode: IS_LIVE_ONCHAIN,
    sdkStatus,
    sdkError,
    hasDecryptionSession: Boolean(decryptionSession),
    decryptionSession,
    isSigningSession,
    ensureInstance,
    authorizeOwnerView,
    clearDecryptionSession,
    encryptUint64,
    prewarmUint64,
    encryptUint64Batch,
    userDecrypt,
    formatCipherHandle,
  };
}
