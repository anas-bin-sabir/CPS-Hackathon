"use client";

import { ArrowRight, BookOpenCheck, FlaskConical, Keyboard, Loader2, Mic, RotateCcw, Shapes, Square } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { FollowUpBanner } from "@/components/patient/doctor-reply";
import { SubmitProgress } from "@/components/patient/submit-progress";
import { UnsureWords } from "@/components/patient/unsure-words";
import { useProfile } from "@/hooks/use-profile";
import { useRecorder } from "@/hooks/use-recorder";
import { useSubmitSummary } from "@/hooks/use-submit-summary";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { api, type TranscriptSegment } from "@/lib/api";
import { useInputSession } from "@/store/session";

const MAX_CHARS = 2000;

function formatTime(secs: number) {
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
}

export default function CommunicatePage() {
  const { profile } = useProfile();
  const t = useT();
  const language = profile?.preferences?.language || "en";
  const typedFirst = profile?.preferences?.preferred_mode === "text";

  const store = useInputSession();
  const hasSpeechText = store.inputModes.includes("speech");
  const [transcript, setTranscript] = useState(hasSpeechText ? store.originalText : "");
  const [showTranscript, setShowTranscript] = useState(hasSpeechText && !!store.originalText);
  const [sampleTranscript, setSampleTranscript] = useState(false);
  // What Whisper heard, kept so the patient's fixes can teach TACIT their words.
  const [heard, setHeard] = useState<string | null>(null);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [usedVocabulary, setUsedVocabulary] = useState(false);
  const transcriptRef = useRef<HTMLTextAreaElement>(null);
  const [typed, setTyped] = useState(!hasSpeechText ? store.originalText : "");
  const [speechError, setSpeechError] = useState<MessageKey | null>(null);
  const [typeHint, setTypeHint] = useState<MessageKey | null>(null);
  const textBoxRef = useRef<HTMLTextAreaElement>(null);

  const { submit, step, busy, error: submitError } = useSubmitSummary();
  const [activeSubmit, setActiveSubmit] = useState<"speech" | "text" | null>(null);

  // The patient's own choice of tab. Until they pick one, the tab follows their saved preference.
  const [pickedTab, setPickedTab] = useState<"speak" | "type" | null>(null);
  const tab = pickedTab ?? (typedFirst || (!hasSpeechText && !!store.originalText) ? "type" : "speak");
  const focusTypeBox = useRef(false);

  const sendToTypeBox = useCallback((message: MessageKey) => {
    setTypeHint(message);
    focusTypeBox.current = true;
    setPickedTab("type");
  }, []);

  // Wait for the Type tab to be visible before focusing its text box.
  useEffect(() => {
    if (tab !== "type" || !focusTypeBox.current) return;
    focusTypeBox.current = false;
    textBoxRef.current?.focus();
    textBoxRef.current?.scrollIntoView({ block: "center" });
  }, [tab, typeHint]);

  // Filled in once the recorder exists; lets transcribe() return the recorder to idle.
  const resetRecorder = useRef<() => void>(() => {});

  // What the browser's own speech recognition heard while recording (Chrome, Edge, Android).
  // Used when the server can't transcribe, so the patient's words aren't lost.
  const liveTextRef = useRef("");

  /** Fall back to the browser's live text. Returns false when there is none. */
  const applyLiveText = useCallback((): boolean => {
    const live = liveTextRef.current.trim().slice(0, MAX_CHARS);
    if (!live) return false;
    setTranscript(live);
    setSampleTranscript(false);
    setHeard(null); // only Whisper results teach the vocabulary
    setSegments([]);
    setUsedVocabulary(false);
    setShowTranscript(true);
    return true;
  }, []);

  const transcribe = useCallback(
    async (blob: Blob) => {
      try {
        const res = await api.transcribe(blob, language);
        const text = res.text.trim().slice(0, MAX_CHARS);
        // The server couldn't transcribe and sent the scripted sample. The patient's own words,
        // as the browser heard them, beat a sentence they never said.
        if (res.source === "demo-sample" && applyLiveText()) return;
        if (!text) {
          if (!applyLiveText()) setSpeechError("communicate.noWords");
          return;
        }
        setTranscript(text);
        setSampleTranscript(res.source === "demo-sample");
        // Only learn from real recognitions, never from the demo sample.
        setHeard(res.source === "groq" ? text : null);
        setSegments(res.source === "groq" ? (res.segments ?? []) : []);
        setUsedVocabulary(!!res.used_vocabulary);
        setShowTranscript(true);
      } catch {
        if (!applyLiveText()) {
          setSpeechError("communicate.transcribeFailed");
          sendToTypeBox("communicate.typeWhatYouSaid");
        }
      } finally {
        // The clip goes out of scope here and is never kept.
        liveTextRef.current = "";
        resetRecorder.current();
      }
    },
    [language, sendToTypeBox, applyLiveText],
  );

  const recorder = useRecorder({ language, onAutoStop: transcribe });
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    resetRecorder.current = recorder.reset;
  }, [recorder.reset]);
  useEffect(() => {
    if (recorder.interim) liveTextRef.current = recorder.interim;
  }, [recorder.interim]);

  async function onSpeak() {
    setSpeechError(null);
    setTypeHint(null);
    if (recorder.state === "recording") {
      const blob = await recorder.stop();
      if (blob) await transcribe(blob);
      return;
    }
    if (recorder.state === "error") recorder.reset();
    liveTextRef.current = "";
    // If the microphone can't be used, move the patient to the text box.
    const micError = await recorder.start();
    if (micError) sendToTypeBox("communicate.typeHere");
  }

  function startOver() {
    setTranscript("");
    setShowTranscript(false);
    setSampleTranscript(false);
    setHeard(null);
    setSegments([]);
    setUsedVocabulary(false);
    recorder.reset();
  }

  /** Select an unsure part in the transcript box so the patient can retype it. */
  function pickPart(part: string) {
    const box = transcriptRef.current;
    if (!box) return;
    box.focus();
    const at = box.value.indexOf(part);
    if (at >= 0) box.setSelectionRange(at, at + part.length);
  }

  async function continueWith(mode: "speech" | "text") {
    const text = (mode === "speech" ? transcript : typed).trim();
    if (!text) {
      if (mode === "text") sendToTypeBox("communicate.typeFirst");
      return;
    }
    setActiveSubmit(mode);
    // The patient corrected what Whisper heard: learn their words. Never blocks the flow.
    if (mode === "speech" && heard && text !== heard.trim()) {
      api.learnCorrection(language, heard, text).catch(() => {});
    }
    await submit({ text, mode });
  }

  const recording = recorder.state === "recording";
  const transcribing = recorder.state === "processing";
  const translate = language !== "en";
  const speechMessage = recorder.error ?? speechError;

  const speechCard = (
    <section aria-labelledby="speak-heading" className="rounded-[2rem] bg-surface p-6 shadow-sm">
      <h2 id="speak-heading" className="text-xl font-semibold text-ink">
        {t("communicate.sayIt")}
      </h2>

      {!showTranscript ? (
        <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            {recording && recorder.level === 0 &&
              (reduceMotion ? (
                <span aria-hidden className="absolute inset-0 rounded-full ring-8 ring-primary/30" />
              ) : (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-primary/25"
                  initial={{ scale: 0.9, opacity: 0.7 }}
                  animate={{ scale: 1.2, opacity: 0 }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                />
              ))}
            {recording && recorder.level > 0 && !reduceMotion ? (
              <span
                aria-hidden
                className="absolute inset-0 rounded-full bg-primary/30 transition-transform duration-100"
                style={{ transform: `scale(${0.85 + recorder.level * 0.4})` }}
              />
            ) : null}
            <button
              type="button"
              onClick={onSpeak}
              disabled={transcribing || busy}
              aria-describedby="mic-reason"
              className="relative flex h-32 w-32 flex-col items-center justify-center gap-1 rounded-full bg-primary-strong text-white shadow-lg transition hover:bg-primary disabled:opacity-60"
            >
              {transcribing ? (
                <Loader2 size={36} className="animate-spin" aria-hidden />
              ) : recording ? (
                <Square size={32} fill="currentColor" aria-hidden />
              ) : (
                <Mic size={40} aria-hidden />
              )}
              <span className="text-lg font-semibold">{recording ? t("communicate.stop") : t("communicate.speak")}</span>
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-2 text-center sm:text-start">
            <p id="mic-reason" className="text-sm text-muted">
              {t("communicate.micReason")}
            </p>
            <div aria-live="polite" className="flex flex-col gap-1">
              {recording && (
                <p className="font-medium text-ink">
                  {t("communicate.listening")}{" "}
                  <span dir="ltr" className="inline-block">
                    <span className="tabular-nums">{formatTime(recorder.elapsed)}</span>
                    <span className="text-muted"> / {formatTime(recorder.maxSeconds)}</span>
                  </span>
                </p>
              )}
              {transcribing && <p className="font-medium text-ink">{t("communicate.transcribing")}</p>}
            </div>
            {recording && recorder.interim && (
              <p className="rounded-2xl bg-tint p-3 text-ink" dir="auto">
                {recorder.interim}
              </p>
            )}
            <p role="alert" className="font-medium text-warning empty:hidden">
              {speechMessage ? t(speechMessage) : null}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="transcript" className="font-medium text-ink">
              {t("communicate.checkWords")}
            </label>
            {sampleTranscript && (
              <StatusBadge tone="sample" icon={FlaskConical}>
                {t("common.sampleResponse")}
              </StatusBadge>
            )}
            {usedVocabulary && !sampleTranscript && (
              <StatusBadge tone="info" icon={BookOpenCheck}>
                {t("communicate.usedYourWords")}
              </StatusBadge>
            )}
          </div>
          <UnsureWords segments={segments} onPick={pickPart} />
          <textarea
            id="transcript"
            ref={transcriptRef}
            dir="auto"
            rows={5}
            maxLength={MAX_CHARS}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            className="w-full rounded-2xl border border-line bg-surface p-4 text-base text-ink"
          />
          <div className="sticky bottom-24 z-30 flex flex-col gap-3 sm:flex-row md:static">
            <button
              type="button"
              onClick={startOver}
              disabled={busy}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-tint px-6 py-2 font-medium text-ink ring-1 ring-line disabled:opacity-60"
            >
              <RotateCcw size={18} aria-hidden /> {t("communicate.speakAgain")}
            </button>
            <ContinueButton
              onClick={() => continueWith("speech")}
              busy={busy && activeSubmit === "speech"}
              disabled={busy || !transcript.trim()}
            />
          </div>
          {activeSubmit === "speech" && <SubmitProgress step={step} error={submitError} translate={translate} />}
        </div>
      )}
    </section>
  );

  const typeCard = (
    <section aria-labelledby="type-heading" className="rounded-[2rem] bg-surface p-6 shadow-sm">
      <h2 id="type-heading" className="text-xl font-semibold text-ink">
        <label htmlFor="typed">{t("communicate.typeIt")}</label>
      </h2>
      <p id="typed-note" className="mt-1 text-sm text-muted">
        {t("communicate.typeNote")}
      </p>
      <p aria-live="polite" className="mt-2 font-medium text-primary-strong empty:hidden">
        {typeHint ? t(typeHint) : null}
      </p>
      <textarea
        id="typed"
        ref={textBoxRef}
        dir="auto"
        rows={5}
        maxLength={MAX_CHARS}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        aria-describedby="typed-note typed-count"
        placeholder={t("communicate.placeholder")}
        className="mt-3 w-full rounded-2xl border border-line bg-surface p-4 text-base text-ink placeholder:text-muted/70"
      />
      <p id="typed-count" className="mt-1 text-end text-xs text-muted">
        <span dir="ltr">
          {typed.length} / {MAX_CHARS}
        </span>
      </p>
      <div className="sticky bottom-24 z-30 mt-2 md:static">
        <ContinueButton
          onClick={() => continueWith("text")}
          busy={busy && activeSubmit === "text"}
          disabled={busy || !typed.trim()}
          full
        />
      </div>
      {activeSubmit === "text" && (
        <div className="mt-3">
          <SubmitProgress step={step} error={submitError} translate={translate} />
        </div>
      )}
    </section>
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-5 py-8">
      <h1 className="text-4xl font-light leading-tight tracking-tight text-ink">
        {t("communicate.titleA")}
        <br />
        <span className="font-bold">{t("communicate.titleB")}</span>
      </h1>

      {/* useSearchParams needs a Suspense boundary so the page shell can still prerender. */}
      <Suspense fallback={null}>
        <FollowUpBanner />
      </Suspense>

      <div
        role="tablist"
        aria-label={t("communicate.titleA") + " " + t("communicate.titleB")}
        className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1.5 shadow-sm ring-1 ring-line"
        onKeyDown={(e) => {
          if (busy || recording || transcribing) return;
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            setPickedTab(tab === "speak" ? "type" : "speak");
          }
        }}
      >
        {(
          [
            { id: "speak", label: t("communicate.speak"), icon: Mic },
            { id: "type", label: t("communicate.typeIt"), icon: Keyboard },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            disabled={(recording || transcribing || busy) && tab !== id}
            onClick={() => setPickedTab(id)}
            className={`inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-4 text-lg font-semibold transition disabled:opacity-50 ${
              tab === id ? "bg-primary-strong text-white shadow-sm" : "text-ink hover:bg-tint"
            }`}
          >
            <Icon size={20} aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="panel-speak" aria-labelledby="tab-speak" hidden={tab !== "speak"}>
        {speechCard}
      </div>
      <div role="tabpanel" id="panel-type" aria-labelledby="tab-type" hidden={tab !== "type"}>
        {typeCard}
      </div>

      <Link
        href="/pictograms"
        onClick={() => {
          // Keep words the patient wrote or spoke but hasn't sent yet: the pictogram screen
          // sends them along with the pictures.
          const unsent = tab === "type" ? typed.trim() : showTranscript ? transcript.trim() : "";
          if (unsent && unsent !== store.originalText.trim())
            store.setText(unsent, tab === "type" ? "text" : "speech");
        }}
        className="inline-flex min-h-14 flex-wrap items-center justify-center gap-2 rounded-full bg-surface px-6 py-2 font-medium text-ink shadow-sm ring-1 ring-line transition hover:bg-tint"
      >
        <Shapes size={20} aria-hidden />
        {t("communicate.addPictograms")}
        {store.pictograms.length > 0 && (
          <span className="rounded-full bg-primary-strong px-2.5 py-0.5 text-sm text-white">
            {t("communicate.chosen", { count: store.pictograms.length })}
          </span>
        )}
      </Link>
    </main>
  );
}

function ContinueButton({
  onClick,
  busy,
  disabled,
  full,
}: {
  onClick: () => void;
  busy: boolean;
  disabled: boolean;
  full?: boolean;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-primary-strong px-8 py-2 text-lg font-medium text-white shadow-lg shadow-primary-strong/25 transition hover:bg-primary active:scale-[0.98] disabled:opacity-50 md:shadow-none ${full ? "w-full" : ""}`}
    >
      {busy ? <Loader2 size={20} className="animate-spin" aria-hidden /> : null}
      {t("common.continue")}
      {!busy && <ArrowRight size={20} aria-hidden className="rtl:-scale-x-100" />}
    </button>
  );
}
