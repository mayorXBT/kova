"use client";

import React from "react";

interface IconProps {
  className?: string;
  size?: number;
}

/**
 * itshover-inspired interactive SVG icons for Kova Analytics.
 * Smooth springy hover micro-animations on parent `.group` hover.
 */
export function HoverLockIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <path
        d="M7 11V7a5 5 0 0 1 10 0v4"
        className="origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-[2.5px]"
      />
      <rect
        x="3"
        y="11"
        width="18"
        height="11"
        rx="2.5"
        className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        style={{ transformOrigin: "12px 16px" }}
      />
      <circle
        cx="12"
        cy="16.5"
        r="1"
        fill="currentColor"
        className="transition-transform duration-300 group-hover:scale-125"
        style={{ transformOrigin: "12px 16.5px" }}
      />
    </svg>
  );
}

export function HoverUsersIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <g className="transition-transform duration-300 ease-out group-hover:-translate-x-[1.5px]">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
      </g>
      <g className="transition-transform duration-300 ease-out group-hover:translate-x-[2px]">
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </g>
    </svg>
  );
}

export function HoverActivityIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <path
        d="M22 12h-4l-3 9L9 3l-3 9H2"
        className="transition-all duration-500 ease-out group-hover:scale-[1.06]"
        style={{
          transformOrigin: "12px 12px",
          strokeDasharray: 60,
          strokeDashoffset: 0,
        }}
      />
    </svg>
  );
}

export function HoverBellIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`overflow-visible transition-transform duration-300 ease-out group-hover:rotate-[14deg] ${className}`}
      style={{ transformOrigin: "12px 4px" }}
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function HoverFuelIcon({ className = "", size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`overflow-visible transition-transform duration-300 ease-out group-hover:-translate-y-[1.5px] ${className}`}
      aria-hidden="true"
    >
      <line x1="3" y1="22" x2="15" y2="22" />
      <line x1="4" y1="9" x2="14" y2="9" />
      <path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" />
      <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5" />
    </svg>
  );
}
