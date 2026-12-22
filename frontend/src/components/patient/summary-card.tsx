"use client";

import { Keyboard, Mic, PencilLine, Shapes, Volume2, type LucideIcon } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { ArasaacImage } from "@/components/patient/arasaac-image";
import { pictogramLabel, usePictograms } from "@/hooks/use-pictograms";
import type { Speaker } from "@/hooks/use-speak";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { cn } from "@/lib/utils";
import type { Field, Pictogram, Source, Summary, SummaryInputs } from "@/types";

// One item of a patient's summary. The AI only translated and sorted what the patient said;
// every item points back to the patient's own words or the pictogram they tapped.

const LABELS: Record<string, MessageKey> = {
  chief_complaint: "field.chief_complaint",
  location: "field.location",
  onset: "field.onset",
  duration: "field.duration",
  severity: "field.severity",
  associated_symptoms: "field.associated_symptoms",
  aggravating_factors: "field.aggravating_factors",
  relieving_factors: "field.relieving_factors",
};

/** Plain label, in the patient's UI language, for a field key such as `onset` or `aggravating_factors.0`. */
export function fieldLabel(key: string, t: (key: MessageKey) => string): string {
  const k = LABELS[key.split(".")[0]];
  return k ? t(k) : key;
}

/**
 * What to show the patient for one field, and which language it is in.
 * Their language first, falling back to English. A value the patient typed is shown as typed.
 */
export function patientValue(
  summary: Pick<Summary, "localized" | "patient_language">,
  key: string,
  field: Field,
): { text: string; lang: string } {
  const lang = summary.patient_language || "en";
  if (field.source === "patient_edit") return { text: field.value, lang };
  const localized = summary.localized?.[key]?.trim();
  if (localized) return { text: localized, lang };
  return { text: field.value, lang: "en" };
}

/** Pictograms by id (`pictogram:chest`), including the built-in set. */
export function usePictogramLookup(): Map<string, Pictogram> {
  const { groups, pictograms } = usePictograms();
  return useMemo(() => {
    const map = new Map<string, Pictogram>();
    if (groups) Object.values(groups).forEach((list) => list.forEach((p) => map.set(p.id, p)));
    pictograms.forEach((p) => map.set(p.id, p));
    return map;
  }, [groups, pictograms]);
}

const SOURCES: Record<Source, { icon: LucideIcon; text: MessageKey }> = {
  speech: { icon: Mic, text: "source.speech" },
  text: { icon: Keyboard, text: "source.text" },
  pictogram: { icon: Shapes, text: "source.pictogram" },
  patient_edit: { icon: PencilLine, text: "source.patient_edit" },
};

export function SourceBadge({ source }: { source: Source }) {
  const t = useT();
  const s = SOURCES[source] ?? SOURCES.text;
  const Icon = s.icon;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-3 py-1 text-xs font-medium text-primary-strong">
      <Icon size={14} aria-hidden />
      {t(s.text)}
    </span>
  );
}

/** "From your words" quote, or the pictogram the patient tapped. */
export function Evidence({ field, lang, inputs }: { field: Field; lang: string; inputs?: SummaryInputs | null }) {
  const t = useT();
  const lookup = usePictogramLookup();
  const ev = field.evidence?.trim();
  if (!ev) return null;

  if (ev.startsWith("pictogram:")) {
    const p = lookup.get(ev);
    const tapped = inputs?.pictograms?.some((t) => t.id === ev) ?? true;
    const label = p ? pictogramLabel(p, lang) : ev.replace(/^pictogram:/, "").replace(/-/g, " ");
    return (
      <div className="flex items-center gap-3 rounded-3xl bg-tint p-3">
        <ArasaacImage id={p?.arasaac_id ?? null} alt={label} size={64} className="shrink-0 bg-white" />
        <p className="text-sm text-muted">
          {tapped ? t("card.youTapped") : t("card.pictogram")} <span className="font-medium text-ink" dir="auto">{label}</span>
        </p>
      </div>
    );
  }

  // Evidence is a quote from the patient's original words, or from the English translation of them.
  const quoteLang = inputs?.original_text?.includes(ev)
    ? lang
    : inputs?.translated_text?.includes(ev)
      ? "en"
      : undefined;

  return (
    <p className="text-sm text-muted">
      {t("card.fromYourWords")}{" "}
      <span className="text-ink" dir="auto" lang={quoteLang}>
        &ldquo;{ev}&rdquo;
      </span>
    </p>
  );
}

/**
 * Speak button for one text, or a plain note when the device has no voice for the language.
 * With a `label`, the translated field label is read first in the UI language's voice.
 */
export function SpeakButton({
  speaker,
  text,
  lang,
  label,
  className,
}: {
  speaker: Speaker;
  text: string;
  lang: string;
  label?: string;
  className?: string;
}) {
  const t = useT();
  if (!speaker.supported) return null;
  if (!speaker.hasVoice(lang)) {
    return <p className={cn("text-xs text-muted", className)}>{t("common.noVoice")}</p>;
  }
  return (
    <button
      type="button"
      onClick={() => speaker.speak(label ? [{ text: label, lang: t.lang }, { text, lang }] : text, lang)}
      className={cn(
        "inline-flex min-h-12 items-center gap-2 rounded-full bg-tint px-4 py-2 text-sm font-medium text-primary-strong transition active:scale-[0.98]",
        className,
      )}
    >
      <Volume2 size={18} aria-hidden />
      {t("common.readAloud")}
    </button>
  );
}

export type SummaryCardProps = {
  fieldKey: string;
  field: Field;
  summary: Pick<Summary, "localized" | "patient_language"> & { inputs?: SummaryInputs | null };
  /** Pass a shared speaker to show a Read aloud button. */
  speaker?: Speaker;
  /** Shown next to the label, e.g. a "Marked correct" tag. */
  status?: ReactNode;
  /** Replaces the value block, e.g. an inline edit form. */
  editor?: ReactNode;
  /** Buttons at the bottom of the card (Edit, Remove, Correct, Wrong…). */
  actions?: ReactNode;
  className?: string;
  /** DOM id, so a page can scroll this card into view. */
  id?: string;
  as?: "li" | "div";
};

export function SummaryCard({
  fieldKey,
  field,
  summary,
  speaker,
  status,
  editor,
  actions,
  className,
  id,
  as: Tag = "li",
}: SummaryCardProps) {
  const t = useT();
  const { text, lang } = patientValue(summary, fieldKey, field);
  const label = fieldLabel(fieldKey, t);
  const patientLang = summary.patient_language || "en";
  const showEnglish = patientLang !== "en" && field.source !== "patient_edit" && text !== field.value;
  const labelId = `field-${fieldKey.replace(/\./g, "-")}`;

  return (
    <Tag
      id={id}
      aria-labelledby={labelId}
      className={cn("flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={labelId} className="text-sm font-medium text-muted">
          {label}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {status}
          <SourceBadge source={field.source} />
        </div>
      </div>

      {editor ?? (
        <div className="flex flex-col gap-1">
          <p lang={lang} dir="auto" className="text-start text-2xl font-semibold leading-snug text-ink">
            {text}
          </p>
          {showEnglish && (
            <p className="text-sm text-muted">
              {t("card.english")}{" "}
              <span lang="en" dir="ltr">
                {field.value}
              </span>
            </p>
          )}
        </div>
      )}

      <Evidence field={field} lang={patientLang} inputs={summary.inputs} />

      {(speaker || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {speaker && <SpeakButton speaker={speaker} text={text} lang={lang} label={label} />}
          {actions}
        </div>
      )}
    </Tag>
  );
}
