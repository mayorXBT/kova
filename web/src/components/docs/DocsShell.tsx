"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  Menu,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  DOC_NAV_GROUPS,
  getDocHeadings,
  type DocGroupId,
  type DocPage,
} from "@/lib/docsContent";
import { DocsArticle } from "./DocsArticle";
import { DocsSearchModal } from "./DocsSearchModal";
import { DocsToc } from "./DocsToc";
import { KeySquircleMark } from "./KeySquircleMark";

interface DocsShellProps {
  page: DocPage;
}

const INITIAL_OPEN_GROUPS: Record<DocGroupId, boolean> = {
  overview: true,
  confidentiality: true,
  autopilot: true,
  developers: true,
};

export function DocsShell({ page }: DocsShellProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] =
    useState<Record<DocGroupId, boolean>>(INITIAL_OPEN_GROUPS);

  const headings = useMemo(() => getDocHeadings(page), [page]);

  // Global Cmd+K / Ctrl+K shortcut for instant search
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close mobile drawer when page changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [page.slug]);

  function toggleGroup(id: DocGroupId) {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function renderSidebarBody(options?: {
    onNavigate?: () => void;
    onCloseMobile?: () => void;
  }) {
    const onNavigate = options?.onNavigate;
    const onCloseMobile = options?.onCloseMobile;
    return (
      <div className="flex h-full flex-col">
        {/* Top brand bar */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#242428] px-4">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              onClick={onNavigate}
              className="inline-flex items-center gap-2 text-[#F5F5F7] transition-opacity hover:opacity-85"
            >
              <KeySquircleMark className="h-[22px] w-[22px] text-[#F5F5F7]" />
              <span className="text-[15px] font-semibold tracking-[-0.02em]">
                Kova
              </span>
            </Link>
            <Link
              href="/docs"
              onClick={onNavigate}
              className="rounded-md border border-[#242428] bg-[#171718] px-1.5 py-0.5 text-[11px] font-medium text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
            >
              Docs
            </Link>
          </div>

          {onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#242428] bg-[#141414] text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <Link
              href="/app"
              onClick={onNavigate}
              className="inline-flex items-center gap-1 rounded-md border border-[#242428] bg-[#141414] px-2 py-1 text-[11.5px] font-medium text-[#D4D4D8] transition-colors hover:border-[#3A3A40] hover:bg-[#171718] hover:text-[#F5F5F7]"
            >
              <span>App</span>
              <ArrowUpRight className="h-3 w-3 text-[#8E8E93]" />
            </Link>
          )}
        </div>

        {/* Search trigger */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setSearchOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-lg border border-[#242428] bg-[#141414] px-3 py-2 text-[13px] text-[#8E8E93] transition-colors hover:border-[#3A3A40] hover:bg-[#171718] hover:text-[#D4D4D8] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Search docs...</span>
            </span>
            <kbd className="rounded border border-[#242428] bg-[#0F0F10] px-1.5 py-0.5 font-mono text-[10px] text-[#6E6E73]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Navigation tree */}
        <nav
          aria-label="Documentation navigation"
          className="flex-1 overflow-y-auto px-3.5 py-3 space-y-5"
        >
          {DOC_NAV_GROUPS.map((group) => {
            const isOpen = openGroups[group.id];
            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between px-1.5 py-1 text-[11.5px] font-medium tracking-[0.01em] text-[#8E8E93] transition-colors hover:text-[#F5F5F7] cursor-pointer"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#6E6E73] transition-transform duration-150 ${
                      isOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                </button>

                {isOpen && (
                  <ul className="mt-1.5 ml-1.5 border-l border-[#242428] space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = item.slug === page.slug;
                      return (
                        <li key={item.slug} className="relative">
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            aria-current={isActive ? "page" : undefined}
                            className={`relative block rounded-r-lg py-1.5 pl-3.5 pr-2.5 text-[13.5px] leading-snug transition-colors ${
                              isActive
                                ? "bg-[#171718] font-medium text-[#F5F5F7]"
                                : "text-[#8E8E93] hover:bg-[#141414] hover:text-[#D4D4D8]"
                            }`}
                          >
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute -left-[1px] top-1 bottom-1 w-[2px] rounded-full bg-[#F5F5F7]"
                              />
                            )}
                            {item.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom sidebar footer */}
        <div className="shrink-0 border-t border-[#242428] bg-[#0F0F10] p-3.5 space-y-2">
          <Link
            href="/app"
            onClick={onNavigate}
            className="group flex w-full items-center justify-between rounded-lg border border-[#242428] bg-[#141414] px-3 py-2 text-[13px] font-medium text-[#F5F5F7] transition-colors hover:border-[#3A3A40] hover:bg-[#171718]"
          >
            <span>Open Vault →</span>
            <span className="relative flex h-5 w-5 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-md bg-white/25 blur-[6px] transition-opacity duration-300 group-hover:bg-white/40"
              />
              <KeySquircleMark className="relative h-4 w-4 text-[#F5F5F7] drop-shadow-[0_0_8px_rgba(255,255,255,0.65)] transition-transform duration-200 group-hover:scale-105" />
            </span>
          </Link>
          <Link
            href="/assets"
            onClick={onNavigate}
            className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[12.5px] text-[#8E8E93] transition-colors hover:bg-[#141414] hover:text-[#F5F5F7]"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#6E6E73]" />
              <span>Brand Assets</span>
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#6E6E73]" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F7] landing-inter">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[#242428] bg-[#0A0A0A]/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open documentation navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#242428] bg-[#141414] text-[#D4D4D8] hover:bg-[#171718] cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[#F5F5F7]"
          >
            <KeySquircleMark className="h-5 w-5 text-[#F5F5F7]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">
              Kova
            </span>
          </Link>

          <span className="rounded-md border border-[#242428] bg-[#171718] px-1.5 py-0.5 text-[11px] font-medium text-[#8E8E93]">
            Docs
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search documentation"
          className="inline-flex items-center gap-2 rounded-lg border border-[#242428] bg-[#141414] px-2.5 py-1.5 text-[12.5px] text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
        </button>
      </header>

      {/* Mobile slide-out drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Documentation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col border-r border-[#242428] bg-[#0F0F10] shadow-2xl">
            {renderSidebarBody({
              onNavigate: () => setMobileMenuOpen(false),
              onCloseMobile: () => setMobileMenuOpen(false),
            })}
          </div>
        </div>
      )}

      {/* Fumadocs 3-column desktop grid */}
      <div className="mx-auto flex w-full max-w-[1440px]">
        {/* Left Sticky Sidebar */}
        <aside className="hidden lg:block w-[260px] shrink-0 border-r border-[#242428] bg-[#0F0F10]">
          <div className="sticky top-0 h-screen">
            {renderSidebarBody()}
          </div>
        </aside>

        {/* Center Article Column */}
        <main className="min-w-0 flex-1 bg-[#0A0A0A]">
          <DocsArticle page={page} />
        </main>

        {/* Right Sticky Table of Contents */}
        <DocsToc headings={headings} />
      </div>

      {/* Instant client-side Search Modal */}
      <DocsSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
