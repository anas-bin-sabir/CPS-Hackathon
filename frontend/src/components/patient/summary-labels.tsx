"use client";

import { FlaskConical, Languages, Shapes, Sparkles, type LucideIcon } from "lucide-react";
import { useT } from "@/i18n";
import type { Summary } from "@/types";

/** Where the summary came from: sample, fallback model, pictograms only, AI translation. */
export function SummaryLabels({ summary }: { summary: Pick<Summary, "structured_by" | "translation_by"> }) {
  const t = useT();
  const labels: { icon: LucideIcon; text: string; tone: "warning" | "info" }[] = [];
  const sample = summary.structured_by === "demo-sample" || summary.translation_by === "demo-sample";
  if (sample) labels.push({ icon: FlaskConical, text: t("common.sampleResponse"), tone: "warning" });
  if (summary.structured_by === "gemini-fallback")
    labels.push({ icon: Sparkles, text: t("labels.geminiFallback"), tone: "info" });
  if (summary.structured_by === "groq-fallback")
    labels.push({ icon: Sparkles, text: t("labels.groqFallback"), tone: "info" });
  if (summary.structured_by === "pictograms-only")
    labels.push({ icon: Shapes, text: t("labels.pictogramsOnly"), tone: "info" });
  if (summary.translation_by === "ai") labels.push({ icon: Languages, text: t("labels.translatedByAi"), tone: "info" });
  if (!labels.length) return null;

  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("labels.aria")}>
      {labels.map(({ icon: Icon, text, tone }) => (
        <li
          key={text}
          className={
            tone === "warning"
              ? "inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-surface px-3 py-1.5 text-sm font-medium text-warning"
              : "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink"
          }
        >
          <Icon size={16} aria-hidden />
          {text}
        </li>
      ))}
    </ul>
  );
}
