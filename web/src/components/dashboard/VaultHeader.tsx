"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  Wallet,
  LogOut,
  Search,
  X,
  ArrowRight,
  Check,
  Copy,
  Pencil,
  Sun,
  Moon,
} from "lucide-react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { bscTestnet } from "viem/chains";
import { KovaMark } from "@/components/KovaLogo";
import { AssetIcon } from "@/components/dashboard/AssetIcons";
import type { LiveBscTestnetBalances } from "@/hooks/useKovaVault";
import { useMarketData } from "@/hooks/useMarketData";
import {
  ASSET_LIST_BY_CAP,
  PUBLISHED_STRATEGIES,
  type PublishedStrategy,
} from "@/components/dashboard/kovaCatalog";

export type WorkspaceSection =
  | "home"
  | "strategies"
  | "build"
  | "autopay"
  | "alerts";

interface VaultHeaderProps {
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  onOpenStrategy?: (strategy: PublishedStrategy) => void;
  totalVaultUsd?: number;
  cUsdcBalance?: number;
  testUsdcBalance?: number;
  bscTestnetBalances?: LiveBscTestnetBalances;
}

const NAV_ITEMS: { id: WorkspaceSection; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "strategies", label: "Strategies" },
  { id: "build", label: "Build" },
  { id: "autopay", label: "Auto-Pay" },
  { id: "alerts", label: "Alerts" },
];

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function sixCharAddr(addr: string): string {
  return addr.slice(0, 6);
}

function dicebearAvatarUrl(seed: string): string {
  return `https://api.dicebear.com/10.x/avataaars/svg?seed=${encodeURIComponent(
    seed.toLowerCase()
  )}`;
}

function usernameStorageKey(addr: string): string {
  return `kova:username:${addr.toLowerCase()}`;
}

/** Monochrome Kova Key Squircle mark + wordmark for the obsidian app navbar */
function KovaHeaderBrand() {
  return (
    <span className="inline-flex items-center gap-2 select-none text-[#F5F5F7]">
      <KovaMark className="h-6 w-6 shrink-0 text-[#F5F5F7]" />
      <span className="font-display text-[17px] font-semibold tracking-[-0.03em] text-[#F5F5F7]">
        Kova
      </span>
    </span>
  );
}

export function VaultHeader({
  activeSection,
  onSelectSection,
  onOpenStrategy,
  totalVaultUsd = 0,
  cUsdcBalance = 0,
  testUsdcBalance = 0,
  bscTestnetBalances,
}: VaultHeaderProps) {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { assets: liveAssets, prices, computeRealBacktest } = useMarketData();

  // Inline expanding search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const searchShellRef = useRef<HTMLDivElement | null>(null);
  const searchIconRef = useRef<HTMLButtonElement | null>(null);
  const searchFieldRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchDropdownRef = useRef<HTMLDivElement | null>(null);
  const searchTlRef = useRef<gsap.core.Timeline | null>(null);

  // Desktop nav pill glide refs
  const navRef = useRef<HTMLElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<Partial<Record<WorkspaceSection, HTMLButtonElement | null>>>({});
  const pillRectRef = useRef<{ left: number; width: number } | null>(null);
  const pillTlRef = useRef<gsap.core.Timeline | null>(null);

  // Profile / username popover & theme state
  const [profileOpen, setProfileOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [username, setUsername] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const profileWrapRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("kova:theme");
      if (saved === "light") {
        setTheme("light");
        document.documentElement.classList.add("kova-light");
      } else {
        setTheme("dark");
        document.documentElement.classList.remove("kova-light");
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const next = theme === "dark" ? "light" : "dark";
    const applyNextTheme = () => {
      setTheme(next);
      document.documentElement.classList.toggle("kova-light", next === "light");
      try {
        window.localStorage.setItem("kova:theme", next);
      } catch {
        // ignore
      }
    };

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || typeof document === "undefined") {
      applyNextTheme();
      return;
    }

    const rect = e?.currentTarget?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 48;
    const y = rect ? rect.top + rect.height / 2 : 48;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    if (e?.currentTarget) {
      gsap.fromTo(
        e.currentTarget,
        { rotate: -22, scale: 0.9 },
        { rotate: 0, scale: 1, duration: 0.45, ease: "back.out(1.7)" }
      );
    }

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (typeof docWithVT.startViewTransition === "function") {
      const transition = docWithVT.startViewTransition(() => {
        applyNextTheme();
      });
      void transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 620,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      });
      return;
    }

    // GSAP circular ink-wipe fallback for browsers without View Transitions API
    const ink = document.createElement("div");
    ink.style.position = "fixed";
    ink.style.inset = "0";
    ink.style.pointerEvents = "none";
    ink.style.zIndex = "9999";
    ink.style.backgroundColor = next === "light" ? "#f4f4f6" : "#0f0f10";
    ink.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    document.body.appendChild(ink);

    const proxy = { r: 0 };
    gsap.to(proxy, {
      r: endRadius,
      duration: 0.58,
      ease: "power3.inOut",
      onUpdate: () => {
        ink.style.clipPath = `circle(${proxy.r}px at ${x}px ${y}px)`;
      },
      onComplete: () => {
        applyNextTheme();
        gsap.to(ink, {
          opacity: 0,
          duration: 0.2,
          onComplete: () => ink.remove(),
        });
      },
    });
  };

  const tbnbBal = bscTestnetBalances?.tbnb ?? 0;
  const wbnbBal = bscTestnetBalances?.wbnb ?? 0;
  const usdtBal = bscTestnetBalances?.usdt ?? 0;
  const busdBal = bscTestnetBalances?.busd ?? 0;
  const usdcBal = bscTestnetBalances?.usdc ?? 0;
  const bnbPrice = prices.BNB ?? 0;
  const totalOwnedUsd =
    totalVaultUsd +
    cUsdcBalance +
    testUsdcBalance +
    (tbnbBal + wbnbBal) * bnbPrice +
    usdtBal * (prices.USDT || 1) +
    busdBal +
    usdcBal * (prices.USDC || 1);

  // Load saved custom username per wallet address
  useEffect(() => {
    if (!address) {
      setUsername("");
      setUsernameDraft("");
      return;
    }
    try {
      const saved = window.localStorage.getItem(usernameStorageKey(address)) ?? "";
      setUsername(saved);
      setUsernameDraft(saved);
    } catch {
      setUsername("");
      setUsernameDraft("");
    }
  }, [address]);

  const prefersReducedMotion = useCallback(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // GSAP Tab Pill Glide: front edge stretches first, back edge catches up
  const syncPillPosition = useCallback(
    (animate: boolean) => {
      const pill = pillRef.current;
      const activeBtn = tabRefs.current[activeSection];
      if (!pill || !activeBtn) return;

      const nextLeft = activeBtn.offsetLeft;
      const nextWidth = activeBtn.offsetWidth;
      const prev = pillRectRef.current;

      if (!animate || !prev || prefersReducedMotion()) {
        pillTlRef.current?.kill();
        gsap.set(pill, { x: nextLeft, width: nextWidth, opacity: 1 });
        pillRectRef.current = { left: nextLeft, width: nextWidth };
        return;
      }

      if (prev.left === nextLeft && prev.width === nextWidth) {
        return;
      }

      pillTlRef.current?.kill();
      const movingRight = nextLeft > prev.left;
      const tl = gsap.timeline();

      if (movingRight) {
        // Front (right) edge advances first while back (left) edge holds
        const stretchedWidth = nextLeft + nextWidth - prev.left;
        tl.to(pill, {
          width: stretchedWidth,
          duration: 0.16,
          ease: "power2.out",
        }).to(
          pill,
          {
            x: nextLeft,
            width: nextWidth,
            duration: 0.24,
            ease: "power3.out",
          },
          "-=0.05"
        );
      } else {
        // Front (left) edge advances first while back (right) edge holds
        const stretchedWidth = prev.left + prev.width - nextLeft;
        tl.to(pill, {
          x: nextLeft,
          width: stretchedWidth,
          duration: 0.16,
          ease: "power2.out",
        }).to(
          pill,
          {
            width: nextWidth,
            duration: 0.24,
            ease: "power3.out",
          },
          "-=0.05"
        );
      }

      pillTlRef.current = tl;
      pillRectRef.current = { left: nextLeft, width: nextWidth };
    },
    [activeSection, prefersReducedMotion]
  );

  useLayoutEffect(() => {
    const isInitial = pillRectRef.current === null;
    syncPillPosition(!isInitial);
  }, [activeSection, syncPillPosition]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const onResize = () => syncPillPosition(false);
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(() => syncPillPosition(false));
    ro.observe(navEl);
    return () => {
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      pillTlRef.current?.kill();
    };
  }, [syncPillPosition]);

  // GSAP Inline Search Expand: icon unrolls into the field and slides aside
  useEffect(() => {
    const shell = searchShellRef.current;
    const iconBtn = searchIconRef.current;
    const field = searchFieldRef.current;
    if (!shell || !iconBtn || !field) return;

    searchTlRef.current?.kill();
    const reduced = prefersReducedMotion();
    const expandedWidth =
      typeof window !== "undefined" && window.innerWidth < 640 ? 196 : 256;

    if (searchOpen) {
      if (reduced) {
        gsap.set(shell, { width: expandedWidth, borderColor: "#3A3A3F" });
        gsap.set(iconBtn, { x: 0 });
        gsap.set(field, { opacity: 1, x: 0, pointerEvents: "auto" });
      } else {
        const tl = gsap.timeline();
        // Start icon centered (shell is 34px wide, icon sits at left:0 in flex; slight nudge right on collapse)
        tl.to(
          shell,
          {
            width: expandedWidth,
            borderColor: "#3A3A3F",
            duration: 0.34,
            ease: "power3.out",
          },
          0
        )
          .fromTo(
            iconBtn,
            { x: 6, scale: 0.96 },
            { x: 0, scale: 1, duration: 0.3, ease: "power3.out" },
            0
          )
          .fromTo(
            field,
            { opacity: 0, x: -10, pointerEvents: "none" },
            {
              opacity: 1,
              x: 0,
              pointerEvents: "auto",
              duration: 0.22,
              ease: "power2.out",
            },
            0.1
          );
        searchTlRef.current = tl;
      }

      const focusTimer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 90);
      return () => window.clearTimeout(focusTimer);
    } else {
      if (reduced) {
        gsap.set(shell, { width: 34, borderColor: "#262629" });
        gsap.set(iconBtn, { x: 0 });
        gsap.set(field, { opacity: 0, x: -8, pointerEvents: "none" });
      } else {
        const tl = gsap.timeline();
        tl.to(
          field,
          {
            opacity: 0,
            x: -8,
            pointerEvents: "none",
            duration: 0.14,
            ease: "power2.in",
          },
          0
        )
          .to(
            shell,
            {
              width: 34,
              borderColor: "#262629",
              duration: 0.28,
              ease: "power3.inOut",
            },
            0.04
          )
          .to(
            iconBtn,
            {
              x: 0,
              duration: 0.24,
              ease: "power3.out",
            },
            0.06
          );
        searchTlRef.current = tl;
      }
    }
  }, [searchOpen, prefersReducedMotion]);

  // Animate search dropdown entrance
  useEffect(() => {
    const dd = searchDropdownRef.current;
    if (!searchOpen || !dd) return;
    if (prefersReducedMotion()) return;
    const tween = gsap.fromTo(
      dd,
      { opacity: 0, y: -6, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: "power3.out" }
    );
    return () => {
      tween.kill();
    };
  }, [searchOpen, prefersReducedMotion]);

  // Animate profile popover entrance
  useEffect(() => {
    const menu = profileMenuRef.current;
    if (!profileOpen || !menu) return;
    if (prefersReducedMotion()) return;
    const tween = gsap.fromTo(
      menu,
      { opacity: 0, y: -6, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: "power3.out" }
    );
    return () => {
      tween.kill();
    };
  }, [profileOpen, prefersReducedMotion]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Escape) & click-outside dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setProfileOpen(false);
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileOpen(false);
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  const filteredStrategies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return PUBLISHED_STRATEGIES.slice(0, 4);
    return PUBLISHED_STRATEGIES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.holdings.some((h) => h.symbol.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ASSET_LIST_BY_CAP.slice(0, 4);
    return ASSET_LIST_BY_CAP.filter(
      (a) =>
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleConnect = () => {
    const injectedConnector = connectors[0];
    if (injectedConnector) {
      connect({ connector: injectedConnector, chainId: bscTestnet.id });
    }
  };

  const handleSaveUsername = (e: React.FormEvent) => {
    e.preventDefault();
    if (!address) return;
    const cleaned = usernameDraft.trim().slice(0, 20);
    setUsername(cleaned);
    setUsernameDraft(cleaned);
    try {
      if (cleaned) {
        window.localStorage.setItem(usernameStorageKey(address), cleaned);
      } else {
        window.localStorage.removeItem(usernameStorageKey(address));
      }
    } catch {
      // ignore storage errors
    }
    setEditingName(false);
  };

  const handleCopyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };

  const displayIdentity = address
    ? username.trim() || sixCharAddr(address)
    : "";

  return (
    <header className="sticky top-0 z-40 border-b border-[#262629] bg-[#0F0F10]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand + GSAP Gliding Primary Nav */}
        <div className="flex items-center gap-6">
          <Link href="/" className="shrink-0 focus:outline-none">
            <KovaHeaderBrand />
          </Link>

          <nav
            ref={navRef}
            aria-label="Workspace navigation"
            className="relative hidden lg:flex items-center gap-1"
          >
            {/* Gliding active tab pill (front edge stretches first, back catches up) */}
            <span
              ref={pillRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 h-full rounded-lg bg-[#27272A] opacity-0 will-change-transform"
            />
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative z-10 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                    active
                      ? "text-[#F5F5F7]"
                      : "text-[#8E8E93] hover:text-[#F5F5F7]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Expanding Search + Wallet Avatar/Identity Pill */}
        <div className="flex items-center gap-2.5">
          {/* GSAP Expanding Search Field */}
          <div ref={searchWrapRef} className="relative">
            <div
              ref={searchShellRef}
              style={{ width: 34 }}
              className="relative flex h-[34px] items-center overflow-hidden rounded-full border border-[#262629] bg-[#171718] transition-colors hover:border-[#3A3A3F]"
            >
              <button
                ref={searchIconRef}
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  if (!searchOpen) {
                    setSearchOpen(true);
                  } else {
                    searchInputRef.current?.focus();
                  }
                }}
                aria-label="Search strategies and assets"
                title="Search (⌘K)"
                className="flex h-[32px] w-[32px] shrink-0 items-center justify-center text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
              </button>

              <div
                ref={searchFieldRef}
                style={{ opacity: 0, pointerEvents: "none" }}
                className="flex min-w-0 flex-1 items-center gap-1 pr-2"
              >
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search vaults or assets..."
                  aria-label="Search vaults or assets"
                  className="w-full min-w-0 bg-transparent text-xs text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={closeSearch}
                  aria-label="Close search"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-[#27272A] hover:text-[#F5F5F7] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Live Search Results Dropdown */}
            {searchOpen && (
              <div
                ref={searchDropdownRef}
                role="listbox"
                aria-label="Search results"
                className="absolute right-0 top-[calc(100%+8px)] z-50 w-[320px] sm:w-[370px] overflow-hidden rounded-2xl border border-[#262629] bg-[#141416] shadow-2xl"
              >
                <div className="max-h-[60vh] space-y-3 overflow-y-auto kova-no-scrollbar p-3">
                  {filteredStrategies.length > 0 && (
                    <div>
                      <p className="px-2 pb-1.5 text-[11px] font-medium text-[#8E8E93]">
                        Strategies
                      </p>
                      <div className="space-y-0.5">
                        {filteredStrategies.map((s) => {
                          const liveReturn1Y = computeRealBacktest(
                            s.holdings,
                            "1Y"
                          ).cumulativeReturnPct;
                          const isPositive = liveReturn1Y >= 0;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                closeSearch();
                                if (onOpenStrategy) onOpenStrategy(s);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#1E1E22] cursor-pointer"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate text-xs font-medium text-[#F5F5F7]">
                                  {s.name}
                                </p>
                                <p className="text-[11px] text-[#8E8E93]">
                                  {s.category} · {s.holdings.length} assets
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span
                                  className={`font-mono text-xs tabular-nums ${
                                    isPositive
                                      ? "text-[#34D399]"
                                      : "text-[#E5484D]"
                                  }`}
                                >
                                  {isPositive ? "+" : ""}
                                  {liveReturn1Y.toFixed(1)}%
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#71717A]" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {filteredAssets.length > 0 && (
                    <div>
                      <p className="px-2 pb-1.5 text-[11px] font-medium text-[#8E8E93]">
                        Vault Assets
                      </p>
                      <div className="space-y-0.5">
                        {filteredAssets.map((a) => (
                          <button
                            key={a.symbol}
                            type="button"
                            onClick={() => {
                              closeSearch();
                              onSelectSection("build");
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#1E1E22] cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5">
                              <AssetIcon symbol={a.symbol} size={22} />
                              <div>
                                <p className="text-xs font-medium text-[#F5F5F7]">
                                  {a.symbol}
                                </p>
                                <p className="text-[11px] text-[#8E8E93]">
                                  {a.name}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-xs tabular-nums text-[#F5F5F7]">
                              {liveAssets[a.symbol]?.priceLabel ?? a.priceLabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredStrategies.length === 0 &&
                    filteredAssets.length === 0 && (
                      <p className="px-2 py-4 text-center text-xs text-[#8E8E93]">
                        No matches for &ldquo;{searchQuery}&rdquo;
                      </p>
                    )}
                </div>
              </div>
            )}
          </div>

          {/* Wallet Pill with DiceBear Avatar, 6-char Address / Custom Username & Popover */}
          {isConnected && address ? (
            <div ref={profileWrapRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setEditingName(false);
                  setProfileOpen((prev) => !prev);
                }}
                aria-expanded={profileOpen}
                aria-haspopup="dialog"
                className="inline-flex h-[34px] items-center gap-2 rounded-full border border-[#262629] bg-[#171718] py-1 pl-1.5 pr-3 transition-colors hover:border-[#3A3A3F] hover:bg-[#1C1C1F] cursor-pointer"
              >
                <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full bg-[#232326] ring-1 ring-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={dicebearAvatarUrl(address)}
                    alt="Wallet avatar"
                    width={24}
                    height={24}
                    className="h-full w-full object-cover"
                  />
                </span>
                <span
                  className={
                    username.trim()
                      ? "max-w-[120px] truncate text-xs font-medium text-[#F5F5F7]"
                      : "font-mono text-xs tabular-nums text-[#F5F5F7]"
                  }
                >
                  {displayIdentity}
                </span>
              </button>

              {profileOpen && (
                <div
                  ref={profileMenuRef}
                  role="dialog"
                  aria-label="Wallet profile and vault settings"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-2xl border border-[#262629] bg-[#141416] p-3.5 shadow-2xl"
                >
                  {/* Avatar + Identity (with inline pencil username editor) */}
                  <div className="flex items-center gap-3 pb-3 border-b border-[#232326]">
                    <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#232326] ring-1 ring-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={dicebearAvatarUrl(address)}
                        alt="Wallet avatar"
                        width={40}
                        height={40}
                        className="h-full w-full object-cover"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      {editingName ? (
                        <form
                          onSubmit={handleSaveUsername}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            autoFocus
                            maxLength={20}
                            value={usernameDraft}
                            onChange={(e) => setUsernameDraft(e.target.value)}
                            placeholder={sixCharAddr(address)}
                            aria-label="Edit username"
                            className="min-w-0 flex-1 rounded-md border border-[#3A3A3F] bg-[#0F0F10] px-2 py-1 text-xs font-medium text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="shrink-0 rounded-md bg-[#F4F4F5] px-2 py-1 text-[11px] font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUsernameDraft(username);
                              setEditingName(false);
                            }}
                            aria-label="Cancel edit"
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8E8E93] hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-[#F5F5F7]">
                            {displayIdentity}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setUsernameDraft(username);
                              setEditingName(true);
                            }}
                            title="Edit username"
                            aria-label="Edit username"
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleCopyAddress}
                        className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <span>{shortAddr(address)}</span>
                        {copiedAddr ? (
                          <Check className="h-3 w-3 text-[#34D399]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Total Owned Assets (Portfolio + Wallet) */}
                  <div className="py-3 border-b border-[#232326]">
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-[11px] font-medium text-[#8E8E93]">
                        Total owned assets
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F5F7]">
                        $
                        {totalOwnedUsd.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    <div className="divide-y divide-[#232326] rounded-xl border border-[#232326] bg-[#0F0F10] px-2.5">
                      <div className="flex items-center justify-between py-2 text-xs">
                        <span className="text-[#8E8E93]">Vault portfolio</span>
                        <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                          ${totalVaultUsd.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                          <AssetIcon symbol="cUSDC" size={16} />
                          <span>cUSDC</span>
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                          ${cUsdcBalance.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                          <AssetIcon symbol="USDC" size={16} />
                          <span>TestUSDC</span>
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                          ${testUsdcBalance.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                          <AssetIcon symbol="BNB" size={16} />
                          <span>tBNB</span>
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                          {tbnbBal.toFixed(4)}
                        </span>
                      </div>

                      {wbnbBal > 0 && (
                        <div className="flex items-center justify-between py-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                            <AssetIcon symbol="BNB" size={16} />
                            <span>WBNB</span>
                          </span>
                          <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                            {wbnbBal.toFixed(4)}
                          </span>
                        </div>
                      )}

                      {usdtBal > 0 && (
                        <div className="flex items-center justify-between py-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                            <AssetIcon symbol="USDT" size={16} />
                            <span>USDT</span>
                          </span>
                          <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                            {usdtBal.toLocaleString(undefined, {
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      )}

                      {busdBal > 0 && (
                        <div className="flex items-center justify-between py-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#F0B90B] font-mono text-[9px] font-bold text-[#111112]">
                              B
                            </span>
                            <span>BUSD</span>
                          </span>
                          <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                            {busdBal.toLocaleString(undefined, {
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      )}

                      {usdcBal > 0 && (
                        <div className="flex items-center justify-between py-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
                            <AssetIcon symbol="USDC" size={16} />
                            <span>USDC</span>
                          </span>
                          <span className="font-mono font-medium tabular-nums text-[#F5F5F7]">
                            {usdcBal.toLocaleString(undefined, {
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Disconnect + Light/Dark Theme Switch */}
                  <div className="flex items-center gap-1.5 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setEditingName(false);
                        disconnect();
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#232326] bg-[#0F0F10] px-3 py-2 text-xs font-medium text-[#8E8E93] transition-colors hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Disconnect</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      title={
                        theme === "dark"
                          ? "Switch to light mode"
                          : "Switch to dark mode"
                      }
                      aria-label={
                        theme === "dark"
                          ? "Switch to light mode"
                          : "Switch to dark mode"
                      }
                      className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-[#232326] bg-[#0F0F10] text-[#8E8E93] transition-colors hover:border-[#3A3A3F] hover:bg-[#232326] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      {theme === "dark" ? (
                        <Sun className="h-3.5 w-3.5" />
                      ) : (
                        <Moon className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={isPending}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 text-xs font-semibold text-[#111112] transition-colors hover:bg-white disabled:opacity-60 cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{isPending ? "Connecting..." : "Connect"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Responsive Mobile/Tablet Nav */}
      <div className="border-t border-[#262629]/80 bg-[#0F0F10] lg:hidden">
        <div className="mx-auto flex max-w-[1380px] items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#27272A] text-[#F5F5F7]"
                    : "text-[#8E8E93] hover:bg-[#171718] hover:text-[#F5F5F7]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
