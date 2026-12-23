"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { PreferenceApplier } from "@/components/shared/preference-applier";
import { ApiError, isTransientError } from "@/lib/api";
import { apiBaseUrl } from "@/lib/api-url";

/**
 * Reads retry while the problem is temporary: the free API host sleeps after 15 idle minutes and
 * answers 502/503 or drops the connection while it wakes (up to about a minute). Four retries with
 * growing waits (1, 2, 4, 8 s) plus the API client's own quick retry ride out most of that. Errors
 * that won't fix themselves (401, 403, 404, 422) are shown straight away.
 */
function shouldRetry(failureCount: number, error: unknown) {
  if (isTransientError(error)) return failureCount < 4;
  if (error instanceof ApiError && error.status < 500) return false;
  return failureCount < 1; // anything else (for example a Supabase read error): once, as before
}

const WAKE_KEY = "tacit.api-wake";
const WAKE_EVERY_MS = 5 * 60_000;

/**
 * Starts waking the API as soon as any page opens (landing, sign-in), so it is usually awake by
 * the time a signed-in page asks it for data. One small GET /health, at most every 5 minutes per tab.
 */
function useWakeApi() {
  useEffect(() => {
    try {
      const last = Number(sessionStorage.getItem(WAKE_KEY) ?? 0);
      if (Date.now() - last < WAKE_EVERY_MS) return;
      sessionStorage.setItem(WAKE_KEY, String(Date.now()));
    } catch {
      // Storage blocked: still send the ping.
    }
    fetch(`${apiBaseUrl()}/health`, { cache: "no-store" }).catch(() => {});
  }, []);
}

export function Providers({ children }: { children: ReactNode }) {
  useWakeApi();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Fresh for 30 s, kept in memory for 10 min so going back to a page renders at once from
          // cache while it refetches. Focus refetches only stale queries (the default).
          queries: {
            staleTime: 30_000,
            gcTime: 10 * 60_000,
            retry: shouldRetry,
            retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
          },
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
