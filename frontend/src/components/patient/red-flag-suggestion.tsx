"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { useT } from "@/i18n";
import { en, type MessageKey } from "@/i18n/en";
import { api } from "@/lib/api";

/**
 * Suggests "Urgent" when plain rules match what the patient said or tapped. It only suggests: the
 * patient presses the button, and nothing is shared until they press Share.
 */
export function RedFlagSuggestion({
  summaryId,
  urgent,
  onMarkUrgent,
}: {
  summaryId: string;
  urgent: boolean;
  onMarkUrgent: () => void;
}) {
  const t = useT();
  const { data } = useQuery({
    queryKey: ["red-flags", summaryId],
    queryFn: () => api.redFlags(summaryId),
    // The rules read the summary as it is now; an edit changes it, so don't reuse an old answer.
    staleTime: 0,
  });
  const flags = data?.flags ?? [];
  if (!flags.length) return null;

  return (
    <section
      aria-labelledby="flag-title"
      className="flex flex-col gap-3 rounded-[2rem] border-2 border-warning bg-surface p-5"
    >
      <h2 id="flag-title" className="flex items-center gap-2 text-lg font-semibold text-ink">
        <AlertTriangle size={22} className="text-warning" aria-hidden />
        {t("flag.title")}
      </h2>
      <ul className="list-disc ps-6 text-ink">
        {flags.map((f) => {
          const key = `flag.${f.id}` as MessageKey;
          return <li key={f.id}>{key in en ? t(key) : f.reason}</li>;
        })}
      </ul>
      <p className="text-sm text-muted">{t("flag.note")}</p>
      <p className="text-sm font-medium text-ink">{t("flag.emergency")}</p>
      {urgent ? null : (
        <button
          type="button"
          onClick={onMarkUrgent}
          className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-warning px-5 text-base font-semibold text-white"
        >
          <AlertTriangle size={18} aria-hidden />
          {t("flag.action")}
        </button>
      )}
    </section>
  );
}
