"use client";

import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

// Placeholders shaped like the real content, so the page doesn't jump when data arrives. Each
// block is one live region (role="status") with a screen-reader label; the shapes themselves are
// hidden from assistive tech. Colours come from theme tokens (bg-surface, bg-tint, border-line), so
// they follow light, dark and high-contrast modes. The pulse is cut short by the
// prefers-reduced-motion rule in globals.css.

/**
 * Live region wrapper that announces `label`. The shapes carry no text, so there is nothing else to
 * read; blocks that do show text (table headers) mark themselves aria-hidden.
 */
export function SkeletonStatus({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Patient screens announce in the patient's language. */
function usePatientLoadingLabel() {
  return useT()("common.loading");
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Text-line placeholder. Widths vary a little so a list doesn't look like a barcode. */
function Line({ className }: { className?: string }) {
  return <Skeleton className={cn("h-4 rounded-full", className)} />;
}

/* ------------------------------------------------------------------------------------------------
 * Card lists
 * --------------------------------------------------------------------------------------------- */

/** One row shaped like the doctor queue row: badges, a title, a meta line and a chevron. */
function QueueRowSkeleton({ index }: { index: number }) {
  return (
    <li className="flex items-center gap-4 rounded-[2rem] bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <Skeleton className={cn("h-6 rounded-full", index % 2 ? "w-1/2" : "w-2/3")} />
        <div className="flex items-center gap-3">
          <Line className="w-24" />
          <Line className="w-16" />
        </div>
      </div>
      <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
    </li>
  );
}

/** Vertical list of cards, as in the doctor queue. */
export function CardListSkeleton({
  label,
  rows = 3,
  withHeading = false,
  className,
}: {
  label: string;
  rows?: number;
  /** Show a section heading placeholder above the list. */
  withHeading?: boolean;
  className?: string;
}) {
  return (
    <SkeletonStatus label={label} className={cn("flex flex-col gap-3", className)}>
      {withHeading ? <Skeleton className="h-7 w-32 rounded-full" /> : null}
      <ul className="flex flex-col gap-3">
        {range(rows).map((i) => (
          <QueueRowSkeleton key={i} index={i} />
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/** Two-column grid of patient cards: avatar, name, meta and a badge. */
export function PatientGridSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <SkeletonStatus label={label}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {range(rows).map((i) => (
          <li key={i} className="flex h-full items-center gap-4 rounded-[2rem] bg-surface p-5 shadow-sm">
            <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className={cn("h-6 rounded-full", i % 2 ? "w-2/5" : "w-1/2")} />
              <Line className="w-3/4" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/** Grid of request cards with a name, a meta line and two action pills (admin approvals). */
export function ActionCardGridSkeleton({ label, rows = 2 }: { label: string; rows?: number }) {
  return (
    <SkeletonStatus label={label}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {range(rows).map((i) => (
          <li key={i} className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-1/2 rounded-full" />
              <Line className="w-3/4" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-12 w-32 rounded-full" />
              <Skeleton className="h-12 w-28 rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/** Simple bordered rows inside a card (admin assignments). */
export function RowListSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <SkeletonStatus label={label}>
      <ul className="flex flex-col gap-2">
        {range(rows).map((i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 rounded-3xl border border-line p-3 pl-5">
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Line className="w-28" />
              <Skeleton className="h-4 w-4 rounded-full" />
              <Line className="w-24" />
            </span>
            <Skeleton className="h-12 w-28 rounded-full" />
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Tables
 * --------------------------------------------------------------------------------------------- */

/**
 * Responsive table placeholder: stacked cards on phones, table rows from md up, matching the
 * admin users and audit pages. `columns` are the real header labels, so the header doesn't change.
 */
export function TableSkeleton({
  label,
  columns,
  rows = 5,
  /** Placeholder controls in the last column and in each phone card (admin users). */
  controls = false,
  divided = false,
}: {
  label: string;
  columns: string[];
  rows?: number;
  controls?: boolean;
  /** Phone list uses dividers (audit) rather than bordered cards (users). */
  divided?: boolean;
}) {
  return (
    <SkeletonStatus label={label}>
      <ul aria-hidden className={cn("flex flex-col md:hidden", divided ? "divide-y divide-line" : "gap-3")}>
        {range(rows).map((i) => (
          <li key={i} className={cn("flex flex-col gap-3", divided ? "p-3" : "rounded-3xl border border-line p-4")}>
            <div className="flex flex-col gap-2">
              <Skeleton className={cn("h-5 rounded-full", i % 2 ? "w-2/5" : "w-1/2")} />
              <Line className="w-3/4" />
              <Skeleton className="h-3 w-28 rounded-full" />
            </div>
            {controls ? (
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-12 w-36 rounded-full" />
                <Skeleton className="h-12 w-32 rounded-full" />
                <Skeleton className="h-12 w-24 rounded-full" />
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <div aria-hidden className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="border-line hover:bg-transparent">
              {columns.map((c) => (
                <TableHead key={c} className="text-muted">
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {range(rows).map((i) => (
              <TableRow key={i} className="border-line hover:bg-transparent">
                {columns.map((c, ci) => {
                  const last = ci === columns.length - 1;
                  return (
                    <TableCell key={c} className={cn(controls ? "py-3" : "py-2.5")}>
                      {controls && last ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Skeleton className="h-12 w-36 rounded-full" />
                          <Skeleton className="h-12 w-32 rounded-full" />
                          <Skeleton className="h-12 w-24 rounded-full" />
                        </div>
                      ) : ci === 0 && controls ? (
                        <div className="flex flex-col gap-1.5">
                          <Line className={i % 2 ? "w-28" : "w-36"} />
                          <Skeleton className="h-3 w-24 rounded-full" />
                        </div>
                      ) : (
                        <Line className={(i + ci) % 3 === 0 ? "w-3/4" : (i + ci) % 3 === 1 ? "w-1/2" : "w-2/3"} />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </SkeletonStatus>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Stats and charts (admin dashboard)
 * --------------------------------------------------------------------------------------------- */

/** Shaped like `KpiCard`: icon tile, label, big number, note. */
export function KpiCardSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm ring-1 ring-line/60">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 shrink-0 rounded-2xl" />
        <Line className="w-28" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-20 rounded-xl" />
        <Skeleton className="h-3 w-32 rounded-full" />
      </div>
    </div>
  );
}

export function KpiRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {range(count).map((i) => (
        <KpiCardSkeleton key={i} />
      ))}
    </div>
  );
}

type ChartShape = "trend" | "donut" | "bars" | "columns";

/** Shaped like `ChartCard` with a placeholder for the chart kind it holds. */
export function ChartCardSkeleton({ shape = "bars", className }: { shape?: ChartShape; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-[2rem] bg-surface p-5 shadow-sm ring-1 ring-line/60 sm:p-6", className)}>
      <header className="mb-4 flex flex-col gap-2">
        <Skeleton className="h-5 w-40 rounded-full" />
        <Line className="w-3/4" />
      </header>
      {shape === "trend" ? (
        <Skeleton className="h-56 w-full rounded-3xl" />
      ) : shape === "donut" ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <Skeleton className="h-40 w-40 shrink-0 rounded-full" />
          <div className="flex w-full flex-col gap-2">
            {range(4).map((i) => (
              <Line key={i} className={i % 2 ? "w-2/3" : "w-4/5"} />
            ))}
          </div>
        </div>
      ) : shape === "columns" ? (
        <div className="flex h-44 items-end gap-2">
          {[40, 65, 30, 80, 55, 45, 70].map((h, i) => (
            <Skeleton key={i} className="flex-1 rounded-t-xl rounded-b-sm" style={{ height: `${h}%` }} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {[90, 65, 45, 30].map((w, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Line className="w-24" />
              <Skeleton className="h-2.5 rounded-full" style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Whole admin dashboard body: KPI row and the chart grid, in the same grid as the real page. */
export function AdminDashboardSkeleton() {
  return (
    <SkeletonStatus label="Loading dashboard…" className="flex flex-col gap-6">
      <KpiRowSkeleton />
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCardSkeleton shape="trend" className="xl:col-span-2" />
        <ChartCardSkeleton shape="donut" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
        <ChartCardSkeleton className="md:col-span-2 xl:col-span-1" />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCardSkeleton shape="donut" />
        <ChartCardSkeleton shape="columns" />
        <ChartCardSkeleton shape="columns" />
      </div>
    </SkeletonStatus>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Detail pages (doctor patient view)
 * --------------------------------------------------------------------------------------------- */

/** Horizontal strip of summary chips (w-60 cards). */
export function SummaryChipsSkeleton({ label = "Loading summaries…", count = 3 }: { label?: string; count?: number }) {
  return (
    <SkeletonStatus label={label}>
      <ul className="flex gap-2 overflow-hidden pb-1">
        {range(count).map((i) => (
          <li key={i} className="flex w-60 shrink-0 flex-col gap-2 rounded-3xl bg-surface p-4 shadow-sm">
            <Skeleton className="h-5 w-3/4 rounded-full" />
            <Line className="w-1/3" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/** Field cards inside the structured summary panel. */
function FieldBlocks({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {range(count).map((i) => (
        <div key={i} className="flex flex-col gap-2 rounded-3xl border border-line p-4">
          <Skeleton className="h-3 w-24 rounded-full" />
          <Skeleton className={cn("h-6 rounded-full", i % 2 ? "w-1/2" : "w-2/3")} />
          <Line className="w-4/5" />
        </div>
      ))}
    </div>
  );
}

/** The two summary panels: structured summary (3fr) and original inputs (2fr). */
export function SummaryPanelsSkeleton({ label = "Opening summary…" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="flex flex-col gap-4">
      {/* Phone/tablet tab switcher. */}
      <Skeleton className="h-15 w-full rounded-full lg:hidden" />
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
          <Skeleton className="h-8 w-56 rounded-full" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Line className="w-2/3" />
          <FieldBlocks />
          <Skeleton className="mt-2 h-14 w-full rounded-full sm:w-56" />
        </section>
        <section className="hidden flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6 lg:flex">
          <Skeleton className="h-8 w-44 rounded-full" />
          <FieldBlocks count={2} />
        </section>
      </div>
    </SkeletonStatus>
  );
}

/** Whole doctor patient page: back link, name, needs card, summary chips and panels. */
export function DetailPageSkeleton({ label = "Loading patient…" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="flex flex-col gap-6">
      <Skeleton className="h-12 w-36 rounded-full" />
      <Skeleton className="h-10 w-56 max-w-full rounded-2xl sm:h-12" />
      <section className="flex flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
        <Skeleton className="h-6 w-48 rounded-full" />
        <Skeleton className="h-7 w-4/5 rounded-full" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8 w-32 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
        </div>
      </section>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-7 w-40 rounded-full" />
        <ul className="flex gap-2 overflow-hidden pb-1">
          {range(3).map((i) => (
            <li key={i} className="flex w-60 shrink-0 flex-col gap-2 rounded-3xl bg-surface p-4 shadow-sm">
              <Skeleton className="h-5 w-3/4 rounded-full" />
              <Line className="w-1/3" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </li>
          ))}
        </ul>
      </div>
    </SkeletonStatus>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Forms
 * --------------------------------------------------------------------------------------------- */

/** Labelled input placeholders and a submit pill, for settings-style forms. */
export function FormSkeleton({ label, fields = 3 }: { label: string; fields?: number }) {
  return (
    <SkeletonStatus label={label} className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
      {range(fields).map((i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Line className="w-28" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      ))}
      <Skeleton className="h-12 w-36 rounded-full" />
    </SkeletonStatus>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Patient screens (labels translated)
 * --------------------------------------------------------------------------------------------- */

/** Shaped like `SummaryCard`: label, big value, a source line, and the two answer buttons. */
function PatientFieldCardSkeleton({ index, actions }: { index: number; actions: boolean }) {
  return (
    <li className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <Line className="w-24" />
        <Skeleton className="h-12 w-12 rounded-full" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className={cn("h-8 rounded-full", index % 2 ? "w-1/2" : "w-3/4")} />
        <Line className="w-2/3" />
      </div>
      {actions ? (
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-14 rounded-full" />
          <Skeleton className="h-14 rounded-full" />
        </div>
      ) : null}
    </li>
  );
}

/**
 * Patient summary pages (check symptoms, confirm and share): label chips, then field cards.
 * `progress` adds the sticky progress pill from the confirmation page.
 */
export function PatientSummarySkeleton({
  progress = false,
  cards = 3,
  page = false,
}: {
  progress?: boolean;
  cards?: number;
  /** Also draw the page container and title, for a Suspense fallback that replaces the whole view. */
  page?: boolean;
}) {
  const label = usePatientLoadingLabel();
  const body = (
    <SkeletonStatus label={label} className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
      {progress ? <Skeleton className="h-[3.75rem] w-full rounded-full" /> : null}
      <ul className="flex flex-col gap-4">
        {range(cards).map((i) => (
          <PatientFieldCardSkeleton key={i} index={i} actions={progress} />
        ))}
      </ul>
    </SkeletonStatus>
  );
  if (!page) return body;
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <div aria-hidden className="flex flex-col gap-2">
        <Skeleton className="h-9 w-56 max-w-full rounded-2xl" />
        <Line className="w-3/4" />
      </div>
      {body}
    </main>
  );
}

/** Patient history rows: status chip, title and date, with the action on the end. */
export function PatientHistorySkeleton({ rows = 3 }: { rows?: number }) {
  const label = usePatientLoadingLabel();
  return (
    <SkeletonStatus label={label}>
      <ul className="flex flex-col gap-3">
        {range(rows).map((i) => (
          <li key={i} className="flex min-h-12 w-full items-center gap-3 rounded-[2rem] bg-surface p-5 shadow-sm">
            <span className="flex flex-1 flex-col gap-2">
              <Line className="w-36" />
              <Skeleton className={cn("h-7 rounded-full", i % 2 ? "w-1/2" : "w-2/3")} />
              <Line className="w-28" />
            </span>
            <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Signed-in app frame (RequireRole)
 * --------------------------------------------------------------------------------------------- */

/**
 * First paint of a signed-in area while the session and profile load: the lg+ sidebar (w-64) and
 * 4rem header, or the 4rem top bar below lg, plus content placeholders in the same container as
 * the real layouts.
 */
export function AppFrameSkeleton({ label, patient = false }: { label: string; patient?: boolean }) {
  return (
    <SkeletonStatus label={label} className="flex w-full flex-1">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-e border-line bg-surface lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-line px-4">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="ms-auto h-12 w-12 rounded-xl" />
        </div>
        <div className="flex flex-col gap-1 px-3 py-4">
          <Skeleton className="mx-3 mb-2 h-3 w-20 rounded-full" />
          {range(patient ? 3 : 2).map((i) => (
            <div key={i} className="flex min-h-12 items-center gap-3 px-3">
              <Skeleton className="h-5 w-5 shrink-0 rounded-md" />
              <Line className={i % 2 ? "w-20" : "w-28"} />
            </div>
          ))}
          <div className="mt-4 border-t border-line pt-4">
            <Skeleton className="mx-3 mb-2 h-3 w-16 rounded-full" />
            <div className="flex min-h-12 items-center gap-3 px-3">
              <Skeleton className="h-5 w-5 shrink-0 rounded-md" />
              <Line className="w-24" />
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-4 border-b border-line bg-surface/95 px-4 sm:px-6">
          <Skeleton className="h-6 w-24 rounded-full lg:w-40" />
          <div className="ms-auto flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-full" />
            <Skeleton className="h-12 w-12 rounded-full" />
          </div>
        </div>

        <div
          className={cn(
            "mx-auto flex w-full flex-1 flex-col px-4 py-6",
            patient ? "max-w-2xl gap-5 pb-32 md:pb-10" : "max-w-6xl gap-6 sm:px-6 sm:py-8",
          )}
        >
          <div className="flex flex-col gap-3">
            <Skeleton className={cn("max-w-full rounded-2xl", patient ? "h-9 w-56" : "h-10 w-64 sm:h-12")} />
            <Line className="w-full max-w-md" />
          </div>
          {range(3).map((i) => (
            <div key={i} className="flex flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm">
              <Skeleton className={cn("h-6 rounded-full", i % 2 ? "w-1/2" : "w-2/3")} />
              <Line className="w-4/5" />
              <Line className="w-1/3" />
            </div>
          ))}
        </div>
      </div>

      {patient ? (
        <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          <Skeleton className="h-[4.5rem] w-full max-w-md rounded-full border border-line bg-surface shadow-lg" />
        </div>
      ) : null}
    </SkeletonStatus>
  );
}
