"use client";

import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Hospital,
  Languages,
  Loader2,
  Lock,
  MessagesSquare,
  Plus,
  Send,
  Siren,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { useSaveNote, useSendResponse } from "@/hooks/use-doctor-data";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, languageName } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import { NEXT_STEPS, type DoctorSummary, type NextStep, type QuestionSource, type TranslatedQuestion } from "@/types";

const MAX_QUESTIONS = 3;
const MAX_CHARS = 160;

const STEPS: Record<NextStep, { label: string; patient: string; icon: LucideIcon }> = {
  urgent_care: { label: "Urgent care now", patient: "Please go to urgent care or the emergency department now.", icon: Siren },
  come_today: { label: "Come in today", patient: "Please come in today.", icon: Hospital },
  book_appointment: { label: "Book an appointment", patient: "Please book an appointment.", icon: CalendarCheck },
  discuss_at_visit: { label: "Discuss at next visit", patient: "We will talk about this at your next visit.", icon: MessagesSquare },
  no_action: { label: "No action needed", patient: "No action is needed for now.", icon: CheckCircle2 },
};

const SOURCE_LABEL: Record<QuestionSource, string> = {
  "medgemma-space": "Suggested by MedGemma",
  "medgemma-ollama": "Suggested by MedGemma",
  "gemini-fallback": "Suggested by Gemini (MedGemma unavailable)",
  "groq-fallback": "Suggested by GPT-OSS (MedGemma and Gemini unavailable)",
  rules: "Suggested from the summary's gaps (AI unavailable)",
};

function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.status === 429) return "Too many AI requests. Please wait a minute.";
  if (err instanceof ApiError && err.status === 422) return "Something in the questions wasn't accepted. Keep each one short.";
  if (err instanceof TypeError || (err instanceof ApiError && err.status >= 502)) return "Can't reach the server. Try again.";
  return fallback;
}

/**
 * After reading: choose a next step, send follow-up questions, keep a private note. AI only
 * drafts and translates for the doctor; nothing reaches the patient until the doctor sends it.
 */
export function RespondPanel({ summary }: { summary: DoctorSummary }) {
  return (
    <section aria-labelledby="respond-heading" className="flex flex-col gap-6 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
      <div>
        <h2 id="respond-heading" className="text-2xl font-light text-ink">
          Respond to <span className="font-bold">{summary.patient?.display_name ?? "the patient"}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          The patient sees your reply in {languageName(summary.patient_language)} in their history. Sending also marks this
          summary as reviewed.
        </p>
      </div>
      <ResponseForm key={summary.response?.updated_at ?? summary.id} summary={summary} />
      <PrivateNote key={`note-${summary.id}`} summary={summary} />
    </section>
  );
}

function ResponseForm({ summary }: { summary: DoctorSummary }) {
  const sent = summary.response ?? null;
  const english = (summary.patient_language || "en").split("-")[0] === "en";
  const [step, setStep] = useState<NextStep | null>(sent?.next_step ?? null);
  const [questions, setQuestions] = useState<string[]>(sent?.questions.map((q) => q.en) ?? []);
  const [checked, setChecked] = useState<TranslatedQuestion[] | null>(
    sent?.questions.length ? sent.questions.map((q) => ({ ...q, back: q.en, meaning_kept: true })) : null,
  );
  const [source, setSource] = useState<QuestionSource | null>(null);
  const send = useSendResponse(summary.id);

  const suggest = useMutation({
    mutationFn: () => api.suggestQuestions(summary.id),
    onSuccess: (r) => {
      setSource(r.suggested_by);
      setChecked(null);
      setQuestions((prev) => {
        const kept = prev.filter((q) => q.trim());
        const fresh = r.questions.filter((q) => !kept.some((k) => k.toLowerCase() === q.toLowerCase()));
        return [...kept, ...fresh].slice(0, MAX_QUESTIONS);
      });
    },
  });
  const translate = useMutation({
    mutationFn: (qs: string[]) => api.translateQuestions(summary.id, qs),
    onSuccess: (r) => setChecked(r.questions),
  });

  const filled = questions.map((q) => q.trim()).filter(Boolean);
  // Translations belong to the exact wording they were made from.
  const translationCurrent =
    !!checked && checked.length === filled.length && checked.every((c, i) => c.en === filled[i]);
  const needsTranslation = filled.length > 0 && !english && !translationCurrent;
  const canSend = (step !== null || filled.length > 0) && !needsTranslation && !send.isPending;

  function edit(i: number, value: string) {
    setQuestions((qs) => qs.map((q, j) => (j === i ? value.slice(0, MAX_CHARS) : q)));
  }

  function onSend() {
    const qs =
      filled.length === 0
        ? []
        : english
          ? filled.map((q) => ({ en: q, text: q, translation_by: "none" as const }))
          : checked!.map(({ en, text, translation_by }) => ({ en, text, translation_by }));
    send.mutate(
      { next_step: step, questions: qs },
      { onSuccess: () => toast.success(sent ? "Reply updated" : "Sent to the patient") },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {sent ? (
        <p className="inline-flex items-center gap-2 text-sm font-medium text-success">
          <CheckCircle2 size={16} aria-hidden /> Sent {formatDateTime(sent.sent_at)}. You can change it and send again.
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold text-ink">Next step</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {NEXT_STEPS.map((value) => {
            const { label, patient, icon: Icon } = STEPS[value];
            const selected = step === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => setStep(selected ? null : value)}
                className={cn(
                  "flex min-h-14 items-start gap-3 rounded-2xl border-2 p-3 text-start transition",
                  selected ? "border-primary-strong bg-tint" : "border-line hover:bg-tint",
                  value === "urgent_care" && selected && "border-urgent bg-urgent/5",
                )}
              >
                <Icon size={20} aria-hidden className={cn("mt-0.5 shrink-0", value === "urgent_care" ? "text-urgent" : "text-primary-strong")} />
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{label}</span>
                  <span className="block text-xs text-muted">Patient reads: “{patient}”</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted">These are fixed phrases, already translated for every patient language. No AI involved.</p>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold text-ink">Follow-up questions</legend>
        <p className="text-sm text-muted">
          The patient answers by speaking, typing or tapping pictograms, and the answer arrives as a new summary in your queue.
        </p>

        {questions.map((q, i) => (
          <div key={i} className="flex items-start gap-2">
            <label htmlFor={`q-${i}`} className="sr-only">
              Question {i + 1}
            </label>
            <Textarea
              id={`q-${i}`}
              value={q}
              rows={2}
              maxLength={MAX_CHARS}
              onChange={(e) => edit(i, e.target.value)}
              placeholder="A short question, one idea"
              className="min-h-14 text-base"
            />
            <button
              type="button"
              onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
              aria-label={`Remove question ${i + 1}`}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-tint hover:text-destructive"
            >
              <Trash2 size={18} aria-hidden />
            </button>
          </div>
        ))}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => suggest.mutate()}
            disabled={suggest.isPending || questions.length >= MAX_QUESTIONS}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-tint px-5 text-sm font-semibold text-primary-strong transition hover:bg-line disabled:opacity-50"
          >
            {suggest.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Sparkles size={16} aria-hidden />}
            {suggest.isPending ? "Asking MedGemma…" : "Suggest questions"}
          </button>
          <button
            type="button"
            onClick={() => setQuestions((qs) => [...qs, ""])}
            disabled={questions.length >= MAX_QUESTIONS}
            className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold text-ink ring-1 ring-line transition hover:bg-tint disabled:opacity-50"
          >
            <Plus size={16} aria-hidden /> Add question
          </button>
        </div>
        {source ? (
          <p className="text-xs text-muted">
            {SOURCE_LABEL[source]}. Edit them before sending: they are drafts, never a diagnosis or advice.
          </p>
        ) : null}
        {suggest.isError ? (
          <p role="alert" className="text-sm font-medium text-warning">
            {errorText(suggest.error, "We couldn't suggest questions. Write your own instead.")}
          </p>
        ) : null}

        {filled.length > 0 && !english ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-tint p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-semibold text-ink">
                <Languages size={18} aria-hidden /> In {languageName(summary.patient_language)}
              </p>
              <button
                type="button"
                onClick={() => translate.mutate(filled)}
                disabled={translate.isPending || translationCurrent}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 text-sm font-semibold text-primary-strong ring-1 ring-line transition hover:bg-line disabled:opacity-50"
              >
                {translate.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Languages size={16} aria-hidden />}
                {translationCurrent ? "Translation up to date" : "Translate and check"}
              </button>
            </div>
            {translationCurrent && checked ? (
              <ol className="flex flex-col gap-3">
                {checked.map((c, i) => (
                  <li key={i} className="rounded-2xl bg-surface p-3">
                    <p lang={summary.patient_language} dir="auto" className="text-lg text-ink">
                      {c.text}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Back to English: <span className="text-ink">“{c.back}”</span>
                    </p>
                    {!c.meaning_kept ? (
                      <p className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warning">
                        <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
                        The meaning may have changed. Reword the question more simply and translate again.
                      </p>
                    ) : null}
                    {c.translation_by === "none" ? (
                      <p className="mt-1 text-sm font-medium text-warning">Not translated: the patient will see English.</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">Translate the questions and compare the back-translation before sending.</p>
            )}
            {translate.isError ? (
              <p role="alert" className="text-sm font-medium text-warning">
                {errorText(translate.error, "We couldn't translate the questions. Try again.")}
              </p>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onSend}
          disabled={!canSend}
          className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary-strong px-6 text-base font-semibold text-white shadow-lg shadow-primary-strong/25 transition hover:bg-primary active:scale-[0.98] disabled:opacity-50 sm:w-fit"
        >
          {send.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Send size={18} aria-hidden />}
          {send.isPending ? "Sending…" : sent ? "Update reply" : "Send to patient"}
        </button>
        {needsTranslation ? (
          <p className="text-sm text-muted">Translate and check the questions first.</p>
        ) : step === null && filled.length === 0 ? (
          <p className="text-sm text-muted">Choose a next step or add a question.</p>
        ) : null}
        {send.isError ? (
          <p role="alert" className="text-sm font-medium text-warning">
            {errorText(send.error, "We couldn't send the reply. Please try again.")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function PrivateNote({ summary }: { summary: DoctorSummary }) {
  const [note, setNote] = useState(summary.note?.note ?? "");
  const save = useSaveNote(summary.id);
  const unchanged = note.trim() === (summary.note?.note ?? "");

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-6">
      <label htmlFor="private-note" className="flex items-center gap-2 text-lg font-semibold text-ink">
        <Lock size={18} aria-hidden /> Private note
      </label>
      <p id="private-note-help" className="text-sm text-muted">
        Only you can see this. Not the patient, other doctors or admins.
      </p>
      <Textarea
        id="private-note"
        aria-describedby="private-note-help"
        value={note}
        maxLength={2000}
        rows={3}
        onChange={(e) => setNote(e.target.value)}
        placeholder="For example: discussed by phone, recheck next week."
        className="text-base"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => save.mutate(note, { onSuccess: () => toast.success(note.trim() ? "Note saved" : "Note deleted") })}
          disabled={save.isPending || unchanged}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-tint px-5 text-sm font-semibold text-ink transition hover:bg-line disabled:opacity-50"
        >
          {save.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
          Save note
        </button>
        {summary.note ? <span className="text-xs text-muted">Saved {formatDateTime(summary.note.updated_at)}</span> : null}
        {save.isError ? (
          <span role="alert" className="text-sm font-medium text-warning">
            {errorText(save.error, "We couldn't save the note.")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
