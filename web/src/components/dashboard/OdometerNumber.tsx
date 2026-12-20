"use client";

import React, { useLayoutEffect, useMemo, useRef } from "react";
import gsap from "gsap";

interface OdometerNumberProps {
  value: number;
  formatter: (val: number) => string;
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function OdometerNumber({
  value,
  formatter,
  className = "",
}: OdometerNumberProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const formatted = useMemo(() => formatter(value), [formatter, value]);
  const chars = useMemo(() => formatted.split(""), [formatted]);
  const hasMountedRef = useRef(false);

  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const reels = Array.from(
      root.querySelectorAll<HTMLElement>("[data-odometer-reel]")
    );
    if (reels.length === 0) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      reels.forEach((reel) => {
        const digit = Number(reel.dataset.digit ?? "0");
        gsap.set(reel, { yPercent: -(digit * 10) });
      });
      hasMountedRef.current = true;
      return;
    }

    const isFirstPaint = !hasMountedRef.current;
    hasMountedRef.current = true;

    reels.forEach((reel, idx) => {
      const targetDigit = Number(reel.dataset.digit ?? "0");
      const targetY = -(targetDigit * 10);

      if (isFirstPaint) {
        const startDigit = (targetDigit + 4) % 10;
        gsap.fromTo(
          reel,
          { yPercent: -(startDigit * 10) },
          {
            yPercent: targetY,
            duration: 0.78,
            delay: idx * 0.032,
            ease: "power3.out",
            overwrite: "auto",
          }
        );
      } else {
        gsap.to(reel, {
          yPercent: targetY,
          duration: 0.62,
          delay: idx * 0.025,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    });
  }, [formatted]);

  return (
    <span
      ref={containerRef}
      aria-label={formatted}
      className={`inline-flex items-baseline tabular-nums ${className}`}
    >
      {chars.map((char, idx) => {
        const isDigit = char >= "0" && char <= "9";
        // Stable right-aligned key so digit columns preserve their GSAP position when length changes
        const colKey = `col-${chars.length - idx}-${isDigit ? "d" : char}`;
        if (!isDigit) {
          return (
            <span key={colKey} aria-hidden="true" className="inline-block">
              {char}
            </span>
          );
        }
        return (
          <span
            key={colKey}
            aria-hidden="true"
            className="inline-block h-[1.12em] overflow-hidden align-baseline"
          >
            <span
              data-odometer-reel
              data-digit={char}
              className="flex flex-col will-change-transform"
            >
              {DIGITS.map((d) => (
                <span
                  key={d}
                  className="block h-[1.12em] leading-[1.12em] text-center"
                >
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
