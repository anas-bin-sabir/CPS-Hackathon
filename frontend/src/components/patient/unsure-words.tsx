"use client";

import { CircleHelp } from "lucide-react";
import { useT } from "@/i18n";
import type { TranscriptSegment } from "@/lib/api";

/**
 * Shows the transcript with the parts Whisper was unsure about marked, so TACIT asks instead of
 * guessing. Tapping a marked part selects it in the text box, ready to retype.
 */
export function UnsureWords({
  segments,
  onPick,
}: {
  segments: TranscriptSegment[];
  onPick: (text: string) => void;
}) {
  const t = useT();
  const unsure = segments.filter((s) => s.unsure);
  if (unsure.length === 0) return null;

  return (
    <div className="rounded-2xl border border-warning/30 bg-warning/5 p-4">
      <p className="flex items-start gap-2 font-medium text-ink">
        <CircleHelp size={20} className="mt-1 shrink-0 text-warning" aria-hidden />
        {t("communicate.checkMarked", { count: unsure.length })}
      </p>
      <p className="mt-2 text-ink" dir="auto">
        {segments.map((s, i) =>
          s.unsure ? (
            <button
              key={i}
              type="button"
              onClick={() => onPick(s.text)}
              aria-label={t("communicate.fixPart", { text: s.text })}
              className="mx-0.5 inline min-h-12 rounded-lg bg-warning/15 px-1.5 py-1 font-semibold text-ink underline decoration-warning decoration-wavy decoration-2 underline-offset-4"
            >
              {s.text}
            </button>
          ) : (
            <span key={i}> {s.text} </span>
          ),
        )}
      </p>
      <p className="mt-2 text-sm text-muted">{t("communicate.tapToFix")}</p>
    </div>
  );
}
