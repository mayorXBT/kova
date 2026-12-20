"use client";

import React from "react";
import { Lock, Unlock } from "lucide-react";
import type { PrivacyViewMode } from "@/components/Providers";
import { deriveCipherHandle, shortenHandle } from "@/hooks/useZamaClient";

interface CipherValueProps {
  /** Decrypted plaintext shown in Owner View */
  value: string;
  /** Seed or explicit ciphertext handle shown in Public Explorer View */
  cipherSeed?: string;
  cipherHandle?: string;
  mode: PrivacyViewMode;
  size?: "sm" | "md" | "lg" | "xl";
  showBadge?: boolean;
  className?: string;
}

export function CipherValue({
  value,
  cipherSeed,
  cipherHandle,
  mode,
  size = "md",
  showBadge = true,
  className = "",
}: CipherValueProps) {
  const isPublic = mode === "public";
  const handle =
    cipherHandle ?? shortenHandle(deriveCipherHandle(cipherSeed ?? value));

  const sizeClasses = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-xl sm:text-2xl",
    xl: "text-2xl sm:text-3xl",
  }[size];

  if (isPublic) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono tabular-nums tracking-tight transition-all duration-200 ${sizeClasses} ${className}`}
        title={`On-chain FHE ciphertext handle: ${handle}`}
      >
        {showBadge && (
          <span className="inline-flex items-center justify-center rounded-md bg-[#F59E0B]/15 p-1 text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/30">
            <Lock className="h-3 w-3" />
          </span>
        )}
        <span className="rounded bg-[#F59E0B]/10 px-1.5 py-0.5 text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/20">
          {handle}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold tracking-tight text-[#F5F5F7] transition-all duration-200 ${sizeClasses} ${className}`}
    >
      {showBadge && (
        <span className="inline-flex items-center justify-center rounded-md bg-[#34D399]/15 p-1 text-[#34D399] ring-1 ring-inset ring-[#34D399]/30">
          <Unlock className="h-3 w-3" />
        </span>
      )}
      <span>{value}</span>
    </span>
  );
}
