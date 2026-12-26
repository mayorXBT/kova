"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Fuel,
  Loader2,
  X,
} from "lucide-react";
import type { Address, Hex } from "viem";
import { BNB_TESTNET_FAUCET_URL, bscScanTxUrl } from "@/lib/bscTestnetAssets";

const LOW_GAS_THRESHOLD_TBNB = 0.001;

interface FaucetStatus {
  claimsLeft: number;
  empty: boolean;
  claimAmount: string;
}

interface GasFaucetBannerProps {
  address: Address | null;
  isConnected: boolean;
  tbnbBalance: number;
  isBalanceLoading?: boolean;
  onBalanceRefresh: () => Promise<unknown>;
}

export function GasFaucetBanner({
  address,
  isConnected,
  tbnbBalance,
  isBalanceLoading = false,
  onBalanceRefresh,
}: GasFaucetBannerProps) {
  const [status, setStatus] = useState<FaucetStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successTxHash, setSuccessTxHash] = useState<Hex | null>(null);
  const [successForAddress, setSuccessForAddress] = useState<string | null>(
    null
  );

  const needsGas =
    isConnected &&
    Boolean(address) &&
    !isBalanceLoading &&
    tbnbBalance < LOW_GAS_THRESHOLD_TBNB;

  const showSuccess =
    isConnected &&
    Boolean(address) &&
    Boolean(successTxHash) &&
    successForAddress === address?.toLowerCase();

  const fetchFaucetStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    try {
      const res = await fetch("/api/faucet-gas", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        claimsLeft?: number;
        empty?: boolean;
        claimAmount?: string;
      };
      if (typeof data.claimsLeft === "number") {
        setStatus({
          claimsLeft: data.claimsLeft,
          empty: Boolean(data.empty) || data.claimsLeft <= 0,
          claimAmount: data.claimAmount ?? "0.003",
        });
      }
    } catch {
      // Non-blocking status fetch
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  // Reset per-wallet state when the connected account changes
  useEffect(() => {
    setError(null);
    if (successForAddress && successForAddress !== address?.toLowerCase()) {
      setSuccessTxHash(null);
      setSuccessForAddress(null);
    }
  }, [address, successForAddress]);

  useEffect(() => {
    if (!needsGas) return;
    void fetchFaucetStatus();
  }, [needsGas, fetchFaucetStatus]);

  const handleClaim = async () => {
    if (!address || isClaiming) return;
    setIsClaiming(true);
    setError(null);
    try {
      const res = await fetch("/api/faucet-gas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        txHash?: Hex;
        claimsLeft?: number;
        error?: string;
      };

      if (!res.ok || !payload.txHash) {
        const msg = payload.error || "Unable to send free tBNB right now.";
        setError(msg);
        if (msg.toLowerCase().includes("empty")) {
          setStatus((prev) => ({
            claimsLeft: 0,
            empty: true,
            claimAmount: prev?.claimAmount ?? "0.003",
          }));
        }
        return;
      }

      setSuccessTxHash(payload.txHash);
      setSuccessForAddress(address.toLowerCase());
      void fetch(
        process.env.NEXT_PUBLIC_BOT_ANALYTICS_EVENT_URL ||
          "https://kova-bot.mayorstudiohub.workers.dev/analytics/event",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ event: "gas_claimed" }),
          keepalive: true,
        }
      ).catch(() => {});
      if (typeof payload.claimsLeft === "number") {
        setStatus((prev) => ({
          claimsLeft: payload.claimsLeft ?? 0,
          empty: (payload.claimsLeft ?? 0) <= 0,
          claimAmount: prev?.claimAmount ?? "0.003",
        }));
      }
      await onBalanceRefresh();
    } catch {
      setError("Network error while requesting tBNB. Please try again.");
    } finally {
      setIsClaiming(false);
    }
  };

  if (showSuccess && successTxHash) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-3 text-xs text-[#F5F5F7]">
        <div className="flex min-w-0 items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
          <span className="leading-relaxed">
            Sent <strong className="font-mono font-semibold">0.003 tBNB</strong>{" "}
            for gas on BSC Testnet. You are ready to use Kova.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={bscScanTxUrl(successTxHash)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#34D399]/40 bg-[#34D399]/15 px-3 py-1 font-mono text-[11px] font-medium text-[#A7F3D0] transition-colors hover:bg-[#34D399]/25"
          >
            <span>View tx on BscScan</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={() => {
              setSuccessTxHash(null);
              setSuccessForAddress(null);
            }}
            aria-label="Dismiss gas confirmation"
            className="shrink-0 rounded-md p-0.5 text-[#A7F3D0]/80 transition-colors hover:bg-[#34D399]/20 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (!needsGas) return null;

  const isEmpty = Boolean(status?.empty);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#FA7029]/35 bg-[#FA7029]/10 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#FA7029]/40 bg-[#FA7029]/15 text-[#FA7029] sm:mt-0">
          <Fuel className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-medium text-[#F5F5F7]">
              Need gas to try Kova? Claim free tBNB
            </p>
            <span className="rounded-full border border-[#FA7029]/30 bg-[#0F0F10]/60 px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-[#FED7AA]">
              {isLoadingStatus && status === null
                ? "Checking..."
                : isEmpty
                  ? "Faucet empty"
                  : status !== null
                    ? `${status.claimsLeft} ${status.claimsLeft === 1 ? "claim" : "claims"} left`
                    : "BSC Testnet"}
            </span>
          </div>
          {error ? (
            <p className="flex items-center gap-1.5 text-[11px] text-[#FCA5A5]">
              <AlertCircle className="h-3 w-3 shrink-0 text-[#E5484D]" />
              <span>{error}</span>
            </p>
          ) : (
            <p className="text-[11px] text-[#FED7AA]/85">
              {isEmpty
                ? "Faucet empty right now. Use the official BNB Chain testnet faucet to top up gas."
                : "Sends 0.003 tBNB on BSC Testnet (chain 97) to wallets below 0.001 tBNB."}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:pl-3">
        {isEmpty ? (
          <a
            href={BNB_TESTNET_FAUCET_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#FA7029]/50 bg-[#0F0F10]/70 px-4 py-1.5 text-xs font-semibold text-[#FED7AA] transition-colors hover:bg-[#FA7029]/20 sm:w-auto"
          >
            <span>BNB Testnet Faucet</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => void handleClaim()}
            disabled={isClaiming}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#FA7029] px-4 py-1.5 text-xs font-semibold text-[#0F0F10] transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer sm:w-auto"
          >
            {isClaiming ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Sending tBNB...</span>
              </>
            ) : (
              <span>Claim 0.003 tBNB</span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
