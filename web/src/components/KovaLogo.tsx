import React from "react";

export const KOVA_MARK_VIEWBOX = "0 0 56 56";
export const KOVA_MARK_PATH =
  "M18 8H38C43.523 8 48 12.477 48 18V38C48 43.523 43.523 48 38 48H18C12.477 48 8 43.523 8 38V18C8 12.477 12.477 8 18 8ZM23 28L40 16.5V39.5L23 28Z";

interface KovaMarkProps {
  className?: string;
  size?: number;
}

export function KovaMark({ className = "h-5 w-5", size }: KovaMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={KOVA_MARK_VIEWBOX}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d={KOVA_MARK_PATH}
        fill="currentColor"
      />
    </svg>
  );
}

interface KovaLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

export function KovaLogo({
  size = "md",
  showWordmark = true,
  className = "",
}: KovaLogoProps) {
  const iconSize = size === "sm" ? 22 : size === "lg" ? 32 : 26;
  const textSize =
    size === "sm"
      ? "text-[16px]"
      : size === "lg"
        ? "text-[22px]"
        : "text-[18px]";

  return (
    <span
      className={`inline-flex items-center gap-2 select-none text-[#F5F5F7] ${className}`}
    >
      <KovaMark size={iconSize} className="shrink-0" />
      {showWordmark && (
        <span
          className={`font-semibold tracking-[-0.03em] leading-none ${textSize}`}
        >
          Kova
        </span>
      )}
    </span>
  );
}
