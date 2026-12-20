"use client";

import React from "react";

export type CryptoAssetSymbol =
  | "cUSDC"
  | "USDC"
  | "BNB"
  | "BTC"
  | "ETH"
  | "SOL"
  | "USDT"
  | "LINK"
  | "CAKE"
  | "ARB"
  | "AVAX";

interface AssetIconProps {
  symbol: CryptoAssetSymbol;
  size?: number;
  className?: string;
}

/**
 * Crisp 28px circular official-style inline SVG crypto marks for the Kova dashboard.
 */
export function AssetIcon({
  symbol,
  size = 28,
  className = "",
}: AssetIconProps) {
  switch (symbol) {
    case "USDC":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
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

    case "cUSDC":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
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
          <circle
            cx="24.8"
            cy="24.8"
            r="6.2"
            fill="#0F0F10"
            stroke="#34D399"
            strokeWidth="1.2"
          />
          <rect x="22.2" y="24.2" width="5.2" height="3.8" rx="1" fill="#34D399" />
          <path
            d="M23.3 24.2V23C23.3 22.17 23.97 21.5 24.8 21.5C25.63 21.5 26.3 22.17 26.3 23V24.2"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "BNB":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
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
          <path d="M6.8 16L9 13.8L11.2 16L9 18.2L6.8 16Z" fill="#FFFFFF" />
          <path d="M20.8 16L23 13.8L25.2 16L23 18.2L20.8 16Z" fill="#FFFFFF" />
          <path
            d="M16 13.55L18.45 16L16 18.45L13.55 16L16 13.55Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "BTC":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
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

    case "ETH":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
          aria-label="ETH"
        >
          <circle cx="16" cy="16" r="15.5" fill="#627EEA" />
          <path
            d="M16 6.6V13.55L21.9 16.2L16 6.6Z"
            fill="#FFFFFF"
            fillOpacity="0.6"
          />
          <path d="M16 6.6L10.1 16.2L16 13.55V6.6Z" fill="#FFFFFF" />
          <path
            d="M16 20.75V25.4L21.9 17.3L16 20.75Z"
            fill="#FFFFFF"
            fillOpacity="0.6"
          />
          <path d="M16 25.4V20.75L10.1 17.3L16 25.4Z" fill="#FFFFFF" />
          <path
            d="M16 19.65L21.9 16.2L16 13.55V19.65Z"
            fill="#FFFFFF"
            fillOpacity="0.25"
          />
          <path
            d="M10.1 16.2L16 19.65V13.55L10.1 16.2Z"
            fill="#FFFFFF"
            fillOpacity="0.82"
          />
        </svg>
      );

    case "SOL":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
          aria-label="SOL"
        >
          <defs>
            <linearGradient
              id="kovaSolGrad"
              x1="7"
              y1="25"
              x2="25"
              y2="7"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#9945FF" />
              <stop offset="50%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#14F195" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="15.5" fill="#13141A" stroke="#2B2D38" />
          <path
            d="M9.8 19.65C10 19.45 10.27 19.35 10.55 19.35H23.1C23.55 19.35 23.78 19.9 23.46 20.22L21.75 21.95C21.55 22.15 21.28 22.25 21 22.25H8.45C8 22.25 7.77 21.7 8.09 21.38L9.8 19.65Z"
            fill="url(#kovaSolGrad)"
          />
          <path
            d="M9.8 9.95C10 9.75 10.27 9.65 10.55 9.65H23.1C23.55 9.65 23.78 10.2 23.46 10.52L21.75 12.25C21.55 12.45 21.28 12.55 21 12.55H8.45C8 12.55 7.77 12 8.09 11.68L9.8 9.95Z"
            fill="url(#kovaSolGrad)"
          />
          <path
            d="M21.75 14.78C21.55 14.58 21.28 14.48 21 14.48H8.45C8 14.48 7.77 15.03 8.09 15.35L9.8 17.08C10 17.28 10.27 17.38 10.55 17.38H23.1C23.55 17.38 23.78 16.83 23.46 16.51L21.75 14.78Z"
            fill="url(#kovaSolGrad)"
          />
        </svg>
      );

    case "USDT":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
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

    case "LINK":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
          aria-label="LINK"
        >
          <circle cx="16" cy="16" r="15.5" fill="#2A5ADA" />
          <path
            d="M16 7.5L23.4 11.75V20.25L16 24.5L8.6 20.25V11.75L16 7.5Z"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "CAKE":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
          aria-label="CAKE"
        >
          <circle cx="16" cy="16" r="15.5" fill="#D1884F" />
          <path
            d="M11.6 10.6C11.1 8.8 12.1 7.6 13.4 8.2C14.3 8.6 14.7 9.9 14.8 11.3H17.2C17.3 9.9 17.7 8.6 18.6 8.2C19.9 7.6 20.9 8.8 20.4 10.6L19.9 12.3C21.8 13.3 23 15.1 23 17.3C23 20.6 20 22.8 16 22.8C12 22.8 9 20.6 9 17.3C9 15.1 10.2 13.3 12.1 12.3L11.6 10.6Z"
            fill="#FFF7ED"
          />
          <circle cx="13.5" cy="17.2" r="1.25" fill="#633001" />
          <circle cx="18.5" cy="17.2" r="1.25" fill="#633001" />
          <path
            d="M14.4 19.6C15.2 20.2 16.8 20.2 17.6 19.6"
            stroke="#633001"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "ARB":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
          aria-label="ARB"
        >
          <circle cx="16" cy="16" r="15.5" fill="#213147" />
          <path
            d="M16 7.4L23.5 11.7V20.3L16 24.6L8.5 20.3V11.7L16 7.4Z"
            stroke="#96BEDC"
            strokeWidth="1.4"
          />
          <path
            d="M14.4 19.8L17.9 13.1L19.6 16.2L16.8 21.4L14.4 19.8Z"
            fill="#28A0F0"
          />
          <path
            d="M11.6 18.8L15.4 11.4H17.6L13.4 19.6L11.6 18.8Z"
            fill="#FFFFFF"
          />
          <path
            d="M18.3 16.9L20.4 20.4L18.6 21.4L16.9 18.4L18.3 16.9Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "AVAX":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`shrink-0 ${className}`}
          aria-label="AVAX"
        >
          <circle cx="16" cy="16" r="15.5" fill="#E84142" />
          <path
            d="M16.1 8.8C15.75 8.2 14.95 8.2 14.6 8.8L8.4 19.6C8.05 20.2 8.48 21 9.18 21H12.2C12.7 21 13.15 20.73 13.4 20.3L17.6 12.9C17.85 12.46 17.85 11.92 17.6 11.48L16.1 8.8Z"
            fill="#FFFFFF"
          />
          <path
            d="M20.3 15.6C19.95 15 19.12 15 18.77 15.6L16.4 19.7C16.05 20.3 16.48 21 17.18 21H22.1C22.8 21 23.22 20.22 22.88 19.62L20.3 15.6Z"
            fill="#FFFFFF"
          />
        </svg>
      );
  }
}

export function AssetIconStack({
  symbols,
  size = 24,
  max = 5,
}: {
  symbols: CryptoAssetSymbol[];
  size?: number;
  max?: number;
}) {
  const shown = symbols.slice(0, max);
  const extra = symbols.length - shown.length;
  return (
    <span className="inline-flex items-center -space-x-2">
      {shown.map((sym) => (
        <span
          key={sym}
          className="inline-flex rounded-full ring-2 ring-[#171718]"
          title={sym}
        >
          <AssetIcon symbol={sym} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          style={{ width: size, height: size }}
          className="inline-flex items-center justify-center rounded-full bg-[#27272A] font-mono text-[10px] font-medium text-[#F5F5F7] ring-2 ring-[#171718]"
        >
          +{extra}
        </span>
      )}
    </span>
  );
}

interface MiniSparklineProps {
  points: number[];
  positive: boolean;
  width?: number;
  height?: number;
}

export function MiniSparkline({
  points,
  positive,
  width = 56,
  height = 22,
}: MiniSparklineProps) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(0.0001, max - min);
  const padY = 2.5;
  const coords = points.map((v, i) => {
    const x = (i / Math.max(1, points.length - 1)) * (width - 2) + 1;
    const y = height - padY - ((v - min) / span) * (height - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const stroke = positive ? "#34D399" : "#E5484D";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <path
        d={`M ${coords.join(" L ")}`}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
