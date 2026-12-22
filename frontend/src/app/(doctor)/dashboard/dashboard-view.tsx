"use client";

import { AlertTriangle, BellRing, ChevronDown, ChevronRight, Clock, Inbox, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlagBadges, InputModeIcons, ProvenanceBadge, ReviewStatusBadge } from "@/components/doctor/summary-badges";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/query-states";
import { useDoctorQueue, useSummaryRealtime, type PatientName, type QueueItem } from "@/hooks/use-doctor-data";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, timeAgo } from "@/lib/clinical";
import { cn } from "@/lib/utils";

const DAY = 24 * 3600 * 1000;

type QueueEntry = QueueItem & { patient: PatientName | null };

export default function DashboardPage() {
  const queue = useDoctorQueue();
  const now = useNow();
  const [highlighted, setHighlighted] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState(false);
  const [showReviewed, setShowReviewed] = useState(true);
  const knownIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (queue.data) knownIds.current = new Set(queue.data.map((s) => s.id));
  }, [queue.data]);

  const onShared = useCallback((id: string) => {
    if (knownIds.current.has(id)) return;
    setHighlighted((prev) => new Set(prev).add(id));
    setToast(true);
    setTimeout(() => {
      setHighlighted((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 15_000);
  }, []);
  useSummaryRealtime(onShared);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 6_000);
    return () => clearTimeout(t);
  }, [toast]);

  const fresh = useMemo(() => (queue.data ?? []).filter((s) => s.status === "shared"), [queue.data]);
  const reviewed = useMemo(() => (queue.data ?? []).filter((s) => s.status === "reviewed"), [queue.data]);

  const stats = useMemo(() => {
    const items = queue.data ?? [];
    return [
      { label: "New summaries", value: fresh.length, icon: Inbox },
      { label: "Flagged (new)", value: fresh.filter((s) => s.flagged).length, icon: AlertTriangle },
      {
        label: "Last 24 hours",
        value: items.filter((s) => s.shared_at && now - new Date(s.shared_at).getTime() < DAY).length,
        icon: Clock,
      },
      { label: "Patients", value: new Set(items.map((s) => s.patient_id)).size, icon: Users },
    ];
  }, [queue.data, fresh, now]);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Patient <span className="font-bold">queue</span>
        </h1>
        <p className="max-w-2xl text-muted">
          Summaries your patients confirmed and shared. New ones come first, flagged ones (urgent, or pain 7/10 or higher)
          at the top. Ones you marked as reviewed move to the list below. The list updates live.
        </p>
      </section>

      <section aria-label="Queue overview" className="rounded-[2rem] bg-primary p-5 text-white shadow-lg sm:p-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex flex-col justify-between gap-6 rounded-3xl bg-white/15 p-4">
              <span className="flex items-center gap-2 text-xs text-white/80">
                <Icon size={15} aria-hidden /> {label}
              </span>
              <span className="text-3xl font-semibold tabular-nums">{queue.isLoading ? "–" : value}</span>
            </div>
          ))}
        </div>
      </section>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-sm font-medium text-white shadow-lg"
            >
              <BellRing size={16} aria-hidden /> New summary shared
              <button
                type="button"
                onClick={() => setToast(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15"
                aria-label="Dismiss notification"
              >
                <X size={16} aria-hidden />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <section aria-labelledby="queue-heading" className="flex flex-col gap-3">
        <h2 id="queue-heading" className="text-lg font-semibold text-ink">
          New
        </h2>
        {queue.isLoading ? (
          <LoadingState label="Loading queue…" />
        ) : queue.isError ? (
          <ErrorState error={queue.error} onRetry={() => queue.refetch()} />
        ) : !fresh.length ? (
          <EmptyState title={reviewed.length ? "You're up to date" : "No shared summaries yet"}>
            When an assigned patient confirms and shares a summary, it appears here right away.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {fresh.map((s) => (
                <QueueRow key={s.id} item={s} fresh={highlighted.has(s.id)} now={now} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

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
