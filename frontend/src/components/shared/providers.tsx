"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { PreferenceApplier } from "@/components/shared/preference-applier";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Fresh for 30 s, kept in memory for 10 min so going back to a page renders at once from
          // cache while it refetches. Focus refetches only stale queries (the default).
          queries: { staleTime: 30_000, gcTime: 10 * 60_000, retry: 1 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <PreferenceApplier />
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
