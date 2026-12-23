"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { MessageKey } from "@/i18n/en";
import { api, ApiError } from "@/lib/api";
import { useProfile } from "@/hooks/use-profile";
import { restartSummaryPolling, setSummaryCache } from "@/hooks/use-summary";
import { useInputSession } from "@/store/session";
import type { Summary } from "@/types";

export type SubmitStep = "idle" | "translating" | "saving" | "structuring" | "done";

/** Message keys for the visible steps; translate them with `useT()`. */
export const SUBMIT_STEP_LABELS: Record<Exclude<SubmitStep, "idle" | "done">, MessageKey> = {
  translating: "submit.translating",
  saving: "submit.saving",
  structuring: "submit.sending",
};

/** Message key for a failed submit. */
function friendlyError(err: unknown): MessageKey {
  if (err instanceof ApiError) {
    if (err.status === 401) return "error.sessionEnded";
    if (err.status === 413) return "error.tooLong";
    if (err.status === 429) return "error.tooManyTries";
    if (err.status === 422) return "error.notAccepted";
    // The API is up but can't reach a service it needs (or is waking up on Render's free plan).
    if (err.status === 502 || err.status === 503 || err.status === 504) return "error.offline";
  }
  if (err instanceof TypeError) return "error.offline";
  return "error.generic";
}

/**
 * Turns the in-progress input (text and/or pictograms in the store) into a draft summary, starts
 * structuring (which runs in the background), then opens /symptoms right away. Works with text
 * only, pictograms only, or both.
 */
export function useSubmitSummary() {
  const router = useRouter();
  const qc = useQueryClient();
  const { profile } = useProfile();
  const [step, setStep] = useState<SubmitStep>("idle");
  const [error, setError] = useState<MessageKey | null>(null);

  const submit = useCallback(
    async function run(input?: { text: string; mode: "speech" | "text" }): Promise<void> {
      setError(null);
      const store = useInputSession.getState();
      const language = profile?.preferences?.language || store.language || "en";
      if (store.language !== language) store.setLanguage(language);

      if (input && input.text.trim() !== store.originalText.trim()) store.setText(input.text.trim(), input.mode);

      try {
        let s = useInputSession.getState();
        const text = s.originalText.trim();
        if (!text && s.pictograms.length === 0) {
          setError("error.nothingToSend");
          return;
        }

        let summaryId = s.summaryId;
        const reused = !!summaryId;
        if (!summaryId) {
          let translated: string | null = null;
          if (text) {
            if (language === "en") translated = text;
            else if (s.translatedText) translated = s.translatedText;
            else {
              setStep("translating");
              const res = await api.translate([text], language, "en");
              translated = res.texts[0] ?? text;
              s.setTranslated(translated);
            }
          }

          setStep("saving");
          s = useInputSession.getState();
          const modes = text ? s.inputModes : (["pictogram"] as const);
          const created = await api.createSummary({
            patient_language: language,
            original_text: text || null,
            translated_text: text ? translated : null,
            input_modes: modes.length ? [...modes] : text ? ["text"] : ["pictogram"],
            pictograms: s.pictograms,
            follow_up_of: s.followUpOf,
          });
          summaryId = created.id;
          // Remember the draft so "Try again" after a structuring error doesn't create a second one.
          s.setSummaryId(summaryId);
        }

        setStep("structuring");
        let started: Summary;
        try {
          // 202: the row comes back in `processing`; /symptoms follows it until it is ready.
          started = await api.structure(summaryId);
        } catch (err) {
          // A remembered draft may already be shared or deleted. Start a fresh one once.
          if (reused && err instanceof ApiError && (err.status === 404 || err.status === 409)) {
            useInputSession.getState().setSummaryId(null);
            setStep("idle");
            return run(undefined);
          }
          throw err;
        }
        restartSummaryPolling(started.id);
        setSummaryCache(qc, started);
        setStep("done");
        router.push(`/symptoms?id=${encodeURIComponent(started.id)}`);
      } catch (err) {
        console.error("submit summary failed", err);
        setStep("idle");
        setError(friendlyError(err));
      }
    },
    [profile?.preferences?.language, router, qc],
  );

  const busy = step !== "idle" && step !== "done";
  return { submit, step, busy, error, clearError: () => setError(null) };
}
