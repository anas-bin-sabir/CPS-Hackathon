"use client";

import { ListFilter, RotateCcw, ScrollText } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { TableSkeleton } from "@/components/shared/skeletons";
import { SimpleSelect } from "@/components/shared/simple-select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EMPTY_AUDIT_FILTERS, useAllProfiles, useAuditLog, type AuditFilters } from "@/hooks/use-admin-data";
import { formatDateTime, shortId } from "@/lib/clinical";
import { cn } from "@/lib/utils";

const ACTIONS: Record<string, string> = {
  "summary.view": "Viewed summary",
  "user.role": "Changed role",
  "user.suspend": "Suspended / restored user",
  "user.delete": "Deleted user",
  "doctor.approve": "Approved / rejected doctor",
  "assignment.add": "Assigned patient",
  "assignment.remove": "Unassigned patient",
  "pictogram.upsert": "Saved pictogram",
};

const ALL = "all";
const EMPTY: AuditFilters = EMPTY_AUDIT_FILTERS;

export default function AdminAuditPage() {
  const [filters, setFilters] = useState<AuditFilters>(EMPTY);
  // Phones keep the filters folded away until asked for. Wider screens always show them.
  const [showFilters, setShowFilters] = useState(false);
  const log = useAuditLog(filters);
  const profiles = useAllProfiles();

  const names = useMemo(() => new Map((profiles.data ?? []).map((p) => [p.id, p.display_name])), [profiles.data]);
  const people = useMemo(
    () => [
      { value: ALL, label: "Anyone" },
      ...(profiles.data ?? [])
        .slice()
        .sort((a, b) => a.display_name.localeCompare(b.display_name))
        .map((p) => ({ value: p.id, label: `${p.display_name} (${p.role})` })),
    ],
    [profiles.data],
  );
  const name = (id: string | null) => (id ? (names.get(id) ?? `Deleted user ${shortId(id)}`) : "—");
  const set = (patch: Partial<AuditFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Audit <span className="font-bold">log</span>
        </h1>
        <p className="text-muted">Who did what, and when. Only metadata is recorded, never summary content.</p>
      </section>

      <button
        type="button"
        aria-expanded={showFilters}
        aria-controls="audit-filters"
        onClick={() => setShowFilters((v) => !v)}
        className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-surface px-5 text-sm font-medium text-ink shadow-sm sm:hidden"
      >
        <ListFilter size={16} aria-hidden /> Filters{filtered ? " (on)" : ""}
      </button>

      <section
        id="audit-filters"
        aria-label="Filters"
        className={cn("gap-3 rounded-[2rem] bg-surface p-5 shadow-sm sm:grid sm:grid-cols-2 lg:grid-cols-5", showFilters ? "grid" : "hidden")}
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Actor</span>
          <SimpleSelect label="Actor" value={filters.actor ?? ALL} onChange={(v) => set({ actor: v === ALL ? null : v })} options={people} className="w-full" />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Patient or user affected</span>
          <SimpleSelect label="Patient or user affected" value={filters.target ?? ALL} onChange={(v) => set({ target: v === ALL ? null : v })} options={people} className="w-full" />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Action</span>
          <SimpleSelect
            label="Action"
            value={filters.action ?? ALL}
            onChange={(v) => set({ action: v === ALL ? null : v })}
            options={[{ value: ALL, label: "All actions" }, ...Object.entries(ACTIONS).map(([value, label]) => ({ value, label }))]}
            className="w-full"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="audit-from" className="text-sm font-medium text-ink">
            From
          </label>
          <Input id="audit-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} className="h-12 rounded-full border-line px-4 text-base" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="audit-to" className="text-sm font-medium text-ink">
            To
          </label>
          <Input id="audit-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} className="h-12 rounded-full border-line px-4 text-base" />
        </div>
        {filtered ? (
          <button
            type="button"
            onClick={() => setFilters(EMPTY)}
            className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-tint px-4 text-sm font-medium text-ink hover:bg-line"
          >
            <RotateCcw size={16} aria-hidden /> Clear filters
          </button>
        ) : null}
      </section>

      {log.isLoading ? (
        <section className="rounded-[2rem] bg-surface p-3 shadow-sm sm:p-5">
          <TableSkeleton label="Loading audit log…" columns={["Time", "Actor", "Action", "Summary", "Affects"]} rows={6} divided />
        </section>
      ) : log.isError ? (
        <ErrorState error={log.error} onRetry={() => log.refetch()} />
      ) : !log.data?.length ? (
        <EmptyState title={filtered ? "No entries match these filters" : "No activity yet"} icon={<ScrollText size={22} aria-hidden />} />
      ) : (
        <section aria-label="Audit entries" aria-busy={log.isPlaceholderData || undefined} className="rounded-[2rem] bg-surface p-3 shadow-sm sm:p-5">
          {log.data.length === 200 ? <p className="px-2 pb-2 text-sm text-muted">Showing the newest 200 entries. Narrow the filters to see older ones.</p> : null}

          <ul className="flex flex-col divide-y divide-line md:hidden">
            {log.data.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 p-3">
                <span className="font-semibold text-ink">{ACTIONS[e.action] ?? e.action}</span>
                <span className="text-sm text-ink">
                  By {name(e.actor_id)}
                  {e.target_id ? ` · affects ${name(e.target_id)}` : ""}
                </span>
                <span className="text-xs text-muted">
                  <time dateTime={e.created_at}>{formatDateTime(e.created_at)}</time>
                  {e.summary_id ? (
                    <>
                      {" "}
                      · Summary <code title={e.summary_id}>{shortId(e.summary_id)}</code>
                    </>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <Table>
              <caption className="sr-only">Audit entries, newest first</caption>
              <TableHeader>
                <TableRow className="border-line">
                  <TableHead scope="col" className="text-muted">Time</TableHead>
                  <TableHead scope="col" className="text-muted">Actor</TableHead>
                  <TableHead scope="col" className="text-muted">Action</TableHead>
                  <TableHead scope="col" className="text-muted">Summary</TableHead>
                  <TableHead scope="col" className="text-muted">Affects</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {log.data.map((e) => (
                  <TableRow key={e.id} className="border-line hover:bg-tint/60">
                    <TableHead scope="row" className="font-normal text-ink">
                      <time dateTime={e.created_at}>{formatDateTime(e.created_at)}</time>
                    </TableHead>
                    <TableCell className="text-ink">{name(e.actor_id)}</TableCell>
                    <TableCell className="text-ink">
                      {ACTIONS[e.action] ?? e.action} <span className="text-xs text-muted">({e.action})</span>
                    </TableCell>
                    <TableCell>
                      {e.summary_id ? (
                        <code className="text-sm text-ink" title={e.summary_id}>
                          {shortId(e.summary_id)}
                        </code>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-ink">{name(e.target_id)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </>
  );
}
