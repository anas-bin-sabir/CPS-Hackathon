"use client";

import { Check, ChevronDown, ExternalLink, Languages, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArasaacImage } from "@/components/patient/arasaac-image";
import { SimpleSelect } from "@/components/shared/simple-select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { languageName } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { ArasaacResult, LabelSource, Pictogram, PictogramCategory } from "@/types";

export const CATEGORY_LABELS: Record<PictogramCategory, string> = {
  body: "Body areas",
  pain: "Pain scale",
  symptom: "Symptoms",
  duration: "Duration",
};

const ID_RE = /^[a-z0-9-]+$/;
const LANG_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

export type PictogramInput = Omit<Pictogram, "id"> & { id: string };

const field = "h-12 rounded-2xl border-line text-base";

const SOURCE_LABEL: Partial<Record<LabelSource, string>> = { ai: "Suggested by AI", arasaac: "From ARASAAC" };

function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * Add or edit one pictogram. `existing` null means "add". Saving goes through FastAPI.
 *
 * Adding is mostly automatic: search ARASAAC by a word, tap a picture, and the English label, id,
 * category and every translation are filled in for the admin to check and save.
 */
export function PictogramFormDialog({
  open,
  onOpenChange,
  existing,
  languages,
  takenIds,
  nextSortOrder,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing: Pictogram | null;
  languages: string[];
  takenIds: string[];
  /** Sort order a new pictogram gets in each category (after the last one). */
  nextSortOrder?: Partial<Record<PictogramCategory, number>>;
  onSave: (p: PictogramInput) => Promise<unknown>;
}) {
  // Bumped by "Save and add another" so the form starts fresh without closing.
  const [round, setRound] = useState(0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto rounded-[2rem] p-6 sm:max-w-2xl">
        {/* Remount the form each time so it starts from the selected item. */}
        {open ? (
          <PictogramForm
            key={`${existing?.id ?? "new"}-${round}`}
            existing={existing}
            languages={languages}
            takenIds={takenIds}
            nextSortOrder={nextSortOrder}
            onCancel={() => onOpenChange(false)}
            onSave={async (p, another) => {
              await onSave(p);
              if (another) setRound((r) => r + 1);
              else onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PictogramForm({
  existing,
  languages,
  takenIds,
  nextSortOrder,
  onCancel,
  onSave,
}: {
  existing: Pictogram | null;
  languages: string[];
  takenIds: string[];
  nextSortOrder?: Partial<Record<PictogramCategory, number>>;
  onCancel: () => void;
  onSave: (p: PictogramInput, addAnother: boolean) => Promise<void>;
}) {
  const [slug, setSlug] = useState(existing ? existing.id.replace(/^pictogram:/, "") : "");
  const [slugTouched, setSlugTouched] = useState(!!existing);
  const [category, setCategory] = useState<PictogramCategory>(existing?.category ?? "symptom");
  const [labels, setLabels] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {};
    for (const l of languages) base[l] = "";
    return { ...base, ...(existing?.labels ?? {}) };
  });
  const [sources, setSources] = useState<Record<string, LabelSource>>({});
  const [newLang, setNewLang] = useState("");
  const [arasaac, setArasaac] = useState(existing?.arasaac_id != null ? String(existing.arasaac_id) : "");
  const [value, setValue] = useState(existing?.value ?? "");
  const [sortOrder, setSortOrder] = useState(
    String(existing?.sort_order ?? nextSortOrder?.[existing?.category ?? "symptom"] ?? 0),
  );
  const [sortTouched, setSortTouched] = useState(!!existing);
  const [active, setActive] = useState(existing?.active ?? true);
  const [saving, setSaving] = useState<null | "save" | "another">(null);
  const [translating, setTranslating] = useState(false);
  const [translateNote, setTranslateNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualId, setManualId] = useState(!!existing);

  const arasaacId = /^\d+$/.test(arasaac) ? Number(arasaac) : null;
  const missing = Object.keys(labels).filter((k) => k !== "en" && !labels[k]?.trim());

  function setEnglish(text: string) {
    setLabels((l) => ({ ...l, en: text }));
    setSources((s) => ({ ...s, en: "admin" }));
    if (!slugTouched) setSlug(slugify(text));
  }

  function pickCategory(c: PictogramCategory) {
    setCategory(c);
    if (!sortTouched && nextSortOrder?.[c] !== undefined) setSortOrder(String(nextSortOrder[c]));
  }

  async function fillTranslations(english: string, id: number | null, only: string[]) {
    if (!english.trim() || only.length === 0) return;
    setTranslating(true);
    setTranslateNote(null);
    try {
      const res = await api.suggestPictogramLabels({ english: english.trim(), languages: only, arasaac_id: id });
      // Only fill fields that are still empty, so nothing the admin typed is overwritten.
      setLabels((l) => {
        const next = { ...l };
        for (const code of only) if (!next[code]?.trim() && res.labels[code]) next[code] = res.labels[code];
        return next;
      });
      setSources((s) => {
        const next = { ...s };
        for (const code of only) if (res.labels[code]) next[code] = res.sources[code] ?? "ai";
        return next;
      });
      const left = only.filter((c) => !res.labels[c]);
      setTranslateNote(
        left.length
          ? `Couldn't suggest ${left.map(languageName).join(", ")}. Type ${left.length === 1 ? "it" : "them"} in, or try again.`
          : "Suggestions filled in. Check them before saving.",
      );
    } catch (e) {
      setTranslateNote(e instanceof Error ? e.message : "Couldn't get suggestions. Type the labels in.");
    } finally {
      setTranslating(false);
    }
  }

  function choose(result: ArasaacResult) {
    setArasaac(String(result.arasaac_id));
    setError(null);
    if (existing) return; // Editing: only swap the picture.
    const english = labels.en?.trim() || capitalize(result.keywords[0] ?? "");
    if (!labels.en?.trim()) setEnglish(english);
    pickCategory(result.suggested_category);
    void fillTranslations(english, result.arasaac_id, missing);
  }

  function addLanguage() {
    const code = newLang.trim().toLowerCase();
    if (!LANG_RE.test(code)) {
      setError("Language codes look like en, ur or pt-BR.");
      return;
    }
    setError(null);
    setLabels((l) => (code in l ? l : { ...l, [code]: "" }));
    setNewLang("");
  }

  async function submit(e: FormEvent, addAnother = false) {
    e.preventDefault();
    setError(null);
    if (!ID_RE.test(slug)) return setError("Id: use lowercase letters, numbers and dashes, for example left-arm.");
    if (!existing && takenIds.includes(`pictogram:${slug}`)) return setError("That id is already in the library. Edit it instead.");
    const cleaned = Object.fromEntries(
      Object.entries(labels)
        .map(([k, v]) => [k, v.trim()] as const)
        .filter(([, v]) => v),
    );
    if (!cleaned.en) return setError("An English label is required.");
    if (Object.values(cleaned).some((v) => v.length > 60)) return setError("Labels must be 60 characters or fewer.");
    if (arasaac && arasaacId === null) return setError("ARASAAC id must be a whole number.");
    const order = Number(sortOrder);
    if (!Number.isInteger(order)) return setError("Sort order must be a whole number.");

    setSaving(addAnother ? "another" : "save");
    try {
      await onSave(
        {
          id: `pictogram:${slug}`,
          category,
          arasaac_id: arasaacId,
          labels: cleaned,
          value: value.trim() || null,
          sort_order: order,
          active,
        },
        addAnother,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl font-semibold text-ink">
          {existing ? `Edit ${existing.labels.en ?? existing.id}` : "Add pictogram"}
        </DialogTitle>
        <DialogDescription className="text-muted">
          {existing
            ? "Patients see the label in their language next to the image."
            : "Search for a word and tap a picture. The label, id, group and translations fill in for you to check."}
        </DialogDescription>
      </DialogHeader>

      <ArasaacPicker selectedId={arasaacId} initialQuery={existing?.labels.en ?? ""} onPick={choose} />

      <div className="flex items-center gap-4 rounded-3xl bg-tint p-3">
        <ArasaacImage id={arasaacId} alt={labels.en || "Preview"} size={88} className="rounded-2xl bg-white" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-sm font-medium text-ink">
            {arasaacId !== null ? `ARASAAC #${arasaacId}` : "No picture chosen"}
          </p>
          {manualId ? (
            <>
              <label htmlFor="pg-arasaac" className="sr-only">
                ARASAAC id
              </label>
              <Input
                id="pg-arasaac"
                inputMode="numeric"
                value={arasaac}
                onChange={(e) => setArasaac(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="e.g. 2340"
                className={field}
              />
            </>
          ) : (
            <button
              type="button"
              onClick={() => setManualId(true)}
              className="inline-flex min-h-12 w-fit items-center gap-1 text-sm font-medium text-primary-strong underline underline-offset-2"
            >
              Enter an ARASAAC id instead
            </button>
          )}
          <a
            href="https://arasaac.org/pictograms/search"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 w-fit items-center gap-1 text-sm font-medium text-primary-strong underline underline-offset-2"
          >
            Browse arasaac.org <ExternalLink size={14} aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pg-label-en" className="text-sm font-medium text-ink">
            English label *
          </label>
          <Input
            id="pg-label-en"
            value={labels.en ?? ""}
            maxLength={60}
            onChange={(e) => setEnglish(e.target.value)}
            placeholder="Sore throat"
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Group</span>
          <SimpleSelect
            label="Group"
            value={category}
            onChange={(v) => pickCategory(v as PictogramCategory)}
            options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
            className="w-full"
          />
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className="text-sm font-medium text-ink">Translations</legend>
          <button
            type="button"
            onClick={() => void fillTranslations(labels.en ?? "", arasaacId, missing)}
            disabled={translating || !labels.en?.trim() || missing.length === 0}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-strong/10 px-4 text-sm font-semibold text-primary-strong transition hover:bg-primary-strong/15 disabled:opacity-50 dark:text-primary"
          >
            {translating ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Sparkles size={16} aria-hidden />}
            {missing.length ? `Suggest ${missing.length} missing` : "All filled in"}
          </button>
        </div>
        {translateNote ? (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-tint px-3 py-2 text-sm text-ink">
            <Languages size={16} aria-hidden className="shrink-0 text-primary-strong" />
            {translateNote}
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.keys(labels)
            .filter((lang) => lang !== "en")
            .map((lang) => (
              <div key={lang} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`pg-label-${lang}`} className="text-xs font-medium text-muted">
                    {languageName(lang)}
                  </label>
                  {sources[lang] && SOURCE_LABEL[sources[lang]] ? (
                    <span className="inline-flex items-center gap-1 text-xs text-primary-strong dark:text-primary">
                      <Sparkles size={12} aria-hidden /> {SOURCE_LABEL[sources[lang]]}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  <Input
                    id={`pg-label-${lang}`}
                    lang={lang}
                    dir="auto"
                    value={labels[lang]}
                    maxLength={60}
                    placeholder={translating && !labels[lang] ? "Suggesting…" : ""}
                    onChange={(e) => {
                      setLabels((l) => ({ ...l, [lang]: e.target.value }));
                      setSources((s) => ({ ...s, [lang]: "admin" }));
                    }}
                    className={cn(field, translating && !labels[lang] && "animate-pulse")}
                  />
                  {!languages.includes(lang) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLabels((l) => {
                          const next = { ...l };
                          delete next[lang];
                          return next;
                        })
                      }
                      aria-label={`Remove ${languageName(lang)} label`}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tint"
                    >
                      <X size={16} aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="pg-new-lang" className="sr-only">
            New language code
          </label>
          <Input
            id="pg-new-lang"
            value={newLang}
            onChange={(e) => setNewLang(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLanguage();
              }
            }}
            placeholder="Language code, e.g. de"
            className={`${field} max-w-48`}
          />
          <button
            type="button"
            onClick={addLanguage}
            className="inline-flex h-12 items-center gap-1 rounded-full bg-tint px-4 text-sm font-medium text-ink hover:bg-line"
          >
            <Plus size={16} aria-hidden /> Add language
          </button>
        </div>
      </fieldset>

      <details className="group rounded-3xl border border-line p-4" open={!!existing}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-ink">
          More options: id, value, order, visibility
          <ChevronDown size={16} aria-hidden className="text-muted transition group-open:rotate-180" />
        </summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pg-id" className="text-sm font-medium text-ink">
              Id
            </label>
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted">pictogram:</span>
              <Input
                id="pg-id"
                value={slug}
                disabled={!!existing}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                }}
                placeholder="sore-throat"
                className={field}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pg-value" className="text-sm font-medium text-ink">
              Value <span className="font-normal text-muted">(optional)</span>
            </label>
            <Input
              id="pg-value"
              value={value}
              maxLength={40}
              onChange={(e) => setValue(e.target.value)}
              placeholder={category === "pain" ? "7" : category === "duration" ? "2 days" : ""}
              className={field}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pg-order" className="text-sm font-medium text-ink">
              Sort order
            </label>
            <Input
              id="pg-order"
              inputMode="numeric"
              value={sortOrder}
              onChange={(e) => {
                setSortTouched(true);
                setSortOrder(e.target.value.replace(/[^\d-]/g, ""));
              }}
              className={field}
            />
          </div>
          <label className="inline-flex min-h-12 items-center gap-3 self-end text-sm text-ink">
            <Switch checked={active} onCheckedChange={setActive} />
            Shown to patients
          </label>
        </div>
      </details>

      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving !== null}
          className="inline-flex h-12 items-center justify-center rounded-full bg-tint px-5 font-medium text-ink hover:bg-line"
        >
          Cancel
        </button>
        {existing ? null : (
          <button
            type="button"
            onClick={(e) => void submit(e, true)}
            disabled={saving !== null || translating}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-tint px-5 font-medium text-ink hover:bg-line disabled:opacity-60"
          >
            {saving === "another" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Plus size={16} aria-hidden />}
            Save and add another
          </button>
        )}
        <button
          type="submit"
          disabled={saving !== null || translating}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary-strong px-6 font-medium text-white hover:bg-primary disabled:opacity-60"
        >
          {saving === "save" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Check size={16} aria-hidden />}
          Save
        </button>
      </div>
    </form>
  );
}

/** Search box plus a grid of ARASAAC results. Searches 400 ms after typing stops. */
function ArasaacPicker({
  selectedId,
  initialQuery,
  onPick,
}: {
  selectedId: number | null;
  initialQuery: string;
  onPick: (r: ArasaacResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ArasaacResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const run = ++latest.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.searchArasaac(q);
        if (run === latest.current) setResults(res.results);
      } catch (e) {
        if (run === latest.current) setError(e instanceof Error ? e.message : "Search failed.");
      } finally {
        if (run === latest.current) setLoading(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);

  const showResults = query.trim().length >= 2;

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="pg-search" className="text-sm font-medium text-ink">
        Find a picture
      </label>
      <div className="relative">
        <Search size={18} aria-hidden className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          id="pg-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={initialQuery ? `Search, for example "${initialQuery.toLowerCase()}"` : "Type a word in English, for example sore throat"}
          autoComplete="off"
          className={cn(field, "ps-11")}
        />
        {loading ? (
          <Loader2 size={18} aria-hidden className="absolute end-4 top-1/2 -translate-y-1/2 animate-spin text-muted" />
        ) : null}
      </div>

      {showResults ? (
        error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : loading && !results ? (
          <ul aria-hidden className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="aspect-square animate-pulse rounded-2xl bg-tint" />
            ))}
          </ul>
        ) : results && results.length === 0 ? (
          <p className="text-sm text-muted">No ARASAAC pictures for that word. Try a simpler word.</p>
        ) : results ? (
          <ul aria-label="ARASAAC results" className={cn("grid grid-cols-3 gap-2 sm:grid-cols-6", loading && "opacity-60")}>
            {results.slice(0, 18).map((r) => {
              const selected = r.arasaac_id === selectedId;
              return (
                <li key={r.arasaac_id}>
                  <button
                    type="button"
                    onClick={() => onPick(r)}
                    aria-pressed={selected}
                    title={r.keywords.join(", ")}
                    className={cn(
                      "flex w-full flex-col items-center gap-1 rounded-2xl border-2 bg-white p-1.5 transition",
                      selected ? "border-primary-strong ring-2 ring-primary-strong" : "border-transparent hover:border-line",
                    )}
                  >
                    <ArasaacImage id={r.arasaac_id} alt="" size={72} />
                    <span className="line-clamp-1 w-full text-center text-xs text-[#0b1330]">{r.keywords[0] ?? `#${r.arasaac_id}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null
      ) : null}
    </div>
  );
}
