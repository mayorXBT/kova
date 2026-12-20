"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ChevronLeft, ChevronRight } from "lucide-react";

import mertAvatar from "../../../public/avatars/mert.jpg";
import navalAvatar from "../../../public/avatars/naval.jpg";
import gcrAvatar from "../../../public/avatars/gcr.jpg";
import randhindiAvatar from "../../../public/avatars/randhindi.jpg";
import vitalikAvatar from "../../../public/avatars/vitalik.jpg";
import czAvatar from "../../../public/avatars/cz.jpg";
import balajiAvatar from "../../../public/avatars/balaji.jpg";
import snowdenAvatar from "../../../public/avatars/snowden.jpg";
import zookoAvatar from "../../../public/avatars/zooko.jpg";
import arthurAvatar from "../../../public/avatars/arthur.jpg";
import haydenAvatar from "../../../public/avatars/hayden.jpg";
import halfinneyAvatar from "../../../public/avatars/halfinney.jpg";

interface PrivacyQuote {
  id: string;
  quote: string;
  author: string;
  role: string;
  handle: string;
  xUrl: string;
  avatar: string;
  initials: string;
}

const PRIVACY_QUOTES: PrivacyQuote[] = [
  {
    id: "mert",
    quote:
      "You can't actually have the best version of a store of value without that asset having the ability for privacy.",
    author: "Mert Mumtaz",
    role: "Co-Founder & CEO, Helius",
    handle: "@mert",
    xUrl: "https://x.com/mert",
    avatar: mertAvatar.src,
    initials: "MM",
  },
  {
    id: "naval",
    quote: "Bitcoin is insurance against fiat. ZCash is insurance against Bitcoin.",
    author: "Naval Ravikant",
    role: "Co-Founder, AngelList",
    handle: "@naval",
    xUrl: "https://x.com/naval",
    avatar: navalAvatar.src,
    initials: "NR",
  },
  {
    id: "gcr",
    quote:
      "Disabuse yourself of the notion anything you are or can be doing on the blockchain is 'private'.",
    author: "GCR",
    role: "Crypto Trader",
    handle: "@GCRClassic",
    xUrl: "https://x.com/GCRClassic",
    avatar: gcrAvatar.src,
    initials: "GC",
  },
  {
    id: "randhindi",
    quote: "Confidentiality has to go where onchain finance already is.",
    author: "Rand Hindi",
    role: "Co-Founder & CEO, Zama",
    handle: "@randhindi",
    xUrl: "https://x.com/randhindi",
    avatar: randhindiAvatar.src,
    initials: "RH",
  },
  {
    id: "vitalik",
    quote:
      "Privacy is an important guarantor of decentralization: whoever has the information has the power, ergo we need to avoid centralized control over information.",
    author: "Vitalik Buterin",
    role: "Co-Founder, Ethereum",
    handle: "@VitalikButerin",
    xUrl: "https://x.com/VitalikButerin",
    avatar: vitalikAvatar.src,
    initials: "VB",
  },
  {
    id: "cz",
    quote:
      "I have always been puzzled with the fact that everyone can see your orders in real-time on a DEX. The problem is worse on a perp DEX where there are liquidations.",
    author: "Changpeng Zhao (CZ)",
    role: "Co-Founder, Binance",
    handle: "@cz_binance",
    xUrl: "https://x.com/cz_binance",
    avatar: czAvatar.src,
    initials: "CZ",
  },
  {
    id: "balaji",
    quote: "If you're under surveillance, you're not sovereign.",
    author: "Balaji Srinivasan",
    role: "Founder, The Network State",
    handle: "@balajis",
    xUrl: "https://x.com/balajis",
    avatar: balajiAvatar.src,
    initials: "BS",
  },
  {
    id: "snowden",
    quote:
      "Bitcoin quite famously is an open ledger. The problem with that is you can't have truly free trade unless you have private trade. And you can't have a free society without free trade.",
    author: "Edward Snowden",
    role: "Privacy Advocate",
    handle: "@Snowden",
    xUrl: "https://x.com/Snowden",
    avatar: snowdenAvatar.src,
    initials: "ES",
  },
  {
    id: "zooko",
    quote:
      "Privacy gives you the power to choose what and with whom you'll share. It's essential for freedom, security, consent, and dignity.",
    author: "Zooko Wilcox",
    role: "Founder, Zcash",
    handle: "@zooko",
    xUrl: "https://x.com/zooko",
    avatar: zookoAvatar.src,
    initials: "ZW",
  },
  {
    id: "arthur",
    quote:
      "With AI, big tech and big government, it's very trivial to de-anonymize transactions.",
    author: "Arthur Hayes",
    role: "Co-Founder, BitMEX · CIO, Maelstrom",
    handle: "@CryptoHayes",
    xUrl: "https://x.com/CryptoHayes",
    avatar: arthurAvatar.src,
    initials: "AH",
  },
  {
    id: "hayden",
    quote:
      "Privacy is a human right. Crazy how eager society is to dismantle it at every level.",
    author: "Hayden Adams",
    role: "Founder, Uniswap",
    handle: "@haydenzadams",
    xUrl: "https://x.com/haydenzadams",
    avatar: haydenAvatar.src,
    initials: "HA",
  },
  {
    id: "halfinney",
    quote:
      "If you see a proposal for an electronic money system, check to see whether it has the ability to preserve the privacy of financial transactions the way paper money does today.",
    author: "Hal Finney",
    role: "Cryptographer & Early Bitcoin Pioneer",
    handle: "@halfin",
    xUrl: "https://x.com/halfin",
    avatar: halfinneyAvatar.src,
    initials: "HF",
  },
];

const AUTO_ADVANCE_SECONDS = 4.2;

export function PrivacyQuotesCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const quoteRef = useRef<HTMLQuoteElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const directionRef = useRef<1 | -1>(1);
  const outTlRef = useRef<gsap.core.Timeline | null>(null);
  const inTlRef = useRef<gsap.core.Timeline | null>(null);
  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const reducedMotionRef = useRef(false);
  const avatarStackRef = useRef<HTMLDivElement | null>(null);

  const fanAvatars = useCallback((open: boolean) => {
    const stack = avatarStackRef.current;
    if (!stack || reducedMotionRef.current) return;
    const items = Array.from(
      stack.querySelectorAll<HTMLElement>("[data-fan-avatar]")
    );
    if (items.length === 0) return;

    items.forEach((el, idx) => {
      if (idx === 0) return;
      gsap.to(el, {
        marginLeft: open ? 8 : -11,
        duration: open ? 0.44 : 0.38,
        delay: open ? Math.abs(idx - items.length / 2) * 0.012 : 0,
        ease: open ? "power3.out" : "power3.inOut",
        overwrite: "auto",
      });
    });
  }, []);

  const handleAvatarHover = useCallback(
    (el: HTMLElement | null, entering: boolean) => {
      if (!el || reducedMotionRef.current) return;
      gsap.to(el, {
        y: entering ? -4 : 0,
        duration: 0.24,
        ease: "power2.out",
        overwrite: "auto",
      });
    },
    []
  );

  const current = PRIVACY_QUOTES[activeIndex];

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
  }, []);

  const transitionTo = useCallback(
    (nextIndex: number, dir: 1 | -1) => {
      const wrapped =
        (nextIndex + PRIVACY_QUOTES.length) % PRIVACY_QUOTES.length;
      if (wrapped === activeIndex) return;

      directionRef.current = dir;
      outTlRef.current?.kill();
      inTlRef.current?.kill();

      if (reducedMotionRef.current || !quoteRef.current || !metaRef.current) {
        setActiveIndex(wrapped);
        return;
      }

      const outTl = gsap.timeline({
        onComplete: () => {
          setActiveIndex(wrapped);
        },
      });

      outTl
        .to(
          quoteRef.current,
          {
            y: -dir * 10,
            scale: 0.99,
            autoAlpha: 0,
            duration: 0.15,
            ease: "power2.in",
            force3D: true,
          },
          0
        )
        .to(
          metaRef.current,
          {
            y: -dir * 6,
            autoAlpha: 0,
            duration: 0.13,
            ease: "power2.in",
            force3D: true,
          },
          0
        );

      outTlRef.current = outTl;
    },
    [activeIndex]
  );

  // Incoming GSAP GPU-composited slide + micro-scale reveal whenever activeIndex updates
  useEffect(() => {
    const quoteEl = quoteRef.current;
    const metaEl = metaRef.current;
    if (!quoteEl || !metaEl) return;

    if (reducedMotionRef.current) return;

    const dir = directionRef.current;
    const inTl = gsap.timeline();

    inTl
      .fromTo(
        quoteEl,
        { y: dir * 14, scale: 0.988, autoAlpha: 0 },
        {
          y: 0,
          scale: 1,
          autoAlpha: 1,
          duration: 0.34,
          ease: "expo.out",
          force3D: true,
          clearProps: "transform",
        }
      )
      .fromTo(
        metaEl,
        { y: dir * 10, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.28,
          ease: "expo.out",
          force3D: true,
          clearProps: "transform",
        },
        "-=0.26"
      );

    inTlRef.current = inTl;
    return () => {
      inTl.kill();
    };
  }, [activeIndex]);

  // GSAP auto-advance progress bar
  useEffect(() => {
    const bar = progressRef.current;
    if (!bar || reducedMotionRef.current) return;

    progressTweenRef.current?.kill();
    gsap.set(bar, { scaleX: 0, transformOrigin: "left center" });

    const tween = gsap.to(bar, {
      scaleX: 1,
      duration: AUTO_ADVANCE_SECONDS,
      ease: "none",
      paused: isPaused,
      onComplete: () => {
        transitionTo(activeIndex + 1, 1);
      },
    });

    progressTweenRef.current = tween;
    return () => {
      tween.kill();
    };
  }, [activeIndex, isPaused, transitionTo]);

  // Pause / resume progress tween smoothly on hover
  useEffect(() => {
    if (!progressTweenRef.current) return;
    if (isPaused) {
      progressTweenRef.current.pause();
    } else {
      progressTweenRef.current.resume();
    }
  }, [isPaused]);

  return (
    <div
      data-reveal-item
      onPointerEnter={() => setIsPaused(true)}
      onPointerLeave={() => setIsPaused(false)}
      className="mx-auto flex max-w-[820px] flex-col items-center text-center"
    >
      {/* Fixed-min-height quote stage to prevent layout jump during GSAP transitions */}
      <div className="flex min-h-[132px] items-center justify-center sm:min-h-[144px]">
        <blockquote
          ref={quoteRef}
          className="text-[21px] font-normal leading-[1.36] tracking-[-0.02em] text-[#FA7029] sm:text-[27px] will-change-transform"
        >
          “{current.quote}”
        </blockquote>
      </div>

      {/* Author attribution with real avatar */}
      <div
        ref={metaRef}
        className="mt-6 flex items-center justify-center gap-3.5 text-left will-change-transform"
      >
        <a
          href={current.xUrl}
          target="_blank"
          rel="noreferrer"
          className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#2A2A2E] bg-[#141414] transition-transform duration-200 hover:scale-105"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={current.id}
            src={current.avatar}
            alt={current.author}
            width={44}
            height={44}
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </a>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-medium text-white">
              {current.author}
            </span>
            <a
              href={current.xUrl}
              target="_blank"
              rel="noreferrer"
              className="landing-mono text-[12px] text-[#FA7029]/90 transition-colors hover:text-[#FA7029]"
            >
              {current.handle}
            </a>
          </div>
          <p className="mt-0.5 text-[12px] text-[#8E8E93]">{current.role}</p>
        </div>
      </div>

      {/* Hairline GSAP auto-advance progress track */}
      <div className="mt-7 h-px w-40 overflow-hidden rounded-full bg-[#242428]">
        <div
          ref={progressRef}
          className="h-full w-full origin-left scale-x-0 bg-[#FA7029]"
        />
      </div>

      {/* Interactive 12-Avatar Fan-Out Stack + Prev/Next Buttons */}
      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          aria-label="Previous quote"
          onClick={() => transitionTo(activeIndex - 1, -1)}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#242428] bg-[#141414] text-[#8E8E93] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div
          ref={avatarStackRef}
          onMouseEnter={() => fanAvatars(true)}
          onMouseLeave={() => fanAvatars(false)}
          className="flex flex-wrap items-center justify-center px-1 py-2"
        >
          {PRIVACY_QUOTES.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                data-fan-avatar
                type="button"
                title={`${item.author} (${item.handle})`}
                aria-label={`Read quote by ${item.author}`}
                aria-pressed={isActive}
                style={{
                  marginLeft: idx === 0 ? 0 : -11,
                  zIndex: isActive ? 30 : idx + 1,
                }}
                onMouseEnter={(e) => handleAvatarHover(e.currentTarget, true)}
                onMouseLeave={(e) => handleAvatarHover(e.currentTarget, false)}
                onClick={() =>
                  transitionTo(idx, idx >= activeIndex ? 1 : -1)
                }
                className={`relative h-9 w-9 overflow-hidden rounded-full border-2 ring-2 ring-[#0A0A0A] transition-opacity duration-200 will-change-transform cursor-pointer ${
                  isActive
                    ? "scale-110 border-[#FA7029] opacity-100 grayscale-0"
                    : "border-[#242428] opacity-65 grayscale hover:z-40 hover:border-[#FA7029]/60 hover:opacity-100 hover:grayscale-0"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.avatar}
                  alt={item.author}
                  width={36}
                  height={36}
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Next quote"
          onClick={() => transitionTo(activeIndex + 1, 1)}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#242428] bg-[#141414] text-[#8E8E93] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
