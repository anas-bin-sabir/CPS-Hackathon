"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { InputMode, PictogramCategory, PictogramTap } from "@/types";

// In-progress patient input. Kept in sessionStorage only, so it is gone when the tab closes.
// Text only; audio is never stored here or anywhere else.

const SINGLE_SELECT: PictogramCategory[] = ["pain", "duration"];

type InputSessionState = {
  language: string;
  originalText: string;
  translatedText: string;
  inputModes: InputMode[];
  pictograms: PictogramTap[];
  summaryId: string | null;
  /** Answering a doctor's follow-up questions about this earlier summary. */
  followUpOf: string | null;
  setLanguage: (language: string) => void;
  /** Set the patient's own words. `mode` records how they were entered. Empty text removes speech/text modes. */
  setText: (original: string, mode: "speech" | "text") => void;
  setTranslated: (translated: string) => void;
  togglePictogram: (tap: PictogramTap) => void;
  setSummaryId: (id: string | null) => void;
  setFollowUpOf: (id: string | null) => void;
  reset: () => void;
};

const initial = {
  language: "en",
  originalText: "",
  translatedText: "",
  inputModes: [] as InputMode[],
  pictograms: [] as PictogramTap[],
  summaryId: null as string | null,
  followUpOf: null as string | null,
};

function withPictogramMode(modes: InputMode[], pictograms: PictogramTap[]): InputMode[] {
  const rest = modes.filter((m) => m !== "pictogram");
  return pictograms.length ? [...rest, "pictogram"] : rest;
}

export const useInputSession = create<InputSessionState>()(
  persist(
    (set) => ({
      ...initial,
      setLanguage: (language) => set({ language }),
      setText: (original, mode) =>
        set((s) => {
          const other = s.inputModes.filter((m) => m === "pictogram");
          const hasText = original.trim().length > 0;
          // Keep "speech" if the patient spoke first and then edited the transcript.
          const keepSpeech = mode === "text" && s.inputModes.includes("speech") && hasText;
          const textModes: InputMode[] = !hasText ? [] : keepSpeech ? ["speech", "text"] : [mode];
          return {
            originalText: original,
            translatedText: "",
            inputModes: [...textModes, ...other],
            summaryId: null,
          };
        }),
      setTranslated: (translated) => set({ translatedText: translated }),
      togglePictogram: (tap) =>
        set((s) => {
          const selected = s.pictograms.some((p) => p.id === tap.id);
          let next: PictogramTap[];
          if (selected) next = s.pictograms.filter((p) => p.id !== tap.id);
          else if (SINGLE_SELECT.includes(tap.category))
            next = [...s.pictograms.filter((p) => p.category !== tap.category), tap];
          else next = [...s.pictograms, tap];
          return { pictograms: next, inputModes: withPictogramMode(s.inputModes, next), summaryId: null };
        }),
      setSummaryId: (summaryId) => set({ summaryId }),
      setFollowUpOf: (followUpOf) => set({ followUpOf, summaryId: null }),
      reset: () => set((s) => ({ ...initial, language: s.language })),
    }),
    {
      name: "tacit-input",
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ language, originalText, translatedText, inputModes, pictograms, summaryId, followUpOf }) => ({
        language,
        originalText,
        translatedText,
        inputModes,
        pictograms,
        summaryId,
        followUpOf,
      }),
    },
  ),
);
