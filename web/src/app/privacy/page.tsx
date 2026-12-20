import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Lock } from "lucide-react";
import { KovaNav } from "@/components/landing/KovaNav";
import { KovaFooter } from "@/components/landing/KovaFooter";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Privacy Policy | Kova",
  description:
    "How Kova protects vault data with Zama FHE on BNB Chain, what blockchain metadata stays public, and how the zero-leak Telegram bot works.",
  alternates: {
    canonical: absoluteUrl("/privacy"),
  },
  openGraph: {
    title: "Privacy Policy | Kova",
    description:
      "How Kova protects vault data with Zama FHE on BNB Chain, what blockchain metadata stays public, and how the zero-leak Telegram bot works.",
    url: absoluteUrl("/privacy"),
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy | Kova",
    description:
      "How Kova protects vault data with Zama FHE on BNB Chain, what blockchain metadata stays public, and how the zero-leak Telegram bot works.",
  },
};

interface SectionItem {
  readonly id: string;
  readonly code: string;
  readonly title: string;
}

const SECTIONS: readonly SectionItem[] = [
  { id: "encrypted-on-chain", code: "01", title: "Privacy by architecture" },
  { id: "public-metadata", code: "02", title: "Public blockchain metadata" },
  { id: "telegram-bot", code: "03", title: "Zero-leak Telegram bot" },
  { id: "browser-storage", code: "04", title: "Client-side web app storage" },
  { id: "third-party-providers", code: "05", title: "Third-party RPC and relayer providers" },
  { id: "controls-and-contact", code: "06", title: "Your controls and contact" },
] as const;

interface PrivacyMatrixRow {
  readonly field: string;
  readonly representation: string;
  readonly visibility: string;
}

const PRIVACY_MATRIX: readonly PrivacyMatrixRow[] = [
  {
    field: "Vault and bucket balances",
    representation: "euint64 ciphertext",
    visibility: "Encrypted on-chain. Owner decrypts via EIP-712 + FHE.allow.",
  },
  {
    field: "Target split weights",
    representation: "euint64[3] ciphertexts",
    visibility: "Encrypted client-side before submission. Hidden on BscScan.",
  },
  {
    field: "Drift thresholds and principal floors",
    representation: "euint64 / ebool",
    visibility: "Evaluated under FHE with branchless FHE.select.",
  },
  {
    field: "Recurring Auto-Pay amounts",
    representation: "euint64 ciphertext",
    visibility: "Hidden on-chain. Only authorized parties can decrypt.",
  },
  {
    field: "Transaction sender, gas, timestamp",
    representation: "Standard EVM header",
    visibility: "Public on BNB Smart Chain and BscScan.",
  },
  {
    field: "On-chain alert logs",
    representation: "VaultEvent(vaultHash, eventType, timestamp)",
    visibility: "Public metadata-only log. Zero balances, weights, or amounts.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="landing-inter min-h-screen bg-[#0A0A0A] text-[#F5F5F7] selection:bg-white/20 selection:text-white">
      <KovaNav />

      <main className="mx-auto max-w-[1200px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
        {/* Top breadcrumb and header */}
        <div className="border-b border-[#242428] pb-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[13px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Kova</span>
            </Link>

            <div className="flex items-center gap-3 text-[12px] landing-mono text-[#8E8E93]">
              <span className="rounded-full border border-[#242428] bg-[#141414] px-3 py-1 text-[#F5F5F7]">
                Effective: December 2026
              </span>
              <span className="hidden sm:inline-block rounded-full border border-[#242428] bg-[#141414] px-3 py-1">
                Zama FHEVM + ERC-7984
              </span>
            </div>
          </div>

          <div className="mt-8 max-w-[740px]">
            <p className="landing-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8E93]">
              Legal / Confidentiality Architecture
            </p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#F5F5F7] sm:text-[44px]">
              Privacy policy
            </h1>
            <p className="mt-4 text-[15.5px] leading-[1.65] text-[#8E8E93]">
              Kova is built so your financial numbers stay encrypted by default.
              This policy explains what stays encrypted under Zama FHE, what
              standard blockchain metadata remains public on BNB Chain, and what
              minimal data our optional Telegram bot stores.
            </p>
          </div>
        </div>

        {/* Main 2-column layout */}
        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          {/* Left sticky index */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="lg:sticky lg:top-24 space-y-6">
              <nav
                aria-label="Privacy policy sections"
                className="rounded-2xl border border-[#242428] bg-[#141414] p-5"
              >
                <p className="landing-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6E73]">
                  On this page
                </p>
                <ol className="mt-4 space-y-2.5">
                  {SECTIONS.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="group flex items-baseline gap-2.5 text-[13px] leading-snug text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
                      >
                        <span className="landing-mono text-[11px] text-[#6E6E73] group-hover:text-[#F5F5F7]">
                          {section.code}
                        </span>
                        <span>{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>

              <div className="rounded-2xl border border-[#242428] bg-[#141414] p-5 space-y-3">
                <p className="landing-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6E73]">
                  Related document
                </p>
                <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                  Review the non-custodial terms, testnet notice, and smart
                  contract risks for Kova.
                </p>
                <Link
                  href="/terms"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#F5F5F7] transition-opacity hover:opacity-80"
                >
                  <span>Terms of use</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#8E8E93]" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Right article body */}
          <article className="lg:col-span-8 xl:col-span-9 max-w-[760px] space-y-12">
            {/* Summary callout */}
            <div className="rounded-2xl border border-[#242428] bg-[#141414] p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#242428] bg-[#0A0A0A] text-[#F5F5F7]">
                  <Lock className="h-4 w-4" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                    No accounts, no trackers, no plaintext vault state
                  </p>
                  <p className="text-[13.5px] leading-relaxed text-[#8E8E93]">
                    Kova does not collect emails, passwords, KYC profiles, or
                    ad-tracking cookies. Sensitive vault figures are encrypted
                    in your browser before a transaction ever reaches BNB Chain.
                  </p>
                </div>
              </div>
            </div>

            {/* 01 */}
            <section id="encrypted-on-chain" className="scroll-mt-24 space-y-5">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  01
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Privacy by architecture: what stays encrypted on-chain
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Kova uses Zama FHEVM and confidential ERC-7984 tokens so your
                  numbers remain encrypted throughout storage and execution. The
                  following values are encrypted client-side in your browser
                  before leaving your device and stay encrypted on BNB Smart
                  Chain:
                </p>
                <ul className="space-y-2.5 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    Total vault balances and individual bucket allocations (
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      euint64
                    </code>
                    ).
                  </li>
                  <li>
                    Target split weights across buckets (
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      euint64[3]
                    </code>
                    ).
                  </li>
                  <li>
                    Blind rebalance drift thresholds and rebalance transfer
                    deltas.
                  </li>
                  <li>
                    Recurring Auto-Pay payout amounts and spend-only-profits
                    principal floors.
                  </li>
                </ul>
                <p>
                  On-chain access control is enforced by Zama ACL permissions (
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    FHE.allow
                  </code>
                  ). Only your vault owner wallet can request client-side
                  decryption by signing an EIP-712 authorization message. Kova
                  cannot read or decrypt your vault state.
                </p>
              </div>

              {/* Compact architecture matrix */}
              <div className="overflow-hidden rounded-2xl border border-[#242428] bg-[#141414]">
                <div className="border-b border-[#242428] px-5 py-3">
                  <p className="landing-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6E73]">
                    On-chain visibility boundary
                  </p>
                </div>
                <div className="divide-y divide-[#242428]">
                  {PRIVACY_MATRIX.map((row) => (
                    <div
                      key={row.field}
                      className="grid gap-1.5 px-5 py-3.5 sm:grid-cols-12 sm:items-baseline sm:gap-4"
                    >
                      <p className="text-[13px] font-medium text-[#F5F5F7] sm:col-span-4">
                        {row.field}
                      </p>
                      <p className="landing-mono text-[12px] text-[#8E8E93] sm:col-span-3 break-words">
                        {row.representation}
                      </p>
                      <p className="text-[12.5px] leading-relaxed text-[#8E8E93] sm:col-span-5">
                        {row.visibility}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 02 */}
            <section id="public-metadata" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  02
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Public blockchain metadata: what is visible on-chain
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  FHE hides encrypted state values, not the public EVM envelope
                  around a transaction. Anyone inspecting BNB Smart Chain or
                  BscScan can still see standard blockchain metadata, including:
                </p>
                <ul className="space-y-2.5 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    The wallet address that signs and broadcasts a transaction
                    (such as your wallet or a keeper wallet).
                  </li>
                  <li>
                    Block numbers, transaction timestamps, gas paid, and which
                    smart contract function was called.
                  </li>
                  <li>
                    Public ERC-20 wrap and unwrap amounts when converting
                    between{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      TestUSDC
                    </code>{" "}
                    and{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      cUSDC
                    </code>
                    , as well as Auto-Pay recipient addresses stored for payout
                    routing.
                  </li>
                  <li>
                    Metadata-safe contract events emitted as{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      VaultEvent(vaultHash, eventType, timestamp)
                    </code>
                    . These logs carry a pseudonymous hash, an event code, and a
                    timestamp. They contain zero token amounts, zero bucket
                    balances, and zero target weights.
                  </li>
                </ul>
                <p>
                  Because public blockchains are permanent, on-chain metadata
                  cannot be edited or deleted once mined.
                </p>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 03 */}
            <section id="telegram-bot" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  03
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Zero-leak Telegram bot (@KovaZAMAbot)
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Telegram notifications are strictly opt-in. When you choose to
                  receive vault alerts by messaging{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    @KovaZAMAbot
                  </code>{" "}
                  with{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    /link &lt;vaultHash&gt;
                  </code>
                  , the bot stores only one record:
                </p>
                <div className="rounded-xl border border-[#242428] bg-[#141414] px-4 py-3.5 landing-mono text-[12.5px] text-[#F5F5F7]">
                  vaultHash -&gt; Telegram chatId
                </div>
                <p>
                  The bot watches public{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    VaultEvent
                  </code>{" "}
                  logs and sends plain-English activity notifications to the
                  linked chat. It never stores plaintext wallet addresses,
                  encrypted or decrypted balances, split weights, drift
                  thresholds, or payout amounts.
                </p>
                <p>
                  Sending{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    /unlink
                  </code>{" "}
                  to{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    @KovaZAMAbot
                  </code>{" "}
                  deletes your{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    vaultHash -&gt; chatId
                  </code>{" "}
                  mapping immediately and stops all alerts.
                </p>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 04 */}
            <section id="browser-storage" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  04
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Client-side web app storage
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  The Kova web app uses standard browser storage (such as{" "}
                  <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                    localStorage
                  </code>{" "}
                  and in-memory session state) strictly to keep your interface
                  working smoothly. This includes your Public vs. Owner view
                  mode, wallet connection preferences, and local strategy drafts
                  before you encrypt and submit them.
                </p>
                <p>
                  That local state remains in your browser. Kova does not sell
                  browser state, run third-party advertising pixels, or share
                  behavioral analytics with ad networks.
                </p>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 05 */}
            <section id="third-party-providers" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  05
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Third-party RPC and relayer providers
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  When your browser submits encrypted inputs, reads chain state,
                  or requests FHE re-encryption, your requests pass through
                  infrastructure operated by third parties:
                </p>
                <ul className="space-y-2.5 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Your wallet provider
                    </strong>{" "}
                    and its configured BSC Testnet RPC endpoint, which receive
                    standard network metadata such as your IP address, user
                    agent, and signed RPC payloads.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Zama testnet relayer and gateway services
                    </strong>
                    , which process encrypted input proofs and EIP-712
                    re-encryption requests under their own network policies.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Telegram
                    </strong>
                    , if you opt into{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      @KovaZAMAbot
                    </code>
                    , which handles message delivery under Telegram&apos;s
                    privacy policy.
                  </li>
                </ul>
                <p>
                  If you want to reduce IP-level metadata exposure, you can use
                  a custom RPC endpoint in your wallet or connect through a VPN.
                </p>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 06 */}
            <section id="controls-and-contact" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  06
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Your controls and contact
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  You can revoke or clear every client-side and off-chain
                  permission directly without asking us:
                </p>
                <ul className="space-y-3 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Stop Telegram alerts.
                    </strong>{" "}
                    Send{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      /unlink
                    </code>{" "}
                    to{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      @KovaZAMAbot
                    </code>{" "}
                    to erase your{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      vaultHash -&gt; chatId
                    </code>{" "}
                    entry immediately.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Clear browser state.
                    </strong>{" "}
                    Disconnect your wallet and clear site data or{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      localStorage
                    </code>{" "}
                    in your browser settings to remove saved UI preferences and
                    drafts.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Revoke ERC-7984 operator permissions.
                    </strong>{" "}
                    Call{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      setOperator(vaultAddress, 0)
                    </code>{" "}
                    on the{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      ConfidentialUSDC
                    </code>{" "}
                    contract at any time to expire vault operator access.
                  </li>
                </ul>
                <p>
                  Questions or privacy reports regarding this hackathon build
                  can be submitted through the Kova open-source repository issue
                  tracker. We update this policy alongside protocol changes and
                  reflect any revision in the effective date at the top of this
                  page.
                </p>
              </div>
            </section>
          </article>
        </div>
      </main>

      <KovaFooter />
    </div>
  );
}
