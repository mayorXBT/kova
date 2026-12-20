"use client";

import React, { useEffect, useState } from "react";
import { AlignLeft } from "lucide-react";
import type { DocHeading } from "@/lib/docsContent";

interface DocsTocProps {
  headings: readonly DocHeading[];
}

export function DocsToc({ headings }: DocsTocProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");

  useEffect(() => {
    setActiveId(headings[0]?.id ?? "");
    if (headings.length === 0) return;

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const visibleIds = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleIds.add(entry.target.id);
          } else {
            visibleIds.delete(entry.target.id);
          }
        }

        const firstVisible = headings.find((heading) =>
          visibleIds.has(heading.id)
        );
        if (firstVisible) {
          setActiveId(firstVisible.id);
          return;
        }

        // Fall back to the last heading scrolled past the top of the viewport
        let fallbackId = headings[0]?.id ?? "";
        for (const el of elements) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 140) {
            fallbackId = el.id;
          }
        }
        setActiveId(fallbackId);
      },
      {
        rootMargin: "-80px 0px -65% 0px",
        threshold: [0, 1],
      }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) {
    return null;
  }

  return (
    <aside
      aria-label="Table of contents"
      className="hidden xl:block w-[220px] shrink-0"
    >
      <div className="sticky top-0 max-h-screen overflow-y-auto py-12 pr-6">
        <div className="flex items-center gap-2 text-[12px] font-medium text-[#F5F5F7]">
          <AlignLeft className="h-3.5 w-3.5 text-[#8E8E93]" />
          <span>On this page</span>
        </div>

        <nav className="relative mt-3.5 border-l border-[#242428]">
          <ul className="space-y-1">
            {headings.map((heading) => {
              const isActive = activeId === heading.id;
              return (
                <li key={heading.id} className="relative">
                  <a
                    href={`#${heading.id}`}
                    onClick={() => setActiveId(heading.id)}
                    className={`block py-1 text-[13px] leading-snug transition-colors ${
                      heading.level === 3 ? "pl-6" : "pl-3.5"
                    } ${
                      isActive
                        ? "text-[#F5F5F7] font-medium"
                        : "text-[#8E8E93] hover:text-[#D4D4D8]"
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-[1px] top-1 bottom-1 w-[2px] rounded-full bg-[#34D399]"
                      />
                    )}
                    {heading.text}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </aside>
  );
}
