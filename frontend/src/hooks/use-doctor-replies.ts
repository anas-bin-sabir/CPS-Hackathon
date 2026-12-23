"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/hooks/use-profile";
import { mySummariesKey } from "@/hooks/use-summary";
import { getSupabase } from "@/lib/supabase";
import type { DoctorResponse } from "@/types";

/**
 * The doctor's replies (next step and follow-up questions) to the signed-in patient's summaries,
 * read directly under RLS ("responses: patient reads own"). The key sits under the patient's
 * summaries key, so the existing Realtime subscription on summary_events refreshes it too.
 */
export function useDoctorReplies() {
  const session = useSession();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: [...mySummariesKey(userId), "replies"],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("doctor_responses")
        .select("summary_id, patient_id, doctor_id, next_step, questions, language, sent_at, updated_at")
        .eq("patient_id", userId!);
      if (error) throw error;
      return new Map((data as DoctorResponse[]).map((r) => [r.summary_id, r]));
    },
  });
  return { replies: query.data, isLoading: query.isLoading, query };
}
