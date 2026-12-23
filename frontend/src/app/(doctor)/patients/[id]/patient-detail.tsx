"use client";

import { AlertTriangle, ArrowLeft, CheckCheck, Ear, FileText, History, Loader2, MessageCircleQuestion, MessageSquareText, Quote } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FlagBadges, InputModeIcons, ProvenanceBadge, ReviewStatusBadge } from "@/components/doctor/summary-badges";
import { RespondPanel } from "@/components/doctor/respond-panel";
import { OriginalInputsCard, StructuredSummaryCard } from "@/components/doctor/summary-detail";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { DetailPageSkeleton, SummaryChipsSkeleton, SummaryPanelsSkeleton } from "@/components/shared/skeletons";
import { useDoctorSummary, useMarkReviewed, usePatientProfile, usePatientSummaries } from "@/hooks/use-doctor-data";
import { useNow } from "@/hooks/use-now";
import { ApiError } from "@/lib/api";
import { formatDateTime, languageName, timeAgo } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { DoctorSummary, Preferences } from "@/types";

function preferenceNotes(p: Preferences | undefined): string[] {
  if (!p) return [];
  const out: string[] = [];
  if (p.preferred_mode === "pictograms") out.push("Prefers pictograms");
  if (p.preferred_mode === "speech") out.push("Prefers speaking");
  if (p.preferred_mode === "text") out.push("Prefers typing");
  if (p.language) out.push(`Language: ${languageName(p.language)}`);
  if (p.read_aloud) out.push("Uses read-aloud");
  if (p.text_size === "large" || p.text_size === "xlarge") out.push("Uses large text");
  if (p.high_contrast) out.push("Uses high contrast");
  return out;
}

/** What changed since the patient's previous shared summary. Computed on the server in code, no AI. */
function ChangesNote({ summary }: { summary: DoctorSummary }) {
  const c = summary.changes;
  if (!c) return null;
  const parts: string[] = [];
  if (c.pain_before !== null || c.pain_now !== null) {
    const before = c.pain_before ?? "–";
    const now = c.pain_now ?? "–";
    if (before !== now) parts.push(`Pain ${before} → ${now} /10`);
    else parts.push(`Pain unchanged (${now}/10)`);
  }
  if (c.new_symptoms.length) parts.push(`New: ${c.new_symptoms.join(", ")}`);
  if (c.no_longer_mentioned.length) parts.push(`No longer mentioned: ${c.no_longer_mentioned.join(", ")}`);
  if (!parts.length) parts.push(`Same as before${c.previous_chief_complaint ? ` (${c.previous_chief_complaint})` : ""}`);
  return (
    <div role="note" className="rounded-3xl bg-tint p-4">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <History size={16} aria-hidden /> Since the last report
        {c.previous_shared_at ? <span className="font-normal text-muted">({formatDateTime(c.previous_shared_at)})</span> : null}
      </p>
      <ul className="mt-1 list-disc ps-5 text-sm text-ink">
        {parts.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-muted">Compared field by field with the patient&apos;s previous summary. No AI.</p>
    </div>
  );
}

/** This summary answers follow-up questions the doctor sent earlier. */
function AnsweringNote({ summary }: { summary: DoctorSummary }) {
  const a = summary.answering;
  if (!a?.questions.length) return null;
  return (
    <div role="note" className="rounded-3xl border-2 border-primary-strong/30 bg-tint p-4">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <MessageCircleQuestion size={16} aria-hidden /> Answers your questions
        {a.sent_at ? <span className="font-normal text-muted">from {formatDateTime(a.sent_at)}</span> : null}
      </p>
      <ul className="mt-1 list-disc ps-5 text-sm text-ink">
        {a.questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
      <Link href={`?summary=${encodeURIComponent(a.summary_id)}`} className="mt-1 inline-block text-sm font-medium text-primary-strong underline">
        Open the earlier summary
      </Link>
    </div>
  );
}

/** "Mark as reviewed" for a new summary; "Reviewed at …" once done. */
function ReviewAction({ summary }: { summary: DoctorSummary }) {
  const review = useMarkReviewed(summary.id);
  const reviewed = summary.status === "reviewed";
  return (
    <div className="flex flex-col gap-2">
      <p aria-live="polite" className="text-sm font-medium text-success empty:hidden">
        {reviewed ? (
          <span className="inline-flex items-center gap-1.5">
            <CheckCheck size={16} aria-hidden /> Reviewed at {formatDateTime(summary.reviewed_at)}
          </span>
        ) : null}
      </p>
      {!reviewed ? (
        <button
          type="button"
          onClick={() => review.mutate(undefined, { onSuccess: () => toast.success("Marked as reviewed") })}
          disabled={review.isPending}
          className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary-strong px-6 text-base font-semibold text-white shadow-lg shadow-primary-strong/25 transition hover:bg-primary active:scale-[0.98] disabled:opacity-60 sm:w-fit"
        >
          {review.isPending ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <CheckCheck size={18} aria-hidden />}
          {review.isPending ? "Saving…" : "Mark as reviewed"}
        </button>
      ) : null}
      {review.isError ? (
        <p role="alert" className="text-sm font-medium text-warning">
          {review.error instanceof ApiError && review.error.status === 409
            ? "This summary changed in the meantime. Please reload."
            : review.error instanceof TypeError
              ? "Can't reach the server. Check your connection and try again."
              : "We couldn't mark it as reviewed. Please try again."}
        </p>
      ) : null}
    </div>
  );
}

export function PatientDetail() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const now = useNow();

  const profile = usePatientProfile(id);
  const list = usePatientSummaries(id);
  const requested = search.get("summary");
  const selectedId = requested ?? list.data?.[0]?.id ?? null;
  const detail = useDoctorSummary(selectedId);
  // Below lg the two panels are tabs. On wide screens both show side by side.
  const [view, setView] = useState<"summary" | "inputs">("summary");

  const patient = detail.data?.patient ?? profile.data ?? null;
  const notes = preferenceNotes(patient?.preferences);

  if (profile.isLoading && list.isLoading) return <DetailPageSkeleton />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  if (!profile.isLoading && !profile.data && !detail.data) {
    return (
      <EmptyState title="Patient not found">
        This patient isn&apos;t assigned to you, or the account no longer exists.{" "}
        <Link href="/patients" className="font-medium text-primary-strong underline">
          Back to patients
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      <Link
        href="/patients"
        className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-sm transition hover:bg-tint"
      >
        <ArrowLeft size={16} aria-hidden /> All patients
      </Link>

      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          <span className="font-bold">{patient?.display_name ?? "Patient"}</span>
        </h1>
      </section>

      <section aria-labelledby="needs-heading" className="rounded-[2rem] bg-primary p-5 text-white shadow-lg sm:p-6">
        <h2 id="needs-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Ear size={20} aria-hidden /> Communication needs
        </h2>
        {patient?.communication_needs ? (
          <p dir="auto" className="mt-3 text-2xl font-medium leading-snug">
            {patient.communication_needs}
          </p>
        ) : (
          <p className="mt-3 text-white/80">The patient hasn&apos;t described any communication needs.</p>
        )}
        {notes.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {notes.map((n) => (
              <li key={n} className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium">
                {n}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="history-heading" className="flex flex-col gap-3">
        <h2 id="history-heading" className="text-lg font-semibold text-ink">
          Shared summaries
        </h2>
        {list.isLoading ? (
          <SummaryChipsSkeleton />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !list.data?.length ? (
          <EmptyState title="No shared summaries yet" icon={<MessageSquareText size={22} aria-hidden />}>
            The patient hasn&apos;t shared a summary with you.
          </EmptyState>
        ) : (
          <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Choose a summary">
            {list.data.map((s) => {
              const active = s.id === selectedId;
              return (
                <li key={s.id} className="shrink-0">
                  <Link
                    href={`/patients/${id}?summary=${s.id}`}
                    replace
                    scroll={false}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex min-h-12 w-60 flex-col gap-1 rounded-3xl p-4 text-left shadow-sm transition",
                      active ? "bg-primary-strong text-white" : "bg-surface text-ink hover:bg-tint",
                    )}
                  >
                    <span className="truncate font-semibold">{s.chief_complaint?.value ?? "Summary"}</span>
                    <span className={cn("text-sm", active ? "text-white/80" : "text-muted")}>
                      <time dateTime={s.shared_at ?? undefined} title={formatDateTime(s.shared_at)}>
                        {timeAgo(s.shared_at, now)}
                      </time>
                    </span>
                    <ReviewStatusBadge
                      status={s.status}
                      className={cn("w-fit", active && "bg-surface text-ink")}
                    />
                    {s.urgent || (s.max_pain ?? 0) >= 7 ? (
                      <FlagBadges
                        urgent={s.urgent}
                        maxPain={s.max_pain}
                        showLowPain={false}
                        className={active ? "[&>span]:bg-surface [&>span]:text-ink" : undefined}
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selectedId ? (
        detail.isLoading ? (
          <SummaryPanelsSkeleton />
        ) : detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
        ) : detail.data ? (
          <div className="flex flex-col gap-4">
            <div
              role="tablist"
              aria-label="Summary or original inputs"
              className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1.5 shadow-sm ring-1 ring-line lg:hidden"
            >
              {(
                [
                  { id: "summary", label: "Summary", icon: FileText },
                  { id: "inputs", label: "Original inputs", icon: Quote },
                ] as const
              ).map(({ id: tabId, label, icon: Icon }) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  id={`tab-${tabId}`}
                  aria-selected={view === tabId}
                  aria-controls={`panel-${tabId}`}
                  onClick={() => setView(tabId)}
                  className={cn(
                    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-3 text-base font-semibold transition",
                    view === tabId ? "bg-primary-strong text-white shadow-sm" : "text-ink hover:bg-tint",
                  )}
                >
                  <Icon size={18} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
            <section
              id="panel-summary"
              aria-labelledby="summary-heading"
              className={cn("rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6", view !== "summary" && "hidden lg:block")}
            >
              <div className="mb-4 flex flex-col gap-3">
                <h2 id="summary-heading" className="text-2xl font-light text-ink">
                  Structured <span className="font-bold">summary</span>
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <ReviewStatusBadge status={detail.data.status} />
                  <FlagBadges urgent={detail.data.urgent} maxPain={detail.data.max_pain} />
                  <ProvenanceBadge by={detail.data.structured_by} />
                  <InputModeIcons modes={detail.data.inputs?.input_modes ?? []} />
                </div>
                <p className="text-sm text-muted">
                  Shared {formatDateTime(detail.data.shared_at)}
                  {detail.data.confirmed_at ? ` · Confirmed by patient ${formatDateTime(detail.data.confirmed_at)}` : null}
                </p>
                {detail.data.red_flags?.length ? (
                  <div role="note" className="rounded-3xl border-2 border-destructive/40 bg-destructive/5 p-4">
                    <p className="flex items-center gap-2 font-semibold text-destructive">
                      <AlertTriangle size={16} aria-hidden /> May need quick attention
                    </p>
                    <ul className="mt-1 list-disc ps-5 text-sm text-ink">
                      {detail.data.red_flags.map((r) => (
                        <li key={r.id}>{r.reason}</li>
                      ))}
                    </ul>
                    <p className="mt-1 text-xs text-muted">Matched by fixed rules on the patient&apos;s confirmed words. Not a diagnosis.</p>
                  </div>
                ) : null}
                <AnsweringNote summary={detail.data} />
                <ChangesNote summary={detail.data} />
              </div>
              <StructuredSummaryCard summary={detail.data} />
              <div className="sticky bottom-4 z-30 mt-6">
                <ReviewAction key={detail.data.id} summary={detail.data} />
              </div>
            </section>

            <section
              id="panel-inputs"
              aria-labelledby="inputs-heading"
              className={cn("h-fit rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6 lg:sticky lg:top-24", view !== "inputs" && "hidden lg:block")}
            >
              <h2 id="inputs-heading" className="mb-4 text-2xl font-light text-ink">
                Original <span className="font-bold">inputs</span>
              </h2>
              <OriginalInputsCard summary={detail.data} />
            </section>
          </div>
          <RespondPanel summary={detail.data} />
          </div>
        ) : null
      ) : null}
    </>
  );
}
