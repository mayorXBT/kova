"use client";

import React, { createContext, useContext, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { wagmiConfig } from "@/lib/wagmi";

export type PrivacyViewMode = "public" | "owner";

interface PrivacyViewContextValue {
  mode: PrivacyViewMode;
  setMode: (mode: PrivacyViewMode) => void;
  toggleMode: () => void;
}

const PrivacyViewContext = createContext<PrivacyViewContextValue | null>(null);

export function usePrivacyView(): PrivacyViewContextValue {
  const ctx = useContext(PrivacyViewContext);
  if (!ctx) {
    throw new Error("usePrivacyView must be used within Providers");
  }
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [mode, setMode] = useState<PrivacyViewMode>("owner");

  const toggleMode = () => {
    setMode((prev) => (prev === "owner" ? "public" : "owner"));
  };

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <PrivacyViewContext.Provider value={{ mode, setMode, toggleMode }}>
          {children}
        </PrivacyViewContext.Provider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
