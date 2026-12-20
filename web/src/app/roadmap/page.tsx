import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { KovaNav } from "@/components/landing/KovaNav";
import { KovaFooter } from "@/components/landing/KovaFooter";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Roadmap | Kova",
  description:
    "Kova protocol roadmap from live KovaVault v4 on BNB Smart Chain Testnet to external FHE audit, Mainnet launch, Confidential Yield, Kova MCP Server, and policy-bounded AI agent vaults.",
  alternates: {
    canonical: absoluteUrl("/roadmap"),
  },
  openGraph: {
    title: "Roadmap | Kova",
    description:
      "Kova protocol roadmap: KovaVault v4 on BSC Testnet, FHE Audit & Mainnet, Confidential Yield, Kova MCP Server, and Policy-Bounded AI Agent Vaults.",
    url: absoluteUrl("/roadmap"),
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Roadmap | Kova",
    description:
      "Kova protocol roadmap: KovaVault v4 on BSC Testnet, FHE Audit & Mainnet, Confidential Yield, Kova MCP Server, and Policy-Bounded AI Agent Vaults.",
  },
};

interface PhaseMilestone {
  readonly title: string;
  readonly detail: string;
  readonly done?: boolean;
}

interface RoadmapPhase {
  readonly id: string;
  readonly code: string;
  readonly window: string;
  readonly status: "Complete" | "Next" | "Planned";
  readonly title: string;
  readonly summary: string;
  readonly milestones: readonly PhaseMilestone[];
  readonly tags?: readonly string[];
}

const PHASES: readonly RoadmapPhase[] = [
  {
    id: "phase-1",
    code: "01",
    window: "Q4 2026",
    status: "Complete",
    title: "Confidential Vault Foundation",
    summary:
      "Core two-layer confidential vault protocol deployed live on BNB Smart Chain Testnet (Chain 97) with formal invariant verification and academic whitepaper.",
    milestones: [
      {
        title: "ERC-7984 Confidential Custody",
        detail:
          "Live ConfidentialUSDC (cUSDC) wrapper over TestUSDC with client-side Zama FHE encryption and EIP-712 owner re-encryption.",
        done: true,
      },
      {
        title: "Two-Layer KovaVault v4 Architecture",
        detail:
          "Unallocated Vault Cash plus up to 8 isolated encrypted strategy slots with exact equity conservation across allocate and deallocate.",
        done: true,
      },
      {
        title: "Branchless Homomorphic Rebalancing & Chainlink IF / ELSE",
        detail:
          "Constant-control-flow L-infinity drift checks and live Chainlink BNB/USD, BTC/USD, and ETH/USD feeds evaluated against encrypted triggers.",
        done: true,
      },
      {
        title: "Spend-Only-Profits, Auto-Pay & Zero-Leak Alerts",
        detail:
          "Encrypted principal floor guard, dual-source waterfall Auto-Pay, permissionless keeper bot, and @KovaZAMAbot keyed strictly by vaultHash.",
        done: true,
      },
      {
        title: "Verification, Whitepaper & GEO Readiness",
        detail:
          "18/18 Hardhat FHEVM unit and invariant tests, 6/6 frontend regression checks, 8-page academic whitepaper PDF, Fumadocs, and llms.txt.",
        done: true,
      },
    ],
  },
  {
    id: "phase-2",
    code: "02",
    window: "Q1 2027",
    status: "Next",
    title: "Security Audit, Batch Execution & Mainnet",
    summary:
      "Harden KovaVault for real user capital on BNB Smart Chain Mainnet with external FHE auditing and privacy-preserving swap batching.",
    milestones: [
      {
        title: "External EVM & FHE Security Audit",
        detail:
          "Independent audit of KovaVault v4, ConfidentialUSDC, and keeper executors covering HCU griefing, ACL scoping, and euint128 scaling paths.",
      },
      {
        title: "Per-Slot Keeper Permissions & Oracle Bounds",
        detail:
          "Granular per-slot permissionless automation flags plus explicit Chainlink staleness (updatedAt) and upper-bound validation.",
      },
      {
        title: "Batch-Netted Confidential DEX Rebalancing",
        detail:
          "Shielded batching router that nets encrypted rebalance deltas across vaults or executes aggregated PancakeSwap swaps without leaking individual size.",
      },
      {
        title: "BNB Smart Chain Mainnet Guarded Launch",
        detail:
          "Deploy audited KovaVault and ERC-7984 cUSDC / cUSDT wrappers on Chain 56 with initial TVL caps and a public bug bounty.",
      },
    ],
  },
  {
    id: "phase-3",
    code: "03",
    window: "Q2 2027",
    status: "Planned",
    title: "Confidential Yield, AI Copilot & Kova MCP Server",
    summary:
      "Turn idle Vault Cash into productive shielded yield and bring natural-language, privacy-safe vault management to Claude, ChatGPT, and custom agents.",
    milestones: [
      {
        title: "Kova MCP Server (@kova/mcp-server)",
        detail:
          "Official Model Context Protocol server exposing structured tools so AI clients can inspect vault metadata, simulate backtests, and prepare unsigned FHE transactions without ever touching private keys or plaintext balances.",
      },
      {
        title: "Confidential AI Strategy Copilot",
        detail:
          "Natural-language builder inside /app translating plain-English portfolio and payment rules into validated 10,000 bps weights, Chainlink IF / ELSE triggers, and Auto-Pay configs.",
      },
      {
        title: "ERC-7984 Pooled Yield Adapters",
        detail:
          "Connect shielded Vault Cash and Savings buckets to audited BNB Chain lending and staking venues (Venus, Lista, PancakeSwap LP) while keeping individual positions hidden.",
      },
      {
        title: "Multi-Asset Wrappers & Multi-Condition Rules",
        detail:
          "Expand to ERC-7984 cBNB, cBTCB, cETH, and cUSDT wrappers alongside compound AND / OR encrypted rules, trailing FHE stop-losses, and encrypted DCA.",
      },
    ],
    tags: [
      "kova_get_vault_summary",
      "kova_build_strategy_draft",
      "kova_simulate_backtest",
      "kova_prepare_fhe_tx",
      "kova_check_automation",
      "kova_subscribe_alerts",
    ],
  },
  {
    id: "phase-4",
    code: "04",
    window: "Q3 to Q4 2027",
    status: "Planned",
    title: "Agentic Vaults, Developer SDK & Multi-Chain",
    summary:
      "Establish Kova as the default confidential treasury and FHE-guarded AI agent execution layer across FHEVM-enabled chains.",
    milestones: [
      {
        title: "Policy-Bounded Autonomous AI Agents",
        detail:
          "Delegate scoped rebalance and allocation rights to AI trading agents under on-chain FHE guardrails (encrypted spend caps and Spend-Only-Profits floors) that provably cannot breach principal.",
      },
      {
        title: "Open-Source @kova/sdk",
        detail:
          "TypeScript and Solidity SDK enabling DAOs, AI agent frameworks, payroll apps, and wallets to embed encrypted salary splits and blind rebalancing.",
      },
      {
        title: "Institutional & DAO Multi-Sig Treasuries",
        detail:
          "Safe multi-sig vault ownership with role-based EIP-712 viewing keys so auditors and finance teams can verify solvency without public exposure.",
      },
      {
        title: "Cross-Chain FHEVM & Webhook Alerts",
        detail:
          "Expand zero-leak vaultHash alerts to Discord, Slack, and mobile push while deploying Kova across additional Zama FHEVM networks.",
      },
    ],
  },
] as const;

export default function RoadmapPage() {
  return (
    <div className="landing-inter min-h-screen overflow-x-hidden bg-[#0A0A0A] text-[#F5F5F7] selection:bg-white/20 selection:text-white">
      <KovaNav />

      <main className="mx-auto max-w-[1200px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
        {/* Top Header */}
        <div className="border-b border-[#242428] pb-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[13px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Kova</span>
            </Link>

            <div className="flex items-center gap-2.5 text-[12px] landing-mono text-[#8E8E93]">
              <span className="rounded-full border border-[#242428] bg-[#141414] px-3 py-1 text-[#F5F5F7]">
                Live: KovaVault v4
              </span>
              <span className="hidden sm:inline-block rounded-full border border-[#242428] bg-[#141414] px-3 py-1">
                Q4 2026 to Q4 2027
              </span>
            </div>
          </div>

          <div className="mt-8 max-w-[760px]">
            <p className="landing-mono text-[11px] uppercase tracking-[0.14em] text-[#FA7029]">
              Protocol Roadmap
            </p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] text-[#F5F5F7] sm:text-[46px]">
              From live FHE testnet to agentic confidential finance.
            </h1>
            <p className="mt-4 text-[15.5px] leading-[1.65] text-[#8E8E93]">
              Phase 1 is already live on BNB Smart Chain Testnet with 18/18
              Hardhat FHEVM invariant tests and an 8-page protocol whitepaper.
              Below is our engineering path to audited mainnet, shielded yield,
              the Kova MCP Server, and policy-bounded AI agent vaults.
            </p>
          </div>
        </div>

        {/* Main 2-Column Layout */}
        <div className="mt-12 grid grid-cols-1 gap-8 sm:gap-12 lg:grid-cols-12">
          {/* Left Sticky Index */}
          <aside className="min-w-0 lg:col-span-4 xl:col-span-3">
            <div className="space-y-6 lg:sticky lg:top-24">
              <nav
                aria-label="Roadmap phases"
                className="rounded-2xl border border-[#242428] bg-[#141414] p-5"
              >
                <p className="landing-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6E73]">
                  Phases
                </p>
                <ol className="mt-4 space-y-3">
                  {PHASES.map((phase) => (
                    <li key={phase.id}>
                      <a
                        href={`#${phase.id}`}
                        className="group flex items-baseline justify-between gap-2 text-[13px] leading-snug text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
                      >
                        <span className="flex items-baseline gap-2.5 min-w-0">
                          <span className="landing-mono text-[11px] text-[#6E6E73] group-hover:text-[#FA7029]">
                            {phase.code}
                          </span>
                          <span className="truncate">{phase.title}</span>
                        </span>
                        <span
                          className={`landing-mono text-[10px] shrink-0 ${
                            phase.status === "Complete"
                              ? "text-[#FA7029]"
                              : "text-[#6E6E73]"
                          }`}
                        >
                          {phase.window}
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>

              <div className="rounded-2xl border border-[#242428] bg-[#141414] p-5 space-y-3">
                <p className="landing-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6E73]">
                  Protocol Proof
                </p>
                <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                  Read the formal equations behind Branchless Homomorphic
                  Portfolio Execution or test KovaVault v4 live.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <a
                    href="/Kova-Whitepaper.pdf"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-between rounded-xl border border-[#242428] bg-[#0F0F10] px-3.5 py-2 text-[13px] font-medium text-[#F5F5F7] transition-colors hover:border-[#3A3A3F]"
                  >
                    <span>Whitepaper (PDF)</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#8E8E93]" />
                  </a>
                  <Link
                    href="/app"
                    className="inline-flex items-center justify-between rounded-xl bg-[#F5F5F7] px-3.5 py-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-white"
                  >
                    <span>Open Vault App</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Phase Cards */}
          <div className="min-w-0 space-y-8 lg:col-span-8 xl:col-span-9">
            {PHASES.map((phase) => (
              <section
                key={phase.id}
                id={phase.id}
                className="min-w-0 scroll-mt-24 rounded-2xl border border-[#242428] bg-[#141414] p-5 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="landing-mono text-[12px] font-medium text-[#FA7029]">
                      Phase {phase.code}
                    </span>
                    <span className="text-[#3A3A3F]">/</span>
                    <span className="landing-mono text-[12px] text-[#8E8E93]">
                      {phase.window}
                    </span>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 landing-mono text-[11px] ${
                      phase.status === "Complete"
                        ? "border-[#FA7029]/40 bg-[#FA7029]/10 text-[#FA7029]"
                        : phase.status === "Next"
                          ? "border-[#3A3A3F] bg-[#1C1C20] text-[#F5F5F7]"
                          : "border-[#242428] bg-[#0F0F10] text-[#8E8E93]"
                    }`}
                  >
                    {phase.status}
                  </span>
                </div>

                <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7] sm:text-[26px]">
                  {phase.title}
                </h2>
                <p className="mt-2 text-[14.5px] leading-[1.65] text-[#8E8E93]">
                  {phase.summary}
                </p>

                <div className="mt-6 divide-y divide-[#232326] border-t border-[#232326]">
                  {phase.milestones.map((item) => (
                    <div
                      key={item.title}
                      className="flex items-start gap-3.5 py-4"
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          item.done
                            ? "border-[#FA7029]/50 bg-[#FA7029]/15 text-[#FA7029]"
                            : "border-[#2E2E34] bg-[#0F0F10] text-[#6E6E73]"
                        }`}
                      >
                        {item.done ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#6E6E73]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-medium text-[#F5F5F7]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[13.5px] leading-[1.6] text-[#8E8E93]">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {phase.tags && phase.tags.length > 0 && (
                  <div className="mt-4 border-t border-[#232326] pt-4">
                    <p className="landing-mono text-[11px] uppercase tracking-[0.1em] text-[#6E6E73]">
                      Planned MCP Server Tool Surface
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {phase.tags.map((tool) => (
                        <span
                          key={tool}
                          className="max-w-full break-all sm:break-normal rounded-lg border border-[#242428] bg-[#0F0F10] px-2.5 py-1 landing-mono text-[11px] sm:text-[11.5px] text-[#D4D4D8]"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>

      <KovaFooter />
    </div>
  );
}
