"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import type { DoctorSummary, InputMode, Profile, Summary } from "@/types";

// Doctor reads. Doctors have no direct read access to `summaries` (migration
// 20261222144520_doctor_lists_without_content.sql). Lists come from the `doctor_summary_list`
// database function, which returns metadata and the chief complaint label only. A single summary's
// full content is always loaded through FastAPI, so every view is audit-logged.

const QUEUE_LIMIT = 200;

/** One row of `doctor_summary_list`. No patient words, evidence, drafts or translations. */
type DoctorListRow = Pick<
  Summary,
  | "id"
  | "patient_id"
  | "status"
  | "patient_language"
  | "structured_by"
  | "translation_by"
  | "urgent"
  | "max_pain"
  | "flagged"
  | "confirmed_at"
  | "shared_at"
  | "reviewed_at"
  | "created_at"
> & { input_modes: InputMode[]; chief_complaint: string | null };

export type QueueItem = Omit<DoctorListRow, "input_modes" | "chief_complaint"> & {
  inputs: { input_modes: InputMode[] };
  chief_complaint: { value: string } | null;
};

function toQueueItem({ input_modes, chief_complaint, ...row }: DoctorListRow): QueueItem {
  return {
    ...row,
    inputs: { input_modes: input_modes ?? [] },
    chief_complaint: chief_complaint ? { value: chief_complaint } : null,
  };
}

/** Shared and reviewed summaries the signed-in doctor may see, optionally for one patient. */
async function doctorList(patientId?: string): Promise<QueueItem[]> {
  const { data, error } = await getSupabase().rpc("doctor_summary_list", {
    p_patient_id: patientId ?? null,
    p_limit: QUEUE_LIMIT,
  });
  if (error) throw error;
  return ((data ?? []) as DoctorListRow[]).map(toQueueItem);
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

export type AssignedPatient = Pick<Profile, "id" | "display_name" | "communication_needs" | "preferences"> & {
  latest: Pick<Summary, "id" | "status" | "shared_at" | "reviewed_at" | "flagged" | "urgent" | "max_pain"> | null;
  sharedCount: number;
  /** Shared but not yet reviewed. */
  newCount: number;
};

/**
 * Query options for doctor lists, shared by the hooks below and by prefetching in the app shell.
 * There is deliberately no factory for a single summary: opening one is audit-logged, so it is
 * never prefetched.
 */
export const doctorQueries = {
  /** Shared and reviewed summaries for the doctor's assigned patients, sorted by `sortQueue`. */
  queue: () =>
    queryOptions({
      queryKey: doctorKeys.queue,
      queryFn: async () => {
        const items = sortQueue(await doctorList());
        const names = await namesFor(items.map((s) => s.patient_id));
        return items.map((s) => ({ ...s, patient: names.get(s.patient_id) ?? null }));
      },
    }),

  /** Patients assigned to this doctor, with their latest shared summary. */
  patients: (doctorId: string | undefined) =>
    queryOptions({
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
          doctorList(),
        ]);
        if (profiles.error) throw profiles.error;

        const latest = new Map<string, AssignedPatient["latest"]>();
        const counts = new Map<string, number>();
        const fresh = new Map<string, number>();
        // The list is ordered for the queue; pick each patient's latest by shared_at here.
        const byShared = summaries
          .filter((s) => ids.includes(s.patient_id))
          .sort((a, b) => newest(a.shared_at, b.shared_at));
        for (const s of byShared) {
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
    }),

  /** One patient's shared and reviewed summaries (list only; full content loads through the audited route). */
  patientSummaries: (patientId: string) =>
    queryOptions({
      queryKey: doctorKeys.patientSummaries(patientId),
      queryFn: async () => (await doctorList(patientId)).sort((a, b) => newest(a.shared_at, b.shared_at)),
    }),

  patientProfile: (patientId: string) =>
    queryOptions({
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
    }),
};

/** Shared and reviewed summaries for the doctor's assigned patients, sorted by `sortQueue`. */
export function useDoctorQueue() {
  return useQuery(doctorQueries.queue());
}

/** Patients assigned to this doctor, with their latest shared summary. */
export function useAssignedPatients(doctorId: string | undefined) {
  return useQuery(doctorQueries.patients(doctorId));
}

/** One patient's shared and reviewed summaries (list only; full content loads through the audited route). */
export function usePatientSummaries(patientId: string) {
  return useQuery(doctorQueries.patientSummaries(patientId));
}

export function usePatientProfile(patientId: string) {
  return useQuery(doctorQueries.patientProfile(patientId));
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

type ReviewPatch = Pick<Summary, "status" | "reviewed_at">;

/**
 * shared -> reviewed. Optimistic: the open summary and the lists show "reviewed" at once, with a
 * local timestamp that the server's row replaces on success. Rolled back if the API refuses (for
 * example 409 when the summary changed). The lists are refetched once it settles.
 */
export function useMarkReviewed(summaryId: string) {
  const qc = useQueryClient();

  const patchLists = (change: (s: QueueItem) => QueueItem) => {
    const patch = (list: QueueItem[] | undefined) => list?.map((s) => (s.id === summaryId ? change(s) : s));
    qc.setQueriesData<QueueItem[]>({ queryKey: ["doctor", "patient-summaries"] }, patch);
    qc.setQueriesData<QueueItem[]>({ queryKey: doctorKeys.queue }, (list) => {
      const next = patch(list);
      return next ? sortQueue(next) : next;
    });
  };
  const apply = (fields: ReviewPatch) => {
    qc.setQueryData<DoctorSummary>(doctorKeys.summary(summaryId), (old) => (old ? { ...old, ...fields } : old));
    patchLists((s) => ({ ...s, ...fields }));
  };

  return useMutation({
    mutationFn: () => api.markReviewed(summaryId),
    onMutate: async () => {
      await Promise.all([
        qc.cancelQueries({ queryKey: doctorKeys.queue }),
        qc.cancelQueries({ queryKey: ["doctor", "patient-summaries"] }),
      ]);
      const before = qc.getQueryData<DoctorSummary>(doctorKeys.summary(summaryId));
      const listBefore = new Map<string, ReviewPatch>();
      for (const [, list] of qc.getQueriesData<QueueItem[]>({ queryKey: ["doctor"] })) {
        const row = Array.isArray(list) ? list.find((s) => s.id === summaryId) : undefined;
        if (row) listBefore.set(row.id, { status: row.status, reviewed_at: row.reviewed_at });
      }
      apply({ status: "reviewed", reviewed_at: new Date().toISOString() });
      return { before, listBefore };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.before) {
        const { status, reviewed_at } = ctx.before;
        qc.setQueryData<DoctorSummary>(doctorKeys.summary(summaryId), (old) => (old ? { ...old, status, reviewed_at } : old));
      }
      const prev = ctx?.listBefore.get(summaryId);
      if (prev) patchLists((s) => ({ ...s, ...prev }));
    },
    onSuccess: (row) => {
      qc.setQueryData<DoctorSummary>(doctorKeys.summary(summaryId), (old) => (old ? { ...old, ...row } : old));
      patchLists((s) => ({ ...s, status: row.status, reviewed_at: row.reviewed_at }));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["doctor", "queue"] });
      void qc.invalidateQueries({ queryKey: ["doctor", "patients"] });
      void qc.invalidateQueries({ queryKey: ["doctor", "patient-summaries"] });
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

/** Refresh the doctor lists after an action changed a summary's status. */
function invalidateDoctorLists(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ["doctor", "queue"] });
  void qc.invalidateQueries({ queryKey: ["doctor", "patients"] });
  void qc.invalidateQueries({ queryKey: ["doctor", "patient-summaries"] });
}

/** Send (or update) the next step and follow-up questions. The server also marks it reviewed. */
export function useSendResponse(summaryId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof api.sendResponse>[1]) => api.sendResponse(summaryId, body),
    onSuccess: (response) => {
      qc.setQueryData<DoctorSummary>(doctorKeys.summary(summaryId), (old) =>
        old
          ? {
              ...old,
              response,
              status: "reviewed",
              reviewed_at: old.reviewed_at ?? response.sent_at,
            }
          : old,
      );
      invalidateDoctorLists(qc);
    },
  });
}

/** Save the doctor's private note. An empty note deletes it. */
export function useSaveNote(summaryId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note: string) => api.saveNote(summaryId, note),
    onSuccess: ({ note }) => {
      qc.setQueryData<DoctorSummary>(doctorKeys.summary(summaryId), (old) => (old ? { ...old, note } : old));
    },
  });
}
