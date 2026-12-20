"use client";

import React, { useState } from "react";
import { Bell, Copy, Check, Radio, Lock } from "lucide-react";
import type { Hex } from "viem";
import { TELEGRAM_BOT_HANDLE } from "@/lib/contracts";
import type { MetadataSafeEvent } from "@/hooks/useKovaVault";

interface TelegramLinkCardProps {
  vaultHash: Hex;
  events: MetadataSafeEvent[];
}

function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
}

export function TelegramLinkCard({ vaultHash, events }: TelegramLinkCardProps) {
  const [copied, setCopied] = useState(false);

  const linkCommand = `/link ${vaultHash}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(linkCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#262629] bg-[#171718] p-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#262629] pb-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#F59E0B]">
            Zero-Leak Notifications
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F5F5F7]">
            Telegram Alerts &amp; Metadata-Safe Feed
          </h2>
          <p className="mt-1 text-xs text-[#8E8E93]">
            Kova emits only{" "}
            <span className="font-mono text-[#F5F5F7]">
              VaultEvent(vaultHash, eventType, timestamp)
            </span>
            . No wallet address, no balances, and no transfer amounts ever leave
            the chain.
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#262629] bg-[#0F0F10] px-2.5 py-1 font-mono text-[11px] text-[#34D399]">
          <Bell className="h-3 w-3" />
          <span>{TELEGRAM_BOT_HANDLE}</span>
        </span>
      </div>

      {/* Vault Hash + One-Click Copy Command */}
      <div className="mt-5 space-y-3 rounded-xl border border-[#262629] bg-[#0F0F10] p-4">
        <div className="flex items-center justify-between text-xs text-[#8E8E93]">
          <span>Your Hashed Vault ID (keccak256(address))</span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#F59E0B]">
            <Lock className="h-3 w-3" />
            <span>Zero-leak key</span>
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="flex-1 overflow-x-auto rounded-lg border border-[#262629] bg-[#171718] px-3 py-2 font-mono text-xs text-[#34D399]">
            {linkCommand}
          </code>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#111112] transition-colors hover:bg-white cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy /link</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Metadata-Safe Event Feed */}
      <div className="mt-5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F5F7]">
            <Radio className="h-3.5 w-3.5 text-[#34D399]" />
            <span>Metadata-Safe Event Feed</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[#8E8E93]">
            {events.length} events · 0 amounts leaked
          </span>
        </div>

        <div className="mt-3 max-h-72 divide-y divide-[#262629]/60 overflow-y-auto rounded-xl border border-[#262629] bg-[#0F0F10]">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#34D399]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#34D399]">
                    type:{evt.eventType}
                  </span>
                  <span className="font-mono text-xs font-medium text-[#F5F5F7]">
                    {evt.eventLabel}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-[#8E8E93]">
                  vaultHash: {shortHash(evt.vaultHash)}
                </p>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#8E8E93]">
                <span className="rounded border border-[#262629] px-1.5 py-0.5 text-[10px] uppercase">
                  {evt.txMode}
                </span>
                <span>
                  {new Date(evt.timestamp * 1000).toLocaleTimeString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
