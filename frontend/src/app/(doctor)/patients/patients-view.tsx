"use client";

import { ChevronRight, Inbox, Search, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { FlagBadges, ReviewStatusBadge } from "@/components/doctor/summary-badges";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { PatientGridSkeleton } from "@/components/shared/skeletons";
import { Input } from "@/components/ui/input";
import { useAssignedPatients, useSummaryRealtime } from "@/hooks/use-doctor-data";
import { useNow } from "@/hooks/use-now";
import { useProfile } from "@/hooks/use-profile";
import { formatDateTime, timeAgo } from "@/lib/clinical";

export default function PatientsPage() {
  const { profile } = useProfile();
  const patients = useAssignedPatients(profile?.id);
  const now = useNow();
  const [q, setQ] = useState("");
  useSummaryRealtime();

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const rows = patients.data ?? [];
    return term ? rows.filter((p) => p.display_name.toLowerCase().includes(term)) : rows;
  }, [patients.data, q]);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Your <span className="font-bold">patients</span>
        </h1>
        <p className="text-muted">Patients an administrator has assigned to you.</p>
      </section>

      <div className="relative max-w-md">
        <label htmlFor="patient-search" className="sr-only">
          Search patients by name
        </label>
        <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          id="patient-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by display name"
          className="h-12 rounded-full border-line bg-surface pl-11 text-base"
        />
      </div>

      {patients.isLoading || !profile ? (
        <PatientGridSkeleton label="Loading patients…" />
      ) : patients.isError ? (
        <ErrorState error={patients.error} onRetry={() => patients.refetch()} />
      ) : !patients.data?.length ? (
        <EmptyState title="No patients assigned yet" icon={<Users size={22} aria-hidden />}>
          An administrator assigns patients to doctors from the admin area.
        </EmptyState>
      ) : !filtered.length ? (
        <EmptyState title="No matches">No patient display name contains “{q}”.</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((p) => (
            <li key={p.id}>
              <Link
                href={`/patients/${p.id}`}
                className="flex h-full items-center gap-4 rounded-[2rem] bg-surface p-5 shadow-sm ring-2 ring-transparent transition hover:ring-primary/30"
              >
                <span
                  aria-hidden
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tint text-lg font-semibold text-primary-strong"
                >
                  {p.display_name.slice(0, 1).toUpperCase()}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-lg font-semibold text-ink">{p.display_name}</span>
                  {p.latest ? (
                    <span className="text-sm text-muted">
                      Latest summary{" "}
                      <time dateTime={p.latest.shared_at ?? undefined} title={formatDateTime(p.latest.shared_at)}>
                        {timeAgo(p.latest.shared_at, now)}
                      </time>
                      {p.sharedCount > 1 ? ` · ${p.sharedCount} shared` : null}
                    </span>
                  ) : (
                    <span className="text-sm text-muted">No shared summaries yet</span>
                  )}
                  {p.latest ? (
                    <span className="flex flex-wrap gap-1.5">
                      {p.newCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary-strong">
                          <Inbox size={13} aria-hidden /> {p.newCount} new
                        </span>
                      ) : (
                        <ReviewStatusBadge status="reviewed" />
                      )}
                      <FlagBadges urgent={p.latest.urgent} maxPain={p.latest.max_pain} showLowPain={false} />
                    </span>
                  ) : null}
                  {p.communication_needs ? (
                    <span className="line-clamp-1 text-sm text-ink" dir="auto">
                      {p.communication_needs}
                    </span>
                  ) : null}
                </div>
                <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
