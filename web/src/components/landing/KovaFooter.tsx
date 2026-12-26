"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import createGlobe from "cobe";
import { KovaMark } from "@/components/KovaLogo";
import { TELEGRAM_BOT_HANDLE } from "@/lib/contracts";

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

interface FooterColumn {
  heading: string;
  links: FooterLink[];
}

const TELEGRAM_URL = `https://t.me/${TELEGRAM_BOT_HANDLE.replace(/^@/, "")}`;

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: "Product",
    links: [
      { label: "Overview", href: "/" },
      { label: "Vault App", href: "/app" },
      { label: "Strategy Builder", href: "/app" },
      { label: "Auto-Pay", href: "/app" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "Whitepaper", href: "/Kova-Whitepaper.pdf", external: true },
      { label: "Roadmap", href: "/roadmap" },
      { label: "Live Stats", href: "/stats" },
      { label: "Assets", href: "/assets" },
      { label: "Security", href: "/docs/security" },
      { label: "Telegram", href: TELEGRAM_URL, external: true },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Confidentiality", href: "/docs/confidentiality" },
    ],
  },
];

const GLOBE_MARKERS: Array<{ location: [number, number]; size: number }> = [
  { location: [37.7749, -122.4194], size: 0.05 }, // San Francisco
  { location: [40.7128, -74.006], size: 0.06 }, // New York
  { location: [51.5074, -0.1278], size: 0.05 }, // London
  { location: [48.8566, 2.3522], size: 0.06 }, // Paris
  { location: [1.3521, 103.8198], size: 0.06 }, // Singapore
  { location: [35.6762, 139.6503], size: 0.05 }, // Tokyo
  { location: [-33.8688, 151.2093], size: 0.05 }, // Sydney
  { location: [25.2048, 55.2708], size: 0.05 }, // Dubai
];

function FooterGlobe() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerInteractionMovement = useRef(0);
  const phiOffset = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = canvas.offsetWidth || 760;
    let currentPhi = 0.85;
    let rafId = 0;

    const onResize = () => {
      if (canvas) {
        width = canvas.offsetWidth || 760;
      }
    };
    window.addEventListener("resize", onResize);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const globe = createGlobe(canvas, {
      devicePixelRatio: dpr,
      width: width * dpr,
      height: width * dpr,
      phi: currentPhi,
      theta: 0.28,
      dark: 1,
      diffuse: 1.35,
      mapSamples: 18000,
      mapBrightness: 6.5,
      mapBaseBrightness: 0.06,
      baseColor: [0.16, 0.16, 0.18],
      markerColor: [0.98, 0.44, 0.16],
      glowColor: [0.34, 0.16, 0.07],
      markers: GLOBE_MARKERS,
      opacity: 0.95,
    });

    const animate = () => {
      if (!prefersReducedMotion && pointerInteracting.current === null) {
        currentPhi += 0.0025;
      }
      globe.update({
        phi: currentPhi + phiOffset.current,
        width: width * dpr,
        height: width * dpr,
      });
      rafId = window.requestAnimationFrame(animate);
    };

    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      globe.destroy();
    };
  }, []);

  return (
    <div className="relative mx-auto mt-6 h-[240px] w-full max-w-[820px] overflow-hidden sm:mt-8 sm:h-[320px]">
      {/* Rising upper dome of the real-continent dotted globe */}
      <div className="absolute left-1/2 top-2 w-[560px] -translate-x-1/2 sm:w-[740px]">
        <canvas
          ref={canvasRef}
          aria-label="Global encrypted network globe"
          onPointerDown={(e) => {
            pointerInteracting.current =
              e.clientX - pointerInteractionMovement.current;
            if (canvasRef.current) {
              canvasRef.current.style.cursor = "grabbing";
            }
          }}
          onPointerUp={() => {
            pointerInteracting.current = null;
            if (canvasRef.current) {
              canvasRef.current.style.cursor = "grab";
            }
          }}
          onPointerOut={() => {
            pointerInteracting.current = null;
            if (canvasRef.current) {
              canvasRef.current.style.cursor = "grab";
            }
          }}
          onPointerMove={(e) => {
            if (pointerInteracting.current !== null) {
              const delta = e.clientX - pointerInteracting.current;
              pointerInteractionMovement.current = delta;
              phiOffset.current = delta / 220;
            }
          }}
          className="aspect-square w-full cursor-grab touch-none select-none"
        />
      </div>

      {/* Subtle bottom fade into the canvas edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/40 to-transparent"
      />
    </div>
  );
}

export function KovaFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-[#242428] bg-[#0A0A0A] text-[#F5F5F7]">
      <div className="mx-auto max-w-[1200px] px-6 pt-16 sm:pt-20">
        {/* Top Row: Left Brand + Description | Right 3 Clean Columns (footer23 layout) */}
        <div className="flex flex-col justify-between gap-12 lg:flex-row lg:items-start">
          {/* Left brand identity */}
          <div className="max-w-[380px]">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[#F5F5F7] transition-opacity hover:opacity-85"
            >
              <KovaMark size={28} />
              <span className="text-[20px] font-semibold tracking-[-0.03em]">
                Kova
              </span>
            </Link>
            <p className="mt-4 text-[14px] leading-[1.65] text-[#8E8E93]">
              Private vaults on autopilot. Encrypt your balances, target
              weights, and recurring payments on BNB Chain so smart contracts
              execute without anyone else reading the numbers.
            </p>
            <p className="mt-5 text-[13px] leading-relaxed text-[#8E8E93]">
              Built by{" "}
              <a
                href="https://ghoste.trade"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#FA7029] underline decoration-[#FA7029]/45 underline-offset-4 transition-colors hover:text-[#FF8547] hover:decoration-[#FF8547]"
              >
                Ghoste Trade Labs (Colosseum privacy track winner)
              </a>
            </p>
          </div>

          {/* Right 3 link columns */}
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 sm:gap-16 lg:gap-20">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.heading}>
                <h3 className="text-[14px] font-semibold text-[#F5F5F7]">
                  {column.heading}
                </h3>
                <ul className="mt-4 space-y-3">
                  {column.links.map((item) => (
                    <li key={`${column.heading}-${item.label}`}>
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          className="kova-link-fill text-[14px]"
                        >
                          {item.label}
                        </a>
                      ) : (
                        <Link
                          href={item.href}
                          className="kova-link-fill text-[14px]"
                        >
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Centerpiece: Cropped Rising Cobe Continent Dot-Map Globe */}
        <FooterGlobe />
      </div>
    </footer>
  );
}
