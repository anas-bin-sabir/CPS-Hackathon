"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import type { DoctorSummary, Field, Profile, Summary } from "@/types";

// Doctor reads. Lists go straight to Supabase (RLS limits them to shared and reviewed summaries of
// assigned patients). A single summary's full content is always loaded through FastAPI so the view
// is audit-logged.
//
// Doctors only ever get `confirmed_content`. Never select `*`, `draft_content` or `localized` here.

/** Columns a doctor list may read. Keep in sync with DOCTOR_COLUMNS in backend/app/routers/doctor.py. */
const DOCTOR_LIST_COLUMNS =
  "id, patient_id, status, patient_language, confirmed_content, structured_by, translation_by, urgent, max_pain, flagged, confirmed_at, shared_at, reviewed_at, created_at, inputs";

const VISIBLE_STATUSES = ["shared", "reviewed"] as const;

type DoctorListRow = Pick<
  Summary,
  | "id"
  | "patient_id"
  | "status"
  | "patient_language"
  | "confirmed_content"
  | "structured_by"
  | "translation_by"
  | "urgent"
  | "max_pain"
  | "flagged"
  | "confirmed_at"
  | "shared_at"
  | "reviewed_at"
  | "created_at"
  | "inputs"
>;

export type QueueItem = DoctorListRow & { chief_complaint: Field | null };

function toQueueItem(row: DoctorListRow): QueueItem {
  return { ...row, chief_complaint: row.confirmed_content?.chief_complaint ?? null };
}

const newest = (a: string | null, b: string | null) => (b ?? "").localeCompare(a ?? "");

/** New (shared) first, flagged first within them, then newest. Reviewed ones after, newest review first. */
export function sortQueue<T extends Pick<Summary, "status" | "flagged" | "shared_at" | "reviewed_at">>(items: T[]): T[] {
  return items.slice().sort((a, b) => {
    const aNew = a.status === "shared" ? 0 : 1;
    const bNew = b.status === "shared" ? 0 : 1;
    if (aNew !== bNew) return aNew - bNew;
    if (aNew === 0) return Number(b.flagged) - Number(a.flagged) || newest(a.shared_at, b.shared_at);
    return newest(a.reviewed_at, b.reviewed_at) || newest(a.shared_at, b.shared_at);
  });
}

export type PatientName = Pick<Profile, "id" | "display_name">;

const QUEUE_LIMIT = 200;

export const doctorKeys = {
  all: ["doctor"] as const,
  queue: ["doctor", "queue"] as const,
  patients: (doctorId: string | undefined) => ["doctor", "patients", doctorId] as const,
  patientSummaries: (patientId: string) => ["doctor", "patient-summaries", patientId] as const,
  patientProfile: (patientId: string) => ["doctor", "patient-profile", patientId] as const,
  summary: (summaryId: string) => ["doctor", "summary", summaryId] as const,
};

async function namesFor(ids: string[]): Promise<Map<string, PatientName>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const { data, error } = await getSupabase().from("profiles").select("id, display_name").in("id", unique);
  if (error) throw error;
  return new Map((data as PatientName[]).map((p) => [p.id, p]));
}

/** Shared and reviewed summaries for the doctor's assigned patients, sorted by `sortQueue`. */
export function useDoctorQueue() {
  return useQuery({
    queryKey: doctorKeys.queue,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("summaries")
        .select(DOCTOR_LIST_COLUMNS)
        .in("status", [...VISIBLE_STATUSES])
        // 'shared' sorts after 'reviewed', so descending keeps new ones inside the limit.
        .order("status", { ascending: false })
        .order("flagged", { ascending: false })
        .order("shared_at", { ascending: false, nullsFirst: false })
        .limit(QUEUE_LIMIT);
      if (error) throw error;
      const items = sortQueue(((data ?? []) as unknown as DoctorListRow[]).map(toQueueItem));
      const names = await namesFor(items.map((s) => s.patient_id));
      return items.map((s) => ({ ...s, patient: names.get(s.patient_id) ?? null }));
    },
  });
}

export type AssignedPatient = Pick<Profile, "id" | "display_name" | "communication_needs" | "preferences"> & {
  latest: Pick<Summary, "id" | "status" | "shared_at" | "reviewed_at" | "flagged" | "urgent" | "max_pain"> | null;
  sharedCount: number;
  /** Shared but not yet reviewed. */
  newCount: number;
};

/** Patients assigned to this doctor, with their latest shared summary. */
export function useAssignedPatients(doctorId: string | undefined) {
  return useQuery({
    queryKey: doctorKeys.patients(doctorId),
    enabled: !!doctorId,
    queryFn: async (): Promise<AssignedPatient[]> => {
      const sb = getSupabase();
      const { data: rows, error } = await sb.from("care_assignments").select("patient_id").eq("doctor_id", doctorId!);
      if (error) throw error;
      const ids = (rows ?? []).map((r) => r.patient_id as string);
      if (!ids.length) return [];

      const [profiles, summaries] = await Promise.all([
        sb.from("profiles").select("id, display_name, communication_needs, preferences").in("id", ids),
        sb
          .from("summaries")
          .select("id, patient_id, status, shared_at, reviewed_at, flagged, urgent, max_pain")
          .in("status", [...VISIBLE_STATUSES])
          .in("patient_id", ids)
          .order("shared_at", { ascending: false, nullsFirst: false }),
      ]);
      if (profiles.error) throw profiles.error;
      if (summaries.error) throw summaries.error;

      const latest = new Map<string, AssignedPatient["latest"]>();
      const counts = new Map<string, number>();
      const fresh = new Map<string, number>();
      for (const s of (summaries.data ?? []) as (NonNullable<AssignedPatient["latest"]> & { patient_id: string })[]) {
        if (!latest.has(s.patient_id)) latest.set(s.patient_id, s);
        counts.set(s.patient_id, (counts.get(s.patient_id) ?? 0) + 1);
        if (s.status === "shared") fresh.set(s.patient_id, (fresh.get(s.patient_id) ?? 0) + 1);
      }
      return (profiles.data as Omit<AssignedPatient, "latest" | "sharedCount" | "newCount">[])
        .map((p) => ({
          ...p,
          latest: latest.get(p.id) ?? null,
          sharedCount: counts.get(p.id) ?? 0,
          newCount: fresh.get(p.id) ?? 0,
        }))
        .sort(
          (a, b) =>
            Number(b.newCount > 0) - Number(a.newCount > 0) ||
            (b.latest?.shared_at ?? "").localeCompare(a.latest?.shared_at ?? "") ||
            a.display_name.localeCompare(b.display_name),
        );
    },
  });
}

/** One patient's shared and reviewed summaries (list only; full content loads through the audited route). */
export function usePatientSummaries(patientId: string) {
  return useQuery({
    queryKey: doctorKeys.patientSummaries(patientId),
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("summaries")
        .select(DOCTOR_LIST_COLUMNS)
        .in("status", [...VISIBLE_STATUSES])
        .eq("patient_id", patientId)
        .order("shared_at", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return ((data ?? []) as unknown as DoctorListRow[]).map(toQueueItem);
    },
  });
}

export function usePatientProfile(patientId: string) {
  return useQuery({
    queryKey: doctorKeys.patientProfile(patientId),
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("profiles")
        .select("id, display_name, preferences, communication_needs")
        .eq("id", patientId)
        .maybeSingle();
      if (error) throw error;
      return data as Pick<Profile, "id" | "display_name" | "preferences" | "communication_needs"> | null;
    },
  });
}

/**
 * Full summary through FastAPI, which writes a `summary.view` audit entry. Not cached between
 * visits, so every time a doctor opens a summary it is logged and the content isn't kept in memory.
 */
export function useDoctorSummary(summaryId: string | null) {
  return useQuery({
    queryKey: doctorKeys.summary(summaryId ?? ""),
    enabled: !!summaryId,
    queryFn: () => api.doctorSummary(summaryId!),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

/** shared -> reviewed. Updates the open summary in place and refreshes the lists. */
export function useMarkReviewed(summaryId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.markReviewed(summaryId),
    onSuccess: (row) => {
      qc.setQueryData<DoctorSummary>(doctorKeys.summary(summaryId), (old) => (old ? { ...old, ...row } : old));
      const patch = (list: QueueItem[] | undefined) =>
        list?.map((s) => (s.id === summaryId ? { ...s, status: row.status, reviewed_at: row.reviewed_at } : s));
      qc.setQueriesData<QueueItem[]>({ queryKey: ["doctor", "patient-summaries"] }, patch);
      qc.setQueriesData<QueueItem[]>({ queryKey: doctorKeys.queue }, (list) => {
        const next = patch(list);
        return next ? sortQueue(next) : next;
      });
      qc.invalidateQueries({ queryKey: ["doctor", "queue"] });
      qc.invalidateQueries({ queryKey: ["doctor", "patients"] });
      qc.invalidateQueries({ queryKey: ["doctor", "patient-summaries"] });
    },
  });
}

/**
 * Realtime: refetch doctor lists when a summary changes. Listens to `summary_events` (id + status
 * only), never to `summaries`, so no patient-only column ever reaches a doctor's browser. RLS only
 * delivers events for shared/reviewed summaries of assigned patients. `onShared` gets the id of a
 * newly shared one.
 */
export function useSummaryRealtime(onShared?: (summaryId: string) => void) {
  const qc = useQueryClient();
  const cb = useRef(onShared);
  useEffect(() => {
    cb.current = onShared;
  }, [onShared]);

  useEffect(() => {
    const sb = getSupabase();
    const handle = (payload: { new: Record<string, unknown> | null }) => {
      qc.invalidateQueries({ queryKey: ["doctor", "queue"] });
      qc.invalidateQueries({ queryKey: ["doctor", "patients"] });
      qc.invalidateQueries({ queryKey: ["doctor", "patient-summaries"] });
      const row = payload.new;
      if (row && row.status === "shared" && typeof row.summary_id === "string") cb.current?.(row.summary_id);
    };
    const channel = sb
      .channel("doctor-summary-events")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "summary_events" }, handle)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "summary_events" }, handle)
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [qc]);
}
