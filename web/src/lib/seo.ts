export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://kova.ghoste.trade"
).replace(/\/+$/, "");

export const SITE_NAME = "Kova";
export const SITE_TAGLINE = "Private Vault Autopilot on BNB Chain";
export const SITE_DESCRIPTION =
  "Confidential automated vaults and private payments on BNB Chain. Encrypt balances, target weights, Chainlink IF/ELSE triggers, and recurring auto-pay with Zama FHEVM and ERC-7984.";

export const SITE_KEYWORDS = [
  "Kova",
  "Kova Vault",
  "KovaVault",
  "confidential DeFi",
  "private vault autopilot",
  "Zama FHEVM",
  "Fully Homomorphic Encryption DeFi",
  "ERC-7984",
  "Confidential USDC",
  "cUSDC",
  "BNB Chain privacy",
  "BSC Testnet FHE",
  "blind rebalancing",
  "MEV-resistant rebalancing",
  "private salary splitter",
  "spend only profits",
  "encrypted Chainlink IF ELSE",
  "zero-leak Telegram alerts",
  "Ghoste Trade Labs",
];

export function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export const KOVA_FAQ_ITEMS = [
  {
    question: "What is Kova?",
    answer:
      "Kova is a non-custodial confidential vault protocol on BNB Smart Chain powered by Zama FHEVM and ERC-7984 (cUSDC). It lets users deposit encrypted Vault Cash, allocate across up to 8 isolated strategies, run blind keeper-triggered rebalancing with encrypted Chainlink IF/ELSE rules, and automate principal-guarded recurring payments without exposing balances or rules on-chain.",
  },
  {
    question: "How does Kova keep balances and strategy weights private on a public blockchain?",
    answer:
      "Every balance, bucket allocation, target weight vector, drift threshold, oracle trigger price, auto-pay amount, and principal floor is stored on-chain as a 64-bit Zama FHE ciphertext (euint64). Smart contract logic executes directly over ciphertexts using branchless FHE.select operations, so neither block explorers nor keepers can read plaintext numbers or see whether a rebalance fired.",
  },
  {
    question: "What is Kova's two-layer Vault Cash and Multi-Strategy architecture?",
    answer:
      "In KovaVault v4, deposits land first in encrypted unallocated Vault Cash rather than automatically entering a strategy. From Vault Cash, owners can allocate custom encrypted amounts into up to 8 independent strategy slots and pull funds back to Vault Cash at any time while keeping total equity conserved.",
  },
  {
    question: "How do encrypted Chainlink IF/ELSE rules work in Kova?",
    answer:
      "Each strategy slot can bind to a live Chainlink price feed (BNB/USD, BTC/USD, or ETH/USD) with an encrypted USD-cent trigger price and an encrypted ELSE fallback weight vector. On rebalance, KovaVault compares the live oracle price against the encrypted trigger homomorphically via FHE.gt or FHE.lt and selects between IF and ELSE weights via FHE.select without revealing the trigger or active branch.",
  },
  {
    question: "How does Spend-Only-Profits protect principal during Auto-Pay and withdrawals?",
    answer:
      "When Spend-Only-Profits is enabled, the owner commits an encrypted principal floor on-chain. On every withdrawal or recurring Auto-Pay execution, KovaVault computes spendable profit homomorphically as max(0, TotalEquity - PrincipalFloor) and transfers zero encrypted cUSDC silently if the request exceeds available profit.",
  },
  {
    question: "What do Kova's zero-leak Telegram alerts reveal?",
    answer:
      "KovaVault emits only a single uniform VaultEvent(vaultHash, eventType, timestamp) log with a keccak256 domain-separated vaultHash. The Telegram alert bot (@KovaZAMAbot) never holds decryption keys and never sees balances, weights, or payout amounts.",
  },
] as const;

export function buildRootJsonLd() {
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Ghoste Trade Labs",
    alternateName: "Kova",
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/icon.svg"),
    },
    founder: {
      "@type": "Person",
      name: "Mayor Zeke",
      email: "mailto:mayor@ghoste.trade",
    },
    sameAs: ["https://ghoste.trade", "https://t.me/KovaZAMAbot"],
    description:
      "Ghoste Trade Labs (Colosseum privacy track winner) builds confidential on-chain finance protocols including Kova on BNB Chain.",
  };

  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: "Kova: Private Vault Autopilot",
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    publisher: { "@id": `${SITE_URL}/#organization` },
    inLanguage: "en-US",
  };

  const softwareApp = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#software`,
    name: "Kova",
    alternateName: "KovaVault v4",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: absoluteUrl("/app"),
    softwareVersion: "4.0",
    description: SITE_DESCRIPTION,
    author: { "@id": `${SITE_URL}/#organization` },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    featureList: [
      "ERC-7984 Confidential USDC (cUSDC) custody",
      "Two-layer Vault Cash and up to 8 isolated encrypted strategies",
      "Branchless Homomorphic Portfolio Execution (BHPE) blind rebalancing",
      "Encrypted Chainlink IF/ELSE conditional price triggers (BNB/USD, BTC/USD, ETH/USD)",
      "Spend-Only-Profits principal floor guard",
      "Dual-source waterfall encrypted Auto-Pay",
      "Zero-leak VaultEvent Telegram notifications (@KovaZAMAbot)",
    ],
  };

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${SITE_URL}/#faq`,
    mainEntity: KOVA_FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return [organization, website, softwareApp, faqPage];
}

export function buildDocJsonLd(params: {
  title: string;
  description: string;
  href: string;
  groupLabel: string;
}) {
  const url = absoluteUrl(params.href);
  const article = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: params.title,
    description: params.description,
    url,
    author: {
      "@type": "Person",
      name: "Mayor Zeke",
      email: "mailto:mayor@ghoste.trade",
    },
    publisher: {
      "@type": "Organization",
      name: "Ghoste Trade Labs",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/icon.svg"),
      },
    },
    inLanguage: "en-US",
    articleSection: params.groupLabel,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Documentation",
        item: absoluteUrl("/docs"),
      },
      ...(params.href !== "/docs"
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: params.title,
              item: url,
            },
          ]
        : []),
    ],
  };

  return [article, breadcrumb];
}
