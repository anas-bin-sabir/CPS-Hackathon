"use client";

import { useQuery } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase";
import type { AuditEntry, Pictogram, Profile } from "@/types";

// Admin reads, straight from Supabase. RLS lets admins read profiles, assignments, the full
// pictogram library and the audit log. It gives them no access to summaries.

export const adminKeys = {
  profiles: ["admin", "profiles"] as const,
  assignments: ["admin", "assignments"] as const,
  pictograms: ["admin", "pictograms"] as const,
  audit: (filters: AuditFilters) => ["admin", "audit", filters] as const,
};

export function useAllProfiles() {
  return useQuery({
    queryKey: adminKeys.profiles,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("profiles")
        .select("id, display_name, role, requested_role, approved, suspended, preferences, communication_needs, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Profile[];
    },
  });
}

export type Assignment = { doctor_id: string; patient_id: string; created_at: string };

export function useAssignments() {
  return useQuery({
    queryKey: adminKeys.assignments,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("care_assignments")
        .select("doctor_id, patient_id, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Assignment[];
    },
  });
}

/** The whole library, including retired (inactive) pictograms. */
export function useAdminPictograms() {
  return useQuery({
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
  });
}

export type AuditFilters = {
  actor: string | null;
  target: string | null;
  action: string | null;
  from: string; // yyyy-mm-dd, local
  to: string;
};

export function useAuditLog(filters: AuditFilters) {
  return useQuery({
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
  });
}
