"use client";

import { ExternalLink, Loader2, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ArasaacImage } from "@/components/patient/arasaac-image";
import { SimpleSelect } from "@/components/shared/simple-select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { languageName } from "@/lib/clinical";
import type { Pictogram, PictogramCategory } from "@/types";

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

/** Add or edit one pictogram. `existing` null means "add". Saving goes through FastAPI. */
export function PictogramFormDialog({
  open,
  onOpenChange,
  existing,
  languages,
  takenIds,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing: Pictogram | null;
  languages: string[];
  takenIds: string[];
  onSave: (p: PictogramInput) => Promise<unknown>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] overflow-y-auto rounded-[2rem] p-6 sm:max-w-lg"
      >
        {/* Remount the form each time so it starts from the selected item. */}
        {open ? (
          <PictogramForm
            key={existing?.id ?? "new"}
            existing={existing}
            languages={languages}
            takenIds={takenIds}
            onCancel={() => onOpenChange(false)}
            onSave={async (p) => {
              await onSave(p);
              onOpenChange(false);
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
  onCancel,
  onSave,
}: {
  existing: Pictogram | null;
  languages: string[];
  takenIds: string[];
  onCancel: () => void;
  onSave: (p: PictogramInput) => Promise<void>;
}) {
  const [slug, setSlug] = useState(existing ? existing.id.replace(/^pictogram:/, "") : "");
  const [category, setCategory] = useState<PictogramCategory>(existing?.category ?? "body");
  const [labels, setLabels] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {};
    for (const l of languages) base[l] = "";
    return { ...base, ...(existing?.labels ?? {}) };
  });
  const [newLang, setNewLang] = useState("");
  const [arasaac, setArasaac] = useState(existing?.arasaac_id != null ? String(existing.arasaac_id) : "");
  const [value, setValue] = useState(existing?.value ?? "");
  const [sortOrder, setSortOrder] = useState(String(existing?.sort_order ?? 0));
  const [active, setActive] = useState(existing?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const arasaacId = /^\d+$/.test(arasaac) ? Number(arasaac) : null;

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

  async function submit(e: FormEvent) {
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

    setSaving(true);
    try {
      await onSave({
        id: `pictogram:${slug}`,
        category,
        arasaac_id: arasaacId,
        labels: cleaned,
        value: value.trim() || null,
        sort_order: order,
        active,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl font-semibold text-ink">
          {existing ? `Edit ${existing.labels.en ?? existing.id}` : "Add pictogram"}
        </DialogTitle>
        <DialogDescription className="text-muted">Patients see the label in their language next to the image.</DialogDescription>
      </DialogHeader>

      <div className="flex items-center gap-4 rounded-3xl bg-tint p-3">
        <ArasaacImage id={arasaacId} alt={labels.en || "Preview"} size={88} className="rounded-2xl bg-white" />
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="pg-arasaac" className="text-sm font-medium text-ink">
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
          <a
            href="https://arasaac.org/pictograms/search"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-1 text-sm font-medium text-primary-strong underline underline-offset-2"
          >
            Find ids on arasaac.org <ExternalLink size={14} aria-hidden />
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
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
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
              placeholder="left-arm"
              className={field}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Category</span>
          <SimpleSelect
            label="Category"
            value={category}
            onChange={(v) => setCategory(v as PictogramCategory)}
            options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
            className="w-full"
          />
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium text-ink">Labels</legend>
        {Object.keys(labels).map((lang) => (
          <div key={lang} className="flex items-center gap-2">
            <label htmlFor={`pg-label-${lang}`} className="w-24 shrink-0 text-sm text-muted">
              {languageName(lang)}
              {lang === "en" ? " *" : ""}
            </label>
            <Input
              id={`pg-label-${lang}`}
              lang={lang}
              dir="auto"
              value={labels[lang]}
              maxLength={60}
              onChange={(e) => setLabels((l) => ({ ...l, [lang]: e.target.value }))}
              className={field}
            />
            {lang !== "en" && !languages.includes(lang) ? (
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
        ))}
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
            placeholder="Language code, e.g. ar"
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

      <div className="grid gap-4 sm:grid-cols-2">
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
            onChange={(e) => setSortOrder(e.target.value.replace(/[^\d-]/g, ""))}
            className={field}
          />
        </div>
      </div>

      <label className="inline-flex min-h-12 items-center gap-3 text-sm text-ink">
        <Switch
          checked={active}
          onCheckedChange={setActive}

        />
        Active (shown to patients). Turn off to retire it.
      </label>

      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex h-12 items-center justify-center rounded-full bg-tint px-5 font-medium text-ink hover:bg-line"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary-strong px-6 font-medium text-white hover:bg-primary disabled:opacity-60"
        >
          {saving ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
          Save
        </button>
      </div>
    </form>
  );
}
