"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Circle,
  CircleCheck,
  Eye,
  HelpCircle,
  History,
  Loader2,
  MessageSquarePlus,
  Pencil,
  RotateCw,
  Shapes,
  Square,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use, useId, useState } from "react";
import { browser } from "react-dom";
import { EmptyState, errorText } from "@/components/patient/page-states";
import { PatientSummarySkeleton } from "@/components/shared/skeletons";
import { patientValue, SummaryCard } from "@/components/patient/summary-card";
import { SummaryOverview } from "@/components/patient/summary-overview";
import { SummaryLabels } from "@/components/patient/summary-labels";
import { Textarea } from "@/components/ui/textarea";
import { useNow } from "@/hooks/use-now";
import { useSpeak } from "@/hooks/use-speak";
import { POLL_FOR_MS, restartSummaryPolling, setSummaryCache, useSummary } from "@/hooks/use-summary";
import { formatDateTime, useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useInputSession } from "@/store/session";
import { fieldEntries, type FailureReason, type Field, type Summary } from "@/types";

const MAX_EDIT = 200;

const pill =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition active:scale-[0.98] disabled:opacity-50";

export function SymptomsView() {
  // The current summary id lives in sessionStorage, so render this only in the browser.
  use(browser("The current summary id is kept in sessionStorage."));
  const params = useSearchParams();
  const storeId = useInputSession((s) => s.summaryId);
  const id = params.get("id") || storeId;
  const { summary, isLoading, error, query } = useSummary(id);
  const t = useT();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("symptoms.title")}</h1>
        <p className="text-muted">{t("symptoms.subtitle")}</p>
      </header>

      {!id ? (
        <EmptyState
          title={t("common.nothingToCheck")}
          text={t("common.tellUsFirst")}
          href="/communicate"
          action={t("common.tellUs")}
          icon={<MessageSquarePlus size={24} aria-hidden />}
        />
      ) : isLoading ? (
        <PatientSummarySkeleton />
      ) : error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-[2rem] bg-surface p-5 shadow-sm">
          <p className="text-ink">{t("common.loadSummaryError")}</p>
          <button type="button" onClick={() => query.refetch()} className={`${pill} bg-tint text-primary-strong`}>
            <RotateCw size={18} aria-hidden /> {t("common.tryAgain")}
          </button>
        </div>
      ) : !summary ? (
        <EmptyState
          title={t("common.summaryNotFound")}
          text={t("symptoms.startAgain")}
          href="/communicate"
          action={t("common.tellUs")}
        />
      ) : (
        <SummaryBody summary={summary} onRefresh={() => query.refetch()} />
      )}
    </main>
  );
}

/** Short status line for screen readers. Stays mounted, so every status change is announced. */
function statusAnnouncement(summary: Summary): MessageKey {
  switch (summary.status) {
    case "draft":
    case "processing":
      return "symptoms.statusPreparing";
    case "failed":
      return "symptoms.statusFailed";
    case "awaiting_confirmation":
    case "confirmed":
      return "symptoms.statusReady";
    case "shared":
      return "symptoms.statusShared";
    case "reviewed":
      return "symptoms.statusReviewed";
  }
}

function SummaryBody({ summary, onRefresh }: { summary: Summary; onRefresh: () => void }) {
  const t = useT();
  return (
    <>
      <p aria-live="polite" role="status" className="sr-only">
        {t(statusAnnouncement(summary))}
      </p>
      {summary.status === "shared" || summary.status === "reviewed" ? (
        <SharedReadOnly summary={summary} />
      ) : summary.status === "processing" ? (
        <Preparing key={summary.id} summary={summary} onRefresh={onRefresh} />
      ) : summary.status === "failed" || summary.status === "draft" ? (
        <NotReady summary={summary} />
      ) : !summary.draft_content ? (
        // awaiting_confirmation/confirmed always have content; this only guards bad data.
        <NotReady summary={summary} />
      ) : (
        <Editable summary={summary} />
      )}
    </>
  );
}

const PROGRESS_STEPS: MessageKey[] = ["symptoms.step1", "symptoms.step2", "symptoms.step3"];
const STALE_PROCESSING_MS = 3 * 60_000;

/** Calm waiting state while the AI works in the background. Follows the row via Realtime and polling. */
function Preparing({ summary, onRefresh }: { summary: Summary; onRefresh: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [start] = useState(() => Date.now());
  const now = useNow(1_000);
  const elapsed = now - start;
  const tooLong = elapsed >= POLL_FOR_MS;
  // The server lets a `processing` row older than 3 minutes be retried (its worker stopped).
  const stale = now - new Date(summary.updated_at).getTime() > STALE_PROCESSING_MS;
  const retry = useMutation({
    mutationFn: () => api.structure(summary.id),
    onSuccess: (s) => {
      restartSummaryPolling(s.id);
      setSummaryCache(qc, s);
    },
  });

  const copy = t(
    tooLong
      ? "symptoms.preparingTooLong"
      : elapsed > 30_000
        ? "symptoms.preparingStill"
        : elapsed > 10_000
          ? "symptoms.preparingSorting"
          : "symptoms.preparingReading",
  );

  return (
    <section
      aria-labelledby="preparing-title"
      aria-busy={!tooLong}
      className="flex flex-col gap-5 rounded-[2rem] bg-surface p-6 shadow-sm"
    >
      <div className="flex flex-col gap-2">
        <h2 id="preparing-title" className="text-xl font-semibold text-ink">
          {t("symptoms.preparingTitle")}
        </h2>
        <p aria-live="polite" className="text-muted">
          {copy}
        </p>
      </div>

      <ol className="flex flex-col gap-3" aria-label={t("symptoms.progressAria")}>
        {PROGRESS_STEPS.map((label, i) => {
          const state = i === 0 ? "done" : i === 1 ? "now" : "waiting";
          return (
            <li key={label} className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                  state === "done" ? "bg-success text-white" : state === "now" ? "bg-primary-strong text-white" : "bg-tint text-muted",
                )}
              >
                {state === "done" ? (
                  <Check size={18} aria-hidden />
                ) : state === "now" ? (
                  <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden />
                ) : (
                  <Circle size={16} aria-hidden />
                )}
              </span>
              <span className={cn("text-base", state === "waiting" ? "text-muted" : "font-medium text-ink")}>
                {t(label)}
                <span className="sr-only">
                  {" "}
                  {t(state === "done" ? "symptoms.stepDone" : state === "now" ? "symptoms.stepNow" : "symptoms.stepNext")}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-sm text-muted">{t("symptoms.preparingStay")}</p>

      {tooLong && (
        <div className="flex flex-wrap gap-2">
          {stale ? (
            <button
              type="button"
              onClick={() => retry.mutate()}
              disabled={retry.isPending}
              className={`${pill} bg-primary-strong text-white`}
            >
              <RotateCw size={18} aria-hidden /> {retry.isPending ? t("common.trying") : t("common.tryAgain")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                restartSummaryPolling(summary.id);
                onRefresh();
              }}
              className={`${pill} bg-primary-strong text-white`}
            >
              <RotateCw size={18} aria-hidden /> {t("symptoms.checkAgain")}
            </button>
          )}
          <Link href="/history" className={`${pill} bg-tint text-ink`}>
            <History size={18} aria-hidden /> {t("symptoms.goToHistory")}
          </Link>
        </div>
      )}
      {retry.isError && (
        <p role="alert" className="text-sm text-warning">
          {t(errorText(retry.error))}
        </p>
      )}
    </section>
  );
}

const FAILURE_TEXT: Record<FailureReason, MessageKey> = {
  no_details: "symptoms.failureNoDetails",
  timeout: "symptoms.failureTimeout",
  error: "symptoms.failureError",
};

/** `failed` (with a reason) or a `draft` whose preparation never started. */
function NotReady({ summary }: { summary: Summary }) {
  const t = useT();
  const qc = useQueryClient();
  const structure = useMutation({
    mutationFn: () => api.structure(summary.id),
    onSuccess: (s) => {
      restartSummaryPolling(s.id);
      setSummaryCache(qc, s);
    },
  });

  const failed = summary.status === "failed";
  const title = failed ? t("symptoms.failedTitle") : t("symptoms.notReadyTitle");
  const text = t(failed ? (FAILURE_TEXT[summary.failure_reason ?? "error"] ?? FAILURE_TEXT.error) : "symptoms.notStarted");

  return (
    <section
      aria-labelledby="not-ready-title"
      className="flex flex-col gap-4 rounded-[2rem] bg-surface p-6 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tint text-warning">
          <AlertCircle size={24} aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="not-ready-title" className="text-xl font-semibold text-ink">
            {title}
          </h2>
          <p className="text-muted">{text}</p>
          {summary.failure_reason === "no_details" && (
            <p className="text-muted">{t("symptoms.noDetailsHint")}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => structure.mutate()}
          disabled={structure.isPending}
          className={`${pill} bg-primary-strong text-white`}
        >
          <RotateCw size={18} aria-hidden />{" "}
          {structure.isPending ? t("common.trying") : failed ? t("common.tryAgain") : t("symptoms.prepare")}
        </button>
        <Link href="/pictograms" className={`${pill} bg-tint text-ink`}>
          <Shapes size={18} aria-hidden /> {t("symptoms.usePictograms")}
        </Link>
      </div>
      {structure.isError && (
        <p role="alert" className="text-sm text-warning">
          {t(errorText(structure.error))}
        </p>
      )}
    </section>
  );
}

function Editable({ summary }: { summary: Summary }) {
  const t = useT();
  const speaker = useSpeak();
  const items = fieldEntries(summary.draft_content);

  return (
    <>
      <SummaryLabels summary={summary} />
      <SummaryOverview summary={summary} content={summary.draft_content} />

      {speaker.speaking && (
        <button type="button" onClick={speaker.stop} className={`${pill} self-start bg-night text-white`}>
          <Square size={16} aria-hidden /> {t("common.stopReading")}
        </button>
      )}

      {items.length ? (
        <ul className="flex flex-col gap-4" aria-label={t("symptoms.title")}>
          {items.map(([key, field]) => (
            <EditableCard key={key} summary={summary} fieldKey={key} field={field} speaker={speaker} />
          ))}
        </ul>
      ) : (
        <EmptyState
          title={t("symptoms.noDetails")}
          text={t("symptoms.noDetailsText")}
          href="/communicate"
          action={t("common.tellUs")}
        />
      )}

      <MissingInfo summary={summary} />

      {items.length > 0 && (
        <div className="sticky bottom-24 z-30 flex flex-col gap-3 pt-2 md:static">
          <Link
            href={`/confirmation?id=${encodeURIComponent(summary.id)}`}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary-strong px-6 py-2 text-lg font-medium text-white shadow-lg shadow-primary-strong/25 transition hover:bg-primary active:scale-[0.98]"
          >
            {t("symptoms.looksRight")} <ArrowRight size={20} aria-hidden className="rtl:-scale-x-100" />
          </Link>
          <p className="text-center text-sm text-muted">{t("symptoms.notSentYet")}</p>
        </div>
      )}
    </>
  );
}

function EditableCard({
  summary,
  fieldKey,
  field,
  speaker,
}: {
  summary: Summary;
  fieldKey: string;
  field: Field;
  speaker: ReturnType<typeof useSpeak>;
}) {
  const t = useT();
  const qc = useQueryClient();
  const inputId = useId();
  const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
  const [draft, setDraft] = useState("");
  const [done, setDone] = useState<MessageKey | null>(null);

  const edit = useMutation({
    mutationFn: (body: { edits?: { key: string; value: string }[]; remove?: string[] }) =>
      api.editFields(summary.id, body),
    onSuccess: (s, body) => {
      setSummaryCache(qc, s);
      setMode("view");
      setDone(body.remove ? null : "symptoms.saved");
    },
  });

  const trimmed = draft.trim();

  const editor =
    mode === "edit" ? (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmed) edit.mutate({ edits: [{ key: fieldKey, value: trimmed }] });
        }}
      >
        <label htmlFor={inputId} className="text-sm text-muted">
          {t("symptoms.editLabel")}
        </label>
        <Textarea
          id={inputId}
          dir="auto"
          lang={summary.patient_language}
          value={draft}
          maxLength={MAX_EDIT}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
          className="min-h-14 rounded-2xl border-line bg-surface px-4 py-3 text-lg text-ink md:text-lg"
        />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!trimmed || edit.isPending} className={`${pill} bg-primary-strong text-white`}>
            <Check size={18} aria-hidden /> {edit.isPending ? t("symptoms.saving") : t("symptoms.save")}
          </button>
          <button
            type="button"
            onClick={() => setMode("view")}
            disabled={edit.isPending}
            className={`${pill} bg-tint text-ink`}
          >
            <X size={18} aria-hidden /> {t("symptoms.cancel")}
          </button>
        </div>
      </form>
    ) : undefined;

  const actions =
    mode === "view" ? (
      <>
        <button
          type="button"
          onClick={() => {
            setDraft(patientValue(summary, fieldKey, field).text);
            setDone(null);
            edit.reset();
            setMode("edit");
          }}
          className={`${pill} bg-tint text-ink`}
        >
          <Pencil size={18} aria-hidden /> {t("symptoms.edit")}
        </button>
        <button
          type="button"
          onClick={() => {
            setDone(null);
            edit.reset();
            setMode("remove");
          }}
          className={`${pill} bg-tint text-ink`}
        >
          <Trash2 size={18} aria-hidden /> {t("symptoms.remove")}
        </button>
      </>
    ) : mode === "remove" ? (
      <div role="group" aria-label={t("symptoms.removeQuestion")} className="flex w-full flex-col gap-2">
        <p className="font-medium text-ink">{t("symptoms.removeQuestion")}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => edit.mutate({ remove: [fieldKey] })}
            disabled={edit.isPending}
            autoFocus
            className={`${pill} bg-destructive text-white`}
          >
            <Trash2 size={18} aria-hidden /> {edit.isPending ? t("symptoms.removing") : t("symptoms.yesRemove")}
          </button>
          <button
            type="button"
            onClick={() => setMode("view")}
            disabled={edit.isPending}
            className={`${pill} bg-tint text-ink`}
          >
            <X size={18} aria-hidden /> {t("symptoms.keep")}
          </button>
        </div>
      </div>
    ) : null;

  return (
    <SummaryCard
      fieldKey={fieldKey}
      field={field}
      summary={summary}
      speaker={mode === "view" ? speaker : undefined}
      editor={editor}
      actions={
        <>
          {actions}
          <span aria-live="polite" className="text-sm text-success">
            {done ? t(done) : null}
          </span>
          {edit.isError && (
            <p role="alert" className="w-full text-sm text-warning">
              {t(errorText(edit.error))}
            </p>
          )}
        </>
      }
    />
  );
}

function MissingInfo({ summary }: { summary: Summary }) {
  const t = useT();
  const questions = summary.draft_content?.missing_information ?? [];
  if (!questions.length) return null;
  return (
    <section aria-labelledby="doctor-may-ask" className="flex flex-col gap-3 rounded-[2rem] border-2 border-primary-strong/30 bg-tint p-5 text-ink shadow-sm">
      <h2 id="doctor-may-ask" className="flex items-center gap-2 text-lg font-semibold">
        <HelpCircle size={20} className="text-primary-strong" aria-hidden /> {t("symptoms.doctorMayAsk")}
      </h2>
      <ul className="flex flex-col gap-2">
        {questions.map((q, i) => {
          const localized = summary.localized?.[`missing_information.${i}`]?.trim();
          return (
            <li key={i} className="rounded-3xl bg-surface p-4 shadow-sm">
              <p dir="auto" lang={localized ? summary.patient_language : "en"} className="text-start">
                {localized || q}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted">{t("symptoms.addThisHint")}</p>
      <Link
        href="/communicate"
        className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-primary-strong px-5 py-2 text-sm font-medium text-white"
      >
        <MessageSquarePlus size={18} aria-hidden /> {t("symptoms.addOwnWords")}
      </Link>
    </section>
  );
}

function SharedReadOnly({ summary }: { summary: Summary }) {
  const t = useT();
  // What the patient approved; for shared rows the draft equals it.
  const items = fieldEntries(summary.confirmed_content ?? summary.draft_content);
  const reviewed = summary.status === "reviewed";
  return (
    <>
      <p className="inline-flex items-center gap-2 self-start rounded-full bg-surface px-4 py-2 font-medium text-success shadow-sm">
        {reviewed ? <Eye size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />}
        {reviewed
          ? summary.reviewed_at
            ? t("common.readByDoctorOn", { date: formatDateTime(summary.reviewed_at, t.lang) })
            : t("common.readByDoctor")
          : t("common.sentToDoctor")}
      </p>
      <p className="text-muted">{t("common.sharedLocked")}</p>
      <SummaryLabels summary={summary} />
      <SummaryOverview summary={summary} content={summary.confirmed_content} showNote={false} />
      {items.length > 0 && (
        <ul className="flex flex-col gap-4" aria-label={t("symptoms.whatYouShared")}>
          {items.map(([key, field]) => (
            <SummaryCard key={key} fieldKey={key} field={field} summary={summary} />
          ))}
        </ul>
      )}
      <Link
        href="/history"
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary-strong px-6 py-2 font-medium text-white"
      >
        {t("common.seeHistory")}
      </Link>
    </>
  );
}
