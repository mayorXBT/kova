import type { Metadata } from "next";
import { KovaNav } from "@/components/landing/KovaNav";
import { KovaFooter } from "@/components/landing/KovaFooter";
import { BrandAssetsClient } from "@/components/brand/BrandAssetsClient";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Kova: Brand Assets",
  description:
    "Official Kova logos, Key Squircle marks, obsidian color tokens, and typography guidelines.",
  alternates: {
    canonical: absoluteUrl("/assets"),
  },
  openGraph: {
    title: "Kova: Brand Assets",
    description:
      "Official Kova logos, Key Squircle marks, obsidian color tokens, and typography guidelines.",
    url: absoluteUrl("/assets"),
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kova: Brand Assets",
    description:
      "Official Kova logos, Key Squircle marks, obsidian color tokens, and typography guidelines.",
  },
};

export default function BrandAssetsPage() {
  return (
    <div className="landing-inter min-h-screen bg-[#0A0A0A] text-[#F5F5F7] selection:bg-white/20 selection:text-white">
      <KovaNav />
      <BrandAssetsClient />
      <KovaFooter />
    </div>
  );
}
