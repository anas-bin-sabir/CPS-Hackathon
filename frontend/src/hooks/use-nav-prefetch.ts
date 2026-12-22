"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import type { ShellSection } from "@/components/shared/nav-config";
import { adminQueries, EMPTY_AUDIT_FILTERS } from "@/hooks/use-admin-data";
import { doctorQueries } from "@/hooks/use-doctor-data";
import { pictogramsQuery } from "@/hooks/use-pictograms";
import { mySummariesQuery, summaryQuery } from "@/hooks/use-summary";
import { getSupabase } from "@/lib/supabase";
import { useInputSession } from "@/store/session";

// Warms the react-query cache for a sidebar destination, so the page renders from cache instead of
// a skeleton. Only list reads that the page would make anyway, through the same RLS-checked
// queries. A doctor's single summary is never prefetched: opening one writes an audit entry.
// prefetchQuery skips data that is still fresh and never throws.

/** The admin dashboard opens on this range (its initial `days` state). */
const ADMIN_DASHBOARD_DAYS = 30;

async function signedInUserId(): Promise<string | undefined> {
  try {
    const { data } = await getSupabase().auth.getSession();
    return data.session?.user.id;
  } catch {
    return undefined;
  }
}

async function prefetchRoute(qc: QueryClient, section: ShellSection, href: string) {
  const userId = await signedInUserId();
  if (!userId) return;
  const jobs: Promise<void>[] = [];

  if (section === "admin") {
    switch (href) {
      case "/admin/dashboard":
        jobs.push(qc.prefetchQuery(adminQueries.stats(ADMIN_DASHBOARD_DAYS)));
        break;
      case "/admin/users":
        jobs.push(qc.prefetchQuery(adminQueries.profiles()), qc.prefetchQuery(adminQueries.assignments()));
        break;
      case "/admin/approvals":
        jobs.push(qc.prefetchQuery(adminQueries.profiles()));
        break;
      case "/admin/pictograms":
        jobs.push(qc.prefetchQuery(adminQueries.pictograms()));
        break;
      case "/admin/audit":
        jobs.push(qc.prefetchQuery(adminQueries.audit(EMPTY_AUDIT_FILTERS)), qc.prefetchQuery(adminQueries.profiles()));
        break;
    }
  } else if (section === "doctor") {
    switch (href) {
      case "/dashboard":
        jobs.push(qc.prefetchQuery(doctorQueries.queue()));
        break;
      case "/patients":
        jobs.push(qc.prefetchQuery(doctorQueries.patients(userId)));
        break;
    }
  } else {
    switch (href) {
      case "/communicate":
      case "/pictograms":
        jobs.push(qc.prefetchQuery(pictogramsQuery()));
        break;
      case "/symptoms": {
        const current = useInputSession.getState().summaryId;
        if (current) jobs.push(qc.prefetchQuery(summaryQuery(current)));
        break;
      }
      case "/history":
        jobs.push(qc.prefetchQuery(mySummariesQuery(userId)));
        break;
    }
  }
  await Promise.all(jobs);
}

/** The page a user of each area most likely opens next, warmed once when the browser is idle. */
const LIKELY_NEXT: Record<ShellSection, string[]> = {
  admin: ["/admin/dashboard", "/admin/approvals"], // stats(30) + profiles
  doctor: ["/dashboard"],
  patient: ["/pictograms"],
};

/**
 * Returns `prefetch(href)` for nav links (call on pointerenter and focus), and warms the most
 * likely next page once after mount, when the browser is idle.
 */
export function useNavPrefetch(section: ShellSection) {
  const qc = useQueryClient();

  const prefetch = useCallback((href: string) => void prefetchRoute(qc, section, href), [qc, section]);

  useEffect(() => {
    const run = () => LIKELY_NEXT[section].forEach((href) => void prefetchRoute(qc, section, href));
    // Safari has no requestIdleCallback; a short timeout keeps it off the first paint.
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(run, { timeout: 3_000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(run, 1_500);
    return () => window.clearTimeout(timer);
  }, [qc, section]);

  return prefetch;
}
