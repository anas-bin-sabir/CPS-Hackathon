"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase";
import type { Pictogram, PictogramCategory } from "@/types";

export type PictogramGroups = Record<PictogramCategory, Pictogram[]>;

const CATEGORIES: PictogramCategory[] = ["body", "pain", "symptom", "duration"];

function def(
  category: PictogramCategory,
  slug: string,
  en: string,
  sort_order: number,
  value: string | null = null,
): Pictogram {
  return { id: `pictogram:${slug}`, category, arasaac_id: null, labels: { en }, value, sort_order, active: true };
}

/**
 * Built-in set used only when the admin library is empty or can't be read, so the demo flow
 * never dead-ends. Ids follow the same `pictogram:<slug>` scheme as the library.
 */
export const DEFAULT_PICTOGRAMS: Pictogram[] = [
  def("body", "head", "Head", 1),
  def("body", "chest", "Chest", 2),
  def("body", "stomach", "Stomach", 3),
  def("body", "left-arm", "Left arm", 4),
  def("body", "right-arm", "Right arm", 5),
  def("body", "left-leg", "Left leg", 6),
  def("body", "right-leg", "Right leg", 7),
  def("body", "back", "Back", 8),
  ...Array.from({ length: 11 }, (_, n) => def("pain", `pain-${n}`, `Pain ${n}`, n, String(n))),
  def("symptom", "fever", "Fever", 1),
  def("symptom", "nausea", "Nausea", 2),
  def("symptom", "dizziness", "Dizziness", 3),
  def("symptom", "cough", "Cough", 4),
  def("symptom", "breathless", "Hard to breathe", 5),
  def("symptom", "tired", "Tired", 6),
  def("duration", "today", "Today", 1, "today"),
  def("duration", "1-day", "1 day", 2, "1 day"),
  def("duration", "2-3-days", "2 to 3 days", 3, "2-3 days"),
  def("duration", "1-week", "About a week", 4, "1 week"),
  def("duration", "longer", "Longer", 5, "longer"),
];

export function groupPictograms(rows: Pictogram[]): PictogramGroups {
  const groups: PictogramGroups = { body: [], pain: [], symptom: [], duration: [] };
  for (const p of rows) groups[p.category]?.push(p);
  for (const c of CATEGORIES) groups[c].sort((a, b) => a.sort_order - b.sort_order);
  return groups;
}

/** Active pictograms from the library. Shared by `usePictograms` and prefetching in the app shell. */
export const pictogramsQuery = () =>
  queryOptions({
    queryKey: ["pictograms"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("pictograms")
        .select("*")
        .eq("active", true)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Pictogram[];
    },
  });

/** Active pictograms from the admin-managed library, grouped by category and sorted by sort_order. */
export function usePictograms() {
  const query = useQuery(pictogramsQuery());

  const rows = query.data ?? [];
  const fromLibrary = groupPictograms(rows);
  const defaults = groupPictograms(DEFAULT_PICTOGRAMS);
  const settled = query.isSuccess || query.isError;
  // Per category: library first, built-in set only if the library has nothing for it.
  const groups = settled
    ? (Object.fromEntries(
        CATEGORIES.map((c) => [c, fromLibrary[c].length ? fromLibrary[c] : defaults[c]]),
      ) as PictogramGroups)
    : undefined;
  const usingDefaults = settled && CATEGORIES.some((c) => fromLibrary[c].length === 0);

  return { groups, pictograms: rows, usingDefaults, isLoading: query.isLoading, error: query.error, query };
}

/** Label in the patient's language, falling back to English, then the id. */
export function pictogramLabel(p: Pick<Pictogram, "id" | "labels">, lang?: string | null): string {
  return (lang && p.labels?.[lang]) || p.labels?.en || p.id.replace(/^pictogram:/, "").replace(/-/g, " ");
}
