"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Image as ImageIcon,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { KovaMark } from "@/components/KovaLogo";

interface BrandAssetItem {
  id: string;
  title: string;
  category: "Primary Mark" | "Horizontal Lockup" | "App Icon" | "Social Banner";
  description: string;
  svgPath: string;
  filenameBase: string;
  previewSurface: "dark" | "light" | "obsidian-tile";
  pngWidth: number;
  pngHeight: number;
  pngBg?: string;
  aspectClass: string;
  imgClass: string;
  colSpanClass?: string;
  dimensionsLabel: string;
}

const BRAND_ASSETS: BrandAssetItem[] = [
  {
    id: "mark-white",
    title: "Key Squircle (Light)",
    category: "Primary Mark",
    description:
      "Primary monochrome mark in #F5F5F7 for obsidian, charcoal, and dark photography surfaces.",
    svgPath: "/brand/kova-mark-white.svg",
    filenameBase: "kova-mark-white",
    previewSurface: "dark",
    pngWidth: 1024,
    pngHeight: 1024,
    aspectClass: "h-52",
    imgClass: "h-24 w-24",
    dimensionsLabel: "56×56 viewBox · 1024px PNG",
  },
  {
    id: "mark-black",
    title: "Key Squircle (Dark)",
    category: "Primary Mark",
    description:
      "High-contrast #0F0F10 mark for editorial white backgrounds, print, and light documentation.",
    svgPath: "/brand/kova-mark-black.svg",
    filenameBase: "kova-mark-black",
    previewSurface: "light",
    pngWidth: 1024,
    pngHeight: 1024,
    aspectClass: "h-52",
    imgClass: "h-24 w-24",
    dimensionsLabel: "56×56 viewBox · 1024px PNG",
  },
  {
    id: "mark-badge",
    title: "Obsidian App Icon",
    category: "App Icon",
    description:
      "Self-contained #0F0F10 rounded squircle container for browser tabs, wallets, and app launchers.",
    svgPath: "/brand/kova-mark-badge.svg",
    filenameBase: "kova-mark-badge",
    previewSurface: "obsidian-tile",
    pngWidth: 1024,
    pngHeight: 1024,
    aspectClass: "h-52",
    imgClass: "h-24 w-24 drop-shadow-[0_12px_30px_rgba(0,0,0,0.65)]",
    dimensionsLabel: "512×512 viewBox · 1024px PNG",
  },
  {
    id: "lockup-white",
    title: "Horizontal Lockup (Light)",
    category: "Horizontal Lockup",
    description:
      "Key Squircle paired with the Kova wordmark in #F5F5F7 for dark headers and decks.",
    svgPath: "/brand/kova-lockup-white.svg",
    filenameBase: "kova-lockup-white",
    previewSurface: "dark",
    pngWidth: 1760,
    pngHeight: 512,
    aspectClass: "h-48",
    imgClass: "h-14 w-auto max-w-[82%]",
    dimensionsLabel: "220×64 viewBox · 1760×512 PNG",
  },
  {
    id: "lockup-black",
    title: "Horizontal Lockup (Dark)",
    category: "Horizontal Lockup",
    description:
      "Key Squircle paired with the Kova wordmark in #0F0F10 for light media and press.",
    svgPath: "/brand/kova-lockup-black.svg",
    filenameBase: "kova-lockup-black",
    previewSurface: "light",
    pngWidth: 1760,
    pngHeight: 512,
    aspectClass: "h-48",
    imgClass: "h-14 w-auto max-w-[82%]",
    dimensionsLabel: "220×64 viewBox · 1760×512 PNG",
  },
  {
    id: "og-card",
    title: "Social / Open Graph Banner",
    category: "Social Banner",
    description:
      "Minimalist obsidian 1200×630 social card featuring the Key Squircle, wordmark, and tagline.",
    svgPath: "/brand/kova-og-card.svg",
    filenameBase: "kova-og-card",
    previewSurface: "dark",
    pngWidth: 2400,
    pngHeight: 1260,
    pngBg: "#0A0A0A",
    aspectClass: "aspect-[1200/630] w-full",
    imgClass: "h-full w-full object-cover",
    colSpanClass: "md:col-span-2 lg:col-span-3",
    dimensionsLabel: "1200×630 SVG · 2400×1260 PNG (2x)",
  },
];

interface ColorToken {
  name: string;
  hex: string;
  rgb: string;
  role: string;
  lightText: boolean;
}

const COLOR_TOKENS: ColorToken[] = [
  {
    name: "Obsidian Canvas",
    hex: "#0F0F10",
    rgb: "15, 15, 16",
    role: "Primary app background",
    lightText: true,
  },
  {
    name: "Surface",
    hex: "#171718",
    rgb: "23, 23, 24",
    role: "Elevated cards & panels",
    lightText: true,
  },
  {
    name: "Hairline Border",
    hex: "#262629",
    rgb: "38, 38, 41",
    role: "1px structural dividers",
    lightText: true,
  },
  {
    name: "Primary Ink",
    hex: "#F5F5F7",
    rgb: "245, 245, 247",
    role: "Headlines, marks & CTAs",
    lightText: false,
  },
  {
    name: "Muted Ink",
    hex: "#8E8E93",
    rgb: "142, 142, 147",
    role: "Secondary body & labels",
    lightText: false,
  },
  {
    name: "Positive / Chart",
    hex: "#34D399",
    rgb: "52, 211, 153",
    role: "Performance curves & live status",
    lightText: false,
  },
  {
    name: "Negative / Drift",
    hex: "#E5484D",
    rgb: "229, 72, 77",
    role: "Negative delta & drift alerts",
    lightText: true,
  },
  {
    name: "Ciphertext Handle",
    hex: "#F59E0B",
    rgb: "245, 158, 11",
    role: "Public mode & encrypted indicators",
    lightText: false,
  },
];

const DO_RULES = [
  "Keep the Key Squircle in pure monochrome (#F5F5F7 on dark or #0F0F10 on light).",
  "Preserve at least 0.5x clearspace around all four edges of the mark.",
  "Always set the wordmark in title case (`Kova`) with tight geometric tracking.",
  "Render the standalone mark at 16px or larger to keep the interior key notch crisp.",
];

const DONT_RULES = [
  "Do not stretch, skew, rotate, or alter the interior triangle-notch proportion.",
  "Do not apply neon outer glows, drop shadows, rainbow gradients, or heavy outlines.",
  "Do not place the light mark over busy light imagery or low-contrast backgrounds.",
  "Do not substitute the Key Squircle with unrelated padlock or shield clip art.",
];

async function fetchSvgText(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to fetch ${path}`);
  return res.text();
}

async function renderSvgToPngAndDownload(asset: BrandAssetItem) {
  const svgText = await fetchSvgText(asset.svgPath);
  const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not rasterize SVG"));
      image.src = blobUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = asset.pngWidth;
    canvas.height = asset.pngHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    if (asset.pngBg) {
      ctx.fillStyle = asset.pngBg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 1)
    );
    if (!pngBlob) throw new Error("PNG export failed");

    const pngUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `${asset.filenameBase}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1500);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function BrandAssetsClient() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingPngId, setExportingPngId] = useState<string | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopySvg = async (asset: BrandAssetItem) => {
    try {
      const svgText = await fetchSvgText(asset.svgPath);
      await navigator.clipboard.writeText(svgText.trim());
      setCopiedId(asset.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === asset.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard blocked or unavailable
    }
  };

  const handleDownloadPng = async (asset: BrandAssetItem) => {
    setExportingPngId(asset.id);
    try {
      await renderSvgToPngAndDownload(asset);
    } finally {
      setTimeout(() => {
        setExportingPngId((prev) => (prev === asset.id ? null : prev));
      }, 600);
    }
  };

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => {
        setCopiedHex((prev) => (prev === hex ? null : prev));
      }, 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-16 pb-24 sm:px-8 sm:pt-24">
      {/* Obsidian Editorial Header */}
      <section className="max-w-[760px]">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#242428] bg-[#141414] px-3 py-1 font-mono text-[11px] text-[#8E8E93]">
          <KovaMark className="h-3.5 w-3.5 text-[#F5F5F7]" />
          <span>Kova Brand System · v1.0</span>
        </div>

        <h1 className="mt-6 text-[40px] font-medium leading-[1.06] tracking-[-0.03em] text-[#F5F5F7] sm:text-[56px]">
          Brand Assets
        </h1>

        <p className="mt-4 max-w-[560px] text-[16px] leading-relaxed text-[#8E8E93] sm:text-[17px]">
          Official Kova logos, marks, color tokens, and typography specs.
          Download vector SVGs or high-resolution PNGs ready for press, partner
          listings, and interfaces.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-2.5 text-[12.5px] text-[#8E8E93]">
          <a
            href="#logo-kit"
            className="rounded-full border border-[#242428] bg-[#141414] px-3.5 py-1.5 transition-colors hover:border-white/25 hover:text-[#F5F5F7]"
          >
            Logo Kit
          </a>
          <a
            href="#color-palette"
            className="rounded-full border border-[#242428] bg-[#141414] px-3.5 py-1.5 transition-colors hover:border-white/25 hover:text-[#F5F5F7]"
          >
            Color Palette
          </a>
          <a
            href="#typography"
            className="rounded-full border border-[#242428] bg-[#141414] px-3.5 py-1.5 transition-colors hover:border-white/25 hover:text-[#F5F5F7]"
          >
            Typography
          </a>
          <a
            href="#clearspace"
            className="rounded-full border border-[#242428] bg-[#141414] px-3.5 py-1.5 transition-colors hover:border-white/25 hover:text-[#F5F5F7]"
          >
            Clearspace & Rules
          </a>
        </div>
      </section>

      {/* Section 1: Interactive Logo Kit Grid */}
      <section
        id="logo-kit"
        className="mt-16 border-t border-[#242428] pt-14 sm:mt-20 sm:pt-16"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E8E93]">
              01 · Marks & Lockups
            </p>
            <h2 className="mt-2 text-[28px] font-medium tracking-[-0.03em] text-[#F5F5F7] sm:text-[34px]">
              Logo Kit
            </h2>
          </div>
          <p className="max-w-[400px] text-[13.5px] leading-relaxed text-[#8E8E93]">
            Built around the Key Squircle: a machined obsidian container cut
            with a precision keyhole aperture.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {BRAND_ASSETS.map((asset) => {
            const isCopied = copiedId === asset.id;
            const isExporting = exportingPngId === asset.id;

            const surfaceClass =
              asset.previewSurface === "light"
                ? "bg-[#F5F5F7] bg-[radial-gradient(#D4D4D8_1px,transparent_1px)] [background-size:18px_18px]"
                : asset.previewSurface === "obsidian-tile"
                  ? "bg-[#171718] bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:18px_18px]"
                  : "bg-[#0F0F10] bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:18px_18px]";

            return (
              <div
                key={asset.id}
                className={`flex flex-col overflow-hidden rounded-2xl border border-[#242428] bg-[#141414] transition-colors hover:border-white/20 ${
                  asset.colSpanClass ?? ""
                }`}
              >
                {/* Preview Canvas */}
                <div
                  className={`relative flex items-center justify-center overflow-hidden border-b border-[#242428] ${
                    asset.id === "og-card" ? "p-0" : "p-8"
                  } ${asset.aspectClass} ${surfaceClass}`}
                >
                  <span
                    className={`absolute top-3.5 left-3.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                      asset.previewSurface === "light"
                        ? "border-black/10 bg-white/85 text-[#0F0F10]"
                        : "border-white/10 bg-[#0A0A0A]/80 text-[#8E8E93]"
                    }`}
                  >
                    {asset.category}
                  </span>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset.svgPath}
                    alt={asset.title}
                    className={asset.imgClass}
                  />
                </div>

                {/* Metadata + Actions */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[15px] font-medium tracking-[-0.015em] text-[#F5F5F7]">
                        {asset.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#8E8E93]">
                      {asset.description}
                    </p>
                    <p className="mt-2.5 font-mono text-[11px] text-[#6E6E73]">
                      {asset.dimensionsLabel}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#242428] pt-4">
                    <a
                      href={asset.svgPath}
                      download={`${asset.filenameBase}.svg`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5F5F7] px-3 py-1.5 text-[12px] font-medium text-[#0A0A0A] transition-colors hover:bg-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>SVG</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleDownloadPng(asset)}
                      disabled={isExporting}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#262629] bg-[#171718] px-3 py-1.5 text-[12px] font-medium text-[#F5F5F7] transition-colors hover:border-white/25 hover:bg-[#1E1E22] disabled:opacity-60 cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                      <span>{isExporting ? "Exporting..." : "PNG"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopySvg(asset)}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#262629] bg-transparent px-3 py-1.5 text-[12px] font-medium text-[#8E8E93] transition-colors hover:border-white/20 hover:text-[#F5F5F7] cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#34D399]" />
                          <span className="text-[#34D399]">Copied SVG</span>
                        </>
                      ) : (
                        <>
                          <FileCode2 className="h-3.5 w-3.5" />
                          <span>Copy SVG</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Color Palette Strip */}
      <section
        id="color-palette"
        className="mt-20 border-t border-[#242428] pt-14 sm:mt-24 sm:pt-16"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E8E93]">
              02 · Color Tokens
            </p>
            <h2 className="mt-2 text-[28px] font-medium tracking-[-0.03em] text-[#F5F5F7] sm:text-[34px]">
              Obsidian Palette
            </h2>
          </div>
          <p className="max-w-[420px] text-[13.5px] leading-relaxed text-[#8E8E93]">
            Monochrome architecture with strictly functional semantic accents.
            Click any swatch to copy its hex token.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COLOR_TOKENS.map((token) => {
            const isCopied = copiedHex === token.hex;
            return (
              <button
                key={token.hex}
                type="button"
                onClick={() => handleCopyHex(token.hex)}
                className="group overflow-hidden rounded-2xl border border-[#242428] bg-[#141414] text-left transition-colors hover:border-white/25 cursor-pointer"
              >
                <div
                  className="relative flex h-28 items-end justify-between border-b border-[#242428] p-4"
                  style={{ backgroundColor: token.hex }}
                >
                  <span
                    className={`font-mono text-[12px] font-medium ${
                      token.lightText ? "text-[#F5F5F7]" : "text-[#0F0F10]"
                    }`}
                  >
                    {token.hex}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10.5px] transition-opacity ${
                      isCopied
                        ? "bg-[#0A0A0A]/90 text-[#34D399] opacity-100"
                        : token.lightText
                          ? "bg-white/10 text-[#F5F5F7] opacity-0 group-hover:opacity-100"
                          : "bg-black/10 text-[#0F0F10] opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="p-4">
                  <p className="text-[14px] font-medium text-[#F5F5F7]">
                    {token.name}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#8E8E93]">
                    {token.role}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-[#6E6E73]">
                    rgb({token.rgb})
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Typography Specimens */}
      <section
        id="typography"
        className="mt-20 border-t border-[#242428] pt-14 sm:mt-24 sm:pt-16"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E8E93]">
              03 · Type System
            </p>
            <h2 className="mt-2 text-[28px] font-medium tracking-[-0.03em] text-[#F5F5F7] sm:text-[34px]">
              Typography
            </h2>
          </div>
          <p className="max-w-[420px] text-[13.5px] leading-relaxed text-[#8E8E93]">
            Neo-grotesque precision paired with technical monospace for
            ciphertext handles, contract addresses, and tabular figures.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {/* Inter Specimen */}
          <div className="rounded-2xl border border-[#242428] bg-[#141414] p-7 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#242428] pb-4">
              <span className="text-[13px] font-medium text-[#F5F5F7]">
                Inter
              </span>
              <span className="font-mono text-[11px] text-[#8E8E93]">
                UI · Headlines · Editorial
              </span>
            </div>

            <p className="mt-7 text-[54px] font-medium leading-none tracking-[-0.04em] text-[#F5F5F7] sm:text-[64px]">
              Aa Bb Cc
            </p>
            <p className="mt-5 text-[18px] leading-snug tracking-[-0.02em] text-[#D4D4D8]">
              Private vaults on autopilot for BNB Chain.
            </p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[#8E8E93]">
              ABCDEFGHIJKLMNOPQRSTUVWXYZ · abcdefghijklmnopqrstuvwxyz ·
              0123456789
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#242428] pt-5 text-[12px]">
              <div>
                <p className="font-normal text-[#F5F5F7]">Regular 400</p>
                <p className="mt-0.5 text-[#6E6E73]">Body & descriptions</p>
              </div>
              <div>
                <p className="font-medium text-[#F5F5F7]">Medium 500</p>
                <p className="mt-0.5 text-[#6E6E73]">Display headings</p>
              </div>
              <div>
                <p className="font-semibold text-[#F5F5F7]">Semibold 600</p>
                <p className="mt-0.5 text-[#6E6E73]">Wordmark & metrics</p>
              </div>
            </div>
          </div>

          {/* JetBrains Mono Specimen */}
          <div className="rounded-2xl border border-[#242428] bg-[#141414] p-7 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#242428] pb-4">
              <span className="font-mono text-[13px] font-medium text-[#F5F5F7]">
                JetBrains Mono
              </span>
              <span className="font-mono text-[11px] text-[#8E8E93]">
                Ciphertext · Tabular Data
              </span>
            </div>

            <p className="landing-mono mt-7 text-[44px] font-medium leading-none tracking-[-0.03em] text-[#F5F5F7] sm:text-[56px]">
              0x8f3a..9b
            </p>
            <p className="landing-mono mt-5 text-[15px] leading-relaxed text-[#F59E0B] tabular-nums">
              euint64 · 0x4c1d...a02f · 500 bps · Chain 97
            </p>
            <p className="landing-mono mt-3 text-[13px] leading-relaxed text-[#8E8E93] tabular-nums">
              0123456789 · +14.20% · $12,480.00 · keccak256(vaultId)
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#242428] pt-5 font-mono text-[11.5px]">
              <div>
                <p className="font-normal text-[#F5F5F7]">Regular 400</p>
                <p className="mt-0.5 text-[#6E6E73]">Hashes & labels</p>
              </div>
              <div>
                <p className="font-medium text-[#F5F5F7]">Medium 500</p>
                <p className="mt-0.5 text-[#6E6E73]">Handles & badges</p>
              </div>
              <div>
                <p className="font-semibold text-[#F5F5F7]">tabular-nums</p>
                <p className="mt-0.5 text-[#6E6E73]">All numeric cells</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Clearspace & Usage Rules */}
      <section
        id="clearspace"
        className="mt-20 border-t border-[#242428] pt-14 sm:mt-24 sm:pt-16"
      >
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E8E93]">
            04 · Guidelines
          </p>
          <h2 className="mt-2 text-[28px] font-medium tracking-[-0.03em] text-[#F5F5F7] sm:text-[34px]">
            Clearspace & Usage
          </h2>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Clearspace Blueprint Diagram */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#242428] bg-[#141414] p-7 lg:col-span-5">
            <div>
              <p className="text-[14px] font-medium text-[#F5F5F7]">
                Minimum Clearspace
              </p>
              <p className="mt-1 text-[13px] text-[#8E8E93]">
                Keep at least <span className="font-mono text-[#F5F5F7]">0.5x</span>{" "}
                of the mark height clear on every side. Minimum digital render
                size is <span className="font-mono text-[#F5F5F7]">16px</span>.
              </p>
            </div>

            <div className="my-8 flex items-center justify-center">
              <div className="relative flex items-center justify-center rounded-xl border border-dashed border-[#3A3A40] bg-[#0F0F10] p-11">
                {/* Dimension callouts */}
                <span className="absolute top-2.5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-[#8E8E93]">
                  0.5x
                </span>
                <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-[#8E8E93]">
                  0.5x
                </span>
                <span className="absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-[10px] text-[#8E8E93]">
                  0.5x
                </span>
                <span className="absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-[10px] text-[#8E8E93]">
                  0.5x
                </span>

                <div className="relative rounded-lg border border-white/15 bg-[#141414] p-3">
                  <KovaMark className="h-20 w-20 text-[#F5F5F7]" />
                  <span className="absolute -right-7 top-1/2 -translate-y-1/2 font-mono text-[10px] text-[#34D399]">
                    1x
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#242428] pt-4 font-mono text-[11px] text-[#8E8E93]">
              <span>Aspect Ratio: 1:1</span>
              <span>Grid: 56×56 viewBox</span>
            </div>
          </div>

          {/* Do & Don't Columns */}
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-2xl border border-[#242428] bg-[#141414] p-7">
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#F5F5F7]">
                <ShieldCheck className="h-4 w-4 text-[#34D399]" />
                <span>Approved Usage</span>
              </div>
              <ul className="mt-5 space-y-3.5 text-[13.5px] leading-relaxed text-[#D4D4D8]">
                {DO_RULES.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#242428] bg-[#141414] p-7">
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#F5F5F7]">
                <XCircle className="h-4 w-4 text-[#E5484D]" />
                <span>Avoid</span>
              </div>
              <ul className="mt-5 space-y-3.5 text-[13.5px] leading-relaxed text-[#8E8E93]">
                {DONT_RULES.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5484D]" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
