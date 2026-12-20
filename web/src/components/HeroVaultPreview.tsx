"use client";

import React from "react";
import { ShieldCheck, Eye, EyeOff, ArrowUpRight, RefreshCw, CalendarClock } from "lucide-react";
import { PrivacyToggle } from "@/components/PrivacyToggle";
import { CipherValue } from "@/components/CipherValue";
import type { PrivacyViewMode } from "@/components/Providers";

interface HeroVaultPreviewProps {
  mode: PrivacyViewMode;
  onModeChange: (mode: PrivacyViewMode) => void;
}

export function HeroVaultPreview({ mode, onModeChange }: HeroVaultPreviewProps) {
  const isPublic = mode === "public";

  return (
    <div className="relative rounded-2xl border border-[#232832] bg-[#14171D] p-5 sm:p-6 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]">
      {/* Subtle top glow border accent */}
      <div
        className={`pointer-events-none absolute inset-x-8 top-0 h-px transition-colors duration-300 ${
          isPublic
            ? "bg-gradient-to-r from-transparent via-[#F59E0B]/70 to-transparent"
            : "bg-gradient-to-r from-transparent via-[#2DD4BF]/70 to-transparent"
        }`}
      />

      {/* Card header with interactive pill toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#232832] pb-4">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-2 w-2 rounded-full ${
              isPublic ? "bg-[#F59E0B]" : "bg-[#2DD4BF]"
            }`}
          />
          <span className="font-mono text-xs uppercase tracking-wider text-[#94A3B8]">
            {isPublic ? "BscScan Observer Mode" : "Owner Session · Decrypted"}
          </span>
        </div>
        <PrivacyToggle mode={mode} onChange={onModeChange} compact />
      </div>

      {/* Total Vault Balance */}
      <div className="mt-5 flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#94A3B8]">
            Total Encrypted Vault Balance (cUSDC)
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#94A3B8]">
            {isPublic ? (
              <>
                <EyeOff className="h-3 w-3 text-[#F59E0B]" />
                <span>euint64 ciphertext</span>
              </>
            ) : (
              <>
                <Eye className="h-3 w-3 text-[#2DD4BF]" />
                <span>EIP-712 local view</span>
              </>
            )}
          </span>
        </div>
        <div className="mt-1">
          <CipherValue
            value="$12,480.00"
            cipherHandle="0x8f3a...e91b"
            mode={mode}
            size="xl"
          />
        </div>
      </div>

      {/* 3 Encrypted Buckets */}
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-[#232832] bg-[#0B0D10]/80 p-3">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>Savings</span>
            <CipherValue
              value="50%"
              cipherHandle="0x4c1d...a02f"
              mode={mode}
              size="sm"
              showBadge={false}
            />
          </div>
          <div className="mt-2">
            <CipherValue
              value="$6,240.00"
              cipherHandle="0x7b2e...31c4"
              mode={mode}
              size="sm"
              showBadge={false}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#232832] bg-[#0B0D10]/80 p-3">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>Investments</span>
            <CipherValue
              value="30%"
              cipherHandle="0x9e0a...f48c"
              mode={mode}
              size="sm"
              showBadge={false}
            />
          </div>
          <div className="mt-2">
            <CipherValue
              value="$3,744.00"
              cipherHandle="0x1f8c...d65e"
              mode={mode}
              size="sm"
              showBadge={false}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#232832] bg-[#0B0D10]/80 p-3">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>Spending</span>
            <CipherValue
              value="20%"
              cipherHandle="0x3d7b...82b1"
              mode={mode}
              size="sm"
              showBadge={false}
            />
          </div>
          <div className="mt-2">
            <CipherValue
              value="$2,496.00"
              cipherHandle="0x5a4f...c90d"
              mode={mode}
              size="sm"
              showBadge={false}
            />
          </div>
        </div>
      </div>

      {/* Autopilot Rules Preview */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between rounded-xl border border-[#232832] bg-[#0B0D10]/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-4 w-4 text-[#94A3B8]" />
            <div>
              <p className="text-xs font-medium text-[#F8FAFC]">Auto-Pay · Rent</p>
              <p className="text-[11px] text-[#94A3B8]">Every 30 days · Private transfer</p>
            </div>
          </div>
          <CipherValue
            value="$1,850/mo"
            cipherHandle="0x6e91...b27a"
            mode={mode}
            size="sm"
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#232832] bg-[#0B0D10]/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-4 w-4 text-[#94A3B8]" />
            <div>
              <p className="text-xs font-medium text-[#F8FAFC]">Blind Rebalance</p>
              <p className="text-[11px] text-[#94A3B8]">
                Target 50 / 30 / 20 · Zero-MEV execution
              </p>
            </div>
          </div>
          <CipherValue
            value="5.0% drift"
            cipherHandle="0x2c4a...7f10"
            mode={mode}
            size="sm"
          />
        </div>
      </div>

      {/* Footer note */}
      <div className="mt-4 flex items-center justify-between pt-3 border-t border-[#232832] text-[11px] text-[#94A3B8]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" />
          <span>Zama FHE + ERC-7984 on BNB Chain</span>
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[#F8FAFC]">
          <span>Click toggle above</span>
          <ArrowUpRight className="h-3 w-3 text-[#2DD4BF]" />
        </span>
      </div>
    </div>
  );
}
