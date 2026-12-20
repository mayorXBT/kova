"use client";

import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  PanelLeft,
  Plus,
  RotateCw,
  Search,
  Share,
} from "lucide-react";
import type { PrivacyViewMode } from "@/components/Providers";
import { KovaMark } from "@/components/KovaLogo";

export type SafariAppTab = "Home" | "Strategies" | "Build" | "Auto-Pay" | "Alerts";

const APP_NAV_TABS: SafariAppTab[] = [
  "Home",
  "Strategies",
  "Build",
  "Auto-Pay",
  "Alerts",
];

interface SafariBrowserFrameProps {
  url?: string;
  showAppNav?: boolean;
  activeTab?: SafariAppTab;
  mode?: PrivacyViewMode;
  onModeChange?: (mode: PrivacyViewMode) => void;
  showDepositButton?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function SafariBrowserFrame({
  url = "kova.ghoste.trade",
  showAppNav = false,
  activeTab = "Home",
  showDepositButton = false,
  className = "",
  children,
}: SafariBrowserFrameProps) {
  return (
    <div className={`relative ${className}`}>
      {/* Subtle #FA7029 Signal Orange top-edge ambient bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 inset-x-8 h-24 rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(250, 112, 41, 0.22) 0%, rgba(250, 112, 41, 0.06) 52%, transparent 78%)",
        }}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[#2B2B30] bg-[#161618] shadow-[0_32px_100px_rgba(0,0,0,0.88),0_0_52px_rgba(250,112,41,0.14)]"
      >
      {/* Authentic dark-mode macOS Safari toolbar */}
      <div className="flex h-11 items-center justify-between gap-3 border-b border-[#262629] bg-[#1C1C1F] px-3.5 sm:px-4 select-none">
        {/* Left: macOS traffic lights + sidebar toggle + back/forward chevrons */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#FF5F56] ring-1 ring-inset ring-black/20" />
            <span className="h-3 w-3 rounded-full bg-[#FFBD2E] ring-1 ring-inset ring-black/20" />
            <span className="h-3 w-3 rounded-full bg-[#27C93F] ring-1 ring-inset ring-black/20" />
          </div>

          <div
            className="hidden sm:flex items-center gap-2.5 text-[#71717A]"
            aria-hidden="true"
          >
            <PanelLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="h-3.5 w-px bg-[#2B2B30]" />
            <div className="flex items-center gap-1">
              <ChevronLeft className="h-3.5 w-3.5 text-[#8E8E93]" strokeWidth={1.85} />
              <ChevronRight className="h-3.5 w-3.5 text-[#52525B]" strokeWidth={1.85} />
            </div>
          </div>
        </div>

        {/* Center: Safari dark translucent address pill */}
        <div className="relative flex w-full max-w-[340px] items-center justify-center rounded-lg border border-[#2B2B30] bg-[#111113] px-3 py-1 text-[12px] text-[#A1A1AA]">
          <span className="inline-flex min-w-0 items-center justify-center gap-1.5 pr-4">
            <Lock
              className="h-2.5 w-2.5 shrink-0 text-[#71717A]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span className="truncate font-normal tracking-[-0.01em]">
              {url}
            </span>
          </span>
          <RotateCw
            className="pointer-events-none absolute right-2.5 h-3 w-3 text-[#71717A]"
            strokeWidth={1.85}
            aria-hidden="true"
          />
        </div>

        {/* Right: Safari share & new-tab icons */}
        <div
          className="hidden sm:flex items-center gap-3 text-[#71717A] shrink-0"
          aria-hidden="true"
        >
          <Share className="h-3.5 w-3.5" strokeWidth={1.75} />
          <Plus className="h-3.5 w-3.5" strokeWidth={1.85} />
        </div>
      </div>

      {/* Optional compact embedded /app top navbar */}
      {showAppNav && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262629] bg-[#0F0F10] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-4 sm:gap-5">
            {/* Brand mark + Capital K "Kova" wordmark */}
            <div className="inline-flex items-center gap-2 text-[#F5F5F7] select-none shrink-0">
              <KovaMark size={20} className="shrink-0 text-[#F5F5F7]" />
              <span className="text-[14px] font-semibold tracking-[-0.025em] leading-none text-[#F5F5F7]">
                Kova
              </span>
            </div>

            {/* Embedded /app navigation tabs */}
            <div
              className="hidden md:flex items-center gap-1"
              aria-label="Preview workspace tabs"
            >
              {APP_NAV_TABS.map((tab) => {
                const isActive = tab === activeTab;
                return (
                  <span
                    key={tab}
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      isActive
                        ? "bg-[#27272A] text-[#F5F5F7]"
                        : "text-[#8E8E93]"
                    }`}
                  >
                    {tab}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {showDepositButton ? (
              <>
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#262629] bg-[#171718] text-[#8E8E93]"
                >
                  <Search className="h-3.5 w-3.5" strokeWidth={1.85} />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#262629] bg-[#171718] py-0.5 pl-1 pr-2.5 text-[11.5px] font-medium text-[#F5F5F7] select-none">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#34D399]/30 to-[#60A5FA]/30 text-[9.5px] font-semibold text-[#F5F5F7] ring-1 ring-inset ring-white/10">
                    M
                  </span>
                  <span>Admin</span>
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#262629] bg-[#171718] py-0.5 pl-1 pr-2.5 text-[11.5px] font-medium text-[#F5F5F7] select-none">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#34D399]/30 to-[#60A5FA]/30 text-[9.5px] font-semibold text-[#F5F5F7] ring-1 ring-inset ring-white/10">
                  M
                </span>
                <span>Admin</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Viewport canvas matching /app */}
      <div className="bg-[#0F0F10]">{children}</div>
      </div>
    </div>
  );
}
