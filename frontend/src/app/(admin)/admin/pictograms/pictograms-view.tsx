"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Shapes } from "lucide-react";
import { useMemo, useState } from "react";
import { CATEGORY_LABELS, PictogramFormDialog } from "@/components/admin/pictogram-form";
import { ArasaacCredit } from "@/components/patient/arasaac-credit";
import { ArasaacImage } from "@/components/patient/arasaac-image";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { adminKeys, useAdminPictograms } from "@/hooks/use-admin-data";
import { api } from "@/lib/api";
import { languageName } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { Pictogram, PictogramCategory } from "@/types";
import { LANGUAGES } from "@/lib/languages";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as PictogramCategory[];

export default function AdminPictogramsPage() {
  const qc = useQueryClient();
  const library = useAdminPictograms();
  const [editing, setEditing] = useState<Pictogram | null>(null);
  const [open, setOpen] = useState(false);

  const groups = useMemo(() => {
    const g: Record<PictogramCategory, Pictogram[]> = { body: [], pain: [], symptom: [], duration: [] };
    for (const p of library.data ?? []) g[p.category]?.push(p);
    for (const c of CATEGORIES) g[c].sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
    return g;
  }, [library.data]);

  // Every patient language offered at onboarding, plus any other language used in the library.
  const languages = useMemo(() => {
    const set = new Set<string>(LANGUAGES.map((l) => l.code));
    for (const p of library.data ?? []) for (const k of Object.keys(p.labels ?? {})) set.add(k);
    return [...set];
  }, [library.data]);

  // New pictograms go after the last one in their group.
  const nextSortOrder = useMemo(() => {
    const next: Partial<Record<PictogramCategory, number>> = {};
    for (const c of CATEGORIES) next[c] = groups[c].reduce((m, p) => Math.max(m, p.sort_order), 0) + 10;
    return next;
  }, [groups]);

  function openEditor(p: Pictogram | null) {
    setEditing(p);
    setOpen(true);
  }

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
            Pictogram <span className="font-bold">library</span>
          </h1>
          <p className="text-muted">
            Body areas, pain faces, symptoms and durations that patients can tap. To add one, search a word, pick a
            picture, and check the suggested translations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-strong px-6 font-medium text-white transition hover:bg-primary"
        >
          <Plus size={18} aria-hidden /> Add pictograms
        </button>
      </section>

      <ArasaacCredit className="-mt-2" />

      {library.isLoading ? (
        <div role="status" className="flex flex-col gap-4">
          <span className="sr-only">Loading library…</span>
          {CATEGORIES.slice(0, 2).map((c) => (
            <div key={c} aria-hidden className="flex flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
              <div className="h-6 w-40 animate-pulse rounded-full bg-tint" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-3xl border border-line p-3">
                    <div className="h-16 w-16 shrink-0 animate-pulse rounded-2xl bg-tint" />
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="h-4 w-2/3 animate-pulse rounded-full bg-tint" />
                      <div className="h-3 w-1/2 animate-pulse rounded-full bg-tint" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : library.isError ? (
        <ErrorState error={library.error} onRetry={() => library.refetch()} />
      ) : !library.data?.length ? (
        <EmptyState title="The library is empty" icon={<Shapes size={22} aria-hidden />}>
          Patients see a built-in set until you add pictograms here.
        </EmptyState>
      ) : (
        CATEGORIES.map((c) => (
          <section key={c} aria-labelledby={`cat-${c}`} className="flex flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
            <h2 id={`cat-${c}`} className="text-xl font-semibold text-ink">
              {CATEGORY_LABELS[c]} <span className="text-base font-normal text-muted">({groups[c].length})</span>
            </h2>
            {groups[c].length ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {groups[c].map((p) => (
                  <li
                    key={p.id}
                    className={cn("flex items-center gap-3 rounded-3xl border border-line p-3", !p.active && "bg-tint/60")}
                  >
                    <ArasaacImage
                      id={p.arasaac_id}
                      alt={p.labels.en ?? p.id}
                      size={64}
                      className={cn("shrink-0 rounded-2xl bg-white", !p.active && "opacity-50")}
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-semibold text-ink">{p.labels.en ?? p.id}</span>
                      {Object.entries(p.labels)
                        .filter(([k]) => k !== "en")
                        .map(([k, v]) => (
                          <span key={k} className="truncate text-sm text-muted" lang={k} dir="auto" title={languageName(k)}>
                            {v}
                          </span>
                        ))}
                      <span className="truncate text-xs text-muted">
                        {p.id}
                        {p.value ? ` · value ${p.value}` : ""} · #{p.sort_order}
                      </span>
                      {!p.active ? (
                        <span className="w-fit rounded-full bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning">Retired</span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditor(p)}
                      aria-label={`Edit ${p.labels.en ?? p.id}`}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tint text-primary-strong transition hover:bg-line"
                    >
                      <Pencil size={16} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">None yet. Patients see the built-in set for this category.</p>
            )}
          </section>
        ))
      )}

      <PictogramFormDialog
        open={open}
        onOpenChange={setOpen}
        existing={editing}
        languages={languages}
        takenIds={(library.data ?? []).map((p) => p.id)}
        nextSortOrder={nextSortOrder}
        onSave={async ({ id, ...body }) => {
          await api.upsertPictogram(id, body);
          await Promise.all([
            qc.invalidateQueries({ queryKey: adminKeys.pictograms }),
            qc.invalidateQueries({ queryKey: ["pictograms"] }),
            qc.invalidateQueries({ queryKey: ["admin", "audit"] }),
            qc.invalidateQueries({ queryKey: ["admin", "stats"] }),
          ]);
        }}
      />
    </>
  );
}
