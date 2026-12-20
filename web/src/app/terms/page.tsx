import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ShieldAlert } from "lucide-react";
import { KovaNav } from "@/components/landing/KovaNav";
import { KovaFooter } from "@/components/landing/KovaFooter";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Terms of Use | Kova",
  description:
    "Terms of Use for the Kova confidential vault interface and non-custodial smart contracts on BNB Smart Chain Testnet.",
  alternates: {
    canonical: absoluteUrl("/terms"),
  },
  openGraph: {
    title: "Terms of Use | Kova",
    description:
      "Terms of Use for the Kova confidential vault interface and non-custodial smart contracts on BNB Smart Chain Testnet.",
    url: absoluteUrl("/terms"),
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Use | Kova",
    description:
      "Terms of Use for the Kova confidential vault interface and non-custodial smart contracts on BNB Smart Chain Testnet.",
  },
};

interface SectionItem {
  readonly id: string;
  readonly code: string;
  readonly title: string;
}

const SECTIONS: readonly SectionItem[] = [
  { id: "overview", code: "01", title: "Overview and non-custodial nature" },
  { id: "testnet-notice", code: "02", title: "Testnet and experimental software" },
  { id: "user-responsibilities", code: "03", title: "User responsibilities" },
  { id: "fhe-contract-risks", code: "04", title: "Encrypted computation and contract risks" },
  { id: "prohibited-use", code: "05", title: "Prohibited use and compliance" },
  { id: "third-party-infrastructure", code: "06", title: "Third-party infrastructure" },
  { id: "liability-and-updates", code: "07", title: "Limitation of liability and updates" },
] as const;

export default function TermsPage() {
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
                BSC Testnet (chainId: 97)
              </span>
            </div>
          </div>

          <div className="mt-8 max-w-[740px]">
            <p className="landing-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8E93]">
              Legal / Protocol Terms
            </p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#F5F5F7] sm:text-[44px]">
              Terms of use
            </h1>
            <p className="mt-4 text-[15.5px] leading-[1.65] text-[#8E8E93]">
              These terms govern your access to the Kova web interface and your
              interaction with the Kova smart contracts on BNB Smart Chain
              Testnet. By connecting a wallet or submitting a transaction, you
              agree to these terms.
            </p>
          </div>
        </div>

        {/* Main 2-column layout */}
        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          {/* Left sticky index */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="lg:sticky lg:top-24 space-y-6">
              <nav
                aria-label="Terms of use sections"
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
                  Read how Kova encrypts balances on-chain and what public
                  blockchain metadata remains visible.
                </p>
                <Link
                  href="/privacy"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#F5F5F7] transition-opacity hover:opacity-80"
                >
                  <span>Privacy policy</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#8E8E93]" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Right article body */}
          <article className="lg:col-span-8 xl:col-span-9 max-w-[760px] space-y-12">
            {/* Testnet banner callout */}
            <div className="rounded-2xl border border-[#242428] bg-[#141414] p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#242428] bg-[#0A0A0A] text-[#F5F5F7]">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                    Testnet deployment notice
                  </p>
                  <p className="text-[13.5px] leading-relaxed text-[#8E8E93]">
                    Kova runs on BNB Smart Chain Testnet (
                    <code className="landing-mono text-[12px] text-[#F5F5F7]">
                      chainId: 97
                    </code>
                    ) for the BNB Privacy Hackathon. Only use testnet funds (
                    <code className="landing-mono text-[12px] text-[#F5F5F7]">
                      TestUSDC
                    </code>
                    ,{" "}
                    <code className="landing-mono text-[12px] text-[#F5F5F7]">
                      cUSDC
                    </code>
                    , and tBNB). Do not send mainnet assets to any testnet
                    contract address.
                  </p>
                </div>
              </div>
            </div>

            {/* 01 */}
            <section id="overview" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  01
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Overview and non-custodial nature
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Kova is open-source, non-custodial smart contract software
                  consisting of{" "}
                  <code className="landing-mono text-[13px] text-[#F5F5F7]">
                    KovaVault
                  </code>{" "}
                  and{" "}
                  <code className="landing-mono text-[13px] text-[#F5F5F7]">
                    ConfidentialUSDC
                  </code>{" "}
                  deployed on BNB Smart Chain Testnet, paired with a client-side
                  web interface and an optional notification bot.
                </p>
                <p>
                  Kova is not a bank, custodian, broker, money transmitter, or
                  fiduciary. The Kova contributors never hold your private keys,
                  never take custody of your tokens, cannot move funds outside
                  the rules you sign on-chain, and cannot decrypt your encrypted
                  vault balances or strategy parameters.
                </p>
                <p>
                  Every deposit, withdrawal, allocation split, rebalance, and
                  Auto-Pay execution happens directly between your wallet, your
                  authorized keeper address if you set one, and the smart
                  contracts on BNB Smart Chain.
                </p>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 02 */}
            <section id="testnet-notice" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  02
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Testnet and experimental software
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Kova is currently deployed for the BNB Privacy Hackathon on
                  BSC Testnet (
                  <code className="landing-mono text-[13px] text-[#F5F5F7]">
                    chainId: 97
                  </code>
                  ). The protocol uses test tokens (
                  <code className="landing-mono text-[13px] text-[#F5F5F7]">
                    TestUSDC
                  </code>{" "}
                  and wrapped confidential{" "}
                  <code className="landing-mono text-[13px] text-[#F5F5F7]">
                    cUSDC
                  </code>
                  ) that have no real-world monetary value and cannot be
                  redeemed for fiat currency or mainnet assets.
                </p>
                <p>
                  The smart contracts, web interface, and alert bot are
                  experimental software provided &quot;as is&quot; and &quot;as
                  available&quot; without warranties of any kind, whether
                  express, implied, or statutory. Testnet state may be reset,
                  contracts may be redeployed, and features may change or stop
                  working at any time without notice.
                </p>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 03 */}
            <section id="user-responsibilities" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  03
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  User responsibilities
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Because Kova is non-custodial, you are solely responsible for
                  your wallet, your signing environment, and the rules you write
                  to your vault. Specifically, you are responsible for:
                </p>
                <ul className="space-y-3 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Wallet and key security.
                    </strong>{" "}
                    Protecting your seed phrase, private keys, hardware wallet,
                    and EIP-712 decryption signatures. Lost keys cannot be
                    recovered by Kova.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Transaction verification.
                    </strong>{" "}
                    Checking contract addresses, network chain ID (
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      97
                    </code>
                    ), operator allowances, and transaction prompts before
                    signing.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Vault rule configuration.
                    </strong>{" "}
                    Setting valid bucket split weights, drift thresholds,
                    principal floors, and cadence intervals. Encrypted inputs
                    cannot be inspected by the protocol for human error once
                    submitted.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Keeper and Auto-Pay addresses.
                    </strong>{" "}
                    Verifying every keeper address you authorize to trigger
                    rebalances and every Auto-Pay recipient address you add.
                    On-chain transfers are final and irreversible.
                  </li>
                </ul>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 04 */}
            <section id="fhe-contract-risks" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  04
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Encrypted computation and smart contract risks
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Kova relies on Fully Homomorphic Encryption (FHE) via Zama
                  FHEVM and the ERC-7984 confidential token standard. Using
                  encrypted smart contracts carries technical risks beyond
                  standard EVM protocols:
                </p>
                <div className="grid gap-3 sm:grid-cols-2 pt-1">
                  <div className="rounded-xl border border-[#242428] bg-[#141414] p-4 space-y-1.5">
                    <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                      FHEVM coprocessor availability
                    </p>
                    <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                      Encrypted arithmetic, input proof verification, and
                      user-side decryption depend on the Zama coprocessor, KMS,
                      and relayer. Downtime or testnet upgrades can delay or
                      block vault operations and balance decryption.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#242428] bg-[#141414] p-4 space-y-1.5">
                    <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                      ERC-7984 wrapping and unwrapping
                    </p>
                    <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                      Moving between public{" "}
                      <code className="landing-mono text-[12px] text-[#F5F5F7]">
                        TestUSDC
                      </code>{" "}
                      and confidential{" "}
                      <code className="landing-mono text-[12px] text-[#F5F5F7]">
                        cUSDC
                      </code>{" "}
                      uses operator permissions and encrypted transfers. Bugs in
                      wrapper contracts or operator expiry settings may cause
                      calls to revert.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#242428] bg-[#141414] p-4 space-y-1.5">
                    <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                      Gas and HCU execution limits
                    </p>
                    <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                      Homomorphic operations consume Homomorphic Computation
                      Units (HCU) in addition to EVM gas. Complex multi-bucket
                      rebalances or Auto-Pay batches can fail if network gas
                      limits or per-transaction HCU caps are exceeded.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#242428] bg-[#141414] p-4 space-y-1.5">
                    <p className="text-[13.5px] font-medium text-[#F5F5F7]">
                      Blockchain finality and audits
                    </p>
                    <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                      Chain reorganizations, RPC lag, and unaudited hackathon
                      code can cause unexpected behavior. Do not rely on Kova
                      for production treasury operations without an independent
                      security audit.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 05 */}
            <section id="prohibited-use" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  05
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Prohibited use and compliance
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  You are responsible for following the laws and regulations
                  that apply in your jurisdiction. You may not use the Kova
                  interface, contracts, or bot to:
                </p>
                <ul className="space-y-2.5 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    Conduct unlawful activity, money laundering, terrorist
                    financing, or fraud.
                  </li>
                  <li>
                    Evade economic sanctions or interact from sanctioned
                    jurisdictions or restricted wallet addresses where
                    prohibited by applicable law.
                  </li>
                  <li>
                    Attack, probe, overload, or exploit the Kova web app,
                    Telegram bot, RPC endpoints, or FHEVM relayer
                    infrastructure.
                  </li>
                  <li>
                    Impersonate Kova or misrepresent the testnet deployment as
                    an audited mainnet financial product.
                  </li>
                </ul>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 06 */}
            <section id="third-party-infrastructure" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  06
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Third-party infrastructure
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  Kova connects to independent networks and services that we do
                  not own or control. Your use of those services is subject to
                  their own terms and availability:
                </p>
                <ul className="space-y-2.5 pl-5 list-disc marker:text-[#6E6E73]">
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      BNB Smart Chain Testnet RPCs and explorers
                    </strong>{" "}
                    (such as BscScan Testnet) for broadcasting transactions and
                    reading on-chain state.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Zama Protocol coprocessor, KMS, and relayer
                    </strong>{" "}
                    for FHE computation, proof verification, and client-side
                    re-encryption.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Wallet providers
                    </strong>{" "}
                    (browser extensions, mobile wallets, or hardware signers)
                    that manage your keys and sign transactions.
                  </li>
                  <li>
                    <strong className="font-medium text-[#F5F5F7]">
                      Telegram Messenger
                    </strong>{" "}
                    for delivering optional zero-leak alerts through{" "}
                    <code className="landing-mono text-[12.5px] text-[#F5F5F7]">
                      @KovaZAMAbot
                    </code>
                    .
                  </li>
                </ul>
              </div>
            </section>

            <hr className="border-[#242428]" />

            {/* 07 */}
            <section id="liability-and-updates" className="scroll-mt-24 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="landing-mono text-[12px] text-[#6E6E73]">
                  07
                </span>
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#F5F5F7]">
                  Limitation of liability and updates
                </h2>
              </div>
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#8E8E93]">
                <p>
                  To the fullest extent permitted by law, the Kova contributors
                  and maintainers are not liable for any direct, indirect,
                  incidental, special, or consequential damages resulting from
                  your use of the Kova interface, smart contracts, or Telegram
                  bot. That includes smart contract bugs, FHEVM downtime,
                  misconfigured vault rules, lost keys, failed transactions, or
                  third-party service outages.
                </p>
                <p>
                  We may update these terms as the protocol evolves or moves
                  beyond testnet. When we make changes, we will update the
                  effective date at the top of this page. Continuing to use the
                  Kova interface after an update means you accept the revised
                  terms.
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
