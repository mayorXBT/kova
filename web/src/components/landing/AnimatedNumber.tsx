"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
  className?: string;
  scrollTriggered?: boolean;
  /** Optional key to re-trigger count-up (e.g., when switching back to owner mode) */
  triggerKey?: string | number;
}

function formatNumber(val: number, decimals: number): string {
  return val.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  duration = 1.05,
  className = "",
  scrollTriggered = false,
  triggerKey,
}: AnimatedNumberProps) {
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: reduce)", () => {
        el.textContent = `${prefix}${formatNumber(value, decimals)}${suffix}`;
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const counter = { current: 0 };
        el.textContent = `${prefix}${formatNumber(0, decimals)}${suffix}`;

        const tweenConfig: gsap.TweenVars = {
          current: value,
          duration,
          ease: "power3.out",
          onUpdate: () => {
            el.textContent = `${prefix}${formatNumber(counter.current, decimals)}${suffix}`;
          },
          onComplete: () => {
            el.textContent = `${prefix}${formatNumber(value, decimals)}${suffix}`;
          },
        };

        if (scrollTriggered) {
          tweenConfig.scrollTrigger = {
            trigger: el,
            start: "top 88%",
            once: true,
          };
        }

        gsap.to(counter, tweenConfig);
      });
    }, spanRef);

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, [value, prefix, suffix, decimals, duration, scrollTriggered, triggerKey]);

  return (
    <span ref={spanRef} className={className}>
      {`${prefix}${formatNumber(value, decimals)}${suffix}`}
    </span>
  );
}
