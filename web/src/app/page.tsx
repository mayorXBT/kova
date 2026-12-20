"use client";

import React, { useState } from "react";
import type { PrivacyViewMode } from "@/components/Providers";
import { KovaNav } from "@/components/landing/KovaNav";
import { KovaHeroShowcase } from "@/components/landing/KovaHeroShowcase";
import { KovaFeatureSections } from "@/components/landing/KovaFeatureSections";
import { KovaFooter } from "@/components/landing/KovaFooter";

export default function LandingPage() {
  const [previewMode, setPreviewMode] = useState<PrivacyViewMode>("owner");

  return (
    <div className="landing-inter min-h-screen bg-[#0A0A0A] text-white selection:bg-[#FA7029]/30 selection:text-white">
      <KovaNav />
      <main>
        <KovaHeroShowcase mode={previewMode} onModeChange={setPreviewMode} />
        <KovaFeatureSections mode={previewMode} onModeChange={setPreviewMode} />
      </main>
      <KovaFooter />
    </div>
  );
}
