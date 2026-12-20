"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowRight, ChevronRight, KeyRound, Layers, Lock, Plus, RefreshCw, Shield, Vault } from "lucide-react";
import type { PrivacyViewMode } from "@/components/Providers";
import { KovaMark } from "@/components/KovaLogo";
import { AssetLogo, type AssetSymbol } from "./AssetLogos";
import { AnimatedNumber } from "./AnimatedNumber";
import { MagneticButton } from "./MagneticButton";
import { SafariBrowserFrame } from "./SafariBrowserFrame";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface ReelItem {
  id: string;
  label: string;
  render: () => React.ReactNode;
}

const HERO_LOGO_REEL_ITEMS: ReelItem[] = [
  {
    id: "kova",
    label: "Kova Vault",
    render: () => <KovaMark className="h-7 w-7 sm:h-8 sm:w-8 text-[#F5F5F7]" />,
  },
  {
    id: "usdc",
    label: "USDC",
    render: () => <AssetLogo symbol="USDC" size={30} />,
  },
  {
    id: "bnb",
    label: "BNB",
    render: () => <AssetLogo symbol="BNB" size={30} />,
  },
  {
    id: "vault",
    label: "Encrypted Vault",
    render: () => (
      <span className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#1C1C1F] text-[#F5F5F7]">
        <Vault className="h-[16px] w-[16px]" strokeWidth={1.8} />
      </span>
    ),
  },
  {
    id: "eth",
    label: "Ethereum",
    render: () => <AssetLogo symbol="ETH" size={30} />,
  },
  {
    id: "btc",
    label: "Bitcoin",
    render: () => <AssetLogo symbol="BTC" size={30} />,
  },
  {
    id: "shield",
    label: "FHE Privacy Shield",
    render: () => (
      <span className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#1C1C1F] text-[#F5F5F7]">
        <Shield className="h-[16px] w-[16px]" strokeWidth={1.8} />
      </span>
    ),
  },
  {
    id: "cusdc",
    label: "Confidential USDC",
    render: () => <AssetLogo symbol="cUSDC" size={30} />,
  },
  {
    id: "usdt",
    label: "Tether",
    render: () => <AssetLogo symbol="USDT" size={30} />,
  },
];

function HeroLogoReel() {
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const mm = gsap.matchMedia();
    let timerId: number | undefined;
    let activeIndex = 0;
    const count = HERO_LOGO_REEL_ITEMS.length;

    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(track, { yPercent: 0 });

        const step = () => {
          activeIndex += 1;
          gsap.to(track, {
            yPercent: -(activeIndex * 100) / (count + 1),
            duration: 0.72,
            ease: "power3.inOut",
            onComplete: () => {
              if (activeIndex >= count) {
                activeIndex = 0;
                gsap.set(track, { yPercent: 0 });
              }
            },
          });
        };

        timerId = window.setInterval(step, 2200);
      });
    }, trackRef);

    return () => {
      if (timerId !== undefined) window.clearInterval(timerId);
      ctx.revert();
      mm.revert();
    };
  }, []);

  // Duplicate first item at the tail for seamless infinite vertical scroll
  const items = [...HERO_LOGO_REEL_ITEMS, HERO_LOGO_REEL_ITEMS[0]];

  return (
    <span
      aria-label="Supported crypto assets and confidential vaults"
      className="relative inline-flex h-[36px] w-[38px] sm:h-[44px] sm:w-[46px] lg:h-[48px] lg:w-[50px] shrink-0 overflow-hidden bg-transparent align-middle"
    >
      <div
        ref={trackRef}
        className="flex w-full flex-col will-change-transform"
        style={{ height: `${items.length * 100}%` }}
      >
        {items.map((item, idx) => (
          <div
            key={`${item.id}-${idx}`}
            title={item.label}
            className="flex w-full shrink-0 items-center justify-center"
            style={{ height: `${100 / items.length}%` }}
          >
            {item.render()}
          </div>
        ))}
      </div>
      {/* Subtle top/bottom fade into the #0A0A0A hero canvas */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-[#0A0A0A] to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2 bg-gradient-to-t from-[#0A0A0A] to-transparent"
      />
    </span>
  );
}

type HeroTimeframe = "1D" | "1W" | "1M" | "3M" | "1Y" | "5Y" | "ALL";

const HERO_TIMEFRAMES: HeroTimeframe[] = ["1D", "1W", "1M", "3M", "1Y", "5Y", "ALL"];

const HERO_CHART_SERIES: Record<
  HeroTimeframe,
  { deltaLabel: string; periodLabel: string; linePath: string; endY: number }
> = {
  "1D": {
    deltaLabel: "+$312.40 (+0.67%)",
    periodLabel: "Past 24 hours",
    linePath:
      "M0 84 L48 82 L96 79 L144 83 L192 75 L240 77 L288 71 L336 73 L384 65 L432 62 L476 57 L520 52",
    endY: 52,
  },
  "1W": {
    deltaLabel: "+$1,084.20 (+2.35%)",
    periodLabel: "Past week",
    linePath:
      "M0 98 L40 94 L84 96 L128 86 L176 89 L224 78 L272 82 L322 70 L372 74 L424 58 L474 52 L520 44",
    endY: 44,
  },
  "1M": {
    deltaLabel: "+$2,418.60 (+5.39%)",
    periodLabel: "Past month",
    linePath:
      "M0 104 L38 96 L76 99 L118 88 L162 91 L206 79 L252 84 L298 67 L348 72 L398 55 L458 40 L520 34",
    endY: 34,
  },
  "3M": {
    deltaLabel: "+$4,120.80 (+9.55%)",
    periodLabel: "Past 3 months",
    linePath:
      "M0 108 L36 99 L74 103 L114 91 L156 85 L198 92 L244 76 L290 69 L340 58 L392 62 L452 38 L520 26",
    endY: 26,
  },
  "1Y": {
    deltaLabel: "+$6,842.00 (+16.93%)",
    periodLabel: "Past year",
    linePath:
      "M0 110 L28 96 L56 101 L86 91 L116 88 L146 97 L178 101 L212 84 L248 76 L286 53 L322 61 L360 49 L398 54 L436 38 L478 21 L520 19",
    endY: 19,
  },
  "5Y": {
    deltaLabel: "+$18,410.00 (+63.84%)",
    periodLabel: "Past 5 years",
    linePath:
      "M0 114 L42 106 L86 98 L130 102 L176 86 L222 74 L268 79 L318 58 L368 48 L420 40 L470 24 L520 16",
    endY: 16,
  },
  ALL: {
    deltaLabel: "+$23,650.00 (+100.2%)",
    periodLabel: "All time",
    linePath:
      "M0 116 L40 108 L82 100 L126 92 L170 96 L216 78 L264 68 L314 54 L366 44 L418 32 L470 20 L520 14",
    endY: 14,
  },
};

const HERO_STRATEGIES: {
  id: string;
  name: string;
  saved: boolean;
  meta: string;
  assets: AssetSymbol[];
  extraCount?: number;
  returnLabel: string;
  positive: boolean;
  sparkPath: string;
}[] = [
  {
    id: "bnb-ecosystem",
    name: "BNB Ecosystem",
    saved: true,
    meta: "Daily · 4 assets",
    assets: ["BNB", "cUSDC", "USDT"],
    extraCount: 1,
    returnLabel: "+18.4%",
    positive: true,
    sparkPath: "M2 15 L12 13 L22 14 L32 9 L42 7 L54 4",
  },
  {
    id: "bnb-chain-leaders",
    name: "BNB Chain Leaders",
    saved: true,
    meta: "Daily · 5 assets",
    assets: ["BNB", "BTC", "ETH"],
    extraCount: 2,
    returnLabel: "+12.8%",
    positive: true,
    sparkPath: "M2 14 L12 15 L22 11 L32 10 L42 8 L54 5",
  },
  {
    id: "confidential-stables",
    name: "Confidential Stablecoins",
    saved: true,
    meta: "Weekly · 3 assets",
    assets: ["cUSDC", "USDC", "USDT"],
    returnLabel: "+0.04%",
    positive: true,
    sparkPath: "M2 10 L18 10 L36 9.8 L54 9.6",
  },
  {
    id: "kova-core",
    name: "Kova Core 50/30/20",
    saved: false,
    meta: "Weekly · 4 assets",
    assets: ["cUSDC", "BNB", "BTC"],
    extraCount: 1,
    returnLabel: "+14.2%",
    positive: true,
    sparkPath: "M2 16 L12 14 L22 12 L32 13 L42 7 L54 4",
  },
];

const HERO_WALLET_BALANCES: {
  symbol: AssetSymbol;
  name: string;
  sub: string;
  ownerAmount: string;
  ownerUsd: string;
  publicHandle: string;
}[] = [
  {
    symbol: "cUSDC",
    name: "Confidential USDC",
    sub: "ERC-7984 · Ready",
    ownerAmount: "14,200.00",
    ownerUsd: "$14,200.00",
    publicHandle: "0x4c1d...a02f",
  },
  {
    symbol: "USDC",
    name: "TestUSDC",
    sub: "BSC Testnet · ERC-20",
    ownerAmount: "8,500.00",
    ownerUsd: "$8,500.00",
    publicHandle: "$8,500.00",
  },
  {
    symbol: "BNB",
    name: "tBNB",
    sub: "Chain 97 Gas",
    ownerAmount: "1.48 tBNB",
    ownerUsd: "$951.34",
    publicHandle: "1.48 tBNB",
  },
];

const HERO_WATCHLIST: {
  symbol: AssetSymbol;
  name: string;
  price: string;
  delta: string;
  positive: boolean;
  sparkPath: string;
}[] = [
  {
    symbol: "BNB",
    name: "BNB Chain",
    price: "$642.80",
    delta: "+3.42%",
    positive: true,
    sparkPath: "M2 16 L10 14 L18 15 L26 10 L34 8 L42 9 L50 4 L56 3",
  },
  {
    symbol: "BTC",
    name: "Bitcoin",
    price: "$94,210",
    delta: "+2.15%",
    positive: true,
    sparkPath: "M2 15 L10 13 L18 14 L26 11 L34 9 L42 10 L50 6 L56 4",
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    price: "$3,184.50",
    delta: "-1.18%",
    positive: false,
    sparkPath: "M2 5 L10 6 L18 8 L26 9 L34 7 L42 12 L50 14 L56 16",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    price: "$1.00",
    delta: "+0.02%",
    positive: true,
    sparkPath: "M2 10 L14 10 L26 10 L38 9.8 L56 9.6",
  },
];

interface KovaHeroShowcaseProps {
  mode: PrivacyViewMode;
  onModeChange: (mode: PrivacyViewMode) => void;
}

const DECODE_GLYPHS = "0123456789abcdef#x$%";

function VaultsDecodeWord() {
  const target = "vaults";
  const [display, setDisplay] = useState(target);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const runDecode = (delaySec = 0) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(target);
      return;
    }

    tweenRef.current?.kill();
    const proxy = { p: 0 };
    tweenRef.current = gsap.to(proxy, {
      p: 1,
      duration: 0.9,
      delay: delaySec,
      ease: "power2.out",
      onUpdate: () => {
        const lockedCount = Math.floor(proxy.p * target.length);
        let out = "";
        for (let i = 0; i < target.length; i++) {
          if (i < lockedCount) {
            out += target[i];
          } else {
            out +=
              DECODE_GLYPHS[Math.floor(Math.random() * DECODE_GLYPHS.length)];
          }
        }
        setDisplay(out);
      },
      onComplete: () => {
        setDisplay(target);
      },
    });
  };

  useEffect(() => {
    runDecode(0.28);
    return () => {
      tweenRef.current?.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span
      onMouseEnter={() => runDecode(0)}
      className="inline-block cursor-default"
    >
      {display}
    </span>
  );
}

export function KovaHeroShowcase({ mode, onModeChange }: KovaHeroShowcaseProps) {
  const isOwner = mode === "owner";
  const [greeting, setGreeting] = useState("Good afternoon");
  const [timeframe, setTimeframe] = useState<HeroTimeframe>("1Y");
  const [rightCardTab, setRightCardTab] = useState<"vault" | "wallet">("vault");
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const computeLocalGreeting = () => {
      let hr = new Date().getHours();
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) {
          const parts = new Intl.DateTimeFormat("en-US", {
            hour: "numeric",
            hour12: false,
            timeZone: tz,
          }).formatToParts(new Date());
          const hourPart = parts.find((p) => p.type === "hour")?.value;
          const parsed = hourPart ? Number.parseInt(hourPart, 10) : NaN;
          if (!Number.isNaN(parsed)) {
            hr = parsed === 24 ? 0 : parsed;
          }
        }
      } catch {
        // Fallback to local Date().getHours()
      }
      if (hr >= 5 && hr < 12) return "Good morning";
      if (hr >= 12 && hr < 17) return "Good afternoon";
      return "Good evening";
    };

    const syncGreeting = () => setGreeting(computeLocalGreeting());
    syncGreeting();
    const timer = window.setInterval(syncGreeting, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const heroStrokeRef = useRef<SVGPathElement>(null);
  const heroAreaRef = useRef<SVGPathElement>(null);
  const heroDotRef = useRef<SVGGElement>(null);

  const activeChart = HERO_CHART_SERIES[timeframe];
  const activeAreaPath = `${activeChart.linePath} L520 124 L0 124 Z`;

  // Hero entrance timeline
  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

        tl.from("[data-hero-line]", {
          y: 26,
          autoAlpha: 0,
          duration: 0.7,
          stagger: 0.08,
        })
          .from(
            "[data-hero-sub]",
            {
              y: 18,
              autoAlpha: 0,
              duration: 0.58,
            },
            "-=0.42"
          )
          .from(
            "[data-hero-cta]",
            {
              y: 16,
              autoAlpha: 0,
              duration: 0.52,
              stagger: 0.08,
            },
            "-=0.38"
          )
          .from(
            "[data-hero-frame]",
            {
              y: 24,
              autoAlpha: 0,
              duration: 0.8,
            },
            "-=0.32"
          );

        // Scrubbed 3D perspective tilt reveal on Hero Safari Browser Frame
        const heroAnchor = root.querySelector<HTMLElement>(
          "[data-hero-frame-anchor]"
        );
        const heroTilt = root.querySelector<HTMLElement>(
          "[data-hero-safari-tilt]"
        );
        if (heroAnchor && heroTilt) {
          gsap.fromTo(
            heroTilt,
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
                trigger: heroAnchor,
                start: "top 92%",
                end: "top 38%",
                scrub: 0.6,
              },
            }
          );
        }
      });
    }, sectionRef);

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, []);

  // Animate hero chart draw-in on mount, timeframe change, and when switching back to owner mode
  useEffect(() => {
    if (!isOwner) return;
    const stroke = heroStrokeRef.current;
    const area = heroAreaRef.current;
    const dot = heroDotRef.current;
    if (!stroke) return;

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const length = stroke.getTotalLength();
        gsap.set(stroke, {
          strokeDasharray: length,
          strokeDashoffset: length,
        });
        if (area) gsap.set(area, { opacity: 0 });
        if (dot) gsap.set(dot, { scale: 0, opacity: 0, transformOrigin: "center" });

        const tl = gsap.timeline({ delay: 0.1 });
        tl.to(stroke, {
          strokeDashoffset: 0,
          duration: 1.05,
          ease: "power2.out",
        });
        if (area) {
          tl.to(
            area,
            {
              opacity: 1,
              duration: 0.75,
              ease: "power2.out",
            },
            "-=0.72"
          );
        }
        if (dot) {
          tl.to(
            dot,
            {
              scale: 1,
              opacity: 1,
              duration: 0.4,
              ease: "back.out(1.8)",
            },
            "-=0.25"
          );
        }
      });
    }, sectionRef);

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, [isOwner, timeframe]);

  return (
    <section ref={sectionRef} className="pt-16 pb-20 sm:pt-24 sm:pb-28">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        {/* Centered two-tone editorial hero headline with rolling asset/vault logo reel */}
        <div className="mx-auto flex max-w-[820px] flex-col items-center text-center">
          <h1 className="text-[42px] font-medium leading-[1.08] tracking-[-0.03em] text-white sm:text-[56px] lg:text-[64px]">
            <span
              data-hero-line
              className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
            >
              <span>
                Meet <span className="text-[#FA7029]">Kova</span>
              </span>
              <HeroLogoReel />
            </span>
            <span data-hero-line className="block text-[#8E8E93]">
              Private <VaultsDecodeWord /> on autopilot
            </span>
            <span data-hero-line className="block text-[#8E8E93]">
              for BNB Chain
            </span>
          </h1>

          <p
            data-hero-sub
            className="mt-5 max-w-[560px] text-[15.5px] leading-relaxed text-[#8E8E93] sm:text-[16.5px]"
          >
            Encrypted balances, blind rebalancing, private salary splits, and
            principal-guarded auto-pay, all computed over ciphertext with zero
            MEV leakage.
          </p>

          <div className="mt-8 flex items-center justify-center">
            <span data-hero-cta className="inline-flex">
              <MagneticButton>
                <Link
                  href="/app"
                  className="group inline-flex items-center gap-1.5 rounded-full border border-[#FA7029]/35 bg-white px-6 py-2.5 text-[14px] font-medium text-[#0A0A0A] shadow-[0_0_24px_rgba(250,112,41,0.16)] transition-all hover:bg-neutral-100 hover:shadow-[0_0_32px_rgba(250,112,41,0.28)]"
                >
                  <span>Open Vault</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#FA7029] transition-transform group-hover:translate-x-0.5" />
                </Link>
              </MagneticButton>
            </span>
          </div>
        </div>

        {/* Full-width macOS Safari Browser Frame rendering the live /app Home Dashboard */}
        <div data-hero-frame-anchor className="mt-14">
          <div data-hero-frame>
            <div data-hero-safari-tilt className="will-change-transform">
              <SafariBrowserFrame
            url="kova.ghoste.trade"
            showAppNav
            activeTab="Home"
            mode={mode}
            onModeChange={onModeChange}
            showDepositButton
          >
            <div className="p-4 sm:p-6">
              <div className="grid items-start gap-5 lg:grid-cols-12">
                {/* LEFT MAIN COLUMN (lg:col-span-8) */}
                <div className="space-y-4 lg:col-span-8">
                  {/* Greeting & Quick Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[17px] font-semibold tracking-[-0.02em] text-[#F5F5F7] sm:text-[19px]">
                      {greeting}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href="/app"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-3 py-1.5 text-[11.5px] font-semibold text-[#111112] transition-colors hover:bg-white"
                      >
                        <ArrowDown className="h-3 w-3" strokeWidth={2.2} />
                        <span>Deposit</span>
                      </Link>
                      <Link
                        href="/app?tab=strategies"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#171718] px-3 py-1.5 text-[11.5px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326]"
                      >
                        <Layers className="h-3 w-3 text-[#8E8E93]" />
                        <span>Fund Strategy</span>
                      </Link>
                      <Link
                        href="/app"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#171718] px-3 py-1.5 text-[11.5px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#232326]"
                      >
                        <RefreshCw className="h-3 w-3 text-[#8E8E93]" />
                        <span>Blind Rebalance</span>
                      </Link>
                    </div>
                  </div>

                  {/* Portfolio Performance Chart Card */}
                  <div className="rounded-2xl border border-[#262629] bg-[#171718] p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-[11.5px] text-[#8E8E93]">
                          <span>Total confidential equity</span>
                          {!isOwner && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/10 px-2 py-0.5 landing-mono text-[10px] text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/25">
                              <Lock className="h-2.5 w-2.5" />
                              <span>euint64</span>
                            </span>
                          )}
                        </div>

                        {isOwner ? (
                          <div className="mt-1">
                            <p className="text-[28px] font-semibold leading-tight tracking-[-0.03em] text-[#F5F5F7] tabular-nums sm:text-[32px]">
                              <AnimatedNumber
                                value={47250}
                                prefix="$"
                                decimals={2}
                                duration={1.1}
                                triggerKey={mode}
                              />
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#8E8E93]">
                              <span>
                                Vault Cash:{" "}
                                <span className="landing-mono font-medium text-[#F5F5F7] tabular-nums">
                                  $28,136.73
                                </span>
                              </span>
                              <span className="text-[#3F3F46]">·</span>
                              <span>
                                In Strategies:{" "}
                                <span className="landing-mono font-medium text-[#F5F5F7] tabular-nums">
                                  $19,113.27
                                </span>
                              </span>
                              <span className="text-[#3F3F46]">·</span>
                              <Link
                                href="/app?tab=strategies"
                                className="inline-flex items-center gap-1 font-medium text-[#F5F5F7] hover:text-[#34D399]"
                              >
                                <span>Manage</span>
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            </div>
                            <div className="mt-1.5 flex items-center gap-2 text-[12px]">
                              <span className="landing-mono font-medium text-[#34D399] tabular-nums">
                                {activeChart.deltaLabel}
                              </span>
                              <span className="text-[#8E8E93]">
                                {activeChart.periodLabel}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-1.5">
                            <div className="inline-flex items-center gap-2">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] ring-1 ring-inset ring-[#F59E0B]/30">
                                <Lock className="h-3 w-3" />
                              </span>
                              <p className="landing-mono text-[22px] font-semibold tracking-tight text-[#F59E0B] sm:text-[26px]">
                                0x8f3a...e91b
                              </p>
                            </div>
                            <p className="mt-1 landing-mono text-[11.5px] text-[#F59E0B]/80">
                              Vault Cash 0x4c1d...a02f · Strategies 0x9e0a...f48c
                            </p>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onModeChange(isOwner ? "public" : "owner")}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#1E1E21] px-3 py-1.5 text-[11px] font-medium text-[#D4D4D8] transition-colors hover:bg-[#27272A] hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <KeyRound className="h-3 w-3 text-[#8E8E93]" />
                        <span>{isOwner ? "Sync FHE" : "Decrypt View"}</span>
                      </button>
                    </div>

                    {/* GSAP-animated Emerald Area Chart */}
                    <div className="relative mt-4">
                      {isOwner ? (
                        <svg
                          viewBox="0 0 520 124"
                          className="h-[118px] w-full overflow-visible sm:h-[132px]"
                          preserveAspectRatio="none"
                          aria-label="Encrypted vault balance history"
                        >
                          <defs>
                            <linearGradient
                              id="kovaHeroAreaGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#34D399"
                                stopOpacity={0.24}
                              />
                              <stop
                                offset="75%"
                                stopColor="#34D399"
                                stopOpacity={0.03}
                              />
                              <stop
                                offset="100%"
                                stopColor="#34D399"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>

                          <line
                            x1="0"
                            y1="30"
                            x2="520"
                            y2="30"
                            stroke="rgba(255,255,255,0.045)"
                            strokeWidth="1"
                          />
                          <line
                            x1="0"
                            y1="72"
                            x2="520"
                            y2="72"
                            stroke="rgba(255,255,255,0.045)"
                            strokeWidth="1"
                          />
                          <line
                            x1="0"
                            y1="112"
                            x2="520"
                            y2="112"
                            stroke="rgba(255,255,255,0.045)"
                            strokeWidth="1"
                          />

                          <path
                            ref={heroAreaRef}
                            d={activeAreaPath}
                            fill="url(#kovaHeroAreaGrad)"
                          />
                          <path
                            ref={heroStrokeRef}
                            d={activeChart.linePath}
                            fill="none"
                            stroke="#34D399"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <g ref={heroDotRef}>
                            <circle
                              cx="520"
                              cy={activeChart.endY}
                              r="6.5"
                              fill="#34D399"
                              fillOpacity="0.25"
                              className="kova-endpoint-pulse"
                            />
                            <circle
                              cx="520"
                              cy={activeChart.endY}
                              r="3.5"
                              fill="#34D399"
                              stroke="#171718"
                              strokeWidth="1.5"
                            />
                          </g>
                        </svg>
                      ) : (
                        <div className="relative flex h-[118px] w-full items-center justify-center overflow-hidden rounded-xl border border-[#F59E0B]/20 bg-[#0F0F10]/70 sm:h-[132px]">
                          <svg
                            viewBox="0 0 520 124"
                            className="absolute inset-0 h-full w-full"
                            preserveAspectRatio="none"
                            aria-label="Encrypted ciphertext band"
                          >
                            <line
                              x1="0"
                              y1="62"
                              x2="520"
                              y2="62"
                              stroke="#F59E0B"
                              strokeWidth="1.5"
                              strokeDasharray="6 6"
                              strokeOpacity="0.6"
                            />
                          </svg>
                          <span className="relative z-10 inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#171718]/95 px-3 py-1 landing-mono text-[11px] text-[#F59E0B]">
                            <Lock className="h-3 w-3" />
                            <span>Historical curve shielded · 0x8f3a...e91b</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Timeframe pills */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div
                        role="tablist"
                        aria-label="Preview chart timeframe"
                        className="inline-flex items-center gap-1"
                      >
                        {HERO_TIMEFRAMES.map((tf) => {
                          const active = timeframe === tf;
                          return (
                            <button
                              key={tf}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setTimeframe(tf)}
                              className={`rounded-lg px-2 py-1 landing-mono text-[10.5px] font-medium transition-colors cursor-pointer ${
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
                      <span className="landing-mono text-[10.5px] text-[#8E8E93]">
                        Zero MEV · Blind rebalance
                      </span>
                    </div>
                  </div>

                  {/* Clean Merged Strategies Grid (Matches Latest HomeDashboardView) */}
                  <div className="rounded-2xl border border-[#262629] bg-[#171718] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
                      <div>
                        <p className="text-[14px] font-semibold text-[#F5F5F7]">
                          Strategies
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#8E8E93]">
                          Inspect a confidential vault blueprint or create your own encrypted portfolio.
                        </p>
                      </div>
                      <Link
                        href="/app?tab=build"
                        className="inline-flex items-center gap-1 rounded-full border border-[#2E2E32] bg-[#1E1E21] px-3 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#27272A]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Create your own</span>
                      </Link>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {HERO_STRATEGIES.map((strat) => (
                        <Link
                          key={strat.id}
                          href="/app?tab=strategies"
                          className="group flex flex-col justify-between rounded-xl border border-[#262629] bg-[#121214] p-3.5 transition-colors hover:border-[#3A3A40] hover:bg-[#19191C]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-[13px] font-semibold text-[#F5F5F7]">
                                  {strat.name}
                                </p>
                                {strat.saved && (
                                  <span className="shrink-0 rounded-full bg-[#34D399]/12 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                                    Saved
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                                {strat.meta}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <svg
                                viewBox="0 0 56 20"
                                className="ml-auto h-4 w-12 overflow-visible"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d={strat.sparkPath}
                                  stroke={strat.positive ? "#34D399" : "#E5484D"}
                                  strokeWidth="1.65"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <p
                                className={`mt-0.5 landing-mono text-[11px] font-medium tabular-nums ${
                                  isOwner
                                    ? strat.positive
                                      ? "text-[#34D399]"
                                      : "text-[#E5484D]"
                                    : "text-[#F59E0B]"
                                }`}
                              >
                                {isOwner ? strat.returnLabel : "euint64"}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[#262629]/70 pt-2.5">
                            <div className="flex items-center -space-x-1.5">
                              {strat.assets.map((sym) => (
                                <span
                                  key={sym}
                                  className="inline-flex rounded-full ring-2 ring-[#121214]"
                                >
                                  <AssetLogo symbol={sym} size={18} />
                                </span>
                              ))}
                              {strat.extraCount ? (
                                <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#232326] text-[9px] font-medium text-[#D4D4D8] ring-2 ring-[#121214]">
                                  +{strat.extraCount}
                                </span>
                              ) : null}
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#8E8E93] transition-colors group-hover:text-[#F5F5F7]">
                              <span>View</span>
                              <ChevronRight className="h-3 w-3" />
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* RIGHT SIDEBAR RAIL (lg:col-span-4) */}
                <div className="space-y-4 lg:col-span-4">
                  {/* Compact Vault | Wallet Tabbed Balances Card (Matches Latest HomeDashboardView) */}
                  <div className="rounded-2xl border border-[#262629] bg-[#171718] p-4">
                    <div className="flex items-center justify-between gap-2 pb-3">
                      <div
                        role="tablist"
                        aria-label="Preview balance source"
                        className="inline-flex rounded-lg border border-[#262629] bg-[#111113] p-0.5"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={rightCardTab === "vault"}
                          onClick={() => setRightCardTab("vault")}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            rightCardTab === "vault"
                              ? "bg-[#27272A] text-[#F5F5F7]"
                              : "text-[#8E8E93] hover:text-[#F5F5F7]"
                          }`}
                        >
                          Vault
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={rightCardTab === "wallet"}
                          onClick={() => setRightCardTab("wallet")}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            rightCardTab === "wallet"
                              ? "bg-[#27272A] text-[#F5F5F7]"
                              : "text-[#8E8E93] hover:text-[#F5F5F7]"
                          }`}
                        >
                          Wallet
                        </button>
                      </div>
                      <span className="landing-mono text-[10.5px] text-[#8E8E93]">
                        Chain 97
                      </span>
                    </div>

                    {rightCardTab === "vault" ? (
                      <div className="space-y-2.5">
                        <div className="rounded-xl border border-[#262629] bg-[#121214] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <AssetLogo symbol="cUSDC" size={22} className="shrink-0" />
                              <div className="min-w-0">
                                <p className="truncate text-[12px] font-semibold text-[#F5F5F7]">
                                  Vault Cash (cUSDC)
                                </p>
                                <p className="text-[10.5px] text-[#8E8E93]">
                                  Unallocated · Ready
                                </p>
                              </div>
                            </div>
                            <p
                              className={`shrink-0 text-[12.5px] font-semibold tabular-nums ${
                                isOwner
                                  ? "text-[#F5F5F7]"
                                  : "landing-mono text-[11px] text-[#F59E0B]"
                              }`}
                            >
                              {isOwner ? "$28,136.73" : "0x4c1d...a02f"}
                            </p>
                          </div>
                          <div className="mt-2.5 flex items-center gap-1.5">
                            <Link
                              href="/app?tab=strategies"
                              className="flex-1 rounded-lg bg-[#F4F4F5] py-1.5 text-center text-[11px] font-semibold text-[#111112] transition-colors hover:bg-white"
                            >
                              Fund Strategy
                            </Link>
                            <Link
                              href="/app"
                              className="flex-1 rounded-lg border border-[#2E2E32] bg-[#1A1A1D] py-1.5 text-center text-[11px] font-medium text-[#D4D4D8] transition-colors hover:bg-[#232326]"
                            >
                              Withdraw
                            </Link>
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-[#262629]/80 bg-[#121214]/70 px-3 py-2 text-[11.5px]">
                          <span className="text-[#8E8E93]">Active Strategy Slots</span>
                          <span className="landing-mono font-medium text-[#F5F5F7] tabular-nums">
                            {isOwner ? "3 funded · $19,113.27" : "3 slots · euint64"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#262629]/70">
                        {HERO_WALLET_BALANCES.map((item) => (
                          <div
                            key={item.symbol}
                            className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <AssetLogo symbol={item.symbol} size={22} className="shrink-0" />
                              <div className="min-w-0">
                                <p className="text-[12px] font-semibold text-[#F5F5F7]">
                                  {item.symbol}
                                </p>
                                <p className="truncate text-[10.5px] text-[#8E8E93]">
                                  {item.sub}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p
                                className={`landing-mono text-[11.5px] font-medium tabular-nums ${
                                  isOwner || item.symbol !== "cUSDC"
                                    ? "text-[#F5F5F7]"
                                    : "text-[#F59E0B]"
                                }`}
                              >
                                {isOwner ? item.ownerUsd : item.publicHandle}
                              </p>
                              <p className="landing-mono text-[10px] text-[#8E8E93] tabular-nums">
                                {isOwner ? item.ownerAmount : "Chain 97"}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Watchlist Card with mini sparklines & tabular prices */}
                  <div className="rounded-2xl border border-[#262629] bg-[#171718] p-4">
                    <div className="flex items-center justify-between pb-2.5">
                      <p className="text-[13.5px] font-semibold text-[#F5F5F7]">
                        Watchlist
                      </p>
                      <span className="rounded-md bg-[#232326] px-2 py-0.5 landing-mono text-[10.5px] text-[#8E8E93]">
                        24H
                      </span>
                    </div>

                    <div className="divide-y divide-[#262629]/70">
                      {HERO_WATCHLIST.map((item) => (
                        <div
                          key={item.symbol}
                          className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AssetLogo
                              symbol={item.symbol}
                              size={24}
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-[12px] font-semibold text-[#F5F5F7]">
                                {item.symbol}
                              </p>
                              <p className="truncate text-[10.5px] text-[#8E8E93]">
                                {item.name}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <svg
                              viewBox="0 0 58 20"
                              className="h-4 w-12 overflow-visible"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d={item.sparkPath}
                                stroke={item.positive ? "#34D399" : "#E5484D"}
                                strokeWidth="1.65"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            <div className="w-[62px] text-right">
                              <p className="landing-mono text-[11.5px] font-medium tabular-nums text-[#F5F5F7]">
                                {item.price}
                              </p>
                              <p
                                className={`landing-mono text-[10.5px] tabular-nums ${
                                  item.positive
                                    ? "text-[#34D399]"
                                    : "text-[#E5484D]"
                                }`}
                              >
                                {item.delta}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </SafariBrowserFrame>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
