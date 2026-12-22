"use client";

import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck } from "lucide-react";
import { useSession } from "@/hooks/use-profile";
import { useT } from "@/i18n";
import { getSupabase } from "@/lib/supabase";

type LearnedWord = { id: number; heard: string; said: string; uses: number; language: string };

const MISSED = "∅";

/** The words TACIT has learned from this patient's fixes (RLS: their own rows only). */
export function LearnedWords() {
  const t = useT();
  const session = useSession();
  const userId = session?.user.id;
  const { data } = useQuery({
    queryKey: ["vocabulary", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("vocabulary")
        .select("id, heard, said, uses, language")
        .eq("patient_id", userId!)
        .order("uses", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as LearnedWord[];
    },
  });

  if (!data?.length) return null;

  return (
    <section aria-labelledby="learned-title" className="rounded-[2rem] bg-surface p-5 shadow-sm">
      <h2 id="learned-title" className="flex items-center gap-2 text-lg font-semibold text-ink">
        <BookOpenCheck size={20} className="text-primary-strong" aria-hidden /> {t("history.learnedTitle")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("history.learnedNote")}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {data.map((w) => (
          <li key={w.id} className="rounded-2xl bg-tint px-3 py-2">
            <span lang={w.language} dir="auto" className="font-semibold text-ink">
              {w.said}
            </span>
            <span className="ms-2 text-xs text-muted" dir="auto">
              {w.heard === MISSED ? t("history.learnedMissed") : t("history.learnedHeard", { heard: w.heard })}
            </span>
            {w.uses > 1 && (
              <span className="ms-2 text-xs font-medium text-primary-strong" dir="ltr">
                ×{w.uses}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
