"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, FileText, Hash, Search, X } from "lucide-react";
import { searchDocs } from "@/lib/docsContent";

interface DocsSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function DocsSearchModal({ open, onClose }: DocsSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const results = useMemo(() => searchDocs(query), [query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((prev) =>
          results.length === 0 ? 0 : (prev + 1) % results.length
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((prev) =>
          results.length === 0
            ? 0
            : (prev - 1 + results.length) % results.length
        );
        return;
      }
      if (event.key === "Enter" && results[selectedIndex]) {
        event.preventDefault();
        const target = results[selectedIndex];
        onClose();
        router.push(target.href);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, results, router, selectedIndex]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-[#242428] bg-[#141414] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#242428] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#8E8E93]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search docs, functions, contracts, or audit IDs..."
            className="w-full bg-transparent text-[14px] text-[#F5F5F7] placeholder:text-[#6E6E73] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="rounded p-1 text-[#8E8E93] hover:bg-[#1E1E22] hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center rounded border border-[#242428] bg-[#0F0F10] px-1.5 py-0.5 font-mono text-[10px] text-[#8E8E93]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-[#8E8E93]">
              No matching pages or sections for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((hit, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        onClose();
                        router.push(hit.href);
                      }}
                      className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#1C1C20] text-[#F5F5F7]"
                          : "text-[#D4D4D8] hover:bg-[#19191C]"
                      }`}
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#242428] bg-[#0F0F10] text-[#8E8E93]">
                        {hit.headingText ? (
                          <Hash className="h-3.5 w-3.5" />
                        ) : (
                          <FileText className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-[#F5F5F7]">
                            {hit.headingText ?? hit.pageTitle}
                          </span>
                          <span className="shrink-0 rounded border border-[#242428] bg-[#0F0F10] px-1.5 py-0.5 text-[10px] text-[#8E8E93]">
                            {hit.headingText ? hit.pageTitle : hit.groupLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[12px] text-[#8E8E93]">
                          {hit.snippet}
                        </p>
                      </div>
                      {isSelected && (
                        <CornerDownLeft className="mt-1 h-3.5 w-3.5 shrink-0 text-[#8E8E93]" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#242428] bg-[#111113] px-4 py-2 text-[11px] text-[#6E6E73]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
          </div>
          <span>11 pages indexed locally</span>
        </div>
      </div>
    </div>
  );
}
