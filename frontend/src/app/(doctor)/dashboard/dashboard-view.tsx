"use client";

import { AlertTriangle, BellRing, ChevronDown, ChevronRight, Clock, Inbox, Search, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlagBadges, InputModeIcons, ProvenanceBadge, ReviewStatusBadge } from "@/components/doctor/summary-badges";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { CardListSkeleton } from "@/components/shared/skeletons";
import { useDoctorQueue, useSummaryRealtime, type PatientName, type QueueItem } from "@/hooks/use-doctor-data";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, timeAgo } from "@/lib/clinical";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const DAY = 24 * 3600 * 1000;

type QueueEntry = QueueItem & { patient: PatientName | null };

export default function DashboardPage() {
  const queue = useDoctorQueue();
  const now = useNow();
  const [highlighted, setHighlighted] = useState<Set<string>>(new Set());
  const [showReviewed, setShowReviewed] = useState(true);
  const [q, setQ] = useState("");
  const knownIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (queue.data) knownIds.current = new Set(queue.data.map((s) => s.id));
  }, [queue.data]);

  const onShared = useCallback((id: string) => {
    if (knownIds.current.has(id)) return;
    setHighlighted((prev) => new Set(prev).add(id));
    toast("New summary shared", { icon: <BellRing size={18} aria-hidden />, id: `shared-${id}` });
    setTimeout(() => {
      setHighlighted((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 15_000);
  }, []);
  useSummaryRealtime(onShared);

  // Search by patient name or chief complaint. The stats below always count the whole queue.
  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    const rows = queue.data ?? [];
    if (!term) return rows;
    return rows.filter(
      (s) =>
        (s.patient?.display_name ?? "").toLowerCase().includes(term) ||
        (s.chief_complaint?.value ?? "").toLowerCase().includes(term),
    );
  }, [queue.data, q]);
  const fresh = useMemo(() => matches.filter((s) => s.status === "shared"), [matches]);
  const attention = useMemo(() => fresh.filter((s) => s.flagged), [fresh]);
  const regular = useMemo(() => fresh.filter((s) => !s.flagged), [fresh]);
  const reviewed = useMemo(() => matches.filter((s) => s.status === "reviewed"), [matches]);

  const stats = useMemo(() => {
    const items = queue.data ?? [];
    const allFresh = items.filter((s) => s.status === "shared");
    return [
      { label: "New summaries", value: allFresh.length, icon: Inbox },
      { label: "Needs attention", value: allFresh.filter((s) => s.flagged).length, icon: AlertTriangle },
      {
        label: "Last 24 hours",
        value: items.filter((s) => s.shared_at && now - new Date(s.shared_at).getTime() < DAY).length,
        icon: Clock,
      },
      { label: "Patients", value: new Set(items.map((s) => s.patient_id)).size, icon: Users },
    ];
  }, [queue.data, now]);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Patient <span className="font-bold">queue</span>
        </h1>
        <p className="max-w-2xl text-muted">
          Summaries your patients confirmed and shared. Urgent ones, or pain 7/10 or higher, come first. The list updates live.
        </p>
      </section>

      <section aria-label="Queue overview" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }, i) => (
          <div
            key={label}
            className={cn(
              "flex items-center gap-3 rounded-3xl bg-surface p-4 shadow-sm",
              i === 1 && value > 0 && !queue.isLoading && "ring-2 ring-warning",
            )}
          >
            <span
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
                i === 1 && value > 0 ? "bg-warning/10 text-warning" : "bg-tint text-primary-strong",
              )}
            >
              <Icon size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              {queue.isLoading ? (
                <Skeleton className="h-6 w-8 rounded-lg" aria-hidden />
              ) : (
                <p className="text-2xl font-semibold leading-none tabular-nums text-ink">{value}</p>
              )}
              <p className="mt-1 truncate text-xs text-muted">{label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="relative max-w-md">
        <label htmlFor="queue-search" className="sr-only">
          Search the queue by patient or complaint
        </label>
        <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          id="queue-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search patient or complaint"
          className="rounded-full border-line pl-11"
        />
      </div>

      {queue.isLoading ? (
        <CardListSkeleton label="Loading queue…" rows={4} withHeading />
      ) : queue.isError ? (
        <ErrorState error={queue.error} onRetry={() => queue.refetch()} />
      ) : (
        <>
          {attention.length ? (
            <section aria-labelledby="attention-heading" className="flex flex-col gap-3">
              <h2 id="attention-heading" className="flex items-center gap-2 text-lg font-semibold text-warning">
                <AlertTriangle size={18} aria-hidden /> Needs attention{" "}
                <span className="font-normal text-muted">({attention.length})</span>
              </h2>
              <ul className="flex flex-col gap-3">
                <AnimatePresence initial={false}>
                  {attention.map((s) => (
                    <QueueRow key={s.id} item={s} fresh={highlighted.has(s.id)} now={now} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="queue-heading" className="flex flex-col gap-3">
            <h2 id="queue-heading" className="text-lg font-semibold text-ink">
              New {regular.length ? <span className="font-normal text-muted">({regular.length})</span> : null}
            </h2>
            {!regular.length && !attention.length ? (
              <EmptyState
                title={q.trim() ? "No matches" : reviewed.length ? "You're up to date" : "No shared summaries yet"}
              >
                {q.trim()
                  ? "No summary matches that search."
                  : "When an assigned patient confirms and shares a summary, it appears here right away."}
              </EmptyState>
            ) : regular.length ? (
              <ul className="flex flex-col gap-3">
                <AnimatePresence initial={false}>
                  {regular.map((s) => (
                    <QueueRow key={s.id} item={s} fresh={highlighted.has(s.id)} now={now} />
                  ))}
                </AnimatePresence>
              </ul>
            ) : (
              <p className="text-sm text-muted">Nothing else is waiting.</p>
            )}
          </section>
        </>
      )}

      {reviewed.length ? (
        <section aria-labelledby="reviewed-heading" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="reviewed-heading" className="text-lg font-semibold text-ink">
              Reviewed <span className="font-normal text-muted">({reviewed.length})</span>
            </h2>
            <button
              type="button"
              aria-expanded={showReviewed}
              aria-controls="reviewed-list"
              onClick={() => setShowReviewed((v) => !v)}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-surface px-5 text-sm font-medium text-ink shadow-sm transition hover:bg-tint"
            >
              {showReviewed ? "Hide reviewed" : "Show reviewed"}
              <ChevronDown size={16} aria-hidden className={cn("transition", showReviewed && "rotate-180")} />
            </button>
          </div>
          <ul id="reviewed-list" hidden={!showReviewed} className="flex flex-col gap-3">
            {showReviewed ? reviewed.map((s) => <QueueRow key={s.id} item={s} fresh={false} now={now} />) : null}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function QueueRow({ item: s, fresh, now }: { item: QueueEntry; fresh: boolean; now: number }) {
  const isReviewed = s.status === "reviewed";
  return (
    <motion.li layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
      <Link
        href={`/patients/${s.patient_id}?summary=${s.id}`}
        className={cn(
          "flex items-center gap-4 rounded-[2rem] bg-surface p-4 shadow-sm ring-2 ring-transparent transition hover:ring-primary/30 sm:p-5",
          s.flagged && !isReviewed && "border-l-[6px] border-warning",
          fresh && "ring-primary",
          isReviewed && "opacity-90",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {fresh ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-strong px-2.5 py-1 text-xs font-semibold text-white">
                <BellRing size={13} aria-hidden /> Just shared
              </span>
            ) : null}
            <ReviewStatusBadge status={s.status} reviewedAt={s.reviewed_at} />
            <FlagBadges urgent={s.urgent} maxPain={s.max_pain} showLowPain={false} />
            <ProvenanceBadge by={s.structured_by} quiet />
          </div>
          <p className="truncate text-lg font-semibold text-ink">
            {s.chief_complaint?.value ?? "No chief complaint recorded"}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="font-medium text-ink">{s.patient?.display_name ?? "Patient"}</span>
            <time dateTime={s.shared_at ?? s.created_at} title={formatDateTime(s.shared_at ?? s.created_at)}>
              {timeAgo(s.shared_at ?? s.created_at, now)}
            </time>
            <InputModeIcons modes={s.inputs?.input_modes ?? []} />
          </div>
        </div>
        <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
      </Link>
    </motion.li>
  );
}
