import type { Metadata } from "next";
import { KovaNav } from "@/components/landing/KovaNav";
import { KovaFooter } from "@/components/landing/KovaFooter";
import { StatsDashboardClient } from "@/components/stats/StatsDashboardClient";

export const metadata: Metadata = {
  title: "Protocol Stats | Kova",
  description:
    "Live zero-leak protocol analytics for KovaVault v4 on BNB Smart Chain Testnet: aggregate shielded TVL, unique vaults, and encrypted actions.",
  alternates: { canonical: "/stats" },
};

export default function StatsPage() {
  return (
    <div className="landing-inter min-h-screen overflow-x-hidden bg-[#0A0A0A] text-[#F5F5F7] selection:bg-white/20 selection:text-white">
      <KovaNav />
      <StatsDashboardClient />
      <KovaFooter />
    </div>
  );
}
