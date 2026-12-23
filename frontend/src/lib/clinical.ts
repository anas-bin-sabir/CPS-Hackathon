import type { Source, StructuredBy, StructuredSummary, TranslationBy } from "@/types";

/** Clinical English labels for structured summary fields (doctor view). */
export const FIELD_LABELS: Record<keyof Omit<StructuredSummary, "missing_information" | "overview">, string> = {
  chief_complaint: "Chief complaint",
  location: "Location",
  onset: "Onset",
  duration: "Duration",
  severity: "Severity",
  associated_symptoms: "Associated symptoms",
  aggravating_factors: "Aggravating",
  relieving_factors: "Relieving",
};

export const SOURCE_LABELS: Record<Source, string> = {
  speech: "Speech (transcribed)",
  text: "Typed text",
  pictogram: "Pictogram",
  patient_edit: "Edited by patient",
};

/** Provenance shown wherever a summary appears. `null` for the normal MedGemma path is never hidden. */
export function structuredByLabel(by: StructuredBy | null | undefined): string | null {
  switch (by) {
    case "medgemma-space":
    case "medgemma-ollama":
      return "Structured by MedGemma";
    case "gemini-fallback":
      return "Structured by Gemini (fallback)";
    case "groq-fallback":
      return "Structured by GPT-OSS (fallback)";
    case "demo-sample":
      return "Sample response";
    case "pictograms-only":
      return "From pictograms only";
    default:
      return null;
  }
}

export function translationLabel(by: TranslationBy | null | undefined): string | null {
  if (by === "ai") return "Translated by AI";
  if (by === "demo-sample") return "Sample translation";
  return null;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  ur: "Urdu",
  ar: "Arabic",
  hi: "Hindi",
  pa: "Punjabi",
  bn: "Bengali",
  fa: "Persian",
  ps: "Pashto",
  fr: "French",
  es: "Spanish",
  de: "German",
  pl: "Polish",
  ro: "Romanian",
  so: "Somali",
  tr: "Turkish",
  zh: "Chinese",
};

export function languageName(code: string | null | undefined): string {
  if (!code) return "Unknown language";
  return LANGUAGE_NAMES[code] ?? code.toUpperCase();
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "5 minutes ago", "yesterday". Only call from client code that renders after data loads. */
export function timeAgo(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "";
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

const dtf = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dtf.format(new Date(iso)) : "";
}

export function shortId(id: string | null | undefined): string {
  return id ? id.slice(0, 8) : "";
}
