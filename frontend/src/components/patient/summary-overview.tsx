"use client";

import { Sparkles } from "lucide-react";
import { useT } from "@/i18n";
import type { StructuredSummary, Summary } from "@/types";

/**
 * The short description the doctor reads at the top of the summary, shown to the patient in their
 * language before they share. It is written by the AI from the patient's words and checked in
 * code, or rebuilt from the items whenever the patient edits or removes one.
 */
export function SummaryOverview({
  summary,
  content,
  showNote = true,
}: {
  summary: Pick<Summary, "localized" | "patient_language">;
  content: StructuredSummary | null;
  showNote?: boolean;
}) {
  const t = useT();
  const english = content?.overview?.trim();
  if (!english) return null;
  const localized = summary.localized?.overview?.trim();
  const text = localized || english;
  const lang = localized ? summary.patient_language || "en" : "en";

  return (
    <section aria-label={t("overview.title")} className="flex flex-col gap-2 rounded-[2rem] bg-surface p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-primary-strong">
        <Sparkles size={16} aria-hidden /> {t("overview.title")}
      </h2>
      <p lang={lang} dir="auto" className="text-lg leading-relaxed text-ink">
        {text}
      </p>
      {showNote ? <p className="text-xs text-muted">{t("overview.note")}</p> : null}
    </section>
  );
}
