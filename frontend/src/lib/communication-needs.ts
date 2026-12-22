import type { MessageKey } from "@/i18n/en";

/**
 * Communication needs the patient can pick. The doctor reads them in English, so the stored text
 * uses the English phrase. The label key is what the patient sees in their own language.
 */
export const NEED_OPTIONS: { value: string; label: MessageKey }[] = [
  { value: "Prefers yes/no questions", label: "needs.yesNo" },
  { value: "Uses pictograms", label: "needs.pictograms" },
  { value: "Needs more time", label: "needs.moreTime" },
  { value: "Please write things down", label: "needs.writeDown" },
];

export const NOTE_MAX = 120;
const NOTE_PREFIX = "Note: ";

/** Chips and a short note become one string, which is what the backend stores (300 characters max). */
export function serializeNeeds(chips: string[], note: string): string {
  const parts = chips.filter((c) => NEED_OPTIONS.some((o) => o.value === c));
  const n = note.trim().slice(0, NOTE_MAX);
  if (n) parts.push(`${NOTE_PREFIX}${n}`);
  return parts.join("; ");
}

export function parseNeeds(stored: string | null | undefined): { chips: string[]; note: string } {
  const chips: string[] = [];
  let note = "";
  for (const part of (stored ?? "").split("; ")) {
    if (part.startsWith(NOTE_PREFIX)) note = part.slice(NOTE_PREFIX.length);
    else if (NEED_OPTIONS.some((o) => o.value === part)) chips.push(part);
    else if (part.trim()) note = note ? `${note}; ${part}` : part; // text saved some other way
  }
  return { chips, note: note.slice(0, NOTE_MAX) };
}
