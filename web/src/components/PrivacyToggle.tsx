"use client";

import React from "react";
import { Lock, Unlock } from "lucide-react";
import type { PrivacyViewMode } from "@/components/Providers";

interface PrivacyToggleProps {
  mode: PrivacyViewMode;
  onChange: (mode: PrivacyViewMode) => void;
  compact?: boolean;
  className?: string;
}

export function PrivacyToggle({
  mode,
  onChange,
  compact = false,
  className = "",
}: PrivacyToggleProps) {
  const isPublic = mode === "public";

  return (
    <div
      role="group"
      aria-label="Vault visibility mode"
      className={`inline-flex items-center rounded-full border border-[#262629] bg-[#171718] p-0.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange("public")}
        className={`inline-flex items-center gap-1.5 rounded-full font-medium transition-all duration-200 cursor-pointer ${
          compact ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm"
        } ${
          isPublic
            ? "bg-[#F59E0B]/15 text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/40"
            : "text-[#8E8E93] hover:text-[#F5F5F7]"
        }`}
      >
        <Lock className="h-3 w-3 shrink-0" />
        <span>
          {compact ? "Public (Encrypted)" : "Public Explorer View (Encrypted)"}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onChange("owner")}
        className={`inline-flex items-center gap-1.5 rounded-full font-medium transition-all duration-200 cursor-pointer ${
          compact ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm"
        } ${
          !isPublic
            ? "bg-[#34D399]/15 text-[#34D399] ring-1 ring-inset ring-[#34D399]/40"
            : "text-[#8E8E93] hover:text-[#F5F5F7]"
        }`}
      >
        <Unlock className="h-3 w-3 shrink-0" />
        <span>{compact ? "Owner (Decrypted)" : "Owner View (Decrypted)"}</span>
      </button>
    </div>
  );
}
