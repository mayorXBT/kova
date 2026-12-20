"use client";

import React from "react";

export type AssetSymbol = "cUSDC" | "USDC" | "BNB" | "BTC" | "ETH" | "USDT";

interface AssetLogoProps {
  symbol: AssetSymbol;
  size?: number;
  className?: string;
}

/** Official-style USD Coin (USDC) mark: #2775CA circle, concentric arcs, crisp $ */
export function UsdcLogo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="USDC"
    >
      <circle cx="16" cy="16" r="15.5" fill="#2775CA" />
      <path
        d="M12.35 8.55C9.05 9.95 7 12.75 7 16C7 19.25 9.05 22.05 12.35 23.45"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M19.65 8.55C22.95 9.95 25 12.75 25 16C25 19.25 22.95 22.05 19.65 23.45"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M16 9.5V22.5M18.95 13.05C18.95 11.75 17.7 10.95 16 10.95C14.3 10.95 13.15 11.8 13.15 12.95C13.15 14.2 14.35 14.75 16 15.2C17.65 15.65 19.05 16.25 19.05 17.75C19.05 19.1 17.75 19.95 16 19.95C14.2 19.95 13 19.05 13 17.7"
        stroke="#FFFFFF"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Confidential USDC (cUSDC): authentic USDC mark with a subtle monochrome lock badge */
export function CusdcLogo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="cUSDC"
    >
      <circle cx="16" cy="16" r="15.5" fill="#2775CA" />
      <path
        d="M12.35 8.55C9.05 9.95 7 12.75 7 16C7 19.25 9.05 22.05 12.35 23.45"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M19.65 8.55C22.95 9.95 25 12.75 25 16C25 19.25 22.95 22.05 19.65 23.45"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M16 9.5V22.5M18.95 13.05C18.95 11.75 17.7 10.95 16 10.95C14.3 10.95 13.15 11.8 13.15 12.95C13.15 14.2 14.35 14.75 16 15.2C17.65 15.65 19.05 16.25 19.05 17.75C19.05 19.1 17.75 19.95 16 19.95C14.2 19.95 13 19.05 13 17.7"
        stroke="#FFFFFF"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      {/* Monochrome lock badge */}
      <circle cx="25" cy="25" r="6.2" fill="#141414" stroke="#242428" strokeWidth="1.2" />
      <rect x="22.4" y="24.4" width="5.2" height="3.8" rx="1" fill="#FFFFFF" />
      <path
        d="M23.5 24.4V23.2C23.5 22.37 24.17 21.7 25 21.7C25.83 21.7 26.5 22.37 26.5 23.2V24.4"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Official-style BNB Chain mark: #F3BA2F circle with interlocking white diamonds */
export function BnbLogo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="BNB"
    >
      <circle cx="16" cy="16" r="15.5" fill="#F3BA2F" />
      <path
        d="M16 6.8L21.35 12.15L19.15 14.35L16 11.2L12.85 14.35L10.65 12.15L16 6.8Z"
        fill="#FFFFFF"
      />
      <path
        d="M16 25.2L10.65 19.85L12.85 17.65L16 20.8L19.15 17.65L21.35 19.85L16 25.2Z"
        fill="#FFFFFF"
      />
      <path
        d="M6.8 16L9 13.8L11.2 16L9 18.2L6.8 16Z"
        fill="#FFFFFF"
      />
      <path
        d="M20.8 16L23 13.8L25.2 16L23 18.2L20.8 16Z"
        fill="#FFFFFF"
      />
      <path
        d="M16 13.55L18.45 16L16 18.45L13.55 16L16 13.55Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/** Official-style Bitcoin (BTC) mark: #F7931A circle with classic tilted ₿ emblem */
export function BtcLogo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="BTC"
    >
      <circle cx="16" cy="16" r="15.5" fill="#F7931A" />
      <g transform="rotate(14 16 16)">
        <path
          d="M14.1 8.5V10.7M17.3 8.5V10.7M14.1 21.3V23.5M17.3 21.3V23.5"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M11.6 10.8H17.6C19.35 10.8 20.5 11.75 20.5 13.25C20.5 14.45 19.7 15.25 18.55 15.55C20.05 15.85 21.1 16.85 21.1 18.35C21.1 20.1 19.75 21.2 17.8 21.2H11.6"
          stroke="#FFFFFF"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13.3 10.8V21.2M13.3 15.75H17.8"
          stroke="#FFFFFF"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** Official-style Ethereum (ETH) mark: #627EEA circle with faceted octahedron diamond */
export function EthLogo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ETH"
    >
      <circle cx="16" cy="16" r="15.5" fill="#627EEA" />
      <path d="M16 6.6V13.55L21.9 16.2L16 6.6Z" fill="#FFFFFF" fillOpacity="0.6" />
      <path d="M16 6.6L10.1 16.2L16 13.55V6.6Z" fill="#FFFFFF" />
      <path d="M16 20.75V25.4L21.9 17.3L16 20.75Z" fill="#FFFFFF" fillOpacity="0.6" />
      <path d="M16 25.4V20.75L10.1 17.3L16 25.4Z" fill="#FFFFFF" />
      <path d="M16 19.65L21.9 16.2L16 13.55V19.65Z" fill="#FFFFFF" fillOpacity="0.25" />
      <path d="M10.1 16.2L16 19.65V13.55L10.1 16.2Z" fill="#FFFFFF" fillOpacity="0.82" />
    </svg>
  );
}

/** Official-style Tether (USDT) mark: #26A17B circle with authentic ₮ emblem */
export function UsdtLogo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="USDT"
    >
      <circle cx="16" cy="16" r="15.5" fill="#26A17B" />
      <path
        d="M9.6 10.2H22.4V12.8H17.4V15.3C20.9 15.45 23.5 16.2 23.5 17.1C23.5 18 20.9 18.75 17.4 18.9V23.2H14.6V18.9C11.1 18.75 8.5 18 8.5 17.1C8.5 16.2 11.1 15.45 14.6 15.3V12.8H9.6V10.2Z"
        fill="#FFFFFF"
      />
      <ellipse cx="16" cy="16.95" rx="5.5" ry="1.05" fill="#26A17B" />
      <rect x="14.6" y="15.6" width="2.8" height="2.4" fill="#FFFFFF" />
    </svg>
  );
}

export function AssetLogo({ symbol, size = 24, className = "" }: AssetLogoProps) {
  switch (symbol) {
    case "cUSDC":
      return <CusdcLogo size={size} className={className} />;
    case "USDC":
      return <UsdcLogo size={size} className={className} />;
    case "BNB":
      return <BnbLogo size={size} className={className} />;
    case "BTC":
      return <BtcLogo size={size} className={className} />;
    case "ETH":
      return <EthLogo size={size} className={className} />;
    case "USDT":
      return <UsdtLogo size={size} className={className} />;
  }
}

export function AssetStack({
  symbols,
  size = 22,
}: {
  symbols: AssetSymbol[];
  size?: number;
}) {
  return (
    <span className="inline-flex items-center -space-x-1.5">
      {symbols.map((sym) => (
        <span
          key={sym}
          className="inline-flex rounded-full ring-2 ring-[#141414]"
          title={sym}
        >
          <AssetLogo symbol={sym} size={size} />
        </span>
      ))}
    </span>
  );
}
