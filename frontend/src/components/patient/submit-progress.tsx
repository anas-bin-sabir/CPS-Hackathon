"use client";

import { Check, Circle, Loader2 } from "lucide-react";
import { SUBMIT_STEP_LABELS, type SubmitStep } from "@/hooks/use-submit-summary";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { cn } from "@/lib/utils";

type Shown = keyof typeof SUBMIT_STEP_LABELS;

/** Step list for "Continue": Translating, Saving, Structuring. Announced politely to screen readers. */
export function SubmitProgress({
  step,
  error,
  translate,
}: {
  step: SubmitStep;
  /** Message key from useSubmitSummary. */
  error: MessageKey | null;
  /** Whether a translation step happens for this patient. */
  translate: boolean;
}) {
  const t = useT();
  const steps: Shown[] = translate ? ["translating", "saving", "structuring"] : ["saving", "structuring"];
  const current = steps.indexOf(step as Shown);
  const active = current >= 0 || step === "done";

  return (
    <div className="flex flex-col gap-2">
      <div aria-live="polite" role="status">
        {active && (
          <ol className="flex flex-wrap gap-2">
            {steps.map((s, i) => {
              const done = step === "done" || i < current;
              const now = i === current;
              return (
                <li
                  key={s}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1 text-sm font-medium",
                    done ? "bg-tint text-success" : now ? "bg-primary-strong text-white" : "bg-tint text-muted",
                  )}
                >
                  {done ? (
                    <Check size={16} aria-hidden />
                  ) : now ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden />
                  ) : (
                    <Circle size={16} aria-hidden />
                  )}
                  {t(SUBMIT_STEP_LABELS[s])}
                  {now ? "…" : ""}
                  <span className="sr-only">
                    {" "}
                    {done ? t("common.stateDone") : now ? t("common.stateNow") : t("common.stateWaiting")}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <p role="alert" className="font-medium text-warning empty:hidden">
        {error ? t(error) : null}
      </p>
    </div>
  );
}
