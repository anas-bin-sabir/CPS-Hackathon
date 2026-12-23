"use client";

import { CheckCircle2, CircleHelp, Languages, MicOff, PencilLine, Quote, Shapes } from "lucide-react";
import { ArasaacImage } from "@/components/patient/arasaac-image";
import { ArasaacCredit } from "@/components/patient/arasaac-credit";
import { DEFAULT_PICTOGRAMS, pictogramLabel, usePictograms } from "@/hooks/use-pictograms";
import { FIELD_LABELS, SOURCE_LABELS, formatDateTime, languageName, translationLabel } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import {
  LIST_FIELDS,
  SINGLE_FIELDS,
  type DoctorSummary,
  type Field,
  type Pictogram,
  type PictogramTap,
  type SummaryInputs,
} from "@/types";

type Lookup = (id: string) => Pick<Pictogram, "id" | "labels" | "arasaac_id"> | null;

/** Library lookup by pictogram id, falling back to the built-in set for ids not in the library. */
function usePictogramLookup(): Lookup {
  const { pictograms } = usePictograms();
  const map = new Map<string, Pictogram>();
  for (const p of DEFAULT_PICTOGRAMS) map.set(p.id, p);
  for (const p of pictograms) map.set(p.id, p);
  return (id) => map.get(id) ?? null;
}

function PictogramChip({ tap, lookup, lang, size = 56 }: { tap: PictogramTap & { arasaac_id?: number | null }; lookup: Lookup; lang: string; size?: number }) {
  const p = lookup(tap.id);
  const en = pictogramLabel(p ?? { id: tap.id, labels: {} }, "en");
  const local = p && lang !== "en" ? p.labels?.[lang] : undefined;
  const arasaacId = p?.arasaac_id ?? tap.arasaac_id ?? null;
  return (
    <span className="inline-flex items-center gap-3 rounded-2xl bg-tint p-2 pr-4">
      <ArasaacImage id={arasaacId} alt={en} size={size} className="rounded-xl bg-white" />
      <span className="flex flex-col">
        <span className="font-medium text-ink">{en}</span>
        {local ? (
          <span className="text-sm text-muted" lang={lang} dir="auto">
            {local}
          </span>
        ) : null}
      </span>
    </span>
  );
}

function Evidence({ field, lookup, lang }: { field: Field; lookup: Lookup; lang: string }) {
  const isPictogram = field.evidence.startsWith("pictogram:");
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-muted">
        Evidence · {SOURCE_LABELS[field.source] ?? field.source}
      </span>
      {isPictogram ? (
        <span className="flex items-center gap-2">
          <PictogramChip tap={{ id: field.evidence, category: "body" }} lookup={lookup} lang={lang} size={48} />
          <span className="text-sm text-muted">Pictogram tapped</span>
        </span>
      ) : (
        <blockquote className="flex gap-2 rounded-2xl bg-tint p-3 text-ink">
          <Quote size={16} className="mt-0.5 shrink-0 text-primary-strong" aria-hidden />
          <span dir="auto">“{field.evidence}”</span>
        </blockquote>
      )}
      {field.source === "patient_edit" ? (
        <span className="inline-flex items-center gap-1 text-xs text-muted">
          <PencilLine size={13} aria-hidden /> The patient edited this value. The evidence shown is their original input.
        </span>
      ) : null}
    </div>
  );
}

function Confirmation({ status, confirmedAt }: { status: string | undefined; confirmedAt: string | null }) {
  if (status === "correct") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
        <CheckCircle2 size={16} aria-hidden />
        Confirmed by patient
        {confirmedAt ? <span className="font-normal text-muted">· {formatDateTime(confirmedAt)}</span> : null}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <CircleHelp size={16} aria-hidden /> Not confirmed by patient
    </span>
  );
}

function FieldRow({
  label,
  field,
  fieldKey,
  summary,
  lookup,
}: {
  label: string;
  field: Field;
  fieldKey: string;
  summary: DoctorSummary;
  lookup: Lookup;
}) {
  return (
    <div className="grid gap-3 border-t border-line py-4 first:border-t-0 sm:grid-cols-[10rem_1fr]">
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd className="flex flex-col gap-3">
        <p className="text-lg font-semibold text-ink">{field.value}</p>
        <Evidence field={field} lookup={lookup} lang={summary.patient_language} />
        <Confirmation status={summary.item_confirmations?.[fieldKey]} confirmedAt={summary.confirmed_at} />
      </dd>
    </div>
  );
}

export function StructuredSummaryCard({ summary }: { summary: DoctorSummary }) {
  const lookup = usePictogramLookup();
  // Only the patient-confirmed snapshot is ever shown to a doctor.
  const s = summary.confirmed_content;

  if (!s) {
    return (
      <p className="rounded-2xl bg-tint p-4 text-muted">
        No patient-confirmed summary is available. Check the original inputs.
      </p>
    );
  }

  const rows: { key: string; label: string; field: Field | null }[] = [];
  for (const k of SINGLE_FIELDS) rows.push({ key: k, label: FIELD_LABELS[k], field: s[k] });
  for (const k of LIST_FIELDS) {
    if (!s[k].length) rows.push({ key: k, label: FIELD_LABELS[k], field: null });
    s[k].forEach((f, i) => rows.push({ key: `${k}.${i}`, label: `${FIELD_LABELS[k]}${s[k].length > 1 ? ` ${i + 1}` : ""}`, field: f }));
  }

  return (
    <div className="flex flex-col gap-6">
      {s.overview ? (
        <div className="rounded-3xl bg-tint p-4">
          <p className="text-sm font-semibold text-primary-strong">Overview</p>
          <p className="mt-1 text-lg leading-relaxed text-ink">{s.overview}</p>
          <p className="mt-1 text-xs text-muted">
            Written from the patient&apos;s words and checked in code: no diagnosis, nothing the patient didn&apos;t say. The patient
            saw it in their language before sharing. Each item below links to the exact words.
          </p>
        </div>
      ) : null}
      <dl>
        {rows.map(({ key, label, field }) =>
          field ? (
            <FieldRow key={key} fieldKey={key} label={label} field={field} summary={summary} lookup={lookup} />
          ) : (
            <div key={key} className="grid gap-1 border-t border-line py-3 first:border-t-0 sm:grid-cols-[10rem_1fr]">
              <dt className="text-sm font-semibold text-muted">{label}</dt>
              <dd className="text-sm text-muted">Not reported</dd>
            </div>
          ),
        )}
      </dl>

      <section aria-labelledby="not-asked-heading" className="rounded-3xl bg-tint p-5">
        <h3 id="not-asked-heading" className="flex items-center gap-2 font-semibold text-ink">
          <CircleHelp size={18} className="text-primary-strong" aria-hidden /> Not yet asked
        </h3>
        {s.missing_information.length ? (
          <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-6 text-ink">
            {s.missing_information.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Nothing flagged as missing.</p>
        )}
      </section>
    </div>
  );
}

export function OriginalInputsCard({ summary }: { summary: DoctorSummary }) {
  const lookup = usePictogramLookup();
  const lang = summary.patient_language;
  const tLabel = translationLabel(summary.translation_by);
  const inputs: Partial<SummaryInputs> = summary.inputs ?? {};
  const original = inputs.original_text ?? null;
  const translated = inputs.translated_text ?? null;
  const pictograms = inputs.pictograms ?? [];
  const modes = inputs.input_modes ?? [];
  const showTranslation = !!translated && translated !== original;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted">Patient&apos;s own words · {languageName(lang)}</h3>
        {original ? (
          <p lang={lang} dir="auto" className="whitespace-pre-wrap rounded-2xl bg-tint p-4 text-lg text-ink">
            {original}
          </p>
        ) : (
          <p className="text-sm text-muted">No speech or typed text. The patient used pictograms only.</p>
        )}
      </div>

      {showTranslation ? (
        <div className="flex flex-col gap-2">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-muted">
            English translation
            {tLabel ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-primary-strong">
                <Languages size={13} aria-hidden /> {tLabel}
              </span>
            ) : null}
          </h3>
          <p lang="en" dir="auto" className="whitespace-pre-wrap rounded-2xl border border-line p-4 text-ink">
            {translated}
          </p>
        </div>
      ) : original && lang !== "en" && summary.translation_by === "none" ? (
        <p className="text-sm text-muted">Translation was not available for this summary.</p>
      ) : null}

      <div className="flex flex-col gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-muted">
          <Shapes size={16} aria-hidden /> Pictograms tapped
        </h3>
        {pictograms.length ? (
          <>
            <ul className="flex flex-wrap gap-2">
              {pictograms.map((tap, i) => (
                <li key={`${tap.id}-${i}`}>
                  <PictogramChip tap={tap} lookup={lookup} lang={lang} />
                </li>
              ))}
            </ul>
            <ArasaacCredit />
          </>
        ) : (
          <p className="text-sm text-muted">No pictograms tapped.</p>
        )}
      </div>

      <p className={cn("flex items-center gap-2 text-sm text-muted")}>
        <MicOff size={16} aria-hidden />
        Audio not stored.{" "}
        {modes.includes("speech") ? "Speech was transcribed and the recording discarded." : null}
      </p>
    </div>
  );
}
