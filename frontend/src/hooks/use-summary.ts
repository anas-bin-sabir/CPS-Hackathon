"use client";

import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { getSupabase } from "@/lib/supabase";
import { useSession } from "@/hooks/use-profile";
import type { Summary } from "@/types";

// Reads go straight to Supabase (RLS: a patient reads only their own rows).
// Writes go through FastAPI (lib/api.ts); use setSummaryCache with the row it returns.

export const summaryKey = (id: string | null | undefined) => ["summary", id ?? null] as const;
export const mySummariesKey = (userId: string | null | undefined) => ["summaries", "mine", userId ?? null] as const;

// Each hook instance gets its own channel name, so two components watching the same row
// don't share (and then break) one channel.
let channelSeq = 0;

/** Polling fallback while a summary is `processing`: every 3 s, for up to 90 s. */
export const POLL_EVERY_MS = 3_000;
export const POLL_FOR_MS = 90_000;
const pollStarted = new Map<string, number>();

/** Start a fresh 90 s polling window, e.g. after "Check again" or a retry. */
export function restartSummaryPolling(id: string) {
  pollStarted.delete(id);
}

/** Put a summary row returned by the API (or Realtime) into the react-query cache. */
export function setSummaryCache(qc: QueryClient, summary: Summary) {
  qc.setQueryData(summaryKey(summary.id), summary);
  qc.setQueriesData<Summary[]>({ queryKey: ["summaries", "mine"] }, (list) => {
    // Other queries live under this prefix too (the doctor replies), so only touch the lists.
    if (!Array.isArray(list)) return list;
    const i = list.findIndex((s) => s.id === summary.id);
    if (i === -1) return [summary, ...list];
    const next = list.slice();
    next[i] = summary;
    return next;
  });
}

/** Query options for one summary row (RLS: own rows only). Used by `useSummary` and prefetching. */
export const summaryQuery = (id: string | null | undefined) =>
  queryOptions({
    queryKey: summaryKey(id),
    queryFn: async () => {
      const { data, error } = await getSupabase().from("summaries").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return (data as Summary | null) ?? null;
    },
  });

/** Query options for the patient's own summaries, newest first. Used by `useMySummaries` and prefetching. */
export const mySummariesQuery = (userId: string | null | undefined) =>
  queryOptions({
    queryKey: mySummariesKey(userId),
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("summaries")
        .select("*")
        .eq("patient_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Summary[];
    },
  });

/** One summary by id, kept fresh with Realtime. `data` is null when the row doesn't exist or isn't yours. */
export function useSummary(id: string | null | undefined) {
  const qc = useQueryClient();
  const session = useSession();
  const userId = session?.user.id;

  const query = useQuery({
    ...summaryQuery(id),
    enabled: !!id && !!userId,
    // Realtime can be slow to connect on phones, so poll while the AI is working, as a fallback.
    refetchInterval: (q) => {
      const row = q.state.data;
      if (!id || row?.status !== "processing") {
        if (id) pollStarted.delete(id);
        return false;
      }
      const started = pollStarted.get(id) ?? Date.now();
      pollStarted.set(id, started);
      return Date.now() - started < POLL_FOR_MS ? POLL_EVERY_MS : false;
    },
  });

  useEffect(() => {
    if (!id || !userId) return;
    const sb = getSupabase();
    const channel = sb
      .channel(`summary:${id}:${++channelSeq}`)
      .on(
        "postgres_changes",
        // summary_events carries only id + status; refetch the row through the normal query.
        { event: "*", schema: "public", table: "summary_events", filter: `summary_id=eq.${id}` },
        () => {
          qc.invalidateQueries({ queryKey: summaryKey(id) });
          qc.invalidateQueries({ queryKey: ["summaries", "mine"] });
        },
      )
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [id, userId, qc]);

  return {
    summary: query.data,
    isLoading: session === undefined || (!!id && !!userId && query.isLoading),
    error: query.error,
    query,
  };
}

/** The signed-in patient's summaries, newest first, kept fresh with Realtime. */
export function useMySummaries() {
  const qc = useQueryClient();
  const session = useSession();
  const userId = session?.user.id;

  const query = useQuery({ ...mySummariesQuery(userId), enabled: !!userId });

  useEffect(() => {
    if (!userId) return;
    const sb = getSupabase();
    const channel = sb
      .channel(`my-summaries:${userId}:${++channelSeq}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "summary_events", filter: `patient_id=eq.${userId}` },
        () => qc.invalidateQueries({ queryKey: mySummariesKey(userId) }),
      )
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [userId, qc]);

  return {
    summaries: query.data,
    isLoading: session === undefined || (!!userId && query.isLoading),
    error: query.error,
    query,
  };
}
