"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Lock,
  Send,
  Shield,
  Unlock,
} from "lucide-react";
import type { PrivacyViewMode } from "@/components/Providers";
import { KovaMark } from "@/components/KovaLogo";
import { AssetLogo, AssetStack, type AssetSymbol } from "./AssetLogos";
import { AnimatedNumber } from "./AnimatedNumber";
import { MagneticButton } from "./MagneticButton";
import { SafariBrowserFrame } from "./SafariBrowserFrame";
import { PrivacyQuotesCarousel } from "./PrivacyQuotesCarousel";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface KovaFeatureSectionsProps {
  mode: PrivacyViewMode;
  onModeChange: (mode: PrivacyViewMode) => void;
}

interface PartnerItem {
  id: string;
  name: string;
  icon: React.ReactNode;
}

const PARTNER_MARQUEE_ITEMS: PartnerItem[] = [
  {
    id: "bnb-chain",
    name: "BNB Chain",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#F3BA2F" />
        <path d="M12 5.4L15.4 8.8L13.9 10.3L12 8.4L10.1 10.3L8.6 8.8L12 5.4Z" fill="#FFFFFF" />
        <path d="M12 18.6L8.6 15.2L10.1 13.7L12 15.6L13.9 13.7L15.4 15.2L12 18.6Z" fill="#FFFFFF" />
        <path d="M5.4 12L6.9 10.5L8.4 12L6.9 13.5L5.4 12Z" fill="#FFFFFF" />
        <path d="M15.6 12L17.1 10.5L18.6 12L17.1 13.5L15.6 12Z" fill="#FFFFFF" />
        <path d="M12 10.1L13.9 12L12 13.9L10.1 12L12 10.1Z" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: "bsc",
    name: "BSC",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" aria-hidden="true">
        <path d="M12 2L20.5 6.9V17.1L12 22L3.5 17.1V6.9L12 2Z" fill="#181A20" stroke="#F0B90B" strokeWidth="1.5" />
        <path d="M12 6.8L15.2 10L13.8 11.4L12 9.6L10.2 11.4L8.8 10L12 6.8Z" fill="#F0B90B" />
        <path d="M12 17.2L8.8 14L10.2 12.6L12 14.4L13.8 12.6L15.2 14L12 17.2Z" fill="#F0B90B" />
        <path d="M12 10.7L13.3 12L12 13.3L10.7 12L12 10.7Z" fill="#F0B90B" />
      </svg>
    ),
  },
  {
    id: "zama",
    name: "Zama",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#FFD208" />
        <path
          d="M6.8 7H17.2V9.6L10.9 14.4H17.2V17H6.8V14.4L13.1 9.6H6.8V7Z"
          fill="#0B0B0C"
        />
      </svg>
    ),
  },
  {
    id: "ghoste-trade",
    name: "Ghoste.trade",
    icon: (
      <svg
        viewBox="96 124 172 196"
        className="h-[22px] w-[20px] shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M 164.012 133.565 C 160.444 134.339, 152.916 137.262, 147.283 140.061 C 125.501 150.886, 110.655 170.249, 105.508 194.546 C 104.329 200.111, 104.031 211.096, 104.017 249.556 L 104 297.611 106.250 300.660 C 110.947 307.025, 118.730 312, 123.990 312 C 128.365 312, 134.353 308.667, 139.165 303.554 L 143.293 299.167 147.896 303.867 C 155.496 311.625, 162.611 313.804, 169.207 310.393 C 170.916 309.509, 174.511 306.731, 177.197 304.219 L 182.079 299.653 186.789 304.219 C 195.090 312.265, 200.649 313.750, 208.147 309.925 C 210.383 308.784, 214.046 305.911, 216.285 303.542 L 220.356 299.233 224.928 303.900 C 230.189 309.270, 235.338 312, 240.205 312 C 244.513 312, 251.375 307.713, 256.360 301.906 L 260.143 297.500 259.744 247 C 259.359 198.235, 259.268 196.244, 257.110 189.039 C 253.028 175.406, 246.595 164.502, 237.031 155 C 224.936 142.984, 211.550 135.691, 196.918 133.145 C 188.150 131.620, 172.039 131.825, 164.012 133.565 M 133.056 200.944 C 130.279 203.721, 129.808 207.640, 130.175 224.896 L 130.500 240.178 133.393 242.664 C 136.212 245.086, 136.629 245.141, 149.733 244.825 C 167.900 244.386, 167 245.599, 167 221.564 C 167 197.882, 167.907 199, 148.686 199 C 136.464 199, 134.792 199.208, 133.056 200.944 M 193.455 201.455 C 191.031 203.878, 191 204.135, 191 221.844 C 191 245.433, 190.244 244.380, 207.501 244.833 C 221.721 245.207, 225.197 244.353, 226.982 240.044 C 227.747 238.197, 228.028 231.466, 227.817 220.040 C 227.411 197.968, 228.316 199, 209.344 199 C 196.413 199, 195.817 199.092, 193.455 201.455"
          fill="#9a45fa"
          fillRule="evenodd"
        />
      </svg>
    ),
  },
  {
    id: "openzeppelin",
    name: "OpenZeppelin",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" aria-hidden="true">
        <path
          d="M12 2.2L20 5.3V11.7C20 16.7 16.6 20.55 12 22C7.4 20.55 4 16.7 4 11.7V5.3L12 2.2Z"
          fill="#4E5EE4"
        />
        <path
          d="M8.4 8.6H15.6L8.4 15.4H15.6"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "erc-7984",
    name: "ERC-7984",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" aria-hidden="true">
        <path
          d="M12 2L20.5 6.9V17.1L12 22L3.5 17.1V6.9L12 2Z"
          fill="#10B981"
          fillOpacity="0.16"
          stroke="#2DD4BF"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <rect x="8.6" y="11.2" width="6.8" height="5.2" rx="1.3" fill="#2DD4BF" />
        <path
          d="M10.1 11.2V9.65C10.1 8.63 10.95 7.8 12 7.8C13.05 7.8 13.9 8.63 13.9 9.65V11.2"
          stroke="#2DD4BF"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: "telegram",
    name: "Telegram",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#26A5E4" />
        <path
          d="M17.25 7.2L6.3 11.45C5.82 11.64 5.85 12.31 6.34 12.46L9.28 13.38L15.1 9.68L10.67 13.89L10.52 16.56C10.5 16.92 10.92 17.12 11.18 16.87L12.74 15.36L15.27 17.2C15.61 17.45 16.1 17.26 16.19 16.85L17.9 7.9C17.99 7.42 17.69 7.03 17.25 7.2Z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
];

const EIGHT_MODULES = [
  {
    code: "01",
    title: "Confidential cUSDC",
    body: "Wrap standard USDC into ERC-7984 balances whose amounts stay encrypted on-chain.",
  },
  {
    code: "02",
    title: "Blind Rebalancing",
    body: "Keep portfolio buckets aligned when markets drift, without revealing target weights.",
  },
  {
    code: "03",
    title: "Salary Splitter",
    body: "Route incoming deposits into Savings, Investments, and Spending using encrypted basis points.",
  },
  {
    code: "04",
    title: "Recurring Auto-Pay",
    body: "Schedule rent, allowances, or bills as confidential transfers that run on time.",
  },
  {
    code: "05",
    title: "Principal Floor",
    body: "Protect your core deposit with an encrypted spend-only-profits check before any payout.",
  },
  {
    code: "06",
    title: "Zero-Leak Alerts",
    body: "Receive Telegram notifications keyed only by hashed vault IDs and numeric event codes.",
  },
  {
    code: "07",
    title: "Keeper Execution",
    body: "Permissionless keepers trigger your rules without ever seeing your vault size or split.",
  },
  {
    code: "08",
    title: "Owner Re-Encryption",
    body: "Sign once with your wallet to decrypt balances locally in your browser. Nobody else can.",
  },
];

const VAULT_BUCKETS: {
  name: string;
  symbol: AssetSymbol;
  assetLabel: string;
  color: string;
  targetPct: number;
  ownerValue: number;
  publicValue: string;
  delta: string;
  positive: boolean;
}[] = [
  {
    name: "Savings",
    symbol: "USDC",
    assetLabel: "USDC · Reserve Bucket",
    color: "#34D399",
    targetPct: 50,
    ownerValue: 6240,
    publicValue: "0x4c1d...a02f",
    delta: "+6.8%",
    positive: true,
  },
  {
    name: "Investments",
    symbol: "BNB",
    assetLabel: "BNB · Anti-MEV Growth",
    color: "#60A5FA",
    targetPct: 30,
    ownerValue: 3744,
    publicValue: "0x9e0a...f48c",
    delta: "+14.2%",
    positive: true,
  },
  {
    name: "Spending",
    symbol: "ETH",
    assetLabel: "ETH · Liquid Rail",
    color: "#A78BFA",
    targetPct: 20,
    ownerValue: 2496,
    publicValue: "0x3d7b...82b1",
    delta: "-0.4%",
    positive: false,
  },
];

const SCHEDULED_PAYOUTS: {
  title: string;
  cadence: string;
  recipient: string;
  asset: AssetSymbol;
  nextRun: string;
  ownerAmount: string;
  publicAmount: string;
}[] = [
  {
    title: "Rent",
    cadence: "Every 30 days",
    recipient: "0x4B20...02db",
    asset: "USDC",
    nextRun: "Next run · Jan 1",
    ownerAmount: "$1,850.00",
    publicAmount: "0x6e91...b27a",
  },
  {
    title: "Family Allowance",
    cadence: "Every 14 days",
    recipient: "0x7873...abaB",
    asset: "USDC",
    nextRun: "Next run · Dec 28",
    ownerAmount: "$600.00",
    publicAmount: "0x3a9c...d412",
  },
  {
    title: "Cloud & Infra",
    cadence: "Every 30 days",
    recipient: "0x617F...E7f2",
    asset: "USDC",
    nextRun: "Next run · Jan 5",
    ownerAmount: "$240.00",
    publicAmount: "0x91bf...c80e",
  },
];

type RebalTimeframe = "1W" | "1M" | "3M" | "1Y" | "5Y" | "ALL";

const REBAL_TIMEFRAMES: RebalTimeframe[] = ["1W", "1M", "3M", "1Y", "5Y", "ALL"];

const REBAL_CURVES: Record<
  RebalTimeframe,
  { returnLabel: string; linePath: string; endY: number }
> = {
  "1W": {
    returnLabel: "+1.8%",
    linePath:
      "M0 144 L95 138 L195 142 L295 128 L395 132 L495 114 L595 118 L695 98 L795 102 L895 82 L1000 72",
    endY: 72,
  },
  "1M": {
    returnLabel: "+4.3%",
    linePath:
      "M0 152 L85 140 L175 145 L265 126 L360 130 L455 112 L550 118 L645 94 L745 98 L855 68 L1000 54",
    endY: 54,
  },
  "3M": {
    returnLabel: "+7.9%",
    linePath:
      "M0 158 L80 144 L165 148 L255 126 L345 132 L435 108 L530 116 L630 84 L735 90 L860 52 L1000 38",
    endY: 38,
  },
  "1Y": {
    returnLabel: "+14.2%",
    linePath:
      "M0 162 L35 144 L75 152 L115 128 L155 135 L195 112 L240 124 L285 104 L330 118 L375 94 L420 105 L465 78 L515 92 L565 68 L615 76 L665 52 L720 64 L775 44 L835 55 L895 28 L955 18 L1000 18",
    endY: 18,
  },
  "5Y": {
    returnLabel: "+62.9%",
    linePath:
      "M0 166 L90 152 L185 140 L280 146 L375 118 L475 102 L575 108 L680 76 L785 58 L890 36 L1000 16",
    endY: 16,
  },
  ALL: {
    returnLabel: "+98.4%",
    linePath:
      "M0 168 L90 156 L180 144 L275 132 L370 138 L465 112 L565 96 L670 72 L775 50 L885 28 L1000 14",
    endY: 14,
  },
};

const REBALANCE_ROWS: {
  name: string;
  assets: AssetSymbol[];
  sub: string;
  barColor: string;
  targetPct: number;
  publicPct: string;
  drift: string;
  driftPositive: boolean;
}[] = [
  {
    name: "Savings Bucket",
    assets: ["USDC"],
    sub: "USDC · Encrypted target · euint64",
    barColor: "#34D399",
    targetPct: 50,
    publicPct: "0x4c1d...",
    drift: "+0.8%",
    driftPositive: true,
  },
  {
    name: "Investments Bucket",
    assets: ["BNB", "BTC", "ETH"],
    sub: "BNB, BTC, ETH · Encrypted target · euint64",
    barColor: "#60A5FA",
    targetPct: 30,
    publicPct: "0x9e0a...",
    drift: "+2.1%",
    driftPositive: true,
  },
  {
    name: "Spending Bucket",
    assets: ["USDC", "USDT"],
    sub: "USDC, USDT · Encrypted target · euint64",
    barColor: "#A78BFA",
    targetPct: 20,
    publicPct: "0x3d7b...",
    drift: "-1.4%",
    driftPositive: false,
  },
];

const PLATFORM_METRICS = [
  { value: "euint64", label: "Encrypted state integers" },
  { value: "0 MEV", label: "Front-runnable rebalances" },
  { value: "keccak256", label: "Hashed Telegram alert payloads" },
  { value: "Chain 97", label: "Live on BSC Testnet" },
];

function InteractiveModuleCard({
  mod,
  index,
  hoveredIndex,
  onHoverChange,
}: {
  mod: { code: string; title: string; body: string };
  index: number;
  hoveredIndex: number | null;
  onHoverChange: (index: number | null) => void;
}) {
  const cardRef = useRef<HTMLAnchorElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const arrowRef = useRef<SVGSVGElement>(null);
  const codeRef = useRef<HTMLSpanElement>(null);

  const quickXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickYRef = useRef<gsap.QuickToFunc | null>(null);
  const quickRotXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickRotYRef = useRef<gsap.QuickToFunc | null>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    const card = cardRef.current;
    const spot = spotRef.current;
    if (!card || !spot) return;

    reducedMotionRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reducedMotionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.set(card, { transformPerspective: 900, transformStyle: "preserve-3d" });
      quickXRef.current = gsap.quickTo(spot, "x", {
        duration: 0.35,
        ease: "power3.out",
      });
      quickYRef.current = gsap.quickTo(spot, "y", {
        duration: 0.35,
        ease: "power3.out",
      });
      quickRotXRef.current = gsap.quickTo(card, "rotationX", {
        duration: 0.45,
        ease: "power3.out",
      });
      quickRotYRef.current = gsap.quickTo(card, "rotationY", {
        duration: 0.45,
        ease: "power3.out",
      });
    }, cardRef);

    return () => {
      ctx.revert();
    };
  }, []);

  // Sibling focus dimming when another card in the 8-grid is hovered
  useEffect(() => {
    const card = cardRef.current;
    if (!card || reducedMotionRef.current) return;
    const isOtherHovered = hoveredIndex !== null && hoveredIndex !== index;
    gsap.to(card, {
      opacity: isOtherHovered ? 0.56 : 1,
      duration: 0.28,
      ease: "power2.out",
      overwrite: "auto",
    });
  }, [hoveredIndex, index]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLAnchorElement>) => {
    onHoverChange(index);
    const card = cardRef.current;
    if (!card || reducedMotionRef.current) return;

    const rect = card.getBoundingClientRect();
    quickXRef.current?.(e.clientX - rect.left);
    quickYRef.current?.(e.clientY - rect.top);

    gsap.to(card, {
      y: -5,
      scale: 1.015,
      borderColor: "rgba(250, 112, 41, 0.45)",
      backgroundColor: "#1A1A1E",
      boxShadow: "0 18px 42px rgba(0, 0, 0, 0.55), 0 0 28px rgba(250, 112, 41, 0.12)",
      duration: 0.36,
      ease: "power3.out",
      overwrite: "auto",
    });

    if (spotRef.current) {
      gsap.to(spotRef.current, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.32,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    if (lineRef.current) {
      gsap.fromTo(
        lineRef.current,
        { scaleX: 0, autoAlpha: 1 },
        {
          scaleX: 1,
          autoAlpha: 1,
          duration: 0.42,
          ease: "power3.out",
          overwrite: "auto",
        }
      );
    }

    if (arrowRef.current) {
      gsap.to(arrowRef.current, {
        x: 3,
        y: -3,
        scale: 1.15,
        color: "#FA7029",
        duration: 0.32,
        ease: "back.out(2)",
        overwrite: "auto",
      });
    }

    if (codeRef.current) {
      gsap.to(codeRef.current, {
        x: 2,
        color: "#FA7029",
        duration: 0.25,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const card = cardRef.current;
    if (!card || reducedMotionRef.current) return;

    const rect = card.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    quickXRef.current?.(relX);
    quickYRef.current?.(relY);

    const normX = relX / rect.width - 0.5;
    const normY = relY / rect.height - 0.5;
    quickRotXRef.current?.(-normY * 8);
    quickRotYRef.current?.(normX * 8);
  };

  const handlePointerLeave = () => {
    onHoverChange(null);
    const card = cardRef.current;
    if (!card || reducedMotionRef.current) return;

    quickRotXRef.current?.(0);
    quickRotYRef.current?.(0);

    gsap.to(card, {
      y: 0,
      scale: 1,
      borderColor: "#242428",
      backgroundColor: "#141414",
      boxShadow: "0 0 0 rgba(0, 0, 0, 0)",
      duration: 0.48,
      ease: "power3.out",
      overwrite: "auto",
    });

    if (spotRef.current) {
      gsap.to(spotRef.current, {
        autoAlpha: 0,
        scale: 0.85,
        duration: 0.3,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    if (lineRef.current) {
      gsap.to(lineRef.current, {
        scaleX: 0,
        autoAlpha: 0,
        duration: 0.28,
        ease: "power2.inOut",
        overwrite: "auto",
      });
    }

    if (arrowRef.current) {
      gsap.to(arrowRef.current, {
        x: 0,
        y: 0,
        scale: 1,
        color: "#6E6E73",
        duration: 0.35,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    if (codeRef.current) {
      gsap.to(codeRef.current, {
        x: 0,
        color: "#8E8E93",
        duration: 0.25,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  return (
    <Link
      ref={cardRef}
      data-module-card
      href="/app"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#242428] bg-[#141414] p-6 will-change-transform"
    >
      {/* Top hairline GSAP sweep bar */}
      <span
        ref={lineRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-gradient-to-r from-[#FA7029]/90 via-[#FA7029]/45 to-transparent opacity-0"
      />

      {/* Cursor-tracked GSAP radial spotlight */}
      <div
        ref={spotRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(250,112,41,0.18) 0%, rgba(250,112,41,0.06) 45%, transparent 72%)",
        }}
      />

      <div className="relative z-10">
        <div className="mb-3 flex items-center justify-between">
          <span
            ref={codeRef}
            className="landing-mono inline-block text-[11px] font-medium tracking-[0.08em] text-[#8E8E93]"
          >
            {mod.code}
          </span>
          <ArrowUpRight
            ref={arrowRef}
            className="h-4 w-4 text-[#6E6E73] will-change-transform"
          />
        </div>
        <h3 className="text-[16px] font-medium tracking-[-0.015em] text-white">
          {mod.title}
        </h3>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#8E8E93]">
          {mod.body}
        </p>
      </div>
    </Link>
  );
}

export function KovaFeatureSections({
  mode,
  onModeChange,
}: KovaFeatureSectionsProps) {
  const isOwner = mode === "owner";
  const [spendOnlyProfits, setSpendOnlyProfits] = useState(true);
  const [hoveredModuleIdx, setHoveredModuleIdx] = useState<number | null>(null);
  const [rebalTimeframe, setRebalTimeframe] = useState<RebalTimeframe>("1Y");
  const containerRef = useRef<HTMLDivElement>(null);
  const rebalStrokeRef = useRef<SVGPathElement>(null);
  const rebalAreaRef = useRef<SVGPathElement>(null);
  const rebalDotRef = useRef<SVGGElement>(null);

  const activeRebal = REBAL_CURVES[rebalTimeframe];
  const activeRebalArea = `${activeRebal.linePath} L1000 180 L0 180 Z`;

  // Scroll-triggered reveals, parallax, and SVG chart draw-in
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const cleanups: Array<() => void> = [];

        // Modules 4x2 grid stagger
        gsap.from("[data-module-card]", {
          y: 24,
          autoAlpha: 0,
          duration: 0.6,
          stagger: 0.05,
          ease: "power3.out",
          scrollTrigger: {
            trigger: "[data-modules-grid]",
            start: "top 84%",
            once: true,
          },
        });

        // Section reveals
        gsap.utils
          .toArray<HTMLElement>("[data-section-reveal]")
          .forEach((section) => {
            const revealItems = section.querySelectorAll("[data-reveal-item]");
            if (revealItems.length === 0) return;
            gsap.from(revealItems, {
              y: 24,
              autoAlpha: 0,
              duration: 0.65,
              stagger: 0.08,
              ease: "power3.out",
              scrollTrigger: {
                trigger: section,
                start: "top 82%",
                once: true,
              },
            });
          });

        // Scrubbed 3D perspective tilt reveal on Vaults, Auto-Pay, and Rebalancing Safari frames
        gsap.utils
          .toArray<HTMLElement>("[data-safari-anchor]")
          .forEach((anchor) => {
            const frame = anchor.querySelector<HTMLElement>("[data-safari-tilt]");
            if (!frame) return;
            gsap.fromTo(
              frame,
              {
                transformPerspective: 1200,
                transformOrigin: "center center",
                rotationX: 5,
                y: 36,
                scale: 0.975,
              },
              {
                rotationX: 0,
                y: 0,
                scale: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: anchor,
                  start: "top 92%",
                  end: "top 38%",
                  scrub: 0.6,
                },
              }
            );
          });

        // Allocation bar fill reveal in Vaults
        gsap.from("[data-alloc-bar]", {
          scaleX: 0,
          transformOrigin: "left center",
          duration: 0.85,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: "[data-alloc-bars]",
            start: "top 86%",
            once: true,
          },
        });

        // 3 Wireframe cards stagger + SVG stroke draw-in + subtle hover lift
        gsap.from("[data-wireframe-card]", {
          y: 22,
          autoAlpha: 0,
          duration: 0.6,
          stagger: 0.09,
          ease: "power3.out",
          scrollTrigger: {
            trigger: "[data-wireframe-grid]",
            start: "top 86%",
            once: true,
          },
        });

        gsap.utils
          .toArray<HTMLElement>("[data-wireframe-card]")
          .forEach((card, cardIdx) => {
            const shapes = gsap.utils.toArray<SVGGeometryElement>(
              card.querySelectorAll("[data-wireframe-shape]")
            );
            if (shapes.length > 0) {
              shapes.forEach((shape) => {
                const len =
                  typeof shape.getTotalLength === "function"
                    ? shape.getTotalLength()
                    : 200;
                gsap.set(shape, {
                  strokeDasharray: len + 1,
                  strokeDashoffset: len + 1,
                });
              });

              gsap.to(shapes, {
                strokeDashoffset: 0,
                duration: 0.95,
                stagger: shapes.length > 5 ? 0.045 : 0.14,
                delay: 0.1 + cardIdx * 0.12,
                ease: "power2.inOut",
                clearProps: "strokeDasharray,strokeDashoffset",
                scrollTrigger: {
                  trigger: "[data-wireframe-grid]",
                  start: "top 84%",
                  once: true,
                },
              });
            }

            const svgEl = card.querySelector<SVGSVGElement>("[data-wireframe-svg]");
            const arrowEl = card.querySelector<SVGSVGElement>("[data-wireframe-arrow]");

            const onEnter = () => {
              gsap.to(card, {
                y: -4,
                duration: 0.28,
                ease: "power2.out",
                overwrite: "auto",
              });
              if (svgEl) {
                gsap.to(svgEl, {
                  scale: 1.04,
                  duration: 0.34,
                  ease: "power2.out",
                  overwrite: "auto",
                });
              }
              if (arrowEl) {
                gsap.to(arrowEl, {
                  x: 2,
                  y: -2,
                  duration: 0.26,
                  ease: "power2.out",
                  overwrite: "auto",
                });
              }
            };

            const onLeave = () => {
              gsap.to(card, {
                y: 0,
                duration: 0.36,
                ease: "power3.out",
                overwrite: "auto",
              });
              if (svgEl) {
                gsap.to(svgEl, {
                  scale: 1,
                  duration: 0.36,
                  ease: "power3.out",
                  overwrite: "auto",
                });
              }
              if (arrowEl) {
                gsap.to(arrowEl, {
                  x: 0,
                  y: 0,
                  duration: 0.3,
                  ease: "power2.out",
                  overwrite: "auto",
                });
              }
            };

            card.addEventListener("pointerenter", onEnter);
            card.addEventListener("pointerleave", onLeave);
            cleanups.push(() => {
              card.removeEventListener("pointerenter", onEnter);
              card.removeEventListener("pointerleave", onLeave);
              gsap.killTweensOf(card);
              if (svgEl) gsap.killTweensOf(svgEl);
              if (arrowEl) gsap.killTweensOf(arrowEl);
            });
          });

        // Rebalancing SVG chart strokeDashoffset draw-in
        const stroke = rebalStrokeRef.current;
        const area = rebalAreaRef.current;
        const dot = rebalDotRef.current;
        if (stroke) {
          const length = stroke.getTotalLength();
          gsap.set(stroke, {
            strokeDasharray: length,
            strokeDashoffset: length,
          });
          if (area) gsap.set(area, { opacity: 0 });
          if (dot)
            gsap.set(dot, { scale: 0, opacity: 0, transformOrigin: "center" });

          const chartTl = gsap.timeline({
            scrollTrigger: {
              trigger: stroke,
              start: "top 84%",
              once: true,
            },
          });

          chartTl.to(stroke, {
            strokeDashoffset: 0,
            duration: 1.3,
            ease: "power2.out",
            onComplete: () => {
              gsap.set(stroke, { clearProps: "strokeDasharray,strokeDashoffset" });
            },
          });
          if (area) {
            chartTl.to(
              area,
              { opacity: 1, duration: 0.85, ease: "power2.out" },
              "-=0.85"
            );
          }
          if (dot) {
            chartTl.to(
              dot,
              { scale: 1, opacity: 1, duration: 0.42, ease: "back.out(1.8)" },
              "-=0.28"
            );
          }
        }

        // Platform 4 big metrics stagger + subtle hover scale/lift
        gsap.from("[data-platform-metric]", {
          y: 20,
          scale: 0.96,
          autoAlpha: 0,
          duration: 0.58,
          stagger: 0.07,
          ease: "power3.out",
          scrollTrigger: {
            trigger: "[data-platform-metrics]",
            start: "top 88%",
            once: true,
          },
        });

        gsap.utils
          .toArray<HTMLElement>("[data-platform-metric]")
          .forEach((metricEl) => {
            const onEnter = () => {
              gsap.to(metricEl, {
                y: -4,
                scale: 1.035,
                duration: 0.28,
                ease: "power2.out",
                overwrite: "auto",
              });
            };
            const onLeave = () => {
              gsap.to(metricEl, {
                y: 0,
                scale: 1,
                duration: 0.36,
                ease: "power3.out",
                overwrite: "auto",
              });
            };

            metricEl.addEventListener("pointerenter", onEnter);
            metricEl.addEventListener("pointerleave", onLeave);
            cleanups.push(() => {
              metricEl.removeEventListener("pointerenter", onEnter);
              metricEl.removeEventListener("pointerleave", onLeave);
              gsap.killTweensOf(metricEl);
            });
          });

        return () => {
          cleanups.forEach((fn) => fn());
        };
      });
    }, containerRef);

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, []);

  return (
    <div ref={containerRef}>
      {/* Centered Privacy Leaders Quote Carousel (GSAP transitions + real avatars) */}
      <section
        data-section-reveal
        className="border-t border-[#242428] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <PrivacyQuotesCarousel />
        </div>
      </section>

      {/* Smooth Infinite Partner & Integration Marquee */}
      <section
        aria-label="Ecosystem partners and integrations"
        className="border-y border-[#1E1E22] py-10 sm:py-12"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="kova-marquee relative overflow-hidden">
            {/* Left & Right #0A0A0A Edge Fades */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#0A0A0A] to-transparent sm:w-28"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#0A0A0A] to-transparent sm:w-28"
            />

            <div className="kova-marquee-track">
              {[0, 1].map((dupIndex) => (
                <div
                  key={dupIndex}
                  aria-hidden={dupIndex === 1}
                  className="flex shrink-0 items-center gap-12 pr-12 sm:gap-16 sm:pr-16"
                >
                  {PARTNER_MARQUEE_ITEMS.map((partner) => (
                    <div
                      key={`${partner.id}-${dupIndex}`}
                      className="inline-flex shrink-0 items-center gap-2.5 text-[#8E8E93] transition-colors duration-200 hover:text-[#F5F5F7] select-none"
                    >
                      {partner.icon}
                      <span className="text-[14px] font-medium tracking-[-0.015em] sm:text-[15px]">
                        {partner.name}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Everything You Need: Modules Grid */}
      <section id="modules" className="py-20 sm:py-28">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="mx-auto flex max-w-[700px] flex-col items-center text-center">
            <h2 className="text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-[42px]">
              Everything you need to run a vault
              <span className="block text-[#FA7029]">
                One contract, from deposit to payout
              </span>
            </h2>
            <p className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-[#8E8E93]">
              Eight primitives that share one encrypted ledger. Deposit cUSDC
              once and let the contract handle splits, drift, and recurring
              bills.
            </p>
            <div className="mt-7 flex items-center justify-center">
              <MagneticButton>
                <Link
                  href="/app"
                  className="group inline-flex items-center gap-1 rounded-full border border-[#242428] bg-[#141414] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:border-[#FA7029]/55 hover:bg-[#1E1E21]"
                >
                  <span>Explore Vault</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#8E8E93] transition-all group-hover:translate-x-0.5 group-hover:text-[#FA7029]" />
                </Link>
              </MagneticButton>
            </div>
          </div>

          <div
            data-modules-grid
            onPointerLeave={() => setHoveredModuleIdx(null)}
            className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {EIGHT_MODULES.map((mod, idx) => (
              <InteractiveModuleCard
                key={mod.title}
                mod={mod}
                index={idx}
                hoveredIndex={hoveredModuleIdx}
                onHoverChange={setHoveredModuleIdx}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Vaults: Safari Browser Frame Matching /app Build Workspace + 3 Wireframe Cards */}
      <section
        id="vaults"
        data-section-reveal
        className="border-t border-[#242428] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div
            data-reveal-item
            className="mx-auto flex max-w-[680px] flex-col items-center text-center"
          >
            <p className="text-[13px] font-medium text-[#8E8E93]">Vaults</p>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-[42px]">
              Every dollar accounted for
              <span className="block text-[#FA7029]">
                without anyone else seeing it
              </span>
            </h2>
            <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#8E8E93]">
              Wrap USDC into confidential cUSDC and split deposits across
              Savings, Investments, and Spending buckets automatically. Every
              balance is stored as an encrypted handle on BNB Chain.
            </p>
          </div>

          {/* Safari Browser Mockup matching /app?tab=build */}
          <div data-safari-anchor className="mt-12">
            <div data-safari-tilt className="will-change-transform">
              <SafariBrowserFrame
                url="kova.ghoste.trade/app?tab=build"
                showAppNav
                activeTab="Build"
                mode={mode}
                onModeChange={onModeChange}
              >
                <div className="p-4 sm:p-6">
                  <div className="grid items-start gap-5 lg:grid-cols-12">
                    {/* Left: Bucket Strategy & Allocation Table */}
                    <div className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] lg:col-span-8">
                      <div className="border-b border-[#262629] px-5 py-4 sm:px-6 sm:py-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="text-[15px] font-semibold tracking-[-0.015em] text-[#F5F5F7]">
                              Your strategy with 3 buckets
                            </p>
                            <p className="mt-0.5 text-[12px] text-[#8E8E93]">
                              Encrypted basis-point split · Auto-routes every deposit
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            {isOwner ? (
                              <>
                                <p className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-[#F5F5F7] tabular-nums">
                                  <AnimatedNumber
                                    value={12480}
                                    prefix="$"
                                    decimals={2}
                                    duration={1.1}
                                    scrollTriggered
                                    triggerKey={mode}
                                  />
                                </p>
                                <p className="mt-0.5 landing-mono text-[11.5px] font-medium text-[#34D399] tabular-nums">
                                  +$1,540.00 (+14.2%)
                                </p>
                              </>
                            ) : (
                              <>
                                <div className="inline-flex items-center gap-1.5 text-[#F59E0B]">
                                  <Lock className="h-3.5 w-3.5" />
                                  <span className="landing-mono text-[18px] font-semibold">
                                    0x8f3a...e91b
                                  </span>
                                </div>
                                <p className="mt-0.5 landing-mono text-[11px] text-[#8E8E93]">
                                  Encrypted euint64 handle
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        {/* h-2.5 3-segment color allocation bar */}
                        <div
                          data-alloc-bars
                          className="mt-5 flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-[#0F0F10]"
                        >
                          <div
                            data-alloc-bar
                            className="h-full rounded-full bg-[#34D399]"
                            style={{ width: "50%" }}
                          />
                          <div
                            data-alloc-bar
                            className="h-full rounded-full bg-[#60A5FA]"
                            style={{ width: "30%" }}
                          />
                          <div
                            data-alloc-bar
                            className="h-full rounded-full bg-[#A78BFA]"
                            style={{ width: "20%" }}
                          />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11.5px] text-[#8E8E93]">
                          {VAULT_BUCKETS.map((bucket) => (
                            <span
                              key={bucket.name}
                              className="inline-flex items-center gap-1.5"
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: bucket.color }}
                              />
                              <span>
                                {bucket.name}{" "}
                                {isOwner ? `${bucket.targetPct}%` : "euint64"}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Bucket Table synced to Owner | Public */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead>
                            <tr className="border-b border-[#262629]/80 text-[11px] font-medium text-[#8E8E93]">
                              <th className="px-5 py-2.5 font-medium sm:px-6">
                                Bucket
                              </th>
                              <th className="px-3 py-2.5 text-right font-medium">
                                Target
                              </th>
                              <th className="px-3 py-2.5 text-right font-medium">
                                30d
                              </th>
                              <th className="px-5 py-2.5 text-right font-medium sm:px-6">
                                Balance
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#262629]/70">
                            {VAULT_BUCKETS.map((bucket) => (
                              <tr
                                key={bucket.name}
                                className="transition-colors hover:bg-[#232326]/40"
                              >
                                <td className="px-5 py-3.5 sm:px-6">
                                  <div className="flex items-center gap-3">
                                    <AssetLogo
                                      symbol={bucket.symbol}
                                      size={26}
                                      className="shrink-0"
                                    />
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <p className="font-medium text-[#F5F5F7]">
                                          {bucket.name}
                                        </p>
                                        <span
                                          className="h-1.5 w-1.5 rounded-full"
                                          style={{
                                            backgroundColor: bucket.color,
                                          }}
                                        />
                                      </div>
                                      <p className="text-[11px] text-[#8E8E93]">
                                        {bucket.assetLabel}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-3.5 text-right landing-mono tabular-nums">
                                  {isOwner ? (
                                    <span className="text-[#F5F5F7]">
                                      {bucket.targetPct}%
                                    </span>
                                  ) : (
                                    <span className="text-[11.5px] text-[#F59E0B]">
                                      euint64
                                    </span>
                                  )}
                                </td>
                                <td
                                  className={`px-3 py-3.5 text-right landing-mono tabular-nums ${
                                    bucket.positive
                                      ? "text-[#34D399]"
                                      : "text-[#E5484D]"
                                  }`}
                                >
                                  {bucket.delta}
                                </td>
                                <td className="px-5 py-3.5 text-right sm:px-6">
                                  <span
                                    className={`font-medium tabular-nums ${
                                      isOwner
                                        ? "text-[#F5F5F7]"
                                        : "landing-mono text-[11.5px] text-[#F59E0B]"
                                    }`}
                                  >
                                    {isOwner ? (
                                      <AnimatedNumber
                                        value={bucket.ownerValue}
                                        prefix="$"
                                        decimals={2}
                                        duration={0.95}
                                        scrollTriggered
                                        triggerKey={mode}
                                      />
                                    ) : (
                                      bucket.publicValue
                                    )}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Right: Compact Build Control Rail with Mad-Libs Emerald Pills & Checkout */}
                    <div className="rounded-2xl border border-[#262629] bg-[#171718] p-5 lg:col-span-4">
                      <Link
                        href="/app?tab=build"
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] px-4 py-2.5 text-[13px] font-semibold text-[#111112] transition-colors hover:bg-white"
                      >
                        <span>Checkout</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>

                      <div className="mt-5 space-y-3 border-b border-[#262629] pb-5 text-[12.5px] text-[#8E8E93]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>Splitting across</span>
                          <span className="inline-flex items-center rounded-full border border-[#26543d] bg-[#14231c] px-2.5 py-0.5 landing-mono text-[11.5px] font-medium text-[#F5F5F7]">
                            3
                          </span>
                          <span>buckets</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span>Weighting</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-[11.5px] font-medium text-[#F5F5F7]">
                            <span>Custom</span>
                            <ChevronDown className="h-3 w-3 text-[#34D399]" />
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span>Rebalancing</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 text-[11.5px] font-medium text-[#F5F5F7]">
                            <span>Daily</span>
                            <ChevronDown className="h-3 w-3 text-[#34D399]" />
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span>Drift Guard</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 landing-mono text-[11.5px] font-medium text-[#F5F5F7]">
                            <span>{isOwner ? "5.0%" : "0x2c4a..."}</span>
                            <ChevronDown className="h-3 w-3 text-[#34D399]" />
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between text-[11.5px] text-[#8E8E93]">
                        <span className="inline-flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 text-[#34D399]" />
                          <span>FHE encrypted weights</span>
                        </span>
                        <span className="landing-mono text-[#F5F5F7]">
                          100%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </SafariBrowserFrame>
            </div>
          </div>

          {/* 3 Monochrome Wireframe Geometric Feature Cards */}
          <div data-wireframe-grid className="mt-6 grid gap-5 md:grid-cols-3">
            {/* Card 1: Concentric Circles */}
            <Link
              data-wireframe-card
              href="/app"
              className="group flex flex-col justify-between rounded-xl border border-[#242428] bg-[#141414] p-7 transition-colors hover:border-[#FA7029]/45 will-change-transform"
            >
              <div className="flex h-36 items-center justify-center">
                <svg
                  data-wireframe-svg
                  viewBox="0 0 160 88"
                  className="h-20 w-40 text-[#FA7029]/80 transition-colors group-hover:text-[#FA7029] will-change-transform"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    data-wireframe-shape
                    cx="80"
                    cy="44"
                    r="26"
                    stroke="currentColor"
                    strokeWidth="1.1"
                  />
                  <circle
                    data-wireframe-shape
                    cx="40"
                    cy="44"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeOpacity="0.65"
                  />
                  <circle
                    data-wireframe-shape
                    cx="118"
                    cy="48"
                    r="9"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeOpacity="0.65"
                  />
                </svg>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-white">
                    Wrap in seconds
                  </h3>
                  <ArrowUpRight
                    data-wireframe-arrow
                    className="h-4 w-4 text-[#6E6E73] transition-colors group-hover:text-[#FA7029] will-change-transform"
                  />
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#8E8E93]">
                  Convert USDC into confidential ERC-7984 cUSDC in one wallet
                  confirmation.
                </p>
              </div>
            </Link>

            {/* Card 2: Radiating Fan Lines */}
            <Link
              data-wireframe-card
              href="/app"
              className="group flex flex-col justify-between rounded-xl border border-[#242428] bg-[#141414] p-7 transition-colors hover:border-[#FA7029]/45 will-change-transform"
            >
              <div className="flex h-36 items-center justify-center">
                <svg
                  data-wireframe-svg
                  viewBox="0 0 160 88"
                  className="h-20 w-40 text-[#FA7029]/80 transition-colors group-hover:text-[#FA7029] will-change-transform"
                  fill="none"
                  aria-hidden="true"
                >
                  <line data-wireframe-shape x1="80" y1="12" x2="22" y2="68" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.5" />
                  <line data-wireframe-shape x1="80" y1="12" x2="36" y2="73" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.6" />
                  <line data-wireframe-shape x1="80" y1="12" x2="50" y2="76" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.7" />
                  <line data-wireframe-shape x1="80" y1="12" x2="65" y2="78" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.8" />
                  <line data-wireframe-shape x1="80" y1="12" x2="80" y2="79" stroke="currentColor" strokeWidth="1" />
                  <line data-wireframe-shape x1="80" y1="12" x2="95" y2="78" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.8" />
                  <line data-wireframe-shape x1="80" y1="12" x2="110" y2="76" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.7" />
                  <line data-wireframe-shape x1="80" y1="12" x2="124" y2="73" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.6" />
                  <line data-wireframe-shape x1="80" y1="12" x2="138" y2="68" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.5" />
                </svg>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-white">
                    Split automatically
                  </h3>
                  <ArrowUpRight
                    data-wireframe-arrow
                    className="h-4 w-4 text-[#6E6E73] transition-colors group-hover:text-[#FA7029] will-change-transform"
                  />
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#8E8E93]">
                  Encrypted basis-point rules sweep incoming deposits across your
                  buckets.
                </p>
              </div>
            </Link>

            {/* Card 3: Nested Geometric Vault Frame */}
            <Link
              data-wireframe-card
              href="/app"
              className="group flex flex-col justify-between rounded-xl border border-[#242428] bg-[#141414] p-7 transition-colors hover:border-[#FA7029]/45 will-change-transform"
            >
              <div className="flex h-36 items-center justify-center">
                <svg
                  data-wireframe-svg
                  viewBox="0 0 160 88"
                  className="h-20 w-40 text-[#FA7029]/80 transition-colors group-hover:text-[#FA7029] will-change-transform"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect data-wireframe-shape x="46" y="14" width="68" height="60" rx="6" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
                  <rect data-wireframe-shape x="58" y="24" width="44" height="40" rx="4" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.7" />
                  <rect data-wireframe-shape x="70" y="34" width="20" height="20" rx="2" stroke="currentColor" strokeWidth="1.1" />
                </svg>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-white">
                    Decrypt locally
                  </h3>
                  <ArrowUpRight
                    data-wireframe-arrow
                    className="h-4 w-4 text-[#6E6E73] transition-colors group-hover:text-[#FA7029] will-change-transform"
                  />
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#8E8E93]">
                  Only your wallet signature can re-encrypt balances for local
                  display.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Auto-Pay: Safari Browser Frame Matching /app?tab=autopay */}
      <section
        id="autopay"
        data-section-reveal
        className="border-t border-[#242428] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div
            data-reveal-item
            className="mx-auto flex max-w-[680px] flex-col items-center text-center"
          >
            <p className="text-[13px] font-medium text-[#8E8E93]">Auto-Pay</p>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-[42px]">
              Payments that follow policy
              <span className="block text-[#FA7029]">
                before funds move, not after
              </span>
            </h2>
            <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#8E8E93]">
              Schedule rent, family allowances, or recurring subscriptions as
              confidential ERC-7984 transfers. Guard every payout with an
              encrypted principal floor so you spend only profits.
            </p>
          </div>

          <div data-safari-anchor className="mt-12">
            <div data-safari-tilt className="will-change-transform">
              <SafariBrowserFrame
                url="kova.ghoste.trade/app?tab=autopay"
                showAppNav
                activeTab="Auto-Pay"
                mode={mode}
                onModeChange={onModeChange}
              >
                <div className="p-4 sm:p-6">
                  <div className="grid items-start gap-5 lg:grid-cols-12">
                    {/* Left: Scheduled payments hairline table */}
                    <div className="overflow-hidden rounded-2xl border border-[#262629] bg-[#171718] lg:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262629] px-5 py-4">
                        <div>
                          <p className="text-[14.5px] font-semibold text-[#F5F5F7]">
                            Scheduled payments
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-[#8E8E93]">
                            3 recurring confidential ERC-7984 transfers
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-lg bg-[#0F0F10] p-0.5 text-[11px]">
                          <span className="rounded-md bg-[#27272A] px-2.5 py-1 font-medium text-[#F5F5F7]">
                            All
                          </span>
                          <span className="px-2.5 py-1 text-[#8E8E93]">
                            Ready
                          </span>
                          <span className="px-2.5 py-1 text-[#8E8E93]">
                            Paid
                          </span>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead>
                            <tr className="border-b border-[#262629]/80 text-[11px] font-medium text-[#8E8E93]">
                              <th className="px-5 py-2.5 font-medium">Rule</th>
                              <th className="px-3 py-2.5 font-medium">
                                Cadence
                              </th>
                              <th className="px-3 py-2.5 text-right font-medium">
                                Amount
                              </th>
                              <th className="px-5 py-2.5 text-right font-medium">
                                Action
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#262629]/70">
                            {SCHEDULED_PAYOUTS.map((item) => (
                              <tr
                                key={item.title}
                                className="transition-colors hover:bg-[#232326]/40"
                              >
                                <td className="px-5 py-3.5">
                                  <div className="flex items-center gap-3">
                                    <AssetLogo
                                      symbol={item.asset}
                                      size={26}
                                      className="shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-[#F5F5F7]">
                                        {item.title}
                                      </p>
                                      <p className="landing-mono text-[11px] text-[#8E8E93]">
                                        {item.recipient} · {item.nextRun}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-3.5 text-[#8E8E93] whitespace-nowrap">
                                  {item.cadence}
                                </td>
                                <td className="px-3 py-3.5 text-right whitespace-nowrap">
                                  <span
                                    className={`font-medium tabular-nums ${
                                      isOwner
                                        ? "text-[#F5F5F7]"
                                        : "landing-mono text-[11.5px] text-[#F59E0B]"
                                    }`}
                                  >
                                    {isOwner
                                      ? item.ownerAmount
                                      : item.publicAmount}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                  <Link
                                    href="/app?tab=autopay"
                                    className="inline-flex items-center gap-1.5 rounded-full bg-[#27272A] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#323236]"
                                  >
                                    <Send className="h-2.5 w-2.5 text-[#8E8E93]" />
                                    <span>Pay now</span>
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Right: Compact Mad-Libs Rule Creator + Interactive Spend-Only-Profits Switch */}
                    <div className="space-y-4 lg:col-span-5">
                      <div className="rounded-2xl border border-[#262629] bg-[#171718] p-5">
                        <Link
                          href="/app?tab=autopay"
                          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] px-4 py-2.5 text-[13px] font-semibold text-[#111112] transition-colors hover:bg-white"
                        >
                          <span>Encrypt &amp; Add Rule</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>

                        <div className="mt-4 space-y-2.5 border-b border-[#262629] pb-4 text-[12.5px] text-[#8E8E93]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>Pay</span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 landing-mono text-[12px] font-semibold text-[#F5F5F7]">
                              <span className="text-[#34D399]">$</span>
                              <span>{isOwner ? "250" : "euint64"}</span>
                            </span>
                            <span>in cUSDC</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span>Every</span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 landing-mono text-[12px] font-medium text-[#F5F5F7]">
                              <span>30 days</span>
                              <ChevronDown className="h-3 w-3 text-[#34D399]" />
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 text-[11px]">
                          <div className="rounded-xl border border-[#262629] bg-[#111112] px-3 py-2">
                            <p className="text-[#8E8E93]">Label</p>
                            <p className="mt-0.5 font-medium text-[#F5F5F7]">
                              Cloud &amp; Infra
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#262629] bg-[#111112] px-3 py-2">
                            <p className="text-[#8E8E93]">Recipient</p>
                            <p className="mt-0.5 landing-mono text-[#F5F5F7]">
                              0xAb84...5cb2
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Interactive Spend-Only-Profits Guard Card */}
                      <div className="rounded-2xl border border-[#262629] bg-[#171718] p-4 sm:p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <Shield className="h-3.5 w-3.5 text-[#34D399]" />
                              <p className="text-[13px] font-semibold text-[#F5F5F7]">
                                Spend-Only-Profits
                              </p>
                            </div>
                            <p className="mt-1 text-[11.5px] leading-relaxed text-[#8E8E93] tabular-nums">
                              {isOwner
                                ? "Principal floor locked at $10,000.00 · Autopilot pauses if balance dips"
                                : "Encrypted floor handle 0xa17e...44d9 · Checked in FHE"}
                            </p>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={spendOnlyProfits}
                            aria-label="Toggle Spend-Only-Profits guard"
                            onClick={() => setSpendOnlyProfits((prev) => !prev)}
                            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                              spendOnlyProfits
                                ? "border-[#34D399] bg-[#34D399]"
                                : "border-[#2E2E32] bg-[#232326]"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                                spendOnlyProfits
                                  ? "translate-x-5.5 bg-[#0A0A0A]"
                                  : "translate-x-1 bg-[#8E8E93]"
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </SafariBrowserFrame>
            </div>
          </div>
        </div>
      </section>

      {/* Rebalancing: Safari Browser Frame Matching /app?tab=explore Strategy Detail / Blind Rebalancer */}
      <section
        id="rebalancing"
        data-section-reveal
        className="border-t border-[#242428] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div
            data-reveal-item
            className="mx-auto flex max-w-[680px] flex-col items-center text-center"
          >
            <p className="text-[13px] font-medium text-[#8E8E93]">
              Rebalancing
            </p>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-[42px]">
              Idle capital, kept in balance
              <span className="block text-[#FA7029]">
                with zero MEV exposure
              </span>
            </h2>
            <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#8E8E93]">
              Set your target weights and drift limit in ciphertext. When prices
              move past your line, a keeper executes the rebalance without
              knowing your size, your split, or which bucket moved.
            </p>
          </div>

          {/* Safari Browser Frame for Strategy Detail / Blind Rebalancer */}
          <div data-safari-anchor className="mt-12">
            <div data-safari-tilt className="will-change-transform">
              <SafariBrowserFrame
                url="kova.ghoste.trade/app?tab=strategies"
                showAppNav
                activeTab="Strategies"
                mode={mode}
                onModeChange={onModeChange}
              >
              <div className="p-4 sm:p-6">
                <div className="rounded-2xl border border-[#262629] bg-[#171718] p-5 sm:p-6">
                  {/* Top Strategy Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262629] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#F5F5F7]">
                          Kova Core 50/30/20 · Blind Rebalancer
                        </p>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#8E8E93]">
                        Encrypted drift verification · Permissionless keeper execution
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26543d] bg-[#14231c] px-3 py-1 landing-mono text-[11px] font-medium text-[#34D399]">
                      <span>Zama FHE · $0.00 MEV</span>
                    </span>
                  </div>

                  {/* 4 Key Rebalancer Stats */}
                  <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">
                    <div>
                      <p className="text-[11.5px] text-[#8E8E93]">Net Return</p>
                      <p className="mt-1 landing-mono text-[22px] font-semibold tracking-tight text-[#34D399] tabular-nums">
                        {activeRebal.returnLabel}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] text-[#8E8E93]">
                        Drift Guard
                      </p>
                      <p className="mt-1 text-[22px] font-semibold tracking-tight text-[#F5F5F7] tabular-nums">
                        {isOwner ? (
                          <>
                            <AnimatedNumber
                              value={5.0}
                              suffix="%"
                              decimals={1}
                              scrollTriggered
                              triggerKey={mode}
                            />{" "}
                            <span className="text-[12px] font-normal text-[#8E8E93]">
                              (500 bps)
                            </span>
                          </>
                        ) : (
                          <span className="landing-mono text-[16px] font-medium text-[#F59E0B]">
                            0x2c4a...
                          </span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] text-[#8E8E93]">
                        Rebalances YTD
                      </p>
                      <p className="mt-1 text-[22px] font-semibold tracking-tight text-[#F5F5F7] tabular-nums">
                        <AnimatedNumber
                          value={14}
                          suffix=" runs"
                          decimals={0}
                          scrollTriggered
                        />
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] text-[#8E8E93]">
                        MEV Leaked
                      </p>
                      <p className="mt-1 landing-mono text-[22px] font-semibold tracking-tight text-[#F5F5F7] tabular-nums">
                        $0.00
                      </p>
                    </div>
                  </div>

                  {/* Full-width GSAP-animated emerald SVG performance curve */}
                  <div className="mt-6">
                    <svg
                      viewBox="0 0 1000 180"
                      className="h-[150px] w-full overflow-visible sm:h-[180px]"
                      preserveAspectRatio="none"
                      aria-label="Blind rebalance tracking curve"
                    >
                      <defs>
                        <linearGradient
                          id="kovaRebalGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#34D399"
                            stopOpacity="0.24"
                          />
                          <stop
                            offset="70%"
                            stopColor="#34D399"
                            stopOpacity="0.03"
                          />
                          <stop
                            offset="100%"
                            stopColor="#34D399"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>

                      <line
                        x1="0"
                        y1="54"
                        x2="1000"
                        y2="54"
                        stroke="rgba(255,255,255,0.11)"
                        strokeWidth="1"
                        strokeDasharray="5 6"
                      />
                      <line
                        x1="0"
                        y1="114"
                        x2="1000"
                        y2="114"
                        stroke="rgba(255,255,255,0.05)"
                        strokeWidth="1"
                      />
                      <line
                        x1="0"
                        y1="164"
                        x2="1000"
                        y2="164"
                        stroke="rgba(255,255,255,0.05)"
                        strokeWidth="1"
                      />

                      <path
                        ref={rebalAreaRef}
                        d={activeRebalArea}
                        fill="url(#kovaRebalGrad)"
                      />
                      <path
                        ref={rebalStrokeRef}
                        d={activeRebal.linePath}
                        fill="none"
                        stroke="#34D399"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <g ref={rebalDotRef}>
                        <circle
                          cx="1000"
                          cy={activeRebal.endY}
                          r="7.5"
                          fill="#34D399"
                          fillOpacity="0.25"
                          className="kova-endpoint-pulse"
                        />
                        <circle
                          cx="1000"
                          cy={activeRebal.endY}
                          r="3.8"
                          fill="#34D399"
                          stroke="#171718"
                          strokeWidth="1.5"
                        />
                      </g>
                    </svg>
                  </div>

                  {/* Interactive 1W 1M 3M 1Y 5Y ALL Pills */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="Rebalancer timeframe"
                      className="inline-flex items-center gap-1"
                    >
                      {REBAL_TIMEFRAMES.map((tf) => {
                        const active = rebalTimeframe === tf;
                        return (
                          <button
                            key={tf}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setRebalTimeframe(tf)}
                            className={`rounded-lg px-2.5 py-1 landing-mono text-[11px] font-medium transition-colors cursor-pointer ${
                              active
                                ? "bg-[#27272A] text-[#F5F5F7]"
                                : "text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7]"
                            }`}
                          >
                            {tf}
                          </button>
                        );
                      })}
                    </div>
                    <span className="landing-mono text-[11px] text-[#8E8E93]">
                      BNB Chain confidential backtest
                    </span>
                  </div>

                  {/* 3-Asset Target Rebalance Rows with Colored +/- Drift Deltas */}
                  <div className="mt-5 divide-y divide-[#262629] border-t border-[#262629]">
                    {REBALANCE_ROWS.map((row) => (
                      <div
                        key={row.name}
                        className="flex flex-wrap items-center justify-between gap-4 py-3.5 last:pb-0"
                      >
                        <div className="flex items-center gap-3.5">
                          <AssetStack symbols={row.assets} size={24} />
                          <div>
                            <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                              {row.name}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#8E8E93]">
                              {row.sub}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-5">
                          <span
                            className={`landing-mono text-[12px] font-medium tabular-nums ${
                              row.driftPositive
                                ? "text-[#34D399]"
                                : "text-[#E5484D]"
                            }`}
                          >
                            {isOwner ? row.drift : "FHE drift"}
                          </span>
                          <div className="hidden sm:block h-1.5 w-24 overflow-hidden rounded-full bg-[#0F0F10]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${row.targetPct}%`,
                                backgroundColor: row.barColor,
                              }}
                            />
                          </div>
                          <p
                            className={`w-20 text-right text-[13.5px] font-medium tabular-nums ${
                              isOwner
                                ? "text-[#F5F5F7]"
                                : "landing-mono text-[12px] text-[#F59E0B]"
                            }`}
                          >
                            {isOwner ? (
                              <AnimatedNumber
                                value={row.targetPct}
                                suffix="%"
                                decimals={0}
                                scrollTriggered
                                triggerKey={mode}
                              />
                            ) : (
                              row.publicPct
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </SafariBrowserFrame>
            </div>
          </div>
        </div>
      </section>

      {/* Confidentiality: Sleek Monochrome Public Explorer vs. Owner Wallet Comparison */}
      <section
        id="confidentiality"
        data-section-reveal
        className="border-t border-[#242428] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div
            data-reveal-item
            className="mx-auto flex max-w-[680px] flex-col items-center text-center"
          >
            <p className="text-[13px] font-medium text-[#8E8E93]">
              Confidentiality
            </p>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-[42px]">
              What BscScan sees
              <span className="block text-[#FA7029]">
                vs. what your wallet decrypts
              </span>
            </h2>
            <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#8E8E93]">
              Every state slot in Kova is stored as a Zama FHE ciphertext
              handle. Block explorers verify execution without ever reading your
              balances, weights, or recurring transfer amounts.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <MagneticButton>
                <Link
                  href="/app"
                  className="group inline-flex items-center gap-1 rounded-full border border-[#242428] bg-[#141414] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:border-[#FA7029]/55 hover:bg-[#1E1E21]"
                >
                  <span>Inspect live vault</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#8E8E93] transition-all group-hover:translate-x-0.5 group-hover:text-[#FA7029]" />
                </Link>
              </MagneticButton>
              <MagneticButton>
                <button
                  type="button"
                  onClick={() => onModeChange(isOwner ? "public" : "owner")}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-[#242428] bg-[#141414] px-4 py-2 text-[12.5px] text-[#8E8E93] transition-colors hover:border-[#FA7029]/55 hover:text-white cursor-pointer"
                >
                  {isOwner ? (
                    <>
                      <Lock className="h-3.5 w-3.5 transition-colors group-hover:text-[#FA7029]" />
                      <span>Preview Public Explorer</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5 transition-colors group-hover:text-[#FA7029]" />
                      <span>Preview Owner Decryption</span>
                    </>
                  )}
                </button>
              </MagneticButton>
            </div>
          </div>

          <div
            data-reveal-item
            className="mx-auto mt-12 max-w-[920px] overflow-hidden rounded-2xl border border-[#242428] bg-[#141414]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242428] px-6 py-4">
              <div className="inline-flex items-center gap-2 text-[13px] font-medium text-white">
                <KovaMark className="h-[18px] w-[18px] text-[#F5F5F7]" />
                <span>Public Explorer vs. Owner Wallet</span>
              </div>
              <span className="text-[12px] text-[#8E8E93]">
                FHE re-encryption
              </span>
            </div>

            {/* Dual monochrome comparison */}
            <div className="grid divide-y divide-[#242428] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-6 sm:p-8">
                <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8E8E93]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Public Explorer (BscScan)</span>
                </p>
                <p className="landing-mono mt-2.5 text-[22px] font-medium tracking-tight text-white/85 sm:text-[26px]">
                  0x8f3a...e91b
                </p>
                <p className="mt-1 text-[12px] text-[#8E8E93]">
                  On-chain euint64 ciphertext handle
                </p>
              </div>
              <div className="p-6 sm:p-8">
                <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8E8E93]">
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Owner Wallet (Local Decrypt)</span>
                </p>
                <div className="mt-2.5 flex items-center gap-2.5">
                  <AssetLogo symbol="USDC" size={24} />
                  <p className="text-[22px] font-semibold tracking-tight text-white tabular-nums sm:text-[26px]">
                    <AnimatedNumber
                      value={12480}
                      prefix="$"
                      decimals={2}
                      scrollTriggered
                    />{" "}
                    <span className="text-[15px] font-normal text-[#8E8E93]">
                      cUSDC
                    </span>
                  </p>
                </div>
                <p className="mt-1 text-[12.5px] font-medium text-[#34D399] tabular-nums">
                  +$1,540.00 (+14.2%)
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform + 4 Big Metrics */}
      <section
        data-section-reveal
        className="border-t border-[#242428] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div
            data-reveal-item
            className="mx-auto flex max-w-[700px] flex-col items-center text-center"
          >
            <p className="text-[13px] font-medium text-[#8E8E93]">Platform</p>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-[42px]">
              Built for private on-chain wealth
              <span className="block text-[#FA7029]">
                Every rule, one encrypted vault
              </span>
            </h2>
            <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#8E8E93]">
              Cryptographic primitives sharing one ERC-7984 vault state, so your
              splits, rebalances, and recurring bills never drift out of sync or
              leak to observers.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <MagneticButton>
                <Link
                  href="/app"
                  className="group inline-flex items-center gap-1 rounded-full border border-[#FA7029]/35 bg-white px-5 py-2.5 text-[13px] font-medium text-[#0A0A0A] shadow-[0_0_20px_rgba(250,112,41,0.14)] transition-all hover:bg-neutral-100"
                >
                  <span>Open Vault</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#FA7029] transition-transform group-hover:translate-x-0.5" />
                </Link>
              </MagneticButton>
              <MagneticButton>
                <a
                  href="#confidentiality"
                  className="group inline-flex items-center gap-1 rounded-full border border-[#242428] bg-[#141414] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:border-[#FA7029]/55 hover:bg-[#1E1E21]"
                >
                  <span>Read proof</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#8E8E93] transition-all group-hover:translate-x-0.5 group-hover:text-[#FA7029]" />
                </a>
              </MagneticButton>
            </div>
          </div>

          {/* 4 Big Metrics */}
          <div
            data-platform-metrics
            className="mt-16 grid grid-cols-2 gap-8 border-t border-[#242428] pt-12 text-center lg:grid-cols-4"
          >
            {PLATFORM_METRICS.map((metric) => (
              <div
                key={metric.value}
                data-platform-metric
                className="cursor-default will-change-transform"
              >
                <p className="landing-mono text-[32px] font-semibold tracking-[-0.03em] text-white sm:text-[40px]">
                  {metric.value}
                </p>
                <p className="mt-2 text-[13.5px] text-[#8E8E93]">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final GET STARTED CTA Banner */}
      <section
        data-section-reveal
        className="border-t border-[#242428] py-24 sm:py-32"
      >
        <div className="mx-auto flex max-w-[800px] flex-col items-center px-5 text-center sm:px-8">
          <p
            data-reveal-item
            className="text-[13px] font-medium text-[#8E8E93]"
          >
            Get started
          </p>
          <h2
            data-reveal-item
            className="mt-4 text-[38px] font-medium leading-[1.08] tracking-[-0.03em] text-white sm:text-[52px] lg:text-[60px]"
          >
            From first deposit to autopilot
            <span className="block text-[#FA7029]">
              Set up Kova in two minutes
            </span>
          </h2>

          <div
            data-reveal-item
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <MagneticButton>
              <Link
                href="/app"
                className="group inline-flex items-center gap-1.5 rounded-full border border-[#FA7029]/35 bg-white px-5 py-2.5 text-[13.5px] font-medium text-[#0A0A0A] shadow-[0_0_20px_rgba(250,112,41,0.14)] transition-all hover:bg-neutral-100"
              >
                <span>Open Vault</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#FA7029] transition-transform group-hover:translate-x-0.5" />
              </Link>
            </MagneticButton>
            <MagneticButton>
              <a
                href="#vaults"
                className="group inline-flex items-center gap-1.5 rounded-full border border-[#242428] bg-[#141414] px-5 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:border-[#FA7029]/55 hover:bg-[#1E1E21]"
              >
                <span>Review architecture</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#8E8E93] transition-all group-hover:translate-x-0.5 group-hover:text-[#FA7029]" />
              </a>
            </MagneticButton>
          </div>
        </div>
      </section>
    </div>
  );
}
