"use client";

import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import type { AuditEntry, Pictogram, Profile } from "@/types";

// Admin reads, straight from Supabase. RLS lets admins read profiles, assignments, the full
// pictogram library and the audit log. It gives them no access to summaries.

export const adminKeys = {
  profiles: ["admin", "profiles"] as const,
  assignments: ["admin", "assignments"] as const,
  pictograms: ["admin", "pictograms"] as const,
  audit: (filters: AuditFilters) => ["admin", "audit", filters] as const,
  stats: (days: number) => ["admin", "stats", days] as const,
};

export type Assignment = { doctor_id: string; patient_id: string; created_at: string };

export type AuditFilters = {
  actor: string | null;
  target: string | null;
  action: string | null;
  from: string; // yyyy-mm-dd, local
  to: string;
};

/** No filters: the audit page's starting state. */
export const EMPTY_AUDIT_FILTERS: AuditFilters = { actor: null, target: null, action: null, from: "", to: "" };

/** Query options, shared by the hooks below and by prefetching in the app shell. */
export const adminQueries = {
  profiles: () =>
    queryOptions({
      queryKey: adminKeys.profiles,
      queryFn: async () => {
        const { data, error } = await getSupabase()
          .from("profiles")
          .select("id, display_name, role, requested_role, approved, suspended, preferences, communication_needs, created_at")
          .order("created_at", { ascending: false });
        if (error) throw error;
        return (data ?? []) as Profile[];
      },
    }),

  assignments: () =>
    queryOptions({
      queryKey: adminKeys.assignments,
      queryFn: async () => {
        const { data, error } = await getSupabase()
          .from("care_assignments")
          .select("doctor_id, patient_id, created_at")
          .order("created_at", { ascending: false });
        if (error) throw error;
        return (data ?? []) as Assignment[];
      },
    }),

  /** The whole library, including retired (inactive) pictograms. */
  pictograms: () =>
    queryOptions({
      queryKey: adminKeys.pictograms,
      queryFn: async () => {
        const { data, error } = await getSupabase()
          .from("pictograms")
          .select("*")
          .order("category")
          .order("sort_order", { ascending: true });
        if (error) throw error;
        return (data ?? []) as Pictogram[];
      },
    }),

  audit: (filters: AuditFilters) =>
    queryOptions({
      queryKey: adminKeys.audit(filters),
      queryFn: async () => {
        let q = getSupabase()
          .from("audit_log")
          .select("id, actor_id, action, summary_id, target_id, created_at")
          .order("created_at", { ascending: false })
          .limit(200);
        if (filters.actor) q = q.eq("actor_id", filters.actor);
        if (filters.target) q = q.eq("target_id", filters.target);
        if (filters.action) q = q.eq("action", filters.action);
        if (filters.from) q = q.gte("created_at", new Date(`${filters.from}T00:00:00`).toISOString());
        if (filters.to) {
          const end = new Date(`${filters.to}T00:00:00`);
          end.setDate(end.getDate() + 1);
          q = q.lt("created_at", end.toISOString());
        }
        const { data, error } = await q;
        if (error) throw error;
        return (data ?? []) as AuditEntry[];
      },
      // Keep the current rows on screen while a new filter loads.
      placeholderData: keepPreviousData,
    }),

  /** Dashboard counts through FastAPI. Keeps the last range on screen while another loads. */
  stats: (days: number) =>
    queryOptions({
      queryKey: adminKeys.stats(days),
      queryFn: () => api.adminStats(days),
      placeholderData: keepPreviousData,
    }),
};

export function useAllProfiles() {
  return useQuery(adminQueries.profiles());
}

export function useAssignments() {
  return useQuery(adminQueries.assignments());
}

/** The whole library, including retired (inactive) pictograms. */
export function useAdminPictograms() {
  return useQuery(adminQueries.pictograms());
}

export function useAuditLog(filters: AuditFilters) {
  return useQuery(adminQueries.audit(filters));
}

/* ------------------------------------------------------------------------------------------------
 * Optimistic admin writes
 * --------------------------------------------------------------------------------------------- */

type AdminPatch = {
  profiles?: (list: Profile[]) => Profile[];
  assignments?: (list: Assignment[]) => Assignment[];
};

const ADMIN_MUTATION = ["admin", "write"] as const;

/**
 * An admin write that updates the cached profiles and assignments lists at once, rolls them back if
 * the API call fails, and refetches them (and the audit log) when the last running write settles.
 * Use only where the outcome is predictable from the request.
 */
export function useOptimisticAdminWrite<TVars>(
  mutationFn: (vars: TVars) => Promise<unknown>,
  patch: (vars: TVars) => AdminPatch,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ADMIN_MUTATION,
    mutationFn,
    onMutate: async (vars) => {
      const p = patch(vars);
      await Promise.all([
        p.profiles ? qc.cancelQueries({ queryKey: adminKeys.profiles }) : null,
        p.assignments ? qc.cancelQueries({ queryKey: adminKeys.assignments }) : null,
      ]);
      const previous = {
        profiles: p.profiles ? qc.getQueryData<Profile[]>(adminKeys.profiles) : undefined,
        assignments: p.assignments ? qc.getQueryData<Assignment[]>(adminKeys.assignments) : undefined,
      };
      if (p.profiles) qc.setQueryData<Profile[]>(adminKeys.profiles, (list) => (list ? p.profiles!(list) : list));
      if (p.assignments) {
        qc.setQueryData<Assignment[]>(adminKeys.assignments, (list) => (list ? p.assignments!(list) : list));
      }
      return previous;
    },
    onError: (_err, _vars, previous) => {
      if (previous?.profiles) qc.setQueryData(adminKeys.profiles, previous.profiles);
      if (previous?.assignments) qc.setQueryData(adminKeys.assignments, previous.assignments);
    },
    onSettled: () => {
      // Not returned: callers awaiting the write shouldn't also wait for the refetch. Skip while
      // another write is still running, so its optimistic state isn't overwritten mid-flight.
      if (qc.isMutating({ mutationKey: ADMIN_MUTATION }) > 1) return;
      void qc.invalidateQueries({ queryKey: adminKeys.profiles });
      void qc.invalidateQueries({ queryKey: adminKeys.assignments });
      void qc.invalidateQueries({ queryKey: ["admin", "audit"] });
    },
  });
}

/** Apply `change` to one profile in the list. */
export const patchProfile =
  (id: string, change: Partial<Profile>) =>
  (list: Profile[]): Profile[] =>
    list.map((p) => (p.id === id ? { ...p, ...change } : p));

/**
 * Live dashboard: refetch the stats when anything changes, instead of waiting for the next poll.
 * Listens to public.summary_events (metadata only: id, patient, status, time; admins may read it
 * through RLS) over Supabase Realtime. Bursts are batched into one refetch after 1.5 s.
 */
export function useLiveAdminStats() {
  const qc = useQueryClient();
  const [live, setLive] = useState(false);
  useEffect(() => {
    const sb = getSupabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void qc.invalidateQueries({ queryKey: ["admin", "stats"] }), 1500);
    };
    const channel = sb
      .channel("admin-summary-events")
      .on("postgres_changes", { event: "*", schema: "public", table: "summary_events" }, refresh)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      clearTimeout(timer);
      void sb.removeChannel(channel);
    };
  }, [qc]);
  return live;
}
