"use client";

import React, { useState } from "react";
import { Coins, ArrowRightLeft, Vault, Loader2 } from "lucide-react";
import { CipherValue } from "@/components/CipherValue";
import { usePrivacyView } from "@/components/Providers";

interface WrapDepositCardProps {
  testUsdcBalance: number;
  cUsdcBalance: number;
  busyAction: string | null;
  onMintFaucet: (amountUsd: number) => Promise<void>;
  onWrap: (amountUsd: number) => Promise<void>;
  onDeposit: (amountUsd: number) => Promise<void>;
}

export function WrapDepositCard({
  testUsdcBalance,
  cUsdcBalance,
  busyAction,
  onMintFaucet,
  onWrap,
  onDeposit,
}: WrapDepositCardProps) {
  const { mode } = usePrivacyView();
  const [wrapAmount, setWrapAmount] = useState("1000");
  const [depositAmount, setDepositAmount] = useState("1000");

  const parsedWrap = Number(wrapAmount) || 0;
  const parsedDeposit = Number(depositAmount) || 0;

  return (
    <div className="rounded-2xl border border-[#232832] bg-[#14171D] p-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#232832] pb-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#2DD4BF]">
            Step 1 · Shield &amp; Fund
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
            Wrap &amp; Deposit
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Mint testnet USDC, wrap it into confidential cUSDC (ERC-7984), then deposit
            into your encrypted vault.
          </p>
        </div>
      </div>

      {/* Wallet Balances */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#232832] bg-[#0B0D10] p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span>TestUSDC (Public ERC-20)</span>
            </span>
            <button
              type="button"
              onClick={() => onMintFaucet(2500)}
              disabled={busyAction !== null}
              className="rounded-md border border-[#232832] bg-[#14171D] px-2.5 py-1 font-mono text-[11px] text-[#2DD4BF] transition-colors hover:border-[#2DD4BF]/50 disabled:opacity-50 cursor-pointer"
            >
              {busyAction === "faucet" ? "Minting..." : "+ Mint $2,500"}
            </button>
          </div>
          <p className="mt-2.5 font-mono text-xl font-semibold text-[#F8FAFC]">
            ${testUsdcBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-[#232832] bg-[#0B0D10] p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <ArrowRightLeft className="h-3.5 w-3.5 text-[#2DD4BF]" />
              <span>cUSDC (ERC-7984 Shielded)</span>
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8]">euint64</span>
          </div>
          <div className="mt-2.5">
            <CipherValue
              value={`$${cUsdcBalance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}`}
              cipherSeed={`cusdc-wallet-${cUsdcBalance}`}
              mode={mode}
              size="lg"
            />
          </div>
        </div>
      </div>

      {/* Action Forms */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {/* Wrap Form */}
        <div className="rounded-xl border border-[#232832] bg-[#0B0D10]/70 p-4 space-y-3">
          <label className="block text-xs font-medium text-[#94A3B8]">
            Wrap TestUSDC → cUSDC
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              step="100"
              value={wrapAmount}
              onChange={(e) => setWrapAmount(e.target.value)}
              className="w-full rounded-lg border border-[#232832] bg-[#14171D] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#2DD4BF] focus:outline-none"
              placeholder="1000"
            />
            <button
              type="button"
              onClick={() => setWrapAmount(String(testUsdcBalance))}
              className="rounded-lg border border-[#232832] bg-[#14171D] px-2.5 py-2 font-mono text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              MAX
            </button>
          </div>
          <button
            type="button"
            onClick={() => onWrap(parsedWrap)}
            disabled={
              busyAction !== null || parsedWrap <= 0 || parsedWrap > testUsdcBalance
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#2DD4BF]/40 bg-[#2DD4BF]/10 px-4 py-2.5 text-xs font-semibold text-[#2DD4BF] transition-colors hover:bg-[#2DD4BF]/20 disabled:opacity-40 cursor-pointer"
          >
            {busyAction === "wrap" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRightLeft className="h-3.5 w-3.5" />
            )}
            <span>Wrap to cUSDC</span>
          </button>
        </div>

        {/* Deposit Form */}
        <div className="rounded-xl border border-[#232832] bg-[#0B0D10]/70 p-4 space-y-3">
          <label className="block text-xs font-medium text-[#94A3B8]">
            Deposit cUSDC → KovaVault
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              step="100"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              className="w-full rounded-lg border border-[#232832] bg-[#14171D] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#2DD4BF] focus:outline-none"
              placeholder="1000"
            />
            <button
              type="button"
              onClick={() => setDepositAmount(String(cUsdcBalance))}
              className="rounded-lg border border-[#232832] bg-[#14171D] px-2.5 py-2 font-mono text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              MAX
            </button>
          </div>
          <button
            type="button"
            onClick={() => onDeposit(parsedDeposit)}
            disabled={
              busyAction !== null || parsedDeposit <= 0 || parsedDeposit > cUsdcBalance
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2DD4BF] px-4 py-2.5 text-xs font-semibold text-[#0B0D10] transition-colors hover:bg-[#5EEAD4] disabled:opacity-40 cursor-pointer"
          >
            {busyAction === "deposit" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Vault className="h-3.5 w-3.5" />
            )}
            <span>Deposit Encrypted cUSDC</span>
          </button>
        </div>
      </div>
    </div>
  );
}
