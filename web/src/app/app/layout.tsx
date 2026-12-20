import type { Metadata } from "next";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Vault App | Kova",
  description:
    "Launch the Kova confidential vault on BNB Smart Chain Testnet. Wrap TestUSDC to ERC-7984 cUSDC, deposit Vault Cash, fund up to 8 encrypted strategies, and automate Chainlink IF/ELSE rebalancing.",
  alternates: {
    canonical: absoluteUrl("/app"),
  },
  openGraph: {
    title: "Kova Vault App: Confidential Automated Vaults on BNB Chain",
    description:
      "Deposit encrypted Vault Cash, run up to 8 private strategies with Chainlink IF/ELSE rules, and automate Spend-Only-Profits Auto-Pay on BSC Testnet.",
    url: absoluteUrl("/app"),
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kova Vault App: Confidential Automated Vaults on BNB Chain",
    description:
      "Deposit encrypted Vault Cash, run up to 8 private strategies with Chainlink IF/ELSE rules, and automate Spend-Only-Profits Auto-Pay on BSC Testnet.",
  },
};

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
