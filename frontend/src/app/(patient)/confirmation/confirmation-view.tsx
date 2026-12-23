"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Check, CircleCheck, Eye, Send, Square, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { EmptyState, errorText } from "@/components/patient/page-states";
import { PatientSummarySkeleton } from "@/components/shared/skeletons";
import { fieldLabel, patientValue, SummaryCard } from "@/components/patient/summary-card";
import { RedFlagSuggestion } from "@/components/patient/red-flag-suggestion";
import { SummaryOverview } from "@/components/patient/summary-overview";
import { SummaryLabels } from "@/components/patient/summary-labels";
import { useProfile } from "@/hooks/use-profile";
import { useSpeak, type SpeechPart } from "@/hooks/use-speak";
import { setSummaryCache, useSummary } from "@/hooks/use-summary";
import { useT } from "@/i18n";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useInputSession } from "@/store/session";
import { fieldEntries, isEditable, isSent, type ItemConfirmation, type Summary } from "@/types";

const cardId = (key: string) => `confirm-card-${key.replace(/\./g, "-")}`;

const pill =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition active:scale-[0.98] disabled:opacity-50";

export function ConfirmationView() {
  // The current summary id lives in sessionStorage, so render this only in the browser.
  use(browser("The current summary id is kept in sessionStorage."));
  const params = useSearchParams();
  const storeId = useInputSession((s) => s.summaryId);
  // Captured once: sharing resets the input session, and this page must keep showing the result.
  const [id] = useState(() => params.get("id") || storeId);
  const { summary, isLoading, error, query } = useSummary(id);
  const t = useT();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("confirm.title")}</h1>
        <p className="text-muted">{t("confirm.subtitle")}</p>
      </header>

      {!id ? (
        <EmptyState
          title={t("confirm.nothingToShare")}
          text={t("common.tellUsFirst")}
          href="/communicate"
          action={t("common.tellUs")}
        />
      ) : isLoading ? (
        <PatientSummarySkeleton progress />
      ) : error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-[2rem] bg-surface p-5 shadow-sm">
          <p className="text-ink">{t("common.loadSummaryError")}</p>
          <button type="button" onClick={() => query.refetch()} className={`${pill} bg-tint text-primary-strong`}>
            {t("common.tryAgain")}
          </button>
        </div>
      ) : !summary ? (
        <EmptyState title={t("common.summaryNotFound")} href="/communicate" action={t("common.tellUs")} />
      ) : (
        <ConfirmBody summary={summary} />
      )}
    </main>
  );
}

function ConfirmBody({ summary }: { summary: Summary }) {
  const qc = useQueryClient();
  const resetInput = useInputSession((s) => s.reset);
  const { profile } = useProfile();
  const t = useT();
  const speaker = useSpeak();
  const [marks, setMarks] = useState<Record<string, ItemConfirmation>>({});
  const [urgent, setUrgent] = useState(summary.urgent);
  const [sent, setSent] = useState(false);

  const share = useMutation({
    mutationFn: (body: { item_confirmations: Record<string, ItemConfirmation>; urgent: boolean }) =>
      api.share(summary.id, body),
    onError: (err) => toast.error(t(errorText(err))),
    onSuccess: (s) => {
      setSummaryCache(qc, s);
      setSent(true);
      resetInput();
    },
  });

  const items = fieldEntries(summary.draft_content);
  const lang = summary.patient_language || "en";
  // Read aloud: each translated field label in the UI language's voice, then the value in its own language.
  const speechParts: SpeechPart[] = items.flatMap(([key, field]) => {
    const value = patientValue(summary, key, field);
    return [
      { text: fieldLabel(key, t), lang: t.lang },
      { text: value.text, lang: value.lang },
    ];
  });

  // Read the items aloud once on load if the patient asked for it at onboarding.
  const autoRead = profile?.preferences?.read_aloud === true;
  const [voiceWaitOver, setVoiceWaitOver] = useState(false);
  const readOnce = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => setVoiceWaitOver(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  const partsKey = items.length ? JSON.stringify(speechParts) : "";
  const editable = isEditable(summary);
  useEffect(() => {
    if (!autoRead || readOnce.current || sent || !editable) return;
    if (!partsKey || !speaker.supported) return;
    // Wait briefly for the voice list so we pick the right voice for the language.
    if (!speaker.voicesReady && !voiceWaitOver) return;
    readOnce.current = true;
    // When there's no voice for the language, speak() does nothing and the note below explains why.
    speaker.speak(JSON.parse(partsKey) as SpeechPart[], lang);
  }, [autoRead, sent, editable, partsKey, lang, speaker, voiceWaitOver]);

  /** Record a mark, then bring the next unmarked card into view so the patient moves down the list. */
  function markItem(key: string, value: ItemConfirmation) {
    const next = { ...marks, [key]: value };
    setMarks(next);
    const nextKey = items.map(([k]) => k).find((k) => !next[k]);
    if (!nextKey) return;
    const card = document.getElementById(cardId(nextKey));
    if (!card) return;
    // Let the mark animation start first, then scroll. Reduced motion jumps instead of gliding.
    setTimeout(
      () => card.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }),
      250,
    );
  }

  if (sent) return <Sent />;

  if (isSent(summary)) {
    const reviewed = summary.status === "reviewed";
    return (
      <EmptyState
        title={reviewed ? t("common.readByDoctor") : t("common.sentToDoctor")}
        text={t("common.sharedLocked")}
        href="/history"
        action={t("common.seeHistory")}
        icon={reviewed ? <Eye size={24} aria-hidden /> : <CircleCheck size={24} aria-hidden />}
      />
    );
  }

  if (!editable || !summary.draft_content || !items.length) {
    return (
      <EmptyState
        title={t("common.nothingToCheck")}
        text={t("confirm.goBackFirst")}
        href={`/symptoms?id=${encodeURIComponent(summary.id)}`}
        action={t("confirm.backToSymptoms")}
      />
    );
  }

  const confirmations = Object.fromEntries(
    items.filter(([key]) => marks[key]).map(([key]) => [key, marks[key]]),
  ) as Record<string, ItemConfirmation>;
  const left = items.length - Object.keys(confirmations).length;
  const allMarked = left === 0;
  const noneCorrect = allMarked && !Object.values(confirmations).includes("correct");

  return (
    <>
      <SummaryLabels summary={summary} />
      <SummaryOverview summary={summary} content={summary.draft_content} />

      <div className="sticky top-20 z-30 rounded-full bg-surface/95 px-4 py-3 shadow-md ring-1 ring-line backdrop-blur">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={items.length - left}
          aria-label={t("confirm.left", { count: left })}
          className="flex gap-1.5"
        >
          {items.map(([key]) => (
            <span
              key={key}
              className={cn(
                "h-2.5 flex-1 rounded-full transition-colors",
                marks[key] === "correct" ? "bg-success" : marks[key] === "wrong" ? "bg-warning" : "bg-line",
              )}
            />
          ))}
        </div>
        <p aria-hidden className="mt-1.5 text-center text-sm font-medium text-ink tabular-nums">
          {items.length - left} / {items.length}
        </p>
      </div>

      {speaker.supported && (
        <div className="flex flex-wrap items-center gap-2">
          {speaker.speaking ? (
            <button type="button" onClick={speaker.stop} className={`${pill} bg-night text-white`}>
              <Square size={16} aria-hidden /> {t("common.stopReading")}
            </button>
          ) : speaker.hasVoice(lang) ? (
            <button
              type="button"
              onClick={() => speaker.speak(speechParts, lang)}
              className={`${pill} bg-surface text-primary-strong shadow-sm`}
            >
              <Volume2 size={18} aria-hidden /> {t("confirm.readAll")}
            </button>
          ) : null}
          {!speaker.hasVoice(lang) && (
            <p className="text-sm text-muted">{t("common.noVoice")}</p>
          )}
        </div>
      )}

      <ul className="flex flex-col gap-4" aria-label={t("confirm.listAria")}>
        {items.map(([key, field]) => {
          const mark = marks[key];
          return (
            <SummaryCard
              key={key}
              id={cardId(key)}
              fieldKey={key}
              field={field}
              summary={summary}
              speaker={speaker}
              className={cn(
                "ring-2 ring-transparent",
                mark === "correct" && "ring-success",
                mark === "wrong" && "ring-warning",
              )}
              status={
                mark === "correct" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                    <Check size={14} aria-hidden /> {t("confirm.markedCorrect")}
                  </span>
                ) : mark === "wrong" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
                    <X size={14} aria-hidden /> {t("confirm.willBeRemoved")}
                  </span>
                ) : null
              }
              actions={
                <div role="group" aria-label={t("confirm.isThisRight")} className="grid w-full grid-cols-2 gap-2">
                  <MarkButton
                    pressed={mark === "correct"}
                    onClick={() => markItem(key, "correct")}
                    kind="correct"
                  />
                  <MarkButton
                    pressed={mark === "wrong"}
                    onClick={() => markItem(key, "wrong")}
                    kind="wrong"
                  />
                </div>
              }
            />
          );
        })}
      </ul>

      <RedFlagSuggestion summaryId={summary.id} urgent={urgent} onMarkUrgent={() => setUrgent(true)} />

      <button
        type="button"
        role="switch"
        aria-checked={urgent}
        onClick={() => setUrgent((u) => !u)}
        className={cn(
          "flex min-h-16 w-full items-center gap-3 rounded-[2rem] border-2 p-4 text-start transition",
          urgent ? "border-warning bg-surface" : "border-transparent bg-surface shadow-sm",
        )}
      >
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
            urgent ? "bg-warning text-white" : "bg-tint text-warning",
          )}
        >
          <AlertTriangle size={22} aria-hidden />
        </span>
        <span className="flex flex-1 flex-col">
          <span className="text-lg font-semibold text-ink">{t("confirm.urgent")}</span>
          <span className="text-sm text-muted">{t("confirm.urgentNote")}</span>
        </span>
        <span
          aria-hidden
          className={cn(
            "rounded-full px-3 py-1 text-sm font-semibold",
            urgent ? "bg-warning text-white" : "bg-tint text-muted",
          )}
        >
          {urgent ? t("common.on") : t("common.off")}
        </span>
      </button>

      <section className="flex flex-col gap-3 rounded-[2rem] bg-primary p-5 text-white shadow-lg" aria-labelledby="share-title">
        <h2 id="share-title" className="text-xl font-semibold">
          {t("confirm.shareTitle")}
        </h2>
        <p className="text-sm text-white/85">{t("confirm.wrongRemoved")}</p>
        <p aria-live="polite" className="rounded-3xl bg-white/15 p-3 text-sm">
          {allMarked
            ? noneCorrect
              ? t("confirm.allWrong")
              : t("confirm.allMarked")
            : t("confirm.left", { count: left })}
        </p>
        <button
          type="button"
          disabled={!allMarked || share.isPending}
          onClick={() => share.mutate({ item_confirmations: confirmations, urgent })}
          className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-white py-2 text-lg font-semibold text-primary-strong transition active:scale-[0.98] disabled:opacity-60"
        >
          <Send size={20} aria-hidden className="rtl:-scale-x-100" />
          {share.isPending ? t("confirm.sharing") : t("confirm.share")}
        </button>
        {share.isError && (
          <p role="alert" className="rounded-3xl bg-white p-3 text-sm font-medium text-warning">
            {t(errorText(share.error))}
          </p>
        )}
      </section>

      <Link
        href={`/symptoms?id=${encodeURIComponent(summary.id)}`}
        className={`${pill} self-start bg-surface text-ink shadow-sm`}
      >
        <ArrowLeft size={18} aria-hidden className="rtl:-scale-x-100" /> {t("confirm.backToEdit")}
      </Link>
    </>
  );
}

function MarkButton({ kind, pressed, onClick }: { kind: ItemConfirmation; pressed: boolean; onClick: () => void }) {
  const t = useT();
  const Icon = kind === "correct" ? Check : X;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-14 items-center justify-center gap-2 rounded-full border-2 py-2 text-base font-semibold transition active:scale-[0.98]",
        pressed
          ? kind === "correct"
            ? "border-success bg-success text-white"
            : "border-warning bg-warning text-white"
          : "border-line bg-surface text-ink",
      )}
    >
      <Icon size={22} strokeWidth={pressed ? 3 : 2} aria-hidden />
      {kind === "correct" ? t("confirm.correct") : t("confirm.wrong")}
    </button>
  );
}

function Sent() {
  const t = useT();
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <section
      role="status"
      className="flex flex-col items-center gap-3 rounded-[2rem] bg-surface p-8 text-center shadow-sm"
    >
      <motion.span
        initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
        className="flex h-20 w-20 items-center justify-center rounded-full bg-success text-white shadow-lg shadow-success/30"
      >
        <CircleCheck size={40} aria-hidden />
      </motion.span>
      <h2 ref={ref} tabIndex={-1} className="text-2xl font-semibold text-ink outline-none">
        {t("common.sentToDoctor")}
      </h2>
      <p className="text-muted">{t("confirm.sentText")}</p>
      <Link
        href="/history"
        className="mt-2 inline-flex min-h-12 items-center rounded-full bg-primary-strong px-6 py-2 font-medium text-white"
      >
        {t("common.seeHistory")}
      </Link>
    </section>
  );
}
