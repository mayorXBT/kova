"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronRight } from "lucide-react";
import { KovaMark } from "@/components/KovaLogo";
import { MagneticButton } from "./MagneticButton";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export { KovaMark as KovaMonochromeMark } from "@/components/KovaLogo";

export function KovaNav() {
  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          bar,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: document.documentElement,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.2,
              invalidateOnRefresh: true,
            },
          }
        );
      });
    }, headerRef);

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 border-b border-[#242428]/70 bg-[#0A0A0A]/85 backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[#F5F5F7] transition-opacity hover:opacity-85"
        >
          <KovaMark className="h-[22px] w-[22px] text-[#F5F5F7]" />
          <span className="text-[16px] font-semibold tracking-[-0.03em]">
            Kova
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-[13px] font-normal">
          <Link href="/#vaults" className="kova-link-fill">
            Vaults
          </Link>
          <Link href="/#rebalancing" className="kova-link-fill">
            Rebalancing
          </Link>
          <Link href="/docs" className="kova-link-fill">
            Docs
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <MagneticButton maxOffset={12} radius={95}>
            <Link
              href="/app"
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-4 py-2 text-[13px] font-medium text-[#0A0A0A] transition-colors hover:bg-white"
            >
              <span>Open Vault</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </MagneticButton>
        </div>
      </div>

      {/* Scrubbed 1px monochrome reading progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px overflow-hidden"
      >
        <div
          ref={progressRef}
          className="h-full w-full origin-left scale-x-0 bg-white/60 will-change-transform"
        />
      </div>
    </header>
  );
}
